import * as THREE from 'three'                             // THREE namespace (same copy globe.gl uses)
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js' // loads .glb models
import type { GlobeInstance } from 'globe.gl'              // only the type of the globe

const SAMPLES = 120                                        // points along the route
const DURATION_MS = 8000                                   // the plane flies for 8 seconds
const INTRO_MS = 1500                                      // the camera pulls back first
const TRAIL_SAMPLES = 25                                   // length of the white trail
const PLANE_SCALE = 1.4                                    // plane size (1 = about 8 units wide at globe radius 100)
const FADE_MS = 4000                                       // the route stays this long after landing
const RAD = Math.PI / 180                                  // degrees to radians
const MODEL_YAW = 0                                        // set to Math.PI if the model flies backwards
const MODEL_SIZE = 8                                       // the model's longest side, same as the simple plane

// Every .glb in the models folder (empty when you have not added one).
const modelFiles = import.meta.glob('../../assets/models/*.glb', {
  eager: true, query: '?url', import: 'default'
}) as Record<string, string>

// A point on the Earth.
export interface FlightPoint {
  lat: number                                              // latitude
  lng: number                                              // longitude
}

// What EarthGlobe uses.
export interface GlobeFlight {
  play: (from: FlightPoint, to: FlightPoint, onDone: () => void) => void // start a flight
  stop: () => void                                         // remove the flight at once
  dispose: () => void                                      // free everything
}

// Latitude and longitude -> a unit vector (only used for the maths, not for drawing).
function toVec(lat: number, lng: number): THREE.Vector3 {
  const la = lat * RAD                                     // latitude in radians
  const lo = lng * RAD                                     // longitude in radians
  return new THREE.Vector3(Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo))
}

// A unit vector -> latitude and longitude.
function toLatLng(v: THREE.Vector3): FlightPoint {
  return { lat: Math.asin(Math.min(1, Math.max(-1, v.y))) / RAD, lng: Math.atan2(v.z, v.x) / RAD }
}

// The point a fraction t of the way along the shortest path between two unit vectors.
function slerp(a: THREE.Vector3, b: THREE.Vector3, omega: number, t: number): THREE.Vector3 {
  const s = Math.sin(omega)                                // sine of the angle between the points
  if (s < 1e-4) return a.clone()                           // same spot (or exactly opposite): no path
  return a.clone().multiplyScalar(Math.sin((1 - t) * omega) / s).add(b.clone().multiplyScalar(Math.sin(t * omega) / s))
}

// Builds the simple plane (nose along +Z, wings along X). Used when there is no model.
function buildSimplePlane(): { group: THREE.Group; free: () => void } {
  const group = new THREE.Group()                          // holds all parts
  const geometries: THREE.BufferGeometry[] = []            // to free later
  const body = new THREE.MeshBasicMaterial({ color: 0xffffff }) // white body
  const wing = new THREE.MeshBasicMaterial({ color: 0xc9d6e6 }) // light grey wings

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): void => {
    geometries.push(geo)                                   // remember it
    const mesh = new THREE.Mesh(geo, mat)                  // make the part
    mesh.position.set(x, y, z)                             // place it
    group.add(mesh)                                        // put it in the plane
  }

  add(new THREE.CylinderGeometry(0.6, 0.6, 6, 10).rotateX(Math.PI / 2), body, 0, 0, 0)  // fuselage
  add(new THREE.ConeGeometry(0.6, 1.6, 10).rotateX(Math.PI / 2), body, 0, 0, 3.8)       // nose
  add(new THREE.BoxGeometry(8, 0.15, 1.6), wing, 0, 0, 0.3)                              // main wings
  add(new THREE.BoxGeometry(3, 0.12, 0.9), wing, 0, 0, -2.6)                             // tail wings
  add(new THREE.BoxGeometry(0.12, 1.3, 1), body, 0, 0.7, -2.6)                           // tail fin

  return {
    group,
    free: () => {
      geometries.forEach((g) => g.dispose())               // free the shapes
      body.dispose()                                       // free the materials
      wing.dispose()
    }
  }
}

// Turns a loaded model into a centred, resized holder (nose along +Z when MODEL_YAW is right).
function prepareModel(scene: THREE.Object3D): THREE.Group {
  const box = new THREE.Box3().setFromObject(scene)        // the model's size
  const size = box.getSize(new THREE.Vector3())            // width, height, length
  const center = box.getCenter(new THREE.Vector3())        // its middle
  scene.position.sub(center)                               // move the middle to the origin
  const fit = new THREE.Group()                            // resizes the model
  fit.add(scene)
  fit.scale.setScalar(MODEL_SIZE / Math.max(size.x, size.y, size.z, 1e-6)) // longest side = MODEL_SIZE
  const holder = new THREE.Group()                         // turns the model the right way round
  holder.add(fit)
  holder.rotation.y = MODEL_YAW
  return holder
}

// The things that exist while a flight is shown.
interface Active {
  points: THREE.Vector3[]                                  // route points in the globe's 3D space
  units: THREE.Vector3[]                                   // the same points as unit vectors (for the camera)
  plane: THREE.Group                                       // the plane
  routeGeo: THREE.BufferGeometry                           // the whole arc
  trailGeo: THREE.BufferGeometry                           // the bright part behind the plane
  routeMat: THREE.LineBasicMaterial                        // arc look
  trailMat: THREE.LineBasicMaterial                        // trail look
  route: THREE.Line                                        // the arc object
  trail: THREE.Line                                        // the trail object
  freePlane: () => void                                    // frees the plane parts
  startAt: number                                          // time when the plane takes off
  raf: number                                              // animation frame id
  onDone: () => void                                       // called on landing
  timer: ReturnType<typeof setTimeout> | null              // the fade-out timer
}

// Adds flight drawing to the globe. Nothing exists until play() is called.
export function createGlobeFlight(globe: GlobeInstance): GlobeFlight {
  const scene = globe.scene()                              // the three.js scene
  const unit = globe.getGlobeRadius() / 100                // size unit that follows the globe size
  let active: Active | null = null                         // the flight on screen, if any
  let template: THREE.Group | null = null                  // the loaded model, once it has arrived
  let disposed = false                                     // true after dispose
  const right = new THREE.Vector3()                        // reused vectors, so no garbage every frame
  const up = new THREE.Vector3()
  const forward = new THREE.Vector3()
  const basis = new THREE.Matrix4()

  // Load the model once, in the background. Until it arrives (or if it fails) the simple plane is used.
  const modelUrl = Object.values(modelFiles)[0]
  if (modelUrl) {
    new GLTFLoader()
      .loadAsync(modelUrl)
      .then((gltf) => {
        if (disposed) return                               // the globe closed while loading
        template = prepareModel(gltf.scene)                // ready for the next flight
      })
      .catch((e) => console.warn('Plane model could not load, using the simple plane', e))
  }

  // Makes one plane for a flight: a copy of the model, or the simple plane.
  function makePlane(): { group: THREE.Group; free: () => void } {
    if (template) {
      const copy = template.clone(true)                    // shares the model's shapes and materials
      copy.traverse((o) => {
        o.raycast = () => {}                               // never catches clicks or hovers
      })
      const group = new THREE.Group()                      // the holder that flies
      group.add(copy)
      group.scale.setScalar(PLANE_SCALE * unit)            // follow the globe size
      return { group, free: () => {} }                     // shared parts are freed in dispose()
    }
    const simple = buildSimplePlane()
    simple.group.traverse((o) => {
      o.raycast = () => {}                                 // never catches clicks or hovers
    })
    simple.group.scale.setScalar(PLANE_SCALE * unit)       // follow the globe size
    return simple
  }

  // Removes the flight from the scene and frees it.
  function clear(): void {
    const a = active                                       // the flight to remove
    if (!a) return                                         // nothing on screen
    active = null                                          // forget it first
    cancelAnimationFrame(a.raf)                            // stop animating
    if (a.timer !== null) clearTimeout(a.timer)            // stop the fade-out timer
    scene.remove(a.route, a.trail, a.plane)                // take everything out of the scene
    a.routeGeo.dispose()                                   // free the arc
    a.trailGeo.dispose()                                   // free the trail
    a.routeMat.dispose()
    a.trailMat.dispose()
    a.freePlane()                                          // free the plane
  }

  // One animation frame.
  function frame(now: number): void {
    const a = active
    if (!a) return                                         // flight was removed
    a.raf = requestAnimationFrame(frame)                   // schedule the next frame

    const p = Math.min(1, Math.max(0, (now - a.startAt) / DURATION_MS)) // progress 0 to 1
    const eased = p * p * (3 - 2 * p)                      // slow start and end
    const f = eased * SAMPLES                              // position along the route in samples
    const i = Math.min(SAMPLES - 1, Math.floor(f))         // the segment we are on
    const k = f - i                                        // how far inside that segment

    a.plane.position.lerpVectors(a.points[i], a.points[i + 1], k) // plane position
    forward.subVectors(a.points[i + 1], a.points[i]).normalize()  // direction of travel (includes climbing)
    up.copy(a.plane.position).normalize()                  // away from the Earth's centre
    right.crossVectors(up, forward).normalize()            // plane's right side
    up.crossVectors(forward, right).normalize()            // corrected up
    basis.makeBasis(right, up, forward)                    // plane axes
    a.plane.quaternion.setFromRotationMatrix(basis)        // turn the plane

    const start = Math.max(0, i - TRAIL_SAMPLES)           // where the trail begins
    a.trailGeo.setDrawRange(start, i + 2 - start)          // draw only the stretch behind the plane

    if (now >= a.startAt && p < 1) {                       // after the intro: the camera follows
      const here = a.units[i].clone().lerp(a.units[i + 1], k).normalize() // plane as a unit vector
      globe.pointOfView(toLatLng(here), 0)                 // keep the zoom, move to the plane
    }

    if (p >= 1) {                                          // landed
      cancelAnimationFrame(a.raf)                          // stop animating
      a.plane.visible = false                              // the plane is gone
      a.trailGeo.setDrawRange(0, 0)                        // the trail is gone
      a.onDone()                                           // let the screen show the place
      a.timer = setTimeout(clear, FADE_MS)                 // remove the arc a little later
    }
  }

  return {
    play(from, to, onDone) {
      clear()                                              // only one flight at a time
      const a0 = toVec(from.lat, from.lng)                 // start as a unit vector
      const b0 = toVec(to.lat, to.lng)                     // end as a unit vector
      const omega = Math.acos(Math.min(1, Math.max(-1, a0.dot(b0)))) // angle between them
      if (omega < 1e-3) {                                  // same place: nothing to fly
        onDone()
        return
      }

      const peak = 0.05 + 0.12 * (omega / Math.PI)         // cruising height: longer trips fly higher
      const points: THREE.Vector3[] = []                   // 3D route points
      const units: THREE.Vector3[] = []                    // unit vectors
      const positions = new Float32Array((SAMPLES + 1) * 3) // for the line geometry
      for (let j = 0; j <= SAMPLES; j++) {
        const t = j / SAMPLES                              // 0 to 1 along the route
        const u = slerp(a0, b0, omega, t)                  // point on the shortest path
        const ll = toLatLng(u)                             // its latitude and longitude
        const c = globe.getCoords(ll.lat, ll.lng, 0.004 + peak * Math.sin(Math.PI * t)) // lifted into the air
        points.push(new THREE.Vector3(c.x, c.y, c.z))      // keep it
        units.push(u)
        positions.set([c.x, c.y, c.z], j * 3)              // and for the lines
      }

      const routeGeo = new THREE.BufferGeometry()          // the whole arc
      routeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      const trailGeo = new THREE.BufferGeometry()          // the trail shares the same points
      trailGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      trailGeo.setDrawRange(0, 0)                          // nothing to draw yet
      const routeMat = new THREE.LineBasicMaterial({ color: 0x7fe3ff, transparent: true, opacity: 0.4, depthWrite: false })
      const trailMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false })
      const route = new THREE.Line(routeGeo, routeMat)     // the arc
      const trail = new THREE.Line(trailGeo, trailMat)     // the trail
      for (const line of [route, trail]) {
        line.raycast = () => {}                            // never catches clicks or hovers
        line.frustumCulled = false                         // always draw
        line.renderOrder = 3                               // on top of clouds
      }
      const { group: plane, free: freePlane } = makePlane() // the model, or the simple plane
      plane.renderOrder = 4                                // on top of everything
      plane.position.copy(points[0])                       // start at the take-off point
      scene.add(route, trail, plane)                       // show everything

      active = {
        points, units, plane, routeGeo, trailGeo, routeMat, trailMat, route, trail, freePlane,
        startAt: performance.now() + INTRO_MS,             // take off after the camera has pulled back
        raf: 0, onDone, timer: null
      }

      const mid = toLatLng(slerp(a0, b0, omega, 0.5))      // the middle of the route
      globe.pointOfView({ ...mid, altitude: Math.min(2.6, Math.max(0.9, 0.6 + omega * 1.1)) }, INTRO_MS) // pull back to see it all
      active.raf = requestAnimationFrame(frame)            // start animating
    },
    stop: clear,                                           // remove the flight now
    dispose() {
      disposed = true                                      // stop a model that is still loading
      clear()                                              // remove any flight
      template?.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (!mesh.isMesh) return
        mesh.geometry.dispose()                            // free the model's shapes
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        mats.forEach((m) => m.dispose())                   // and its materials
      })
      template = null
    }
  }
}
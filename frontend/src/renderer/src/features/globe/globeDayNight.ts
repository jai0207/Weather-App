import * as THREE from 'three'                              // THREE namespace (same copy globe.gl uses)
import type { GlobeInstance } from 'globe.gl'               // only the type of the globe

const UPDATE_MS = 60_000                                    // move the shadow once a minute
const RADIUS_FACTOR = 1.006                                 // just above the surface, below the clouds (1.015)

// Vertex shader: passes the direction of each point (from the globe centre) to the fragment shader.
const VERTEX = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

// Fragment shader: dark blue where the point faces away from the sun, with a soft edge (the twilight).
const FRAGMENT = `
  uniform vec3 uSun;
  varying vec3 vDir;
  void main() {
    float d = dot(normalize(vDir), uSun);
    float night = 1.0 - smoothstep(-0.18, 0.12, d);
    gl_FragColor = vec4(0.01, 0.03, 0.10, night * 0.6);
  }
`

// What EarthGlobe uses.
export interface DayNight {
  setEnabled: (enabled: boolean) => void                    // show or hide the shadow
  dispose: () => void                                       // free everything
}

// Where the sun is straight overhead right now (latitude and longitude).
function sunPoint(date: Date): { lat: number; lng: number } {
  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 0)                   // 31 Dec of last year, in ms
  const dayOfYear = Math.floor((date.getTime() - startOfYear) / 86_400_000)   // 1 to 366
  const lat = -23.44 * Math.cos(((2 * Math.PI) / 365) * (dayOfYear + 10))     // the sun's tilt that day
  const utcHours = date.getUTCHours() + date.getUTCMinutes() / 60             // hours since midnight UTC
  const lng = ((((12 - utcHours) * 15 + 540) % 360) + 360) % 360 - 180        // noon UTC = longitude 0, the sun moves 15° per hour west
  return { lat, lng }
}

// Adds the night layer to the globe. It starts hidden.
export function createDayNight(globe: GlobeInstance): DayNight {
  const scene = globe.scene()                               // the three.js scene
  const R = globe.getGlobeRadius()                          // globe radius in scene units
  const sun = new THREE.Vector3(1, 0, 0)                    // direction to the sun (updated below)

  const material = new THREE.ShaderMaterial({
    uniforms: { uSun: { value: sun } },                     // the shader reads the sun direction from here
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,                                      // use the alpha of the shader
    depthWrite: false                                       // do not block what is behind
  })
  const geometry = new THREE.SphereGeometry(R * RADIUS_FACTOR, 64, 32) // a sphere just above the ground
  const mesh = new THREE.Mesh(geometry, material)           // the night layer
  mesh.raycast = () => {}                                   // never catches clicks or hovers
  mesh.renderOrder = 0.5                                    // after the globe, before the clouds
  mesh.visible = false                                      // hidden until ambient mode turns it on
  scene.add(mesh)

  let timer: ReturnType<typeof setInterval> | null = null   // the once-a-minute update

  // Points the shader at the sun's current position.
  function update(): void {
    const p = sunPoint(new Date())                          // sun overhead point
    const c = globe.getCoords(p.lat, p.lng, 0)              // the same point in the globe's own 3D space
    sun.set(c.x, c.y, c.z).normalize()                      // direction from the centre
  }

  return {
    setEnabled(enabled) {
      mesh.visible = enabled                                // show or hide
      if (timer !== null) clearInterval(timer)              // always stop the old timer first
      timer = null
      if (enabled) {
        update()                                            // correct right away
        timer = setInterval(update, UPDATE_MS)              // then every minute
      }
    },
    dispose() {
      if (timer !== null) clearInterval(timer)              // stop updating
      timer = null
      scene.remove(mesh)                                    // remove from the scene
      geometry.dispose()                                    // free the shape
      material.dispose()                                    // free the shader
    }
  }
}
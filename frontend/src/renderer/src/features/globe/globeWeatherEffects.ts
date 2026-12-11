// Import everything from three (globe.gl uses the same copy of three)
import * as THREE from 'three' // THREE namespace
// Import only the TYPE of the globe instance (no runtime import needed)
import type { GlobeInstance } from 'globe.gl' // type of the globe object
// Import the weather code type used by the whole app
import type { ConditionCode } from '../../api/types' // clear, rain, snow, ...

// Size of the cloud texture in pixels (higher resolution for crisp, wispy bands)
const CLOUD_W = 1024 // texture width
const CLOUD_H = 512 // texture height
// Cloud sphere sits slightly above the globe surface
const CLOUD_RADIUS_FACTOR = 1.012 // 1.2% above the surface
// Cloud spin in radians per frame at 60 fps
const CLOUD_SPIN = 0.00028 // slow gentle rotation
// Hard cap on particles
const MAX_PARTICLES = 160 // never more than this
// Subtle translucent cloud opacity so continents & oceans shine through clearly
const CLOUD_OPACITY = 0.34
// Rain leans this much sideways for every unit it falls (the wind)
const RAIN_WIND = 0.25 // slant of the rain streaks
// Length of one rain streak in scene units (at globe radius 100)
const RAIN_LENGTH = 3.2 // streak length
// Sideways drift of snow per frame (at globe radius 100)
const SNOW_WIND = 0.02 // gentle wind for the flakes

// The kinds of particle effect we can show
type EffectKind = 'rain' | 'storm' | 'snow' | 'mist' | 'none' // effect kinds

// Turn a weather code into an effect kind
function kindFromCode(code: ConditionCode | null): EffectKind {
  const c: string = code ?? '' // treat the code as plain text so unknown codes are safe
  // Switch on the code
  switch (c) {
    case 'rain': // rain
      return 'rain' // streaks
    case 'thunderstorm': // storm
      return 'storm' // streaks plus flashes
    case 'snow': // snow
      return 'snow' // swirling flakes
    case 'cloudy': // cloudy
    case 'partly_cloudy': // partly cloudy
    case 'fog': // fog
      return 'mist' // soft drifting mist
    default: // clear, unknown or null
      return 'none' // hidden
  }
}

// How many particles each kind uses
function countFor(kind: EffectKind): number {
  if (kind === 'none') return 0 // nothing drawn
  if (kind === 'snow') return 90 // fewer, slower flakes
  if (kind === 'mist') return 40 // a few big puffs
  return MAX_PARTICLES // rain and storm use the maximum
}

// Deterministic pseudo random number from two integers (0..1)
function hash(ix: number, iy: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) // combine
  h = Math.imul(h ^ (h >>> 13), 1274126177) // scramble
  h = h ^ (h >>> 16) // final mix
  return (h >>> 0) / 4294967295 // normalise to 0..1
}

// Smooth interpolation curve
function smooth(t: number): number {
  return t * t * (3 - 2 * t) // smoothstep curve
}

// Value noise that wraps horizontally (so the texture has no seam)
function valueNoise(x: number, y: number, cellsX: number): number {
  const cellsY = Math.max(1, cellsX / 2) // vertical cells are half the horizontal ones (2:1 texture)
  const u = x * cellsX // horizontal position in cell units
  const v = y * cellsY // vertical position in cell units
  const ix = Math.floor(u) // cell x
  const iy = Math.floor(v) // cell y
  const fx = smooth(u - ix) // smoothed x fraction
  const fy = smooth(v - iy) // smoothed y fraction
  const x0 = ((ix % cellsX) + cellsX) % cellsX // wrapped x0
  const x1 = (x0 + 1) % cellsX // wrapped x1 (wraps to 0 at the right edge)
  const a = hash(x0, iy) // top left corner
  const b = hash(x1, iy) // top right corner
  const c = hash(x0, iy + 1) // bottom left corner
  const d = hash(x1, iy + 1) // bottom right corner
  const top = a + (b - a) * fx // blend along the top edge
  const bottom = c + (d - c) * fx // blend along the bottom edge
  return top + (bottom - top) * fy // blend top and bottom
}

// Layered noise for natural looking clouds
function fbm(x: number, y: number): number {
  let sum = 0 // accumulated noise
  let amp = 0.5 // first layer strength
  let cells = 6 // first layer detail
  let norm = 0 // total strength for normalising
  for (let i = 0; i < 4; i++) {
    sum += valueNoise(x, y, cells) * amp // add this layer
    norm += amp // remember its strength
    amp *= 0.5 // next layer is weaker
    cells *= 2 // next layer is finer
  }
  return sum / norm // result in 0..1
}

// Build the RGBA pixels of the cloud texture (exported for tests)
export function buildCloudPixels(width = CLOUD_W, height = CLOUD_H): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4) // RGBA bytes
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const n = fbm(px / width, py / height) // noise 0..1
      const t = Math.min(1, Math.max(0, (n - 0.57) / 0.23)) // keep wide clear sky gaps
      const density = t * t * (3 - 2 * t) // smoothstep to wispy cloud density
      const i = (py * width + px) * 4 // byte index of this pixel
      data[i] = 255 // red
      data[i + 1] = 255 // green
      data[i + 2] = 255 // blue
      data[i + 3] = Math.round(density * 165) // alpha = light wisps, not an opaque blanket
    }
  }
  return data // finished pixels
}

// Build a soft round sprite used for snow and mist
function buildSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas') // new canvas
  canvas.width = 32 // width
  canvas.height = 32 // height
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D // drawing context
  const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16) // opaque centre, clear edge
  grad.addColorStop(0, 'rgba(255,255,255,1)') // centre colour
  grad.addColorStop(1, 'rgba(255,255,255,0)') // edge colour
  ctx.fillStyle = grad // use the gradient
  ctx.fillRect(0, 0, 32, 32) // paint it
  return new THREE.CanvasTexture(canvas) // wrap the canvas as a texture
}

// The object EarthGlobe uses (the name matches its import)
export interface WeatherEffects {
  setWeather: (code: ConditionCode | null) => void // change the weather shown
  setPlace: (place: { lat: number; lng: number } | null) => void // move the particle patch
  setEnabled: (enabled: boolean) => void // show or hide everything
  setCloudsVisible: (visible: boolean) => void // toggle just the cloud layer
  dispose: () => void // free everything
}

// Create the cloud layer and particle patch and attach them to the globe
export function createGlobeWeatherEffects(globe: GlobeInstance): WeatherEffects {
  const scene = globe.scene() // the three.js scene globe.gl draws
  const R = globe.getGlobeRadius() // globe radius in scene units
  const unit = R / 100 // size unit so everything follows the globe size

  // ---------- Cloud sphere ----------
  const cloudCanvas = document.createElement('canvas') // canvas for the cloud picture
  cloudCanvas.width = CLOUD_W // width
  cloudCanvas.height = CLOUD_H // height
  const cloudCtx = cloudCanvas.getContext('2d') as CanvasRenderingContext2D // drawing context
  const cloudImage = cloudCtx.createImageData(CLOUD_W, CLOUD_H) // empty image of the right size
  cloudImage.data.set(buildCloudPixels()) // copy our pixels into it (avoids the strict typing error)
  cloudCtx.putImageData(cloudImage, 0, 0) // paint it onto the canvas
  const cloudTexture = new THREE.CanvasTexture(cloudCanvas) // cloud texture
  cloudTexture.colorSpace = THREE.SRGBColorSpace // correct colours
  cloudTexture.wrapS = THREE.RepeatWrapping // wrap horizontally
  const cloudMat = new THREE.MeshBasicMaterial({
    map: cloudTexture, // the cloud picture
    transparent: true, // use the alpha channel
    depthWrite: false, // do not block things behind
    opacity: CLOUD_OPACITY // slightly see through
  }) // cloud material
  const cloudGeo = new THREE.SphereGeometry(R * CLOUD_RADIUS_FACTOR, 64, 32) // cloud sphere shape
  const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat) // cloud mesh
  cloudMesh.raycast = () => {} // clouds never catch clicks or hovers
  cloudMesh.renderOrder = 1 // draw after the globe
  scene.add(cloudMesh) // add to the scene

  // ---------- Particle patch ----------
  const spriteTexture = buildSpriteTexture() // soft dot
  const group = new THREE.Group() // holder that sits on the surface
  group.visible = false // hidden until we have a place and weather
  scene.add(group) // add to the scene
  const half = R * 0.16 // half width of the patch (wider than before)
  const height = R * 0.12 // height of the patch (taller than before)
  const positions = new Float32Array(MAX_PARTICLES * 3) // x, y, z of each particle (the head of a rain drop)
  const speeds = new Float32Array(MAX_PARTICLES) // fall speed per particle
  const phases = new Float32Array(MAX_PARTICLES) // swirl offset per particle
  const linePositions = new Float32Array(MAX_PARTICLES * 6) // two points (head and tail) per rain streak

  // Snow and mist: soft dots
  const pGeo = new THREE.BufferGeometry() // dot geometry
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3)) // dot positions
  const pMat = new THREE.PointsMaterial({
    map: spriteTexture, // round soft dots
    transparent: true, // use alpha
    depthWrite: false, // do not block things behind
    sizeAttenuation: true // far dots look smaller
  }) // dot material
  const points = new THREE.Points(pGeo, pMat) // the dots
  points.raycast = () => {} // dots never catch clicks or hovers
  points.frustumCulled = false // positions change, so never cull
  points.renderOrder = 2 // draw last
  group.add(points) // put them in the holder

  // Rain and storm: thin streaks
  const lGeo = new THREE.BufferGeometry() // streak geometry
  lGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3)) // streak points
  const lMat = new THREE.LineBasicMaterial({
    transparent: true, // use alpha
    depthWrite: false // do not block things behind
  }) // streak material
  const lines = new THREE.LineSegments(lGeo, lMat) // the streaks
  lines.raycast = () => {} // streaks never catch clicks or hovers
  lines.frustumCulled = false // positions change, so never cull
  lines.renderOrder = 2 // draw last
  group.add(lines) // put them in the holder

  // ---------- State ----------
  let kind: EffectKind = 'none' // current effect kind
  let place: { lat: number; lng: number } | null = null // current place
  let enabled = true // master switch
  let cloudsVisible = true // independent cloud toggle
  const baseColor = new THREE.Color(0xffffff) // particle colour for this kind
  const white = new THREE.Color(0xffffff) // flash colour
  let flash = 0 // lightning strength 0..1
  let nextFlashAt = 0 // time of the next flash in ms
  let t = 0 // own running clock in ms
  let rafId = 0 // requestAnimationFrame id (0 = stopped)
  let last = 0 // time of the previous frame
  let disposed = false // true after dispose

  // Height of the curved ground below a point of the flat patch (negative: the ground curves away)
  function floorAt(x: number, z: number): number {
    return -(x * x + z * z) / (2 * R) // a sphere drops by d squared over 2R
  }

  // Show or hide the clouds and the patch
  function updateVisibility(): void {
    cloudMesh.visible = enabled && cloudsVisible // clouds follow master + user cloud toggle
    points.visible = kind === 'snow' || kind === 'mist' // dots for snow and mist
    lines.visible = kind === 'rain' || kind === 'storm' // streaks for rain and storm
    group.visible = enabled && kind !== 'none' && place !== null // patch needs weather and a place
  }

  // Fill particles with fresh random positions for the current kind
  function seed(): void {
    const count = countFor(kind) // active particles
    pGeo.setDrawRange(0, count) // dots: draw only the active ones
    lGeo.setDrawRange(0, count * 2) // streaks: two points each
    for (let i = 0; i < MAX_PARTICLES; i++) {
      positions[i * 3] = (Math.random() * 2 - 1) * half // x
      positions[i * 3 + 1] = kind === 'mist' ? Math.random() * height * 0.4 : Math.random() * height // y
      positions[i * 3 + 2] = (Math.random() * 2 - 1) * half // z
      speeds[i] =
        kind === 'snow'
          ? (0.05 + Math.random() * 0.05) * unit // slow flakes
          : kind === 'mist'
            ? (0.01 + Math.random() * 0.02) * unit // very slow drift
            : (0.4 + Math.random() * 0.25) * unit // fast drops
      phases[i] = Math.random() * Math.PI * 2 // swirl offset
    }
    pGeo.attributes.position.needsUpdate = true // upload the dots
    writeLines(count) // build the streaks from the heads
  }

  // Build the two end points of every rain streak from the particle positions
  function writeLines(count: number): void {
    const len = RAIN_LENGTH * unit // streak length
    for (let i = 0; i < count; i++) {
      const ix = i * 3 // index of the head
      const lx = i * 6 // index of the streak
      linePositions[lx] = positions[ix] // head x
      linePositions[lx + 1] = positions[ix + 1] // head y
      linePositions[lx + 2] = positions[ix + 2] // head z
      linePositions[lx + 3] = positions[ix] - RAIN_WIND * len // tail x: upwind
      linePositions[lx + 4] = positions[ix + 1] + len // tail y: above
      linePositions[lx + 5] = positions[ix + 2] // tail z
    }
    lGeo.attributes.position.needsUpdate = true // upload the streaks
  }

  // Style the materials for the current kind
  function styleMaterial(): void {
    if (kind === 'rain' || kind === 'storm') {
      baseColor.set(0xaed4ff) // blue white
      lMat.opacity = kind === 'storm' ? 0.75 : 0.55 // storms look heavier
      lMat.color.copy(baseColor) // apply the colour
      lMat.needsUpdate = true // refresh the material
    } else if (kind === 'snow') {
      baseColor.set(0xffffff) // white
      pMat.size = 2.2 * unit // bigger flakes
      pMat.opacity = 0.9 // bright
    } else {
      baseColor.set(0xdfe6ee) // grey white mist
      pMat.size = 18 * unit // large soft puffs
      pMat.opacity = 0.18 // very faint
    }
    pMat.color.copy(baseColor) // apply the dot colour
    pMat.needsUpdate = true // refresh the material
  }

  // Place the holder on the globe with its up axis pointing away from the centre
  function placeGroup(): void {
    if (!place) return // nothing to place
    const p = globe.getCoords(place.lat, place.lng, 0.005) // surface position
    group.position.set(p.x, p.y, p.z) // move there
    const normal = new THREE.Vector3(p.x, p.y, p.z).normalize() // direction away from the centre
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal) // rotate local up onto it
  }

  // Keeps a value inside -half..half by wrapping it around
  function wrap(value: number): number {
    if (value > half) return value - half * 2 // went past the right edge: come back on the left
    if (value < -half) return value + half * 2 // went past the left edge: come back on the right
    return value // inside: unchanged
  }

  // Move particles by dt (1 = one frame at 60 fps)
  function stepParticles(dt: number): void {
    const count = countFor(kind) // active particles
    if (count === 0) return // nothing to move
    for (let i = 0; i < count; i++) {
      const ix = i * 3 // x index (y is ix + 1, z is ix + 2)
      if (kind === 'mist') {
        positions[ix] = wrap(positions[ix] + speeds[i] * dt) // drift sideways
        continue // mist never falls
      }
      positions[ix + 1] -= speeds[i] * dt // fall down
      if (kind === 'snow') {
        // swirl in two directions plus a little wind
        positions[ix] = wrap(positions[ix] + (Math.sin(t * 0.0015 + phases[i]) * 0.05 + SNOW_WIND) * unit * dt)
        positions[ix + 2] = wrap(positions[ix + 2] + Math.cos(t * 0.0011 + phases[i]) * 0.03 * unit * dt)
      } else {
        positions[ix] = wrap(positions[ix] + RAIN_WIND * speeds[i] * dt) // rain leans with the wind
      }
      if (positions[ix + 1] < floorAt(positions[ix], positions[ix + 2])) {
        positions[ix + 1] += height // landed on the ground: start again at the top
      }
    }
    if (kind === 'rain' || kind === 'storm') writeLines(count) // rebuild the streaks
    else pGeo.attributes.position.needsUpdate = true // upload the dots
  }

  // Lightning for thunderstorms
  function stepFlash(dt: number): void {
    if (kind !== 'storm') {
      flash = 0 // no flash outside storms
      cloudMat.opacity = CLOUD_OPACITY // normal clouds
      return // done
    }
    if (t >= nextFlashAt) {
      flash = 1 // start a flash
      nextFlashAt = t + 3000 + Math.random() * 9000 // next one in 3 to 12 seconds
    }
    flash = Math.max(0, flash - 0.08 * dt) // fade out
    lMat.color.copy(baseColor).lerp(white, flash) // streaks turn white
    cloudMat.opacity = CLOUD_OPACITY + (1 - CLOUD_OPACITY) * flash // clouds brighten
  }

  // One animation frame
  function frame(now: number): void {
    if (disposed) return // stop after dispose
    rafId = requestAnimationFrame(frame) // schedule the next frame
    const dt = Math.min(5, (now - last) / 16.667) // frames since last time, clamped
    last = now // remember this time
    t += dt * 16.667 // advance the own clock
    cloudMesh.rotation.y += CLOUD_SPIN * dt // spin the clouds
    stepParticles(dt) // move particles
    stepFlash(dt) // lightning
  }

  // Start the loop (only when enabled and the window is visible)
  function start(): void {
    if (rafId || disposed || !enabled || document.hidden) return // nothing to do
    last = performance.now() // avoid a big first step
    rafId = requestAnimationFrame(frame) // go
  }

  // Stop the loop
  function stop(): void {
    if (rafId) cancelAnimationFrame(rafId) // cancel the pending frame
    rafId = 0 // mark as stopped
  }

  // Pause when the window is hidden, resume when visible
  function onVisibility(): void {
    if (document.hidden) stop() // pause
    else start() // resume
  }
  document.addEventListener('visibilitychange', onVisibility) // listen for it
  updateVisibility() // set the starting visibility
  start() // start now if allowed

  // ---------- Public API ----------
  return {
    // Change the weather shown
    setWeather(code) {
      kind = kindFromCode(code) // pick the kind
      styleMaterial() // update the look
      seed() // fresh particles
      nextFlashAt = t + 1500 // first flash soon
      updateVisibility() // show or hide
    },
    // Move the patch to a place (or hide it)
    setPlace(next) {
      place = next // remember it
      if (place) placeGroup() // move and orient
      updateVisibility() // show or hide
    },
    // Turn everything on or off
    setEnabled(next) {
      enabled = next // remember it
      updateVisibility() // show or hide
      if (enabled) start() // resume the loop
      else stop() // pause the loop
    },
    // Toggle the cloud sphere without hiding rain/snow particles
    setCloudsVisible(next) {
      cloudsVisible = next
      updateVisibility()
    },
    // Free everything
    dispose() {
      disposed = true // stop the loop for good
      stop() // cancel the pending frame
      document.removeEventListener('visibilitychange', onVisibility) // remove the listener
      scene.remove(cloudMesh) // remove the clouds
      scene.remove(group) // remove the particles
      cloudGeo.dispose() // free cloud geometry
      cloudMat.dispose() // free cloud material
      cloudTexture.dispose() // free cloud texture
      pGeo.dispose() // free dot geometry
      pMat.dispose() // free dot material
      lGeo.dispose() // free streak geometry
      lMat.dispose() // free streak material
      spriteTexture.dispose() // free sprite texture
    }
  }
}
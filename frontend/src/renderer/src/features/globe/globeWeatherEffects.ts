import * as THREE from 'three'                       // the 3D library that globe.gl is built on
import type { GlobeInstance } from 'globe.gl'        // the type of the globe object
import type { ConditionCode } from '../../api/types' // clear, rain, snow, ...

// ---------- numbers you can tweak ----------
const CLOUD_RADIUS_FACTOR = 1.015 // the cloud sphere floats 1.5% above the surface
const CLOUD_SPIN = 0.00035        // rotation per frame at 60 fps, in radians
const FADE_OUT = 0.25             // seconds the old clouds take to fade away
const FADE_IN = 0.45              // seconds the new clouds take to fade in
const MAX_PARTICLES = 120         // hard limit for the weather patch
const PATCH_HALF = 9              // half the width of the patch (the globe radius is 100 units)
const PATCH_HEIGHT = 12           // how high above the surface rain and snow start
const SURFACE_LIFT = 0.005        // the patch sits just above the surface (fraction of the globe radius)
const SLOW_FRAME_SECONDS = 0.028  // slower than this on average (about 36 fps) = use fewer particles

// ---------- how the clouds look for each weather ----------
interface CloudLook {
  low: number     // noise value where a cloud starts: HIGHER = fewer clouds
  high: number    // noise value where a cloud is fully solid
  opacity: number // how solid the clouds are (0 = invisible, 1 = fully white)
  tint: number    // the color of the clouds
}

const CLOUD_LOOKS: Record<ConditionCode, CloudLook> = {
  clear:         { low: 0.62, high: 0.78, opacity: 0.5,  tint: 0xeef3fa }, // a few faint wisps
  partly_cloudy: { low: 0.55, high: 0.7,  opacity: 0.7,  tint: 0xe6edf7 }, // the look you approved
  cloudy:        { low: 0.4,  high: 0.58, opacity: 0.85, tint: 0xd5dce6 }, // heavy cover
  rain:          { low: 0.38, high: 0.55, opacity: 0.9,  tint: 0xb4bfce }, // dense and grey
  thunderstorm:  { low: 0.36, high: 0.52, opacity: 0.92, tint: 0x8e9ab0 }, // dense and dark
  snow:          { low: 0.42, high: 0.6,  opacity: 0.85, tint: 0xf2f6ff }, // heavy and bright
  fog:           { low: 0.45, high: 0.65, opacity: 0.7,  tint: 0xdfe5ec }  // a pale even haze
}
const DEFAULT_LOOK = CLOUD_LOOKS.partly_cloudy // used until the first weather arrives

// ---------- types ----------
type PatchKind = 'rain' | 'snow' | 'mist' | 'none' // what the patch looks like

interface Place {
  lat: number
  lng: number
}

interface KindStyle {
  count: number   // how many particles at full quality
  size: number    // size of one particle in world units
  color: number   // hex color
  opacity: number // 0 to 1
}

// Look of each kind of patch.
const STYLES: Record<Exclude<PatchKind, 'none'>, KindStyle> = {
  rain: { count: 120, size: 1.6, color: 0xcfe6ff, opacity: 0.95 }, // fast blue-white drops
  snow: { count: 90, size: 2.4, color: 0xffffff, opacity: 1 },     // slow white flakes
  mist: { count: 40, size: 16, color: 0xffffff, opacity: 0.35 }    // big soft translucent puffs
}

// What the rest of the app can do with the effects.
export interface WeatherEffects {
  setWeather: (code: ConditionCode | null) => void // which weather the clouds and the patch show
  setPlace: (place: Place | null) => void          // where the patch sits on the globe
  setEnabled: (on: boolean) => void                // show or hide everything
  dispose: () => void                              // remove everything and free the memory
}

// ---------- small helpers ----------
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x))

// 0 below "from", 1 above "to", a smooth S-curve in between.
const smoothstep = (from: number, to: number, x: number): number => {
  const t = clamp01((x - from) / (to - from))
  return t * t * (3 - 2 * t)
}

// Which kind of patch a weather condition gets.
function kindFor(code: ConditionCode): PatchKind {
  switch (code) {
    case 'rain':
    case 'thunderstorm':
      return 'rain'
    case 'snow':
      return 'snow'
    case 'cloudy':
    case 'partly_cloudy':
    case 'fog':
      return 'mist'
    default:
      return 'none' // clear: no patch
  }
}

// The style of a kind, or null for "none".
function styleOf(kind: PatchKind): KindStyle | null {
  return kind === 'none' ? null : STYLES[kind]
}

// A tiny seeded random generator: the same seed always gives the same clouds.
function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Smooth random noise on a grid that wraps around, so the left and right edges of the texture match exactly.
function makeWrappedNoise(random: () => number, cellsX: number, cellsY: number): (u: number, v: number) => number {
  const lattice = new Float32Array(cellsX * cellsY) // one random value per grid corner
  for (let i = 0; i < lattice.length; i++) lattice[i] = random()
  return (u, v) => {
    const x = u * cellsX
    const y = v * cellsY
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const fx = smoothstep(0, 1, x - x0) // smooth blend amounts between the corners
    const fy = smoothstep(0, 1, y - y0)
    const xa = ((x0 % cellsX) + cellsX) % cellsX // the corner indexes wrap around the grid
    const xb = (xa + 1) % cellsX
    const ya = ((y0 % cellsY) + cellsY) % cellsY
    const yb = (ya + 1) % cellsY
    const top = lattice[ya * cellsX + xa] * (1 - fx) + lattice[ya * cellsX + xb] * fx
    const bottom = lattice[yb * cellsX + xa] * (1 - fx) + lattice[yb * cellsX + xb] * fx
    return top * (1 - fy) + bottom * fy
  }
}

// The cloud picture on a hidden 512x256 canvas. The noise is made ONCE; "paint" redraws it quickly with a new amount of cloud.
interface CloudLayer {
  texture: THREE.CanvasTexture
  paint: (look: CloudLook) => void
}

function createCloudLayer(): CloudLayer {
  const width = 512
  const height = 256
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping // the left and right edges join without a visible seam line

  const ctx = canvas.getContext('2d')
  if (!ctx) return { texture, paint: () => undefined } // no 2D canvas available: no clouds, nothing crashes

  const random = mulberry32(20261208)
  // Four layers of noise, from big shapes to fine detail. Each layer counts half as much as the one before.
  const octaves = [
    { noise: makeWrappedNoise(random, 4, 2), weight: 0.5 },
    { noise: makeWrappedNoise(random, 8, 4), weight: 0.25 },
    { noise: makeWrappedNoise(random, 16, 8), weight: 0.125 },
    { noise: makeWrappedNoise(random, 32, 16), weight: 0.0625 }
  ]
  const totalWeight = 0.9375 // the weights added up

  // The noise value of every pixel, calculated once and kept.
  const field = new Float32Array(width * height)
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      let n = 0
      for (const octave of octaves) n += octave.noise(px / width, py / height) * octave.weight
      field[py * width + px] = n / totalWeight // back to the 0..1 range
    }
  }

  // Clouds thin out near the poles, where the picture is squeezed. One number per row.
  const rowFade = new Float32Array(height)
  for (let py = 0; py < height; py++) {
    const fromEquator = Math.abs(py / height - 0.5) * 2 // 0 at the equator, 1 at the poles
    rowFade[py] = 1 - smoothstep(0.7, 1, fromEquator)
  }

  const image = ctx.createImageData(width, height)
  for (let i = 0; i < width * height; i++) {
    image.data[i * 4] = 255     // red, always white
    image.data[i * 4 + 1] = 255 // green
    image.data[i * 4 + 2] = 255 // blue
  }

  // Redraw the clouds for a look: only the see-through value (alpha) of each pixel changes.
  const paint = (look: CloudLook): void => {
    for (let py = 0; py < height; py++) {
      const fade = rowFade[py]
      for (let px = 0; px < width; px++) {
        const i = py * width + px
        const cover = smoothstep(look.low, look.high, field[i]) * fade // only the denser parts become cloud
        image.data[i * 4 + 3] = Math.round(cover * 255)
      }
    }
    ctx.putImageData(image, 0, 0)
    texture.needsUpdate = true // tell the graphics card the picture changed
  }

  return { texture, paint }
}

// A soft round dot, used for rain, snow and mist particles.
function createSpriteTexture(): THREE.CanvasTexture {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    gradient.addColorStop(0, 'rgba(255,255,255,1)')   // solid in the middle
    gradient.addColorStop(0.4, 'rgba(255,255,255,0.6)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')   // fully see-through at the edge
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, size, size)
  }
  return new THREE.CanvasTexture(canvas)
}

// ---------- the effects ----------
export function createGlobeWeatherEffects(globe: GlobeInstance): WeatherEffects {
  const scene = globe.scene()               // the 3D scene that globe.gl draws
  const radius = globe.getGlobeRadius()     // the globe's radius in world units (100)

  // ----- the drifting cloud sphere -----
  const cloudLayer = createCloudLayer()
  cloudLayer.paint(DEFAULT_LOOK)            // start with the default look until the first weather arrives
  const cloudGeometry = new THREE.SphereGeometry(radius * CLOUD_RADIUS_FACTOR, 64, 48)
  const cloudMaterial = new THREE.MeshBasicMaterial({
    map: cloudLayer.texture,
    color: DEFAULT_LOOK.tint,
    transparent: true,
    opacity: DEFAULT_LOOK.opacity,
    depthWrite: false // see-through objects must not block what is behind them
  })
  const clouds = new THREE.Mesh(cloudGeometry, cloudMaterial)
  clouds.raycast = () => {
    /* clicks pass through the clouds to the globe and the pins */
  }
  clouds.renderOrder = 1
  scene.add(clouds)

  // ----- the weather particles (one single Points object) -----
  const spriteTexture = createSpriteTexture()
  const positions = new Float32Array(MAX_PARTICLES * 3)         // x, y, z of every particle
  const positionAttribute = new THREE.BufferAttribute(positions, 3)
  const pointsGeometry = new THREE.BufferGeometry()
  pointsGeometry.setAttribute('position', positionAttribute)
  pointsGeometry.setDrawRange(0, 0)                             // draw nothing until a patch is needed
  const pointsMaterial = new THREE.PointsMaterial({
    map: spriteTexture,
    size: 1,
    sizeAttenuation: true, // particles look smaller when the camera is far away
    transparent: true,
    depthWrite: false
  })
  const points = new THREE.Points(pointsGeometry, pointsMaterial)
  points.frustumCulled = false // the particles move, so the "is it on screen" shortcut would be wrong
  points.raycast = () => {
    /* clicks pass through the particles too */
  }
  points.renderOrder = 2
  points.visible = false
  scene.add(points)

  // Each particle's place inside the patch: along east, along north and height above the surface.
  const lx = new Float32Array(MAX_PARTICLES)
  const ly = new Float32Array(MAX_PARTICLES)
  const lh = new Float32Array(MAX_PARTICLES)
  const speed = new Float32Array(MAX_PARTICLES) // a personal speed factor, so they don't all move together
  const phase = new Float32Array(MAX_PARTICLES) // a personal sway offset

  // The patch's own axes on the curved surface: "east", "north" and "up" (the surface normal).
  const origin = new THREE.Vector3()
  const normal = new THREE.Vector3()
  const east = new THREE.Vector3()
  const north = new THREE.Vector3()
  const reference = new THREE.Vector3()

  // ----- state -----
  let enabled = true
  let code: ConditionCode | null = null
  let place: Place | null = null
  let kind: PatchKind = 'none'
  let paintedLook: CloudLook = DEFAULT_LOOK // the look the cloud picture shows right now
  let targetLook: CloudLook = DEFAULT_LOOK  // the look it should change to
  let cloudAlpha = 1        // 1 = fully visible, 0 = faded out (used while the look changes)
  let hasWeather = false    // false until the first weather arrives
  let degraded = false      // true once the computer proved slow: we use half the particles
  let disposed = false
  let flashUntil = 0        // lightning flash ends at this time (ms)
  let nextFlash = 0         // next lightning flash starts at this time (ms)
  let frameId = 0
  let lastTime = performance.now()
  let elapsed = 0           // seconds since start, used for the swaying
  let frames = 0            // frame counter for the speed check
  let frameTimeSum = 0      // total time of those frames

  // The cloud opacity right now (the look's opacity, scaled by the fade).
  const cloudOpacity = (): number => paintedLook.opacity * cloudAlpha

  // Number of particles to draw right now.
  const currentCount = (): number => {
    const style = styleOf(kind)
    if (!style) return 0
    return Math.max(8, Math.round(style.count * (degraded ? 0.5 : 1)))
  }

  // Show the particles only when enabled, a place is set and the weather needs a patch.
  const refreshVisibility = (): void => {
    points.visible = enabled && place !== null && kind !== 'none'
    if (!points.visible) cloudMaterial.opacity = cloudOpacity() // end any lightning flash
  }

  // Works out the patch's axes for the current place.
  const updateBasis = (): void => {
    if (!place) return
    const c = globe.getCoords(place.lat, place.lng, SURFACE_LIFT) // 3D position just above the city
    origin.set(c.x, c.y, c.z)
    normal.copy(origin).normalize()                // "up" points straight away from the globe center
    reference.set(0, 1, 0)                         // the world's up direction (toward the north pole)
    east.crossVectors(reference, normal)
    if (east.lengthSq() < 1e-6) {                  // standing at a pole: pick another reference
      reference.set(1, 0, 0)
      east.crossVectors(reference, normal)
    }
    east.normalize()
    north.crossVectors(normal, east).normalize()
  }

  // Puts one particle at a random spot of the patch. "fullHeight" spreads them in height, otherwise it starts at the top.
  const scatter = (i: number, fullHeight: boolean): void => {
    lx[i] = (Math.random() * 2 - 1) * PATCH_HALF
    ly[i] = (Math.random() * 2 - 1) * PATCH_HALF
    lh[i] = fullHeight ? Math.random() * PATCH_HEIGHT : PATCH_HEIGHT
    speed[i] = 0.7 + Math.random() * 0.6
    phase[i] = Math.random() * Math.PI * 2
  }

  // Switches the patch to a new kind (rain, snow, mist or none).
  const applyKind = (next: PatchKind): void => {
    kind = next
    const style = styleOf(next)
    if (style) {
      pointsMaterial.size = style.size
      pointsMaterial.opacity = style.opacity
      pointsMaterial.color.setHex(style.color)
      for (let i = 0; i < MAX_PARTICLES; i++) scatter(i, true)
    }
    pointsGeometry.setDrawRange(0, currentCount())
    refreshVisibility()
  }

  // Moves every particle a little and writes its world position.
  const updateParticles = (dt: number): void => {
    const count = currentCount()
    for (let i = 0; i < count; i++) {
      if (kind === 'rain') {
        lh[i] -= 32 * speed[i] * dt                // fast fall
        lx[i] += 2.5 * dt                          // a slight slant, like wind
        if (lh[i] < 0 || lx[i] > PATCH_HALF) scatter(i, false) // back to the top
      } else if (kind === 'snow') {
        lh[i] -= 4 * speed[i] * dt                 // slow fall
        lx[i] += Math.sin(elapsed * 0.9 + phase[i]) * 1.4 * dt // gentle sway
        if (lh[i] < 0) scatter(i, false)
      } else if (kind === 'mist') {
        lx[i] += 1.4 * speed[i] * dt               // slow drift
        if (lx[i] > PATCH_HALF) lx[i] = -PATCH_HALF
        lh[i] = 1.5 + Math.sin(elapsed * 0.3 + phase[i]) // hover just above the ground
      }
      const j = i * 3
      positions[j] = origin.x + east.x * lx[i] + north.x * ly[i] + normal.x * lh[i]
      positions[j + 1] = origin.y + east.y * lx[i] + north.y * ly[i] + normal.y * lh[i]
      positions[j + 2] = origin.z + east.z * lx[i] + north.z * ly[i] + normal.z * lh[i]
    }
    positionAttribute.needsUpdate = true           // tell the graphics card the positions changed
  }

  // One animation step, repeated about 60 times a second.
  const tick = (now: number): void => {
    if (disposed) return
    frameId = requestAnimationFrame(tick)
    const rawDt = (now - lastTime) / 1000          // real seconds since the last frame
    lastTime = now
    const dt = Math.min(rawDt, 0.05)               // cap it, so a pause never makes a jump
    elapsed += dt

    if (enabled) {
      clouds.rotation.y += CLOUD_SPIN * dt * 60    // slow drift, the same speed on any frame rate

      // A new weather: fade the old clouds out, repaint them while they are invisible, then fade the new ones in.
      if (targetLook !== paintedLook) {
        cloudAlpha = Math.max(0, cloudAlpha - dt / FADE_OUT)
        if (cloudAlpha === 0) {
          paintedLook = targetLook
          cloudLayer.paint(paintedLook)
          cloudMaterial.color.setHex(paintedLook.tint)
        }
      } else if (cloudAlpha < 1) {
        cloudAlpha = Math.min(1, cloudAlpha + dt / FADE_IN)
      }

      let flashing = false                         // true during a lightning flash
      if (points.visible) {
        updateParticles(dt)
        const style = styleOf(kind)
        if (style) {
          if (code === 'thunderstorm' && now > nextFlash) {
            flashUntil = now + 160                 // a short flash...
            nextFlash = now + 4000 + Math.random() * 5000 // ...every 4 to 9 seconds
          }
          flashing = now < flashUntil
          pointsMaterial.opacity = flashing ? 1 : style.opacity
          pointsMaterial.color.setHex(flashing ? 0xffffff : style.color)
        }
      }
      cloudMaterial.opacity = flashing ? 1 : cloudOpacity() // the clouds light up during a flash

      // Speed check: if the average frame is slow, use half the particles (and never go back up).
      if (rawDt < 0.25) {                          // ignore the first frame after a pause
        frames++
        frameTimeSum += rawDt
      }
      if (frames >= 90) {
        if (!degraded && frameTimeSum / frames > SLOW_FRAME_SECONDS) {
          degraded = true
          pointsGeometry.setDrawRange(0, currentCount())
        }
        frames = 0
        frameTimeSum = 0
      }
    }
  }

  // Pause the loop while the window is hidden, and restart it when it comes back.
  const onVisibility = (): void => {
    if (document.hidden) {
      cancelAnimationFrame(frameId)
      frameId = 0
    } else if (frameId === 0 && !disposed) {
      lastTime = performance.now()
      frameId = requestAnimationFrame(tick)
    }
  }
  document.addEventListener('visibilitychange', onVisibility)
  if (!document.hidden) frameId = requestAnimationFrame(tick)

  return {
    setWeather: (next) => {
      code = next
      if (next === 'thunderstorm') nextFlash = performance.now() + 2000 // first flash after 2 seconds

      // The clouds: the first weather is shown at once, later changes fade through the tick loop.
      const look = next ? CLOUD_LOOKS[next] : DEFAULT_LOOK
      if (!hasWeather) {
        hasWeather = true
        targetLook = look
        paintedLook = look
        cloudAlpha = 1
        cloudLayer.paint(look)
        cloudMaterial.color.setHex(look.tint)
      } else {
        targetLook = look
      }

      // The patch above the city.
      const nextKind = next ? kindFor(next) : 'none'
      if (nextKind !== kind) applyKind(nextKind)   // rain -> thunderstorm keeps the same particles
    },

    setPlace: (next) => {
      place = next
      if (next) {
        updateBasis()
        for (let i = 0; i < MAX_PARTICLES; i++) scatter(i, true) // a fresh patch at the new place
      }
      refreshVisibility()
    },

    setEnabled: (on) => {
      enabled = on
      clouds.visible = on
      refreshVisibility()
    },

    dispose: () => {
      disposed = true
      cancelAnimationFrame(frameId)
      document.removeEventListener('visibilitychange', onVisibility)
      scene.remove(clouds, points)
      cloudGeometry.dispose()
      cloudMaterial.dispose()
      cloudLayer.texture.dispose()
      pointsGeometry.dispose()
      pointsMaterial.dispose()
      spriteTexture.dispose()
    }
  }
}
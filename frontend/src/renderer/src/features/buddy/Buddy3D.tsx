import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { Code } from './buddyRules'

// Every .glb placed under assets/models/buddy/ (separate from assets/models/plane.glb).
const buddyModels = import.meta.glob('../../assets/models/buddy/*.glb', {
  eager: true,
  query: '?url',
  import: 'default'
}) as Record<string, string>

interface Buddy3DProps {
  variant: 'default' | 'astronaut' | 'traveller'
  code: Code
  hop: number
  fallback: React.ReactNode
}

const CANVAS_SIZE = 124
const MODEL_TARGET_SIZE = 2.15

// Picks a variant-specific .glb if present (e.g. astronaut.glb), otherwise the first buddy .glb.
function resolveModelUrl(variant: Buddy3DProps['variant']): string | null {
  const entries = Object.entries(buddyModels)
  if (entries.length === 0) return null
  if (variant !== 'default') {
    const match = entries.find(([path]) => path.toLowerCase().includes(variant))
    if (match) return match[1]
  }
  return entries[0][1]
}

function disposeObject(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.geometry?.dispose()
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const mat of materials) {
      if (!mat) continue
      const stdMat = mat as THREE.MeshStandardMaterial
      stdMat.map?.dispose()
      stdMat.normalMap?.dispose()
      stdMat.roughnessMap?.dispose()
      stdMat.metalnessMap?.dispose()
      stdMat.emissiveMap?.dispose()
      mat.dispose()
    }
  })
}

function Buddy3D({ variant, code, hop, fallback }: Buddy3DProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const codeRef = useRef<Code>(code)
  const hopUntilRef = useRef(0)

  const modelUrl = resolveModelUrl(variant)
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null)
  const ready = modelUrl !== null && loadedUrl === modelUrl

  useEffect(() => {
    codeRef.current = code
  }, [code])

  useEffect(() => {
    if (hop > 0) {
      hopUntilRef.current = performance.now() + 550
    }
  }, [hop])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !modelUrl) return

    let disposed = false
    let rafId = 0
    let loadedRoot: THREE.Group | null = null
    let mixer: THREE.AnimationMixer | null = null

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'low-power'
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    renderer.setSize(CANVAS_SIZE, CANVAS_SIZE, false)
    renderer.setClearColor(0x000000, 0)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30)
    camera.position.set(0, 0.12, 4.4)
    camera.lookAt(0, 0, 0)

    // Soft studio 3-point lighting so the 3D character pops on dark and bright skies.
    const hemi = new THREE.HemisphereLight(0xf6faff, 0x263859, 1.65)
    const key = new THREE.DirectionalLight(0xffffff, 1.85)
    key.position.set(3, 5, 5)
    const rim = new THREE.DirectionalLight(0x8fd4ff, 1.0)
    rim.position.set(-4, 2, -3)
    scene.add(hemi, key, rim)

    const pivot = new THREE.Group()
    scene.add(pivot)

    const clock = new THREE.Clock()

    const tick = (now: number): void => {
      if (disposed) return
      rafId = requestAnimationFrame(tick)

      const dt = Math.min(clock.getDelta(), 0.05)
      mixer?.update(dt)

      const t = now * 0.001
      const currentCode = codeRef.current

      // Gentle idle bob + playful sway; subtle weather reactions.
      const bobSpeed = currentCode === 'clear' ? 2.7 : 2.0
      let bobY = Math.sin(t * bobSpeed) * 0.06
      let yaw = Math.sin(t * 1.25) * 0.22
      let tiltZ = Math.sin(t * 1.6) * 0.035

      if (currentCode === 'thunderstorm' || currentCode === 'snow') {
        yaw += Math.sin(t * 22) * 0.03
      } else if (currentCode === 'partly_cloudy' || currentCode === 'fog') {
        tiltZ = Math.sin(t * 1.1) * 0.07
      }

      // Happy hop + spin when clicked.
      const hopRemaining = hopUntilRef.current - now
      if (hopRemaining > 0) {
        const p = 1 - hopRemaining / 550
        bobY += Math.sin(p * Math.PI) * 0.34
        yaw += p * Math.PI * 2
      }

      pivot.position.y = bobY
      pivot.rotation.y = yaw
      pivot.rotation.z = tiltZ

      renderer.render(scene, camera)
    }

    const startLoop = (): void => {
      if (rafId === 0 && !disposed && !document.hidden) {
        clock.getDelta()
        rafId = requestAnimationFrame(tick)
      }
    }

    const stopLoop = (): void => {
      if (rafId !== 0) {
        cancelAnimationFrame(rafId)
        rafId = 0
      }
    }

    const onVisibility = (): void => {
      if (document.hidden) stopLoop()
      else startLoop()
    }
    document.addEventListener('visibilitychange', onVisibility)

    new GLTFLoader()
      .loadAsync(modelUrl)
      .then((gltf) => {
        if (disposed) {
          disposeObject(gltf.scene)
          return
        }

        const model = gltf.scene
        const box = new THREE.Box3().setFromObject(model)
        const size = box.getSize(new THREE.Vector3())
        const center = box.getCenter(new THREE.Vector3())
        const maxDim = Math.max(size.x, size.y, size.z, 1e-6)
        const scale = MODEL_TARGET_SIZE / maxDim

        const holder = new THREE.Group()
        model.position.sub(center)
        holder.add(model)
        holder.scale.setScalar(scale)

        loadedRoot = holder
        pivot.add(holder)

        if (gltf.animations.length > 0) {
          mixer = new THREE.AnimationMixer(model)
          mixer.clipAction(gltf.animations[0]).play()
        }

        setLoadedUrl(modelUrl)
        startLoop()
      })
      .catch((err) => {
        console.warn('Could not load buddy 3D model, keeping SVG fallback', err)
      })

    return () => {
      disposed = true
      stopLoop()
      document.removeEventListener('visibilitychange', onVisibility)
      if (loadedRoot) {
        pivot.remove(loadedRoot)
        disposeObject(loadedRoot)
        loadedRoot = null
      }
      mixer?.stopAllAction()
      mixer = null
      renderer.dispose()
    }
  }, [modelUrl])

  return (
    <span className="buddy-3d-wrap">
      {!ready && fallback}
      {modelUrl && (
        <canvas
          ref={canvasRef}
          width={CANVAS_SIZE}
          height={CANVAS_SIZE}
          className={ready ? 'buddy-3d-canvas ready' : 'buddy-3d-canvas'}
        />
      )}
    </span>
  )
}

export default Buddy3D

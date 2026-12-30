import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import Globe, { type GlobeInstance } from 'globe.gl'
import dayTexture from '../../assets/earth/blue-marble.jpg'
import bumpTexture from '../../assets/earth/topology.png'
import { WIN_KM, type DailyGuess } from '../../utils/dailyLandfall'
import { nearestCity, type WorldCity } from '../../utils/worldCities'
import type { DailyStatus } from '../../state/daily'

interface DailyGlobeProps {
  guesses: DailyGuess[]
  target: WorldCity
  status: DailyStatus
  visible?: boolean
  winKm?: number
  onPickCity: (city: WorldCity) => void
}

interface GlobePoint {
  lat: number
  lng: number
  color: string
  radius: number
  label: string
}

interface GlobeRing {
  lat: number
  lng: number
  color: string
  maxRadius: number
}

function guessColor(km: number, winKm: number): string {
  if (km <= winKm) return '#5eead4'
  if (km <= 1000) return '#ffd166'
  if (km <= 3500) return '#fb923c'
  return '#f87171'
}

function DailyGlobe({
  guesses,
  target,
  status,
  visible = true,
  winKm = WIN_KM,
  onPickCity
}: DailyGlobeProps): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)
  const globeRef = useRef<GlobeInstance | null>(null)
  const pickRef = useRef(onPickCity)
  const statusRef = useRef(status)
  const visibleRef = useRef(visible)
  const [globeCreated, setGlobeCreated] = useState(false)
  const [globeReady, setGlobeReady] = useState(false)

  useEffect(() => {
    pickRef.current = onPickCity
  }, [onPickCity])

  useEffect(() => {
    statusRef.current = status
  }, [status])

  useEffect(() => {
    visibleRef.current = visible
  }, [visible])

  // Defer WebGL initialization by one frame so switching to Daily paints the UI instantly.
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let disposed = false
    let observer: ResizeObserver | null = null
    let globe: GlobeInstance | null = null

    const rafId = window.requestAnimationFrame(() => {
      if (disposed) return

      const instance = new Globe(container, { animateIn: false })
        .globeImageUrl(dayTexture)
        .bumpImageUrl(bumpTexture)
        .backgroundColor('rgba(0,0,0,0)')
        .showAtmosphere(true)
        .atmosphereColor('#58b4ff')
        .atmosphereAltitude(0.15)
        .width(container.clientWidth)
        .height(container.clientHeight)
        .labelsData([])
        .particlesData([])
        .pointLat((d) => (d as GlobePoint).lat)
        .pointLng((d) => (d as GlobePoint).lng)
        .pointColor((d) => (d as GlobePoint).color)
        .pointRadius((d) => (d as GlobePoint).radius)
        .pointAltitude(0.015)
        .pointLabel((d) => (d as GlobePoint).label)
        .arcColor(() => ['#ffd166', '#5eead4'])
        .arcStroke(0.5)
        .arcDashLength(0.45)
        .arcDashGap(0.2)
        .arcDashAnimateTime(1400)
        .ringLat((d) => (d as GlobeRing).lat)
        .ringLng((d) => (d as GlobeRing).lng)
        .ringColor((d) => (t: number) => `${(d as GlobeRing).color}${Math.round((1 - t) * 140).toString(16).padStart(2, '0')}`)
        .ringMaxRadius((d) => (d as GlobeRing).maxRadius)
        .ringPropagationSpeed(1.4)
        .ringRepeatPeriod(1900)
        .onGlobeReady(() => {
          if (!disposed) setGlobeReady(true)
        })
        .onGlobeClick(({ lat, lng }) => {
          if (statusRef.current !== 'playing') return
          pickRef.current(nearestCity(lat, lng))
        })

      instance.renderer().setPixelRatio(Math.min(window.devicePixelRatio, 1.5))

      const mat = instance.globeMaterial() as THREE.MeshPhongMaterial
      mat.bumpScale = 2.4
      mat.specular = new THREE.Color('#244266')
      mat.shininess = 15

      const controls = instance.controls()
      controls.autoRotate = visibleRef.current && statusRef.current === 'playing'
      controls.autoRotateSpeed = 0.25
      instance.pointOfView({ lat: 18, lng: 12, altitude: 1.85 }, 0)

      if (!visibleRef.current) {
        instance.pauseAnimation()
      }

      globe = instance
      globeRef.current = instance
      setGlobeCreated(true)

      observer = new ResizeObserver(() => {
        if (!visibleRef.current) return
        const w = container.clientWidth
        const h = container.clientHeight
        if (w > 0 && h > 0) instance.width(w).height(h)
      })
      observer.observe(container)
    })

    return () => {
      disposed = true
      window.cancelAnimationFrame(rafId)
      observer?.disconnect()
      globe?._destructor()
      container.innerHTML = ''
      globeRef.current = null
    }
  }, [])

  // Pause rendering while viewing Special Cards Vault and resume instantaneously when returning.
  useEffect(() => {
    const globe = globeRef.current
    const container = containerRef.current
    if (!globe || !container) return

    if (visible) {
      const w = container.clientWidth
      const h = container.clientHeight
      if (w > 0 && h > 0) globe.width(w).height(h)
      globe.controls().autoRotate = status === 'playing' && guesses.length === 0
      globe.resumeAnimation()
    } else {
      globe.controls().autoRotate = false
      globe.pauseAnimation()
    }
  }, [globeCreated, visible, status, guesses.length])

  useEffect(() => {
    const globe = globeRef.current
    if (!globe || !globeCreated) return

    const points: GlobePoint[] = guesses.map((g, i) => ({
      lat: g.lat,
      lng: g.lon,
      color: guessColor(g.km, winKm),
      radius: 0.35,
      label: `<b>#${i + 1} ${g.name}</b><br/>${Math.round(g.km).toLocaleString()} km`
    }))

    const arcs: { startLat: number; startLng: number; endLat: number; endLng: number }[] = []

    const rings: GlobeRing[] = []
    const radiusDeg = Math.max(1.2, winKm / 111.32)

    if (status !== 'playing') {
      points.push({
        lat: target.lat,
        lng: target.lng,
        color: '#ffffff',
        radius: 0.55,
        label: `<b>🎯 ${target.name}</b>`
      })
      rings.push({ lat: target.lat, lng: target.lng, color: '#5eead4', maxRadius: radiusDeg })
      const last = guesses[guesses.length - 1]
      if (last && last.km > winKm) {
        arcs.push({ startLat: last.lat, startLng: last.lon, endLat: target.lat, endLng: target.lng })
      }
      globe.controls().autoRotate = false
      globe.pointOfView({ lat: target.lat, lng: target.lng, altitude: 1.45 }, 1100)
    } else if (guesses.length > 0) {
      const last = guesses[guesses.length - 1]
      rings.push({ lat: last.lat, lng: last.lon, color: '#7cc4ff', maxRadius: radiusDeg })
      globe.controls().autoRotate = false
      globe.pointOfView({ lat: last.lat, lng: last.lon, altitude: 1.65 }, 850)
    }

    globe.pointsData(points).arcsData(arcs).ringsData(rings)
  }, [globeCreated, guesses, target, status, winKm])

  return (
    <>
      <div ref={containerRef} className="daily-globe-canvas" />
      {!globeReady && (
        <div className="daily-globe-loading" aria-live="polite">
          <div className="daily-globe-orb" aria-hidden="true" />
          <span>Spinning up globe&hellip;</span>
        </div>
      )}
    </>
  )
}

export default DailyGlobe

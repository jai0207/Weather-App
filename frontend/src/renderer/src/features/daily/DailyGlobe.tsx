import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import Globe, { type GlobeInstance } from 'globe.gl'
import dayTexture from '../../assets/earth/blue-marble.jpg'
import bumpTexture from '../../assets/earth/topology.png'
import skyTexture from '../../assets/earth/night-sky.png'
import { WIN_KM, type DailyGuess } from '../../utils/dailyLandfall'
import { nearestCity, type WorldCity } from '../../utils/worldCities'
import type { DailyStatus } from '../../state/daily'

interface DailyGlobeProps {
  guesses: DailyGuess[]
  target: WorldCity
  status: DailyStatus
  onPickCity: (city: WorldCity) => void
}

interface GlobePoint {
  lat: number
  lng: number
  color: string
  radius: number
  label: string
}

function guessColor(km: number): string {
  if (km <= WIN_KM) return '#5eead4'
  if (km <= 1000) return '#ffd166'
  if (km <= 3500) return '#fb923c'
  return '#f87171'
}

function DailyGlobe({ guesses, target, status, onPickCity }: DailyGlobeProps): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)
  const globeRef = useRef<GlobeInstance | null>(null)
  const pickRef = useRef(onPickCity)
  const statusRef = useRef(status)

  useEffect(() => {
    pickRef.current = onPickCity
  }, [onPickCity])

  useEffect(() => {
    statusRef.current = status
  }, [status])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const globe = new Globe(container)
      .globeImageUrl(dayTexture)
      .bumpImageUrl(bumpTexture)
      .backgroundImageUrl(skyTexture)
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
      .onGlobeClick(({ lat, lng }) => {
        if (statusRef.current !== 'playing') return
        pickRef.current(nearestCity(lat, lng))
      })

    globe.renderer().setPixelRatio(Math.min(window.devicePixelRatio, 1.5))

    const mat = globe.globeMaterial() as THREE.MeshPhongMaterial
    mat.bumpScale = 2.4
    mat.specular = new THREE.Color('#244266')
    mat.shininess = 15

    const controls = globe.controls()
    controls.autoRotate = statusRef.current === 'playing'
    controls.autoRotateSpeed = 0.25
    globe.pointOfView({ lat: 18, lng: 12, altitude: 1.85 }, 0)

    globeRef.current = globe

    const observer = new ResizeObserver(() => {
      globe.width(container.clientWidth).height(container.clientHeight)
    })
    observer.observe(container)

    return () => {
      observer.disconnect()
      globe._destructor()
      container.innerHTML = ''
      globeRef.current = null
    }
  }, [])

  useEffect(() => {
    const globe = globeRef.current
    if (!globe) return

    const points: GlobePoint[] = guesses.map((g, i) => ({
      lat: g.lat,
      lng: g.lon,
      color: guessColor(g.km),
      radius: 0.35,
      label: `<b>#${i + 1} ${g.name}</b><br/>${Math.round(g.km).toLocaleString()} km`
    }))

    const arcs: { startLat: number; startLng: number; endLat: number; endLng: number }[] = []

    if (status !== 'playing') {
      points.push({
        lat: target.lat,
        lng: target.lng,
        color: '#ffffff',
        radius: 0.55,
        label: `<b>🎯 ${target.name}</b>`
      })
      const last = guesses[guesses.length - 1]
      if (last && last.km > WIN_KM) {
        arcs.push({ startLat: last.lat, startLng: last.lon, endLat: target.lat, endLng: target.lng })
      }
      globe.controls().autoRotate = false
      globe.pointOfView({ lat: target.lat, lng: target.lng, altitude: 1.45 }, 1100)
    } else if (guesses.length > 0) {
      const last = guesses[guesses.length - 1]
      globe.controls().autoRotate = false
      globe.pointOfView({ lat: last.lat, lng: last.lon, altitude: 1.65 }, 850)
    }

    globe.pointsData(points).arcsData(arcs)
  }, [guesses, target, status])

  return <div ref={containerRef} className="daily-globe-canvas" />
}

export default DailyGlobe

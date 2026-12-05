import { useEffect, useRef, useState } from 'react'         // React hooks
import Globe, { type GlobeInstance } from 'globe.gl'       // the 3D globe library + its type
import { useLocations } from '../../state/locations'       // saved cities + active city
import type { CityRef } from '../../api/weatherApi'        // shape of one saved city {id, name, lat, lon}
import dayTexture from '../../assets/earth/blue-marble.jpg' // satellite photo of Earth
import bumpTexture from '../../assets/earth/topology.png'   // height map: makes mountains look raised
import skyTexture from '../../assets/earth/night-sky.png'   // star field behind the globe

// Camera altitude below this number counts as "zoomed in" (1 = about one globe radius away).
const NEAR_ALTITUDE = 0.9

function EarthGlobe(): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)        // the <div> that holds the 3D canvas
  const globeRef = useRef<GlobeInstance | null>(null)      // the globe object, shared between effects

  // Only two values, so React redraws only when the user crosses the threshold.
  const [zoomLevel, setZoomLevel] = useState<'far' | 'near'>('far')

  const { savedCities, activeCityId, setActiveCity } = useLocations() // cities + selection

  // EFFECT 1: runs once. Creates the globe and sets its look.
  useEffect(() => {
    const container = containerRef.current
    if (!container) return // nothing to draw into yet

    const globe = new Globe(container)
      .globeImageUrl(dayTexture)        // satellite photo on the sphere
      .bumpImageUrl(bumpTexture)        // terrain relief
      .backgroundImageUrl(skyTexture)   // stars
      .showAtmosphere(true)             // blue glow around the edge
      .atmosphereColor('#6fb1ff')       // glow color
      .atmosphereAltitude(0.18)         // glow thickness
      .width(container.clientWidth)     // match the container size
      .height(container.clientHeight)

    globeRef.current = globe            // remember it for the other effect

    const controls = globe.controls()   // mouse drag / zoom controls
    controls.autoRotate = true          // slow spin until a city is chosen
    controls.autoRotateSpeed = 0.4

    // Every time the camera moves, check if we crossed the near/far threshold.
    // setZoomLevel with the same value does nothing, so this is cheap.
    const onCameraChange = (): void => {
      const altitude = globe.pointOfView().altitude
      setZoomLevel(altitude < NEAR_ALTITUDE ? 'near' : 'far')
    }
    controls.addEventListener('change', onCameraChange)

    // Keep the canvas sized correctly when the window is resized.
    const observer = new ResizeObserver(() => {
      globe.width(container.clientWidth).height(container.clientHeight)
    })
    observer.observe(container)

    // Cleanup: runs when the component is removed, so we don't leak GPU memory.
    return () => {
      controls.removeEventListener('change', onCameraChange)
      observer.disconnect()
      globe._destructor()
      container.innerHTML = ''
      globeRef.current = null
    }
  }, []) // empty list = create the globe only once

  // EFFECT 2: draws pins, labels and the ring. Re-runs when cities, selection or zoom change.
  useEffect(() => {
    const globe = globeRef.current
    if (!globe) return // the globe isn't ready yet

    const near = zoomLevel === 'near'                                  // are we zoomed in?
    const isActive = (d: object): boolean => (d as CityRef).id === activeCityId

    globe
      // Pins: small dots, one per saved city.
      .pointsData(savedCities)
      .pointLat((d) => (d as CityRef).lat)                             // where the dot stands
      .pointLng((d) => (d as CityRef).lon)
      .pointAltitude(0.01)                                             // almost flat on the surface
      .pointRadius((d) => (isActive(d) ? 0.22 : 0.14))                 // the active city is a bit bigger
      .pointColor((d) => (isActive(d) ? '#ffffff' : '#ffd36b'))        // active = white, others = gold
      .pointLabel((d) => `<b>${(d as CityRef).name}</b>`)              // hover tooltip with the name
      // Labels: far = active city only, near = all cities.
      .labelsData(near ? savedCities : savedCities.filter(isActive))
      .labelLat((d) => (d as CityRef).lat)
      .labelLng((d) => (d as CityRef).lon)
      .labelText((d) => (d as CityRef).name)
      .labelSize(near ? 0.28 : 0.5)                                    // small text
      .labelDotRadius(0)                                               // the pin already marks the spot
      .labelResolution(3)                                              // sharper text
      .labelColor((d) => (isActive(d) ? '#ffffff' : '#ffe9b0'))
      .labelAltitude(0.012)                                            // sit just above the surface
      // Ripple around the active city only.
      .ringsData(savedCities.filter(isActive))
      .ringLat((d) => (d as CityRef).lat)
      .ringLng((d) => (d as CityRef).lon)
      .ringColor(() => '#ffffff')
      .ringMaxRadius(1.2)                                              // small ripple
      .ringPropagationSpeed(1.2)
      .ringRepeatPeriod(1600)
      // Clicking a dot or a label selects that city.
      .onPointClick((d) => setActiveCity((d as CityRef).id))
      .onLabelClick((d) => setActiveCity((d as CityRef).id))
  }, [savedCities, activeCityId, setActiveCity, zoomLevel])           // re-run when any of these change

  // EFFECT 3: flies the camera when the active city changes (not when only the zoom changes).
  useEffect(() => {
    const globe = globeRef.current
    const active = savedCities.find((c) => c.id === activeCityId)
    if (!globe || !active) return

    globe.controls().autoRotate = false                                // stop spinning once a city is chosen
    globe.pointOfView({ lat: active.lat, lng: active.lon, altitude: 0.7 }, 1200) // closer than before, 1.2 s move
  }, [activeCityId]) // only when the selection changes. savedCities is read but not a trigger, on purpose

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
}

export default EarthGlobe // lets App.tsx import it
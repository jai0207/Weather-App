
import { useEffect, useRef, useState } from 'react'         // React hooks
import Globe, { type GlobeInstance } from 'globe.gl'       // the 3D globe library + its type
import { useLocations } from '../../state/locations'       // saved cities + active city + preview + actions
import type { CityRef } from '../../api/weatherApi'        // shape of one saved city {id, name, lat, lon}
import citiesRaw from '../../assets/cities.json'           // the ~34,000 world cities
import dayTexture from '../../assets/earth/blue-marble.jpg' // satellite photo of Earth
import bumpTexture from '../../assets/earth/topology.png'   // height map: makes mountains look raised
import skyTexture from '../../assets/earth/night-sky.png'   // star field behind the globe

// ---------- world city data (built once, when the file loads) ----------

type CityRecord = [string, string, number, number, number]  // [name, country, lat, lng, population]

interface WorldCity {
  name: string
  country: string
  lat: number
  lng: number
  population: number
}

// Turn the compact arrays into readable objects. This runs once, not on every redraw.
const worldCities: WorldCity[] = (citiesRaw as unknown as CityRecord[]).map(
  ([name, country, lat, lng, population]) => ({ name, country, lat, lng, population })
)

// Picks cities for labels so that no two labels are closer than "minDegrees" (stops piles of overlapping names).
function pickSpread(cities: WorldCity[], minDegrees: number): WorldCity[] {
  const chosen: WorldCity[] = []                           // the cities we keep
  for (const c of cities) {                                // cities are already sorted, biggest first
    const tooClose = chosen.some((k) => {                  // is any kept city right next to this one?
      const dLat = k.lat - c.lat                           // difference in latitude
      let dLng = Math.abs(k.lng - c.lng)                   // difference in longitude
      if (dLng > 180) dLng = 360 - dLng                    // take the short way around the globe
      return dLat * dLat + dLng * dLng < minDegrees * minDegrees // closer than the limit?
    })
    if (!tooClose) chosen.push(c)                          // keep it only if it has room
  }
  return chosen
}

// Cities that get a NAME LABEL when zoomed in: 1 million+ people, never closer than 1.2 degrees to a bigger one.
const bigCities = pickSpread(worldCities.filter((c) => c.population >= 1_000_000), 1.2)

// Cities that get a DOT when zoomed out: 500,000+ people.
const mediumCities = worldCities.filter((c) => c.population >= 500_000)

// Cities that get a DOT when zoomed in: 100,000+ people (far fewer than all 34,000, so it stays smooth).
const denseCities = worldCities.filter((c) => c.population >= 100_000)

// Finds the city closest to a point. Uses ALL cities, so every town stays clickable.
function nearestCity(lat: number, lng: number): WorldCity {
  let best = worldCities[0]                                 // best match so far
  let bestDist = Infinity                                   // its distance (starts "infinitely far")
  const cosLat = Math.cos((lat * Math.PI) / 180)            // longitude lines get closer near the poles
  for (const city of worldCities) {
    const dLat = city.lat - lat                             // difference in latitude
    let dLng = Math.abs(city.lng - lng)                     // difference in longitude
    if (dLng > 180) dLng = 360 - dLng                       // take the short way around the globe
    const dist = dLat * dLat + (dLng * cosLat) ** 2         // squared distance is enough for comparing
    if (dist < bestDist) {
      bestDist = dist
      best = city
    }
  }
  return best
}

// One label on the globe: used for saved cities, big cities and the clicked city.
interface LabelItem {
  id?: string      // only saved cities have an id
  name: string
  lat: number
  lng: number
  color: string
  size: number
}

// Camera altitude below this number counts as "zoomed in".
const NEAR_ALTITUDE = 0.45

function EarthGlobe(): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)         // the <div> that holds the 3D canvas
  const globeRef = useRef<GlobeInstance | null>(null)       // the globe object, shared between effects

  const [zoomLevel, setZoomLevel] = useState<'far' | 'near'>('far') // changes only when the threshold is crossed
  const [picked, setPicked] = useState<WorldCity | null>(null)      // the city the user clicked (drives the Save chip)

  // Saved cities, which one is active, and the actions that change them.
  const { savedCities, activeCityId, setActiveCity, addCity, setPreviewCity } = useLocations()

  // EFFECT 1: runs once. Creates the globe, the dots layer and the click handler.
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
      // Dots for cities, drawn as one single object so it stays smooth.
      .particlesData([mediumCities])    // start zoomed out: the bigger cities only
      .particleLat('lat')               // which property holds the latitude
      .particleLng('lng')               // which property holds the longitude
      .particleAltitude(0.002)          // just above the surface
      .particlesSize(0.2)               // small dots
      .particlesColor(() => '#a9c8ee')  // soft blue-grey, less glaring
      // Clicking the globe: find the nearest city, show its chip, and preview its weather.
      .onGlobeClick(({ lat, lng }) => {
        const city = nearestCity(lat, lng)   // the closest city to the click
        setPicked(city)                      // local: shows the Save chip
        setPreviewCity({ name: city.name, country: city.country, lat: city.lat, lon: city.lng }) // global: the weather follows it
      })
      // Let clicks pass through the dots and the plain name labels, so they reach the globe underneath.
      .pointerEventsFilter((obj, data) => {
        const type = (obj as unknown as { __globeObjType?: string }).__globeObjType // what kind of layer this is
        if (type === 'particles') return false                                      // the city dots: ignore
        if (type === 'label') return Boolean((data as LabelItem | undefined)?.id)   // only saved-city labels stay clickable
        return true                                                                 // the globe and the saved pins stay clickable
      })

    // Cap the render resolution: very sharp screens would otherwise draw 4x the pixels for little gain.
    globe.renderer().setPixelRatio(Math.min(window.devicePixelRatio, 1.5))

    globeRef.current = globe            // remember it for the other effects

    const controls = globe.controls()   // mouse drag / zoom controls
    controls.autoRotate = true          // slow spin until a city is chosen
    controls.autoRotateSpeed = 0.4

    // Every time the camera moves, check whether we crossed the near/far threshold.
    const onCameraChange = (): void => {
      setZoomLevel(globe.pointOfView().altitude < NEAR_ALTITUDE ? 'near' : 'far')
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
  }, [setPreviewCity]) // the store action never changes, so this still runs only once

  // EFFECT 2: dots, saved-city pins, labels and ripples. Re-runs when cities, selection, zoom or the clicked city change.
  useEffect(() => {
    const globe = globeRef.current
    if (!globe) return // the globe isn't ready yet

    const near = zoomLevel === 'near'                                   // are we zoomed in?
    const isActive = (d: object): boolean => (d as CityRef).id === activeCityId

    // Build the list of labels to show.
    const labels: LabelItem[] = []
    const savedNames = new Set(savedCities.map((c) => c.name))          // avoid a second label on a saved city
    if (near) {
      for (const c of bigCities) {                                      // big, well-spread cities get a name when zoomed in
        if (!savedNames.has(c.name)) {
          labels.push({ name: c.name, lat: c.lat, lng: c.lng, color: '#cfe3ff', size: 0.18 })
        }
      }
    }
    for (const c of savedCities) {                                      // saved cities: always the active one, all when near
      if (near || c.id === activeCityId) {
        labels.push({
          id: c.id, name: c.name, lat: c.lat, lng: c.lon,
          color: c.id === activeCityId ? '#ffffff' : '#ffe9b0',
          size: near ? 0.2 : 0.4
        })
      }
    }
    if (picked) {                                                       // the clicked city always gets a bright label
      labels.push({ name: picked.name, lat: picked.lat, lng: picked.lng, color: '#7fe3ff', size: 0.5 })
    }

    // Ripples: the active saved city and the clicked city.
    const rings = [
      ...savedCities.filter((c) => c.id === activeCityId).map((c) => ({ lat: c.lat, lng: c.lon })),
      ...(picked ? [{ lat: picked.lat, lng: picked.lng }] : [])
    ]

    globe
      .particlesData([near ? denseCities : mediumCities])               // zoomed in = 100k+ cities, zoomed out = 500k+
      // Pins for saved cities only (a handful, so each can be clicked).
      .pointsData(savedCities)
      .pointLat((d) => (d as CityRef).lat)
      .pointLng((d) => (d as CityRef).lon)
      .pointAltitude(0.01)
      .pointRadius((d) => (isActive(d) ? 0.12 : 0.08))                  // small pins; the active one is a bit bigger
      .pointColor((d) => (isActive(d) ? '#ffffff' : '#ffd36b'))         // active = white, others = gold
      .pointLabel((d) => `<b>${(d as CityRef).name}</b>`)               // hover tooltip
      // Labels.
      .labelsData(labels)
      .labelLat((d) => (d as LabelItem).lat)
      .labelLng((d) => (d as LabelItem).lng)
      .labelText((d) => (d as LabelItem).name)
      .labelSize((d) => (d as LabelItem).size)
      .labelColor((d) => (d as LabelItem).color)
      .labelDotRadius(0)                                                // the pin or dot already marks the spot
      .labelResolution(2)                                               // lighter text rendering (was 3)
      .labelAltitude(0.012)                                             // sit just above the surface
      // Ripples.
      .ringsData(rings)
      .ringLat((d) => (d as { lat: number }).lat)
      .ringLng((d) => (d as { lng: number }).lng)
      .ringColor(() => '#ffffff')
      .ringMaxRadius(1.2)
      .ringPropagationSpeed(1.2)
      .ringRepeatPeriod(1600)
      // Clicking a saved pin or label selects it and clears the clicked-city highlight.
      // setActiveCity also clears the weather preview in the store.
      .onPointClick((d) => {
        setPicked(null)
        setActiveCity((d as CityRef).id)
      })
      .onLabelClick((d) => {
        const item = d as LabelItem
        if (item.id) {
          setPicked(null)
          setActiveCity(item.id)
        }
      })
  }, [savedCities, activeCityId, setActiveCity, zoomLevel, picked])     // re-run when any of these change

  // EFFECT 3: fly to the active saved city when it changes.
  useEffect(() => {
    const globe = globeRef.current
    const active = savedCities.find((c) => c.id === activeCityId)
    if (!globe || !active) return
    globe.controls().autoRotate = false                                 // stop spinning once a city is chosen
    globe.pointOfView({ lat: active.lat, lng: active.lon, altitude: 0.7 }, 1200) // 1.2 s smooth move
  }, [activeCityId]) // only when the selection changes. savedCities is read but is not a trigger, on purpose

  // EFFECT 4: fly to the clicked city.
  useEffect(() => {
    const globe = globeRef.current
    if (!globe || !picked) return
    globe.controls().autoRotate = false
    globe.pointOfView({ lat: picked.lat, lng: picked.lng, altitude: 0.5 }, 1000)
  }, [picked])

  // If the clicked city is already saved (same name), remember that saved city.
  const savedMatch = picked
    ? savedCities.find((c) => c.name.toLowerCase() === picked.name.toLowerCase())
    : undefined

  // Runs when the user presses Save (or Open) on the chip.
  const handleSave = (): void => {
    if (!picked) return                                   // nothing is picked, so nothing to do
    if (savedMatch) {
      setActiveCity(savedMatch.id)                        // already saved: just select it
    } else {
      // Build a unique id from the city's name, country and position.
      const id = `${picked.name}-${picked.country}-${picked.lat}-${picked.lng}`
        .toLowerCase()
        .replace(/\s+/g, '-')                             // spaces become dashes
      addCity({ id, name: picked.name, country: picked.country, lat: picked.lat, lon: picked.lng }) // the store calls longitude "lon"
      setActiveCity(id)                                   // and make it the active city
    }
    setPicked(null)                                       // close the chip
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      {/* The chip at the bottom: shows the clicked city with Save / Open and a close button. */}
      {picked && (
        <div
          style={{
            position: 'absolute', bottom: 24, left: '50%', transform: 'translateX(-50%)', zIndex: 10,
            display: 'flex', alignItems: 'center', gap: 12,           // text and buttons in one row
            padding: '8px 10px 8px 16px', borderRadius: 999, fontSize: 14, color: '#fff',
            background: 'rgba(10, 20, 40, 0.75)',                     // more solid instead of a heavy blur
            border: '1px solid rgba(255, 255, 255, 0.18)'
          }}
        >
          <span>
            {picked.name}, {picked.country} · {picked.population.toLocaleString('en-US')} people
          </span>
          <button
            onClick={handleSave}
            style={{
              padding: '6px 14px', borderRadius: 999, border: 'none', cursor: 'pointer',
              background: '#ffffff', color: '#0a1428', fontWeight: 600, fontSize: 13
            }}
          >
            {savedMatch ? 'Open' : 'Save'}
          </button>
          <button
            onClick={() => {
              setPicked(null)        // close the chip
              setPreviewCity(null)   // and go back to the saved city's weather
            }}
            aria-label="Close"
            style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', fontSize: 18, padding: '0 6px' }}
          >
            ×
          </button>
        </div>
      )}
    </div>
  )
}

export default EarthGlobe // lets GlobeScreen import it
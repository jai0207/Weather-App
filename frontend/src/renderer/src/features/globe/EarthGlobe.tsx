import { useEffect, useMemo, useRef, useState } from 'react' // React hooks
import * as THREE from 'three'
import Globe, { type GlobeInstance } from 'globe.gl'       // the 3D globe library + its type
import { useAmbient } from '../../state/ambient'           // is ambient mode open? is the tour running?
import { useFlight } from '../../state/flight'             // NEW: the plane flight to play
import { useLocations } from '../../state/locations'       // saved cities + active city + preview + actions
import type { CityRef } from '../../api/weatherApi'        // shape of one saved city {id, name, lat, lon}
import type { ConditionCode } from '../../api/types'       // clear, rain, snow, ...
import citiesRaw from '../../assets/cities.json'           // the ~34,000 world cities
import dayTexture from '../../assets/earth/blue-marble.jpg' // satellite photo of Earth
import bumpTexture from '../../assets/earth/topology.png'   // height map: makes mountains look raised
import skyTexture from '../../assets/earth/night-sky.png'   // star field behind the globe
import AmbientCaption from './AmbientCaption'               // the calm text about a clicked place
import PlaceCard from './PlaceCard'                         // the card with photo, description and text
import { createGlobeWeatherEffects, type WeatherEffects } from './globeWeatherEffects' // clouds + weather particles
import { createDayNight, type DayNight } from './globeDayNight' // the night shadow
import { createGlobeFlight, type GlobeFlight } from './globeFlight' // NEW: the plane and its route

// ---------- world city data (built once, when the file loads) ----------

type CityRecord = [string, string, number, number, number, string?] // [name, country, lat, lng, population, state]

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

// The world cities the auto-tour may visit (5 million+ people, so every stop is a well-known place).
const tourCities = worldCities.filter((c) => c.population >= 5_000_000)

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

// One label on the globe: used for the active saved city, big cities and the previewed city.
interface LabelItem {
  id?: string      // only saved cities have an id
  name: string
  lat: number
  lng: number
  color: string
  size: number
}

// A spot where the one-time ripple plays.
interface Pulse {
  lat: number
  lng: number
}

// Camera altitude below this number counts as "zoomed in".
const NEAR_ALTITUDE = 0.65

// How long the ripple plays after a city is chosen (milliseconds), then it stops completely.
const PULSE_MS = 2400

// How long the tour stays at one place before gliding to the next (the caption lasts 12 s).
const TOUR_MS = 12_000

// What GlobeScreen hands to the globe.
interface EarthGlobeProps {
  weatherCode: ConditionCode // the weather of the shown city; decides rain, snow or mist over it
  showEffects?: boolean      // false hides clouds + particles
  showClouds?: boolean       // false hides just the drifting cloud sphere
}

function EarthGlobe({ weatherCode, showEffects = true, showClouds = true }: EarthGlobeProps): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)         // the <div> that holds the 3D canvas
  const globeRef = useRef<GlobeInstance | null>(null)       // the globe object, shared between effects
  const effectsRef = useRef<WeatherEffects | null>(null)    // the clouds + weather particles
  const dayNightRef = useRef<DayNight | null>(null)         // the night shadow
  const flightRef = useRef<GlobeFlight | null>(null)       // NEW: the plane and its route
  const mountedAtRef = useRef(Date.now())                   // NEW: when this screen opened

  const ambient = useAmbient((state) => state.on)           // true while ambient mode is open
  const touring = useAmbient((state) => state.touring)      // true while the auto-tour runs
  const flightPending = useFlight((state) => state.pending) // NEW: true when a flight should be played
  const ambientRef = useRef(false)                          // the same value, readable inside the click handler
  const wasAmbientRef = useRef(false)                       // lets us fly back only when ambient mode CLOSES
  const placeRef = useRef<{ lat: number; lng: number } | null>(null) // the shown city, to fly back to
  const [ambientPick, setAmbientPick] = useState<WorldCity | null>(null) // the place clicked in ambient mode

  const [zoomLevel, setZoomLevel] = useState<'far' | 'near'>('far') // changes only when the threshold is crossed
  const [pulse, setPulse] = useState<Pulse | null>(null)            // where the short ripple plays, or null for none

  // Saved cities, the active one, the previewed one, and the actions that change them.
  const { savedCities, activeCityId, previewCity, setActiveCity, addCity, setPreviewCity } = useLocations()

  // The previewed city as a full record with population (for the card). Recomputed only when the preview changes.
  const picked: WorldCity | null = useMemo(() => {
    if (!previewCity) return null                           // nothing previewed, so no card
    const found = worldCities.find((c) => c.lat === previewCity.lat && c.lng === previewCity.lon)
    return (
      found ?? {                                            // fallback if the exact record isn't found
        name: previewCity.name,
        country: previewCity.country ?? '',
        lat: previewCity.lat,
        lng: previewCity.lon,
        population: 0
      }
    )
  }, [previewCity])

  // Keep the ref in step with the store value.
  useEffect(() => {
    ambientRef.current = ambient
  }, [ambient])

  // EFFECT 1: runs once. Creates the globe and all settings that never change.
  useEffect(() => {
    const container = containerRef.current
    if (!container) return // nothing to draw into yet

    const globe = new Globe(container)
      .globeImageUrl(dayTexture)        // satellite photo on the sphere
      .bumpImageUrl(bumpTexture)        // terrain relief
      .backgroundImageUrl(skyTexture)   // stars
      .showAtmosphere(true)             // crisp atmospheric limb glow
      .atmosphereColor('#58b4ff')       // rich sky-blue horizon halo
      .atmosphereAltitude(0.15)         // clean, tight atmosphere rim
      .width(container.clientWidth)     // match the container size
      .height(container.clientHeight)
      // Dots for cities, drawn as one single object so it stays smooth.
      .particlesData([mediumCities])    // start zoomed out: the bigger cities only
      .particleLat('lat')               // which property holds the latitude
      .particleLng('lng')               // which property holds the longitude
      .particleAltitude(0.002)          // just above the surface
      .particlesSize(0.2)               // small dots
      .particlesColor(() => '#a9c8ee')  // soft blue-grey, less glaring
      // Ripple settings (the data is set by the pulse effect below).
      .ringLat((d) => (d as Pulse).lat)
      .ringLng((d) => (d as Pulse).lng)
      .ringColor(() => '#ffffff')
      .ringMaxRadius(1.2)
      .ringPropagationSpeed(1.2)
      .ringRepeatPeriod(1000)
      // Clicking the globe: preview the nearest city. The card, label and weather all follow the store.
      .onGlobeClick(({ lat, lng }) => {
        const city = nearestCity(lat, lng)   // the closest city to the click
        if (ambientRef.current) {            // in ambient mode we only show a calm caption
          useAmbient.getState().setTouring(false) // a click of your own stops the tour
          setAmbientPick(city)               // remember the place for the caption and its label
          globeRef.current?.pointOfView({ lat: city.lat, lng: city.lng }, 1200) // glide there, keep the zoom
          setPulse({ lat: city.lat, lng: city.lng }) // one ripple
          return                             // no weather loading, no card
        }
        setPreviewCity({ name: city.name, country: city.country, lat: city.lat, lon: city.lng })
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

    // Refine globe shading: crisp mountain relief and gentle ocean specular sheen.
    const mat = globe.globeMaterial() as THREE.MeshPhongMaterial
    mat.bumpScale = 2.6
    mat.specular = new THREE.Color('#244266')
    mat.shininess = 16

    globeRef.current = globe            // remember it for the other effects
    effectsRef.current = createGlobeWeatherEffects(globe) // add the drifting clouds and the weather patch
    dayNightRef.current = createDayNight(globe)           // add the night shadow (hidden until ambient mode)
    flightRef.current = createGlobeFlight(globe)          // NEW: add the flight (nothing is drawn until a flight plays)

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
      flightRef.current?.dispose()      // NEW: remove the plane and its route
      flightRef.current = null
      effectsRef.current?.dispose()     // remove the clouds and particles first
      effectsRef.current = null
      dayNightRef.current?.dispose()    // remove the night shadow
      dayNightRef.current = null
      globe._destructor()
      container.innerHTML = ''
      globeRef.current = null
    }
  }, [setPreviewCity]) // the store action never changes, so this still runs only once

  // Tell the effects which weather to show (it changes with the city and with the picked forecast day).
  useEffect(() => {
    effectsRef.current?.setWeather(weatherCode)
  }, [weatherCode])

  // Where the weather patch sits: the previewed city if there is one, otherwise the active saved city.
  const activeSaved = savedCities.find((c) => c.id === activeCityId)
  const patchLat = previewCity ? previewCity.lat : activeSaved?.lat
  const patchLng = previewCity ? previewCity.lon : activeSaved?.lon
  useEffect(() => {
    const hasPlace = patchLat !== undefined && patchLng !== undefined
    effectsRef.current?.setPlace(hasPlace ? { lat: patchLat, lng: patchLng } : null)
    placeRef.current = hasPlace ? { lat: patchLat, lng: patchLng } : null // remembered for flying back
  }, [patchLat, patchLng])

  // Show or hide the clouds and particles. Ambient mode hides them too.
  useEffect(() => {
    effectsRef.current?.setEnabled(showEffects && !ambient)
  }, [showEffects, ambient])

  useEffect(() => {
    effectsRef.current?.setCloudsVisible(showClouds)
  }, [showClouds])

  // The night shadow is shown only in ambient mode.
  useEffect(() => {
    dayNightRef.current?.setEnabled(ambient)
  }, [ambient])

  // The auto-tour. While it runs, the globe glides to a new place every TOUR_MS.
  useEffect(() => {
    if (!ambient || !touring) return undefined               // only while ambient mode is open and the tour is on
    let lastKey = ''                                         // the previous stop, so we never repeat it twice in a row

    const visitNext = (): void => {
      const globe = globeRef.current
      if (!globe) return                                     // the globe is not ready
      // The pool: your saved cities (read fresh each time) plus the big world cities.
      const saved: WorldCity[] = useLocations.getState().savedCities.map((c) => ({
        name: c.name, country: c.country ?? '', lat: c.lat, lng: c.lon, population: 0
      }))
      const pool = [...saved, ...tourCities]
      let city = pool[Math.floor(Math.random() * pool.length)] // a random stop
      for (let i = 0; i < 5 && `${city.lat},${city.lng}` === lastKey; i++) {
        city = pool[Math.floor(Math.random() * pool.length)]   // not the same as last time
      }
      lastKey = `${city.lat},${city.lng}`
      setAmbientPick(city)                                   // the caption and the label
      globe.pointOfView({ lat: city.lat, lng: city.lng }, 2500) // a slow 2.5 s glide, zoom unchanged
      setPulse({ lat: city.lat, lng: city.lng })             // one ripple
    }

    visitNext()                                              // first stop right away
    const id = setInterval(visitNext, TOUR_MS)               // then one stop every TOUR_MS
    return () => clearInterval(id)                           // stop when the tour ends
  }, [ambient, touring])

  // Entering or leaving ambient mode.
  useEffect(() => {
    const globe = globeRef.current
    if (!globe) return
    const controls = globe.controls()
    if (ambient) {
      controls.autoRotate = true                                   // always keep turning
      controls.autoRotateSpeed = 0.3                               // slowly and calmly
      globe.pointOfView({ altitude: 2.2 }, 1500)                   // pull back to see the whole Earth
    } else {
      setAmbientPick(null)                                         // forget the clicked place
      controls.autoRotateSpeed = 0.4                               // the normal speed
      if (wasAmbientRef.current) {                                 // only when ambient mode has just closed
        controls.autoRotate = false                                // a city is shown, so stop spinning
        const place = placeRef.current
        if (place) globe.pointOfView({ lat: place.lat, lng: place.lng, altitude: 1.38 }, 1200) // fly back to planetary framing
      }
    }
    wasAmbientRef.current = ambient
  }, [ambient])

  // EFFECT 2: the saved-city pins. Small, flat, no labels, no animation. None in ambient mode.
  useEffect(() => {
    const globe = globeRef.current
    if (!globe) return // the globe isn't ready yet

    const isActive = (d: object): boolean => (d as CityRef).id === activeCityId

    globe
      .pointsData(ambient ? [] : savedCities)                           // one small pin per saved city (none in ambient)
      .pointLat((d) => (d as CityRef).lat)
      .pointLng((d) => (d as CityRef).lon)
      .pointAltitude(0.002)                                             // almost flat on the surface, so no tall tubes
      .pointRadius((d) => (isActive(d) ? 0.07 : 0.05))                  // the active pin is a bit bigger
      .pointColor((d) => (isActive(d) ? '#ffffff' : '#ffd36b'))         // active = white, others = gold
      .pointLabel((d) => `<b>${(d as CityRef).name}</b>`)               // name appears only on hover
      .onPointClick((d) => setActiveCity((d as CityRef).id))            // clicking a pin selects it (and clears the preview)
  }, [savedCities, activeCityId, setActiveCity, ambient])

  // EFFECT 3: the city dots and the few name labels. In ambient mode only the clicked place has a label.
  useEffect(() => {
    const globe = globeRef.current
    if (!globe) return // the globe isn't ready yet

    const near = zoomLevel === 'near'                                   // are we zoomed in?
    const active = savedCities.find((c) => c.id === activeCityId)       // the active saved city, if any

    const labels: LabelItem[] = []
    if (ambient) {
      if (ambientPick) {                                                // a soft white name on the clicked place
        labels.push({ name: ambientPick.name, lat: ambientPick.lat, lng: ambientPick.lng, color: '#ffffff', size: 0.5 })
      }
    } else {
      if (near) {
        const savedNames = new Set(savedCities.map((c) => c.name.toLowerCase())) // names that already have a pin
        for (const c of bigCities) {                                    // big, well-spread cities get a name when zoomed in
          if (savedNames.has(c.name.toLowerCase())) continue            // a saved city already has its pin, so no label on top of it
          labels.push({ name: c.name, lat: c.lat, lng: c.lng, color: '#cfe3ff', size: 0.18 })
        }
      }
      if (active) {                                                     // ONLY the active saved city gets a name
        labels.push({ id: active.id, name: active.name, lat: active.lat, lng: active.lon, color: '#ffffff', size: near ? 0.2 : 0.4 })
      }
      if (picked) {                                                     // the previewed city gets a bright label
        labels.push({ name: picked.name, lat: picked.lat, lng: picked.lng, color: '#7fe3ff', size: 0.5 })
      }
    }

    globe
      .particlesData(ambient ? [] : [near ? denseCities : mediumCities]) // zoomed in = 100k+ cities, zoomed out = 500k+, none in ambient
      .labelsData(labels)
      .labelLat((d) => (d as LabelItem).lat)
      .labelLng((d) => (d as LabelItem).lng)
      .labelText((d) => (d as LabelItem).name)
      .labelSize((d) => (d as LabelItem).size)
      .labelColor((d) => (d as LabelItem).color)
      .labelDotRadius(0)                                                // the pin or dot already marks the spot
      .labelResolution(2)                                               // lighter text rendering
      .labelAltitude(0.012)                                             // sit just above the surface
      .onLabelClick((d) => {
        const item = d as LabelItem
        if (item.id) setActiveCity(item.id)                             // only the saved city's label is clickable
      })
  }, [savedCities, activeCityId, zoomLevel, picked, setActiveCity, ambient, ambientPick])

  // EFFECT 4: fly to the active saved city when it changes (drawer click, pin click, Save, remove).
  useEffect(() => {
    const globe = globeRef.current
    const active = savedCities.find((c) => c.id === activeCityId)
    if (!globe || !active) return
    globe.controls().autoRotate = false                                 // stop spinning once a city is chosen
    globe.pointOfView({ lat: active.lat, lng: active.lon, altitude: 1.38 }, 1200) // clean planetary framing
    setPulse({ lat: active.lat, lng: active.lon })                      // play the ripple once
  }, [activeCityId]) // only when the selection changes. savedCities is read but is not a trigger, on purpose

  // EFFECT 5: fly to the previewed city (globe click or search result).
  useEffect(() => {
    const globe = globeRef.current
    if (!globe || !previewCity) return
    globe.controls().autoRotate = false
    globe.pointOfView({ lat: previewCity.lat, lng: previewCity.lon, altitude: 1.05 }, 1000)
    setPulse({ lat: previewCity.lat, lng: previewCity.lon })            // play the ripple once
  }, [previewCity])

  // NEW: plays the plane flight when one is waiting. It comes after the fly-to effects, so its camera move wins.
  useEffect(() => {
    if (!flightPending) return undefined                                // no flight is waiting
    // Right after the screen opens, wait for the fly-to above to finish; later replays can start at once.
    const delay = Date.now() - mountedAtRef.current < 3000 ? 1400 : 150
    const timer = setTimeout(() => {
      const { from, to, markPlayed } = useFlight.getState()             // the flight to play
      markPlayed()                                                      // it is being played now, so it never repeats by itself
      const globe = globeRef.current
      const flight = flightRef.current
      if (!globe || !flight || !from || !to) return                     // the globe is not ready
      globe.controls().autoRotate = false                               // no spinning during the flight
      setPreviewCity(null)                                              // show the home city while flying
      flight.play({ lat: from.lat, lng: from.lon }, { lat: to.lat, lng: to.lon }, () => {
        // Landed: show the destination with the usual place card.
        setPreviewCity({ name: to.name, country: to.country, lat: to.lat, lon: to.lon })
      })
    }, delay)
    return () => clearTimeout(timer)                                    // cancel if the screen closes first
  }, [flightPending, setPreviewCity])

  // EFFECT 6: draws the ripple while "pulse" is set, then switches it off after PULSE_MS so nothing keeps animating.
  useEffect(() => {
    const globe = globeRef.current
    if (!globe) return
    globe.ringsData(pulse ? [pulse] : [])                               // one ripple, or none
    if (!pulse) return                                                  // nothing to switch off
    const timer = setTimeout(() => setPulse(null), PULSE_MS)            // stop the ripple after a moment
    return () => clearTimeout(timer)                                    // a new pulse cancels the old timer
  }, [pulse])

  // Pressing Escape closes the card and returns to the saved city. In ambient mode Escape only leaves ambient mode.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !ambientRef.current) setPreviewCity(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)           // remove the listener when the component goes away
  }, [setPreviewCity])

  // If the previewed city is already saved (same name), remember that saved city.
  const savedMatch = picked
    ? savedCities.find((c) => c.name.toLowerCase() === picked.name.toLowerCase())
    : undefined

  // Runs when the user presses Save (or Open) on the card.
  const handleSave = (): void => {
    if (!picked) return                                   // nothing is previewed, so nothing to do
    if (savedMatch) {
      setActiveCity(savedMatch.id)                        // already saved: just select it
    } else {
      // Build a unique id from the city's name, country and position (same recipe as the search bar).
      const id = `${picked.name}-${picked.country}-${picked.lat}-${picked.lng}`
        .toLowerCase()
        .replace(/\s+/g, '-')                             // spaces become dashes
      addCity({ id, name: picked.name, country: picked.country, lat: picked.lat, lon: picked.lng }) // the store calls longitude "lon"
      setActiveCity(id)                                   // make it active (this also clears the preview)
    }
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      {/* The place card at the bottom. Not shown in ambient mode. */}
      {picked && !ambient && (
        <PlaceCard
          key={`${picked.lat},${picked.lng}`}
          place={picked}
          isSaved={Boolean(savedMatch)}
          onSave={handleSave}
          onClose={() => setPreviewCity(null)}                          // close the card and return to the saved city's weather
        />
      )}

      {/* The calm caption for a place clicked (or visited by the tour) in ambient mode. Each place gets its own caption. */}
      {ambient && ambientPick && (
        <AmbientCaption
          key={`${ambientPick.lat},${ambientPick.lng}`}
          place={ambientPick}
          onDone={() => setAmbientPick(null)}
        />
      )}
    </div>
  )
}

export default EarthGlobe // lets GlobeScreen import it
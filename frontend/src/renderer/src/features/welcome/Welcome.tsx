import { useEffect, useMemo, useState } from 'react'            // React hooks
import { useLocations } from '../../state/locations'            // saved cities
import { useOnboarding } from '../../state/onboarding'          // marks the welcome as done
import { useSettings, type Units } from '../../state/settings'  // name and units
import { countryName } from '../../utils/country'                // "IN" -> "India"
import { makeCityId, searchCities, type SearchHit } from '../../utils/citySearch' // city search
import './welcome.css'                                          // styles

const DEFAULT_IDS = ['ashta', 'bhopal', 'indore']               // the cities every new install starts with
const STEPS = 3                                                 // name, units, city

// "Indore, Madhya Pradesh, India" style text for a result.
const hitLabel = (h: SearchHit): string => [h.name, h.state, countryName(h.country)].filter(Boolean).join(', ')

function Welcome(): React.JSX.Element {
  const finishOnboarding = useOnboarding((s) => s.finish)       // closes the welcome screen
  const setDisplayName = useSettings((s) => s.setDisplayName)   // saves the name
  const setUnits = useSettings((s) => s.setUnits)               // saves the units
  const addCity = useLocations((s) => s.addCity)                // saves the home city
  const setActiveCity = useLocations((s) => s.setActiveCity)    // makes it the shown city
  const removeCity = useLocations((s) => s.removeCity)          // removes the default cities

  const [step, setStep] = useState(0)                           // 0, 1 or 2
  const [name, setName] = useState('')                          // what the user typed
  const [units, setChosenUnits] = useState<Units>('metric')     // °C or °F
  const [query, setQuery] = useState('')                        // city search text
  const [home, setHome] = useState<SearchHit | null>(null)      // the chosen home city
  const [leaving, setLeaving] = useState(false)                 // true while fading out

  // Search results; only while no city is chosen yet.
  const hits = useMemo(() => (home ? [] : searchCities(query, 5)), [query, home])

  // Fade out, then mark as done.
  const close = (): void => {
    setLeaving(true)
    setTimeout(finishOnboarding, 450)
  }

  // Save everything and leave.
  const finish = (): void => {
    setDisplayName(name.trim())                                 // the dashboard greeting
    setUnits(units)                                             // °C or °F
    if (home) {
      const id = makeCityId(home)                               // same recipe as the search bar
      addCity({ id, name: home.name, country: home.country, lat: home.lat, lon: home.lon })
      setActiveCity(id)                                         // show it
      DEFAULT_IDS.forEach((d) => {
        if (d !== id) removeCity(d)                             // the defaults are no longer needed
      })
    }
    close()
  }

  // Next step, or finish on the last one.
  const next = (): void => (step < STEPS - 1 ? setStep(step + 1) : finish())

  // Enter goes forward (except inside the search box, where it would pick nothing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Enter' && step < 2) next()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className={leaving ? 'wl wl-out' : 'wl'}>
      <div className="wl-card">
        {/* Progress dots. */}
        <div className="wl-dots" aria-hidden="true">
          {Array.from({ length: STEPS }, (_, i) => (
            <span key={i} className={i === step ? 'wl-dot on' : i < step ? 'wl-dot past' : 'wl-dot'} />
          ))}
        </div>

        {/* Step 1: the name. */}
        {step === 0 && (
          <div className="wl-step" key="s0">
            <h1 className="wl-title">Welcome to Sorami</h1>
            <p className="wl-text">What should we call you?</p>
            <input
              className="wl-input"
              placeholder="Your name (optional)"
              value={name}
              maxLength={30}
              autoFocus
              onChange={(e) => setName(e.target.value)}
            />
          </div>
        )}

        {/* Step 2: the units. */}
        {step === 1 && (
          <div className="wl-step" key="s1">
            <h1 className="wl-title">Units</h1>
            <p className="wl-text">How do you like your temperature?</p>
            <div className="wl-choices">
              <button className={units === 'metric' ? 'wl-choice on' : 'wl-choice'} onClick={() => setChosenUnits('metric')}>
                <span className="wl-big">°C</span>
                <span className="wl-small">Celsius, km/h</span>
              </button>
              <button className={units === 'imperial' ? 'wl-choice on' : 'wl-choice'} onClick={() => setChosenUnits('imperial')}>
                <span className="wl-big">°F</span>
                <span className="wl-small">Fahrenheit, mph</span>
              </button>
            </div>
          </div>
        )}

        {/* Step 3: the home city. */}
        {step === 2 && (
          <div className="wl-step" key="s2">
            <h1 className="wl-title">Home</h1>
            <p className="wl-text">Where are you based?</p>
            <div className="wl-search">
              <input
                className="wl-input"
                placeholder="Search a city…"
                value={query}
                autoFocus
                onChange={(e) => {
                  setQuery(e.target.value)                      // update the text
                  setHome(null)                                 // typing again clears the choice
                }}
              />
              {hits.length > 0 && (
                <div className="wl-results">
                  {hits.map((h) => (
                    <button
                      key={makeCityId(h)}
                      className="wl-result"
                      onClick={() => {
                        setHome(h)
                        setQuery(hitLabel(h))
                      }}
                    >
                      {hitLabel(h)}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {home && <p className="wl-ok">✓ {hitLabel(home)}</p>}
          </div>
        )}

        {/* Buttons. */}
        <div className="wl-actions">
          <button className="wl-ghost" onClick={close}>
            Skip
          </button>
          <div className="wl-right">
            {step > 0 && (
              <button className="wl-ghost" onClick={() => setStep(step - 1)}>
                Back
              </button>
            )}
            <button className="wl-main" onClick={next}>
              {step < STEPS - 1 ? 'Next' : home ? 'Finish' : 'Finish without a city'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Welcome // lets App.tsx import it
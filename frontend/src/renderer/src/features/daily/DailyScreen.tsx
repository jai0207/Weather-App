import { useEffect, useMemo, useState } from 'react'
import { usePlaceInfo } from '../../hooks/usePlaceInfo'
import { useDaily } from '../../state/daily'
import { useLocations } from '../../state/locations'
import { useView } from '../../state/view'
import { searchCities, type SearchHit } from '../../utils/citySearch'
import { countryName } from '../../utils/country'
import {
  buildShareGrid,
  cardEditionMeta,
  cardRarityOf,
  chooseCardRarity,
  formatCountry,
  hemisphereLabel,
  maskClueText,
  MAX_GUESSES,
  pickDailyTarget,
  populationBand,
  rarityMeta,
  todayKey,
  WIN_KM
} from '../../utils/dailyLandfall'
import { compassBearingDeg, type WorldCity } from '../../utils/worldCities'
import CardVault from './CardVault'
import DailyGlobe from './DailyGlobe'
import './daily.css'

type DailyTab = 'play' | 'vault'

interface CompassProps {
  bearing: number | null
  arrow: string | null
  won: boolean
}

function DailyCompass({ bearing, arrow, won }: CompassProps): React.JSX.Element {
  return (
    <div className="daily-compass" aria-label="Compass rose showing target direction">
      <svg viewBox="0 0 100 100" className="daily-compass-svg">
        <circle cx="50" cy="50" r="45" className="dc-ring" />
        <circle cx="50" cy="50" r="30" className="dc-inner" />
        {/* Cardinal + intercardinal ticks */}
        <text x="50" y="14" textAnchor="middle" className="dc-cardinal dc-n">N</text>
        <text x="86" y="53" textAnchor="middle" className="dc-cardinal">E</text>
        <text x="50" y="92" textAnchor="middle" className="dc-cardinal">S</text>
        <text x="14" y="53" textAnchor="middle" className="dc-cardinal">W</text>
        <text x="74" y="26" textAnchor="middle" className="dc-sub">NE</text>
        <text x="74" y="79" textAnchor="middle" className="dc-sub">SE</text>
        <text x="26" y="79" textAnchor="middle" className="dc-sub">SW</text>
        <text x="26" y="26" textAnchor="middle" className="dc-sub">NW</text>

        {bearing !== null && !won ? (
          <g transform={`rotate(${bearing} 50 50)`} className="dc-needle">
            <polygon points="50,18 45,50 55,50" fill="#7cc4ff" />
            <polygon points="50,82 46,50 54,50" fill="rgba(255,255,255,0.28)" />
            <circle cx="50" cy="50" r="4" fill="#fff" />
          </g>
        ) : (
          <circle cx="50" cy="50" r="5" fill={won ? '#5eead4' : 'rgba(255,255,255,0.4)'} />
        )}
      </svg>
      <span className="daily-compass-label">
        {won ? '🎯 Target Reached' : arrow ? `Go ${arrow}` : 'Compass'}
      </span>
    </div>
  )
}

function DailyScreen(): React.JSX.Element {
  const {
    dateKey,
    guesses,
    status,
    cards,
    streak,
    bestStreak,
    streakMode,
    ensureToday,
    setStreakMode,
    submitGuess,
    updateCard
  } = useDaily()
  const setPreviewCity = useLocations((s) => s.setPreviewCity)
  const setView = useView((s) => s.setView)

  const [tab, setTab] = useState<DailyTab>('play')
  const [copied, setCopied] = useState(false)
  const [focusCardId, setFocusCardId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [streakOpen, setStreakOpen] = useState(false)

  useEffect(() => {
    ensureToday()
  }, [ensureToday])

  const activeKey = dateKey || todayKey()
  const target: WorldCity = useMemo(() => pickDailyTarget(activeKey), [activeKey])
  const countryLabel = formatCountry(target.country)
  const { info } = usePlaceInfo(target.name, target.country, target.lat, target.lng)

  const todayCard = cards.find((c) => c.dateKey === activeKey) ?? null
  const hits: SearchHit[] = useMemo(() => (status === 'playing' ? searchCities(query, 6) : []), [query, status])

  // Enrich today's newly minted Special Card with Wikipedia photo, native name, and fact once fetched.
  useEffect(() => {
    if (!todayCard || !info) return
    const needsPhoto = !todayCard.photoUrl && info.photo?.url
    const needsNative = !todayCard.nativeTitle && info.local?.title
    const needsFact = !todayCard.fact && info.extract
    if (!needsPhoto && !needsNative && !needsFact) return
    updateCard(todayCard.id, {
      photoUrl: todayCard.photoUrl ?? info.photo?.url,
      nativeTitle: todayCard.nativeTitle ?? info.local?.title,
      fact: todayCard.fact ?? info.extract
    })
  }, [todayCard, info, updateCard])

  const handleGuess = (picked: WorldCity): void => {
    const minted = submitGuess(picked, target)
    setQuery('')
    if (minted && info) {
      updateCard(minted.id, {
        photoUrl: info.photo?.url,
        nativeTitle: info.local?.title,
        fact: info.extract
      })
    }
  }

  const pickSearchHit = (h: SearchHit): void => {
    handleGuess({
      name: h.name,
      country: h.country,
      lat: h.lat,
      lng: h.lon,
      population: h.population
    })
  }

  const copyResult = (): void => {
    const text = buildShareGrid(activeKey, guesses, status === 'won')
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    })
  }

  const openVaultCard = (id: string | null): void => {
    setFocusCardId(id)
    setTab('vault')
  }

  const openOnWeatherGlobe = (): void => {
    setPreviewCity({ name: target.name, country: target.country, lat: target.lat, lon: target.lng })
    setView('globe')
  }

  const maskedFact = info?.extract
    ? maskClueText(info.extract, target.name, countryLabel)
    : `${populationBand(target.population)} in the ${hemisphereLabel(target.lat, target.lng)} hemisphere.`

  const misses = status === 'won' ? guesses.length - 1 : guesses.length
  const nextWinRarity = rarityMeta(chooseCardRarity(Math.min(MAX_GUESSES, guesses.length + 1)))

  const lastGuess = guesses[guesses.length - 1] ?? null
  const lastBearing = lastGuess
    ? lastGuess.bearing ?? Math.round(compassBearingDeg(lastGuess.lat, lastGuess.lon, target.lat, target.lng))
    : null

  const cardRarity = todayCard ? cardRarityOf(todayCard) : null
  const rMeta = cardRarity ? rarityMeta(cardRarity) : null

  return (
    <div className="daily">
      {/* Shared Daily header with Play / Card Vault switcher */}
      <header className="daily-header">
        <div className="daily-brand">
          <span className="daily-title">Daily Landfall</span>
          <span className="daily-date">{activeKey}</span>
        </div>

        <div className="daily-tabs" role="tablist" aria-label="Daily sections">
          <button
            className={tab === 'play' ? 'daily-tab active' : 'daily-tab'}
            onClick={() => setTab('play')}
          >
            🎯 Play Today
          </button>
          <button
            className={tab === 'vault' ? 'daily-tab active' : 'daily-tab'}
            onClick={() => openVaultCard(null)}
          >
            🃏 Special Cards <span className="daily-count">{cards.length}</span>
          </button>
        </div>

        <div className="daily-streak-wrap">
          <button
            className={streakOpen ? 'daily-streak active' : 'daily-streak'}
            onClick={() => setStreakOpen((o) => !o)}
            aria-expanded={streakOpen}
            title="Streak stats & mode options"
          >
            🔥 {streak} streak ▾
          </button>

          {streakOpen && (
            <div className="streak-popover">
              <div className="streak-pop-stats">
                <div>
                  <span className="streak-pop-val">{streak}</span>
                  <span className="streak-pop-lbl">Current</span>
                </div>
                <div>
                  <span className="streak-pop-val">{bestStreak}</span>
                  <span className="streak-pop-lbl">Best</span>
                </div>
              </div>
              <div className="streak-pop-title">Streak Mode</div>
              <button
                className={streakMode === 'gentle' ? 'streak-mode-btn active' : 'streak-mode-btn'}
                onClick={() => setStreakMode('gentle')}
              >
                <strong>🛌 Gentle (Rest Days)</strong>
                <span>Missed days pause gently instead of resetting.</span>
              </button>
              <button
                className={streakMode === 'strict' ? 'streak-mode-btn active' : 'streak-mode-btn'}
                onClick={() => setStreakMode('strict')}
              >
                <strong>🔥 Strict (Daily)</strong>
                <span>Solve every day without misses or losses to keep going.</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {tab === 'vault' && (
        <CardVault key={focusCardId ?? 'all'} onPlayToday={() => setTab('play')} initialSelectedId={focusCardId} />
      )}

      {/* Keep Play Today mounted when switching tabs so the 3D globe never rebuilds. */}
      <div className="daily-play" hidden={tab !== 'play'}>
        {/* Interactive unlabeled puzzle globe + Live Compass Rose */}
        <div className="daily-globe-pane">
          <DailyGlobe
            guesses={guesses}
            target={target}
            status={status}
            visible={tab === 'play'}
            onPickCity={handleGuess}
          />
          <DailyCompass bearing={lastBearing} arrow={lastGuess?.arrow ?? null} won={status === 'won'} />
          <div className="daily-globe-hint">
            {status === 'playing'
              ? 'Click the globe or type a city name to land'
              : `Mystery city: ${target.name}, ${countryLabel}`}
          </div>
        </div>

          {/* Right HUD: city typer, guesses, opt-in hints, and rarity reward */}
          <aside className="daily-panel">
            <div className="daily-slots">
              <span>Guesses ({guesses.length}/{MAX_GUESSES})</span>
              <div className="daily-dots" aria-label={`${guesses.length} of ${MAX_GUESSES} guesses used`}>
                {Array.from({ length: MAX_GUESSES }, (_, i) => {
                  const g = guesses[i]
                  const cls = !g
                    ? 'daily-dot'
                    : g.km <= WIN_KM
                      ? 'daily-dot hit'
                      : g.km <= 1000
                        ? 'daily-dot warm'
                        : 'daily-dot miss'
                  return <span key={i} className={cls} />
                })}
              </div>
            </div>

            {/* Type-a-City Search Guess Box */}
            {status === 'playing' && (
              <div className="daily-type-wrap">
                <input
                  className="daily-type-input"
                  type="text"
                  placeholder="Type a city to guess (e.g. Tokyo)…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && hits.length > 0) {
                      e.preventDefault()
                      pickSearchHit(hits[0])
                    } else if (e.key === 'Escape') {
                      setQuery('')
                    }
                  }}
                />
                {hits.length > 0 && (
                  <div className="daily-type-results">
                    {hits.map((h) => (
                      <button
                        key={`${h.name}-${h.country}-${h.lat}-${h.lon}`}
                        className="daily-type-row"
                        onClick={() => pickSearchHit(h)}
                      >
                        <span>
                          {h.name}
                          {h.state ? `, ${h.state}` : ''}
                        </span>
                        <span className="daily-type-country">{countryName(h.country) ?? h.country}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Automatic Progressive Hints (1 unlocked after every miss) + Live Reward Tier */}
            <section className="daily-clues">
              <div className="daily-clues-head">
                <span className="daily-sec-label">Hints ({Math.min(4, misses)}/4)</span>
                {status === 'playing' && (
                  <span className="daily-next-tier">
                    Win now: {nextWinRarity.icon} {nextWinRarity.label}
                  </span>
                )}
              </div>

              {misses === 0 && (
                <div className="daily-ultra-banner">
                  ⚡ Land on try #1 for <strong>Ultra Rare</strong>! A hint unlocks after every miss.
                </div>
              )}

              {misses >= 1 && (
                <div className="daily-clue-item">
                  <span>Hemisphere</span>
                  <strong>{hemisphereLabel(target.lat, target.lng)}</strong>
                </div>
              )}
              {misses >= 2 && (
                <div className="daily-clue-item">
                  <span>Country starts with</span>
                  <strong>{countryLabel.charAt(0).toUpperCase()}…</strong>
                </div>
              )}
              {misses >= 3 && (
                <div className="daily-clue-fact">
                  <span>Dispatch</span>
                  <p>{maskedFact}</p>
                </div>
              )}
              {misses >= 4 && (
                <div className="daily-clue-item">
                  <span>Country &amp; scale</span>
                  <strong>
                    {countryLabel} · {populationBand(target.population)}
                  </strong>
                </div>
              )}
            </section>

            {/* Guesses Log */}
            {guesses.length > 0 && (
              <section className="daily-guesses">
                <div className="daily-sec-label">Your landings</div>
                {guesses.map((g, i) => (
                  <div key={`${g.name}-${i}`} className={g.km <= WIN_KM ? 'daily-guess-row hit' : 'daily-guess-row'}>
                    <span className="daily-guess-name">
                      {i + 1}. {g.name}
                    </span>
                    <span className="daily-guess-dist">
                      {g.km <= WIN_KM ? '🎯 Landed!' : `${Math.round(g.km).toLocaleString()} km ${g.arrow}`}
                    </span>
                  </div>
                ))}
              </section>
            )}

            {/* End-of-round Special Card Unlock or Reveal */}
            {status === 'won' && todayCard && cardRarity && rMeta && (
              <section className={`daily-reward is-${cardRarity}`}>
                <div className="daily-reward-badges">
                  <span className={`rarity-pill rarity-${cardRarity}`}>
                    {rMeta.icon} {rMeta.label}
                  </span>
                  <span className="daily-reward-badge">{cardEditionMeta(todayCard.edition).badge}</span>
                </div>
                <div className="daily-reward-title">Unlocked: {todayCard.city}</div>
                <p className="daily-reward-sub">
                  Saved in Special Cards Vault &amp; lit on Fog of War Earth.
                </p>
                <div className="daily-reward-actions">
                  <button className="daily-btn-primary" onClick={() => openVaultCard(todayCard.id)}>
                    🃏 Open Card
                  </button>
                  <button className="daily-btn-secondary" onClick={copyResult}>
                    {copied ? '✓ Copied' : '📋 Share'}
                  </button>
                </div>
              </section>
            )}

            {status === 'lost' && (
              <section className="daily-reward">
                <div className="daily-reward-badge">Today&rsquo;s city · No card earned</div>
                <div className="daily-reward-title">
                  {target.name}, {countryLabel}
                </div>
                <p className="daily-reward-sub">
                  {streakMode === 'strict'
                    ? 'Missed all 5 guesses — streak reset. Try again tomorrow!'
                    : 'Missed all 5 guesses — no card today, streak rests softly.'}
                </p>
                <div className="daily-reward-actions">
                  <button className="daily-btn-primary" onClick={openOnWeatherGlobe}>
                    🌍 View Weather
                  </button>
                  <button className="daily-btn-secondary" onClick={copyResult}>
                    {copied ? '✓ Copied' : '📋 Share'}
                  </button>
                </div>
              </section>
            )}
        </aside>
      </div>
    </div>
  )
}

export default DailyScreen

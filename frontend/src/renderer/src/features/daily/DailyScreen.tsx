import { useEffect, useMemo, useRef, useState } from 'react'
import { CardsIcon, GlobeIcon, ShareIcon, TargetIcon, TimerIcon } from '../../components/AppIcons'
import { usePlaceInfo } from '../../hooks/usePlaceInfo'
import { useDaily } from '../../state/daily'
import { useLocations } from '../../state/locations'
import { useView } from '../../state/view'
import { searchCities, type SearchHit } from '../../utils/citySearch'
import { countryName } from '../../utils/country'
import {
  buildShareGrid,
  cardEditionMeta,
  cardLevelOf,
  cardRarityOf,
  chooseCardRarity,
  formatCountry,
  LEVEL_CONFIG,
  LEVEL_ORDER,
  LEVEL_POOLS,
  maskClueText,
  pickDailyTargetForLevel,
  populationBand,
  rarityMeta,
  regionLabel,
  todayKey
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

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function DailyScreen(): React.JSX.Element {
  const {
    dateKey,
    level,
    levelLocked,
    timerEndsAt,
    timedOut,
    guesses,
    status,
    cards,
    streak,
    bestStreak,
    streakMode,
    ensureToday,
    setLevel,
    expireTimer,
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
  const [nowMs, setNowMs] = useState(() => Date.now())
  const searchInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    ensureToday()
  }, [ensureToday])

  // Live 3:00 countdown on Master once the 1st guess locks the round.
  useEffect(() => {
    if (status !== 'playing' || !timerEndsAt) return undefined
    const tick = (): void => {
      const now = Date.now()
      setNowMs(now)
      if (now >= timerEndsAt) expireTimer()
    }
    tick()
    const id = window.setInterval(tick, 250)
    return () => window.clearInterval(id)
  }, [status, timerEndsAt, expireTimer])

  const activeKey = dateKey || todayKey()
  const activeLevel = level ?? 'medium'
  const cfg = LEVEL_CONFIG[activeLevel]
  const canSwitchLevel = !levelLocked && guesses.length === 0 && status === 'playing'
  const target: WorldCity = useMemo(
    () => pickDailyTargetForLevel(activeKey, activeLevel),
    [activeKey, activeLevel]
  )
  const countryLabel = formatCountry(target.country)
  const { info } = usePlaceInfo(target.name, target.country, target.lat, target.lng)

  const todayCard =
    cards.find((c) => c.dateKey === activeKey && cardLevelOf(c) === activeLevel && c.city === target.name) ?? null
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
    // Keep typing effortless after a missed guess.
    if (useDaily.getState().status === 'playing') {
      window.setTimeout(() => searchInputRef.current?.focus(), 0)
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
    const text = buildShareGrid(activeKey, guesses, status === 'won', {
      level: activeLevel,
      maxGuesses: cfg.maxGuesses,
      winKm: cfg.winKm
    })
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
    : `${populationBand(target.population)} in ${regionLabel(target.country, target.lat, target.lng)}.`

  const misses = status === 'won' ? guesses.length - 1 : guesses.length
  const nextWinRarityId = chooseCardRarity(Math.min(cfg.maxGuesses, guesses.length + 1), activeLevel)
  const nextWinRarity = nextWinRarityId ? rarityMeta(nextWinRarityId) : null

  const lastGuess = guesses[guesses.length - 1] ?? null
  const lastBearing = lastGuess
    ? lastGuess.bearing ?? Math.round(compassBearingDeg(lastGuess.lat, lastGuess.lon, target.lat, target.lng))
    : null

  const cardRarity = todayCard ? cardRarityOf(todayCard) : null
  const cardLevel = todayCard ? LEVEL_CONFIG[cardLevelOf(todayCard)] : null
  const rMeta = cardRarity ? rarityMeta(cardRarity) : null
  const remainingMs = timerEndsAt ? Math.max(0, timerEndsAt - nowMs) : null
  const timerState =
    remainingMs === null ? '' : remainingMs <= 20_000 ? 'is-danger' : remainingMs <= 60_000 ? 'is-warn' : ''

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
            <TargetIcon size={15} /> Play Today
          </button>
          <button
            className={tab === 'vault' ? 'daily-tab active' : 'daily-tab'}
            onClick={() => openVaultCard(null)}
          >
            <CardsIcon size={15} /> Special Cards <span className="daily-count">{cards.length}</span>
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
        <div className={status === 'playing' && timerState === 'is-danger' ? 'daily-globe-pane is-danger' : 'daily-globe-pane'}>
          <DailyGlobe
            guesses={guesses}
            target={target}
            status={status}
            visible={tab === 'play'}
            winKm={cfg.winKm}
            onPickCity={handleGuess}
          />
          <DailyCompass bearing={lastBearing} arrow={lastGuess?.arrow ?? null} won={status === 'won'} />
          <div className="daily-globe-hint">
            {status === 'playing'
              ? 'Click the globe or type a city name to land'
              : `Mystery city: ${target.name}, ${countryLabel}`}
          </div>
        </div>

          {/* Right HUD: daily level picker (1/day), city typer, guesses, hints, and rarity reward */}
          <aside className="daily-panel">
            {canSwitchLevel ? (
              <section className="daily-levels-box" aria-label="Choose today's difficulty level">
                <div className="daily-levels-head">
                  <span className="daily-sec-label">Today&rsquo;s Level</span>
                  <span className="daily-levels-note">1 per day · locks on 1st guess</span>
                </div>
                <div className="daily-levels">
                  {LEVEL_ORDER.map((id) => {
                    const lv = LEVEL_CONFIG[id]
                    return (
                      <button
                        key={id}
                        type="button"
                        className={id === activeLevel ? `daily-level-btn active is-${id}` : `daily-level-btn is-${id}`}
                        onClick={() => setLevel(id)}
                      >
                        <span className="daily-level-icon">{lv.icon}</span>
                        <span className="daily-level-name">{lv.label}</span>
                        <span className="daily-level-sub">{lv.winKm} km</span>
                      </button>
                    )
                  })}
                </div>
                <p className="daily-level-meta">
                  {LEVEL_POOLS[activeLevel].length} cities · {cfg.maxGuesses} guesses
                  {cfg.timeLimitSeconds ? ` · ${formatCountdown(cfg.timeLimitSeconds * 1000)} timer` : ''} · Cards:{' '}
                  <strong>{cfg.rewardSummary}</strong>
                </p>
              </section>
            ) : (
              <div className={`daily-level-lock is-${activeLevel}`}>
                <span>
                  {cfg.icon} {cfg.label} · {cfg.winKm} km
                </span>
                {remainingMs !== null && status === 'playing' ? (
                  <span className={`daily-timer ${timerState}`} aria-live="off">
                    <TimerIcon size={13} /> {formatCountdown(remainingMs)}
                  </span>
                ) : (
                  <span className="daily-level-lock-tag">{timedOut ? "Time's up" : 'Locked today'}</span>
                )}
              </div>
            )}

            <div className="daily-slots">
              <span>Guesses ({guesses.length}/{cfg.maxGuesses})</span>
              <div className="daily-dots" aria-label={`${guesses.length} of ${cfg.maxGuesses} guesses used`}>
                {Array.from({ length: cfg.maxGuesses }, (_, i) => {
                  const g = guesses[i]
                  const cls = !g
                    ? 'daily-dot'
                    : g.km <= cfg.winKm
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
                  ref={searchInputRef}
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
                <span className="daily-sec-label">Hints ({Math.min(Math.max(0, cfg.maxGuesses - 1), misses)}/{Math.max(0, cfg.maxGuesses - 1)})</span>
                {status === 'playing' && (
                  <span className="daily-next-tier">
                    {nextWinRarity ? `Win now: ${nextWinRarity.icon} ${nextWinRarity.label}` : 'Win now: 🔥 Streak only'}
                  </span>
                )}
              </div>

              {misses === 0 && (
                <div className="daily-ultra-banner">
                  {activeLevel === 'hard' ? (
                    <>⚡ 1/3 <strong>Ultra Rare</strong> · 2/3 <strong>Platinum</strong> · 3/3 <strong>Streak only</strong> · 3:00 timer.</>
                  ) : activeLevel === 'medium' ? (
                    <>⚡ 1/4 <strong>Ultra Rare</strong> · 2/4 <strong>Platinum</strong> · 3–4/4 <strong>Streak only</strong>.</>
                  ) : (
                    <>🥇 1/4 <strong>Gold</strong> · 2–3/4 <strong>Silver</strong> · 4/4 <strong>Streak only</strong>.</>
                  )}
                </div>
              )}

              {misses >= 1 && (
                <div className="daily-clue-item">
                  <span>Region</span>
                  <strong>{regionLabel(target.country, target.lat, target.lng)}</strong>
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
              {misses >= 3 && activeLevel !== 'hard' && (
                <div className="daily-clue-item">
                  <span>Scale</span>
                  <strong>{populationBand(target.population)}</strong>
                </div>
              )}
            </section>

            {/* Guesses Log */}
            {guesses.length > 0 && (
              <section className="daily-guesses">
                <div className="daily-sec-label">Your landings</div>
                {guesses.map((g, i) => (
                  <div key={`${g.name}-${i}`} className={g.km <= cfg.winKm ? 'daily-guess-row hit' : 'daily-guess-row'}>
                    <span className="daily-guess-name">
                      {i + 1}. {g.name}
                    </span>
                    <span className="daily-guess-dist">
                      {g.km <= cfg.winKm ? '🎯 Landed!' : `${Math.round(g.km).toLocaleString()} km ${g.arrow}`}
                    </span>
                  </div>
                ))}
              </section>
            )}

            {/* End-of-round Special Card Unlock, Streak-Only Win, or Reveal */}
            {status === 'won' && todayCard && cardRarity && cardLevel && rMeta && (
              <section className={`daily-reward is-${cardRarity}`}>
                <div className="daily-reward-badges">
                  <span className={`level-pill level-${cardLevel.id}`}>
                    {cardLevel.icon} {cardLevel.label}
                  </span>
                  <span className={`rarity-pill rarity-${cardRarity}`}>
                    {rMeta.icon} {rMeta.label}
                  </span>
                  <span className="daily-reward-badge">{cardEditionMeta(todayCard.edition).badge}</span>
                </div>
                <div className="daily-reward-title">Unlocked: {todayCard.city}</div>
                <p className="daily-reward-sub">
                  Saved in {cardLevel.label} Cards Vault &amp; lit on Fog of War Earth.
                </p>
                <div className="daily-reward-actions">
                  <button className="daily-btn-primary" onClick={() => openVaultCard(todayCard.id)}>
                    <CardsIcon size={14} /> Open Card
                  </button>
                  <button className="daily-btn-secondary" onClick={copyResult}>
                    {copied ? '✓ Copied' : <><ShareIcon size={14} /> Share</>}
                  </button>
                </div>
              </section>
            )}

            {status === 'won' && !todayCard && (
              <section className="daily-reward">
                <div className="daily-reward-badges">
                  <span className={`level-pill level-${activeLevel}`}>
                    {cfg.icon} {cfg.label}
                  </span>
                  <span className="daily-reward-badge">🔥 Streak Only</span>
                </div>
                <div className="daily-reward-title">Landed: {target.name}</div>
                <p className="daily-reward-sub">
                  Solved in {guesses.length}/{cfg.maxGuesses} — your streak grew to 🔥 {streak}, and {target.name} is lit on Fog of War Earth. Solve earlier for a card!
                </p>
                <div className="daily-reward-actions">
                  <button className="daily-btn-primary" onClick={openOnWeatherGlobe}>
                    <GlobeIcon size={14} /> View Weather
                  </button>
                  <button className="daily-btn-secondary" onClick={copyResult}>
                    {copied ? '✓ Copied' : <><ShareIcon size={14} /> Share</>}
                  </button>
                </div>
              </section>
            )}

            {status === 'lost' && (
              <section className="daily-reward">
                <div className="daily-reward-badge">
                  {timedOut ? "Time's up · No card earned" : "Today's city · No card earned"}
                </div>
                <div className="daily-reward-title">
                  {target.name}, {countryLabel}
                </div>
                <p className="daily-reward-sub">
                  {timedOut
                    ? streakMode === 'strict'
                      ? 'The 3:00 timer ran out — streak reset. Try again tomorrow!'
                      : 'The 3:00 timer ran out — no card today, streak rests softly.'
                    : streakMode === 'strict'
                      ? `Missed all ${cfg.maxGuesses} guesses — streak reset. Try again tomorrow!`
                      : `Missed all ${cfg.maxGuesses} guesses — no card today, streak rests softly.`}
                </p>
                <div className="daily-reward-actions">
                  <button className="daily-btn-primary" onClick={openOnWeatherGlobe}>
                    <GlobeIcon size={14} /> View Weather
                  </button>
                  <button className="daily-btn-secondary" onClick={copyResult}>
                    {copied ? '✓ Copied' : <><ShareIcon size={14} /> Share</>}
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

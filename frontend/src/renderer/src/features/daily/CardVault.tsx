import { useState } from 'react'
import { CardsIcon, GlobeIcon, PlaneIcon } from '../../components/AppIcons'
import { useDaily } from '../../state/daily'
import { useFlight } from '../../state/flight'
import { useLocations } from '../../state/locations'
import { useView } from '../../state/view'
import {
  cardEditionMeta,
  cardLevelOf,
  cardRarityOf,
  findAntipodeSummary,
  findLatitudeTwin,
  flightTimeText,
  hemisphereLabel,
  LEVEL_CONFIG,
  LEVEL_ORDER,
  populationBand,
  rarityMeta,
  type CardRarity,
  type DailyLevel,
  type SpecialCard
} from '../../utils/dailyLandfall'
import { dayLength, moonPhase, sunInfo } from '../../utils/sunMoon'
import { distanceKm } from '../../utils/worldCities'

type VaultFilter = 'all' | CardRarity
type LevelFilter = 'all' | DailyLevel

const FILTERS: { id: VaultFilter; label: string }[] = [
  { id: 'all', label: 'All Tiers' },
  { id: 'ultra', label: '⚡ Ultra Rare' },
  { id: 'diamond', label: '💎 Diamond' },
  { id: 'platinum', label: '🪙 Platinum' },
  { id: 'gold', label: '🥇 Gold' },
  { id: 'silver', label: '🥈 Silver' }
]

interface CardVaultProps {
  onPlayToday: () => void
  initialSelectedId?: string | null
}

function CardVault({ onPlayToday, initialSelectedId = null }: CardVaultProps): React.JSX.Element {
  const { cards, bestKmOverall, streak, bestStreak, updateCard } = useDaily()
  const { savedCities, activeCityId, setPreviewCity } = useLocations()
  const startFlight = useFlight((s) => s.start)
  const setView = useView((s) => s.setView)

  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all')
  const [filter, setFilter] = useState<VaultFilter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId)

  const home = savedCities.find((c) => c.id === activeCityId) ?? savedCities[0]
  const byLevel = cards.filter((c) => (levelFilter === 'all' ? true : cardLevelOf(c) === levelFilter))
  const visible = byLevel.filter((c) => (filter === 'all' ? true : cardRarityOf(c) === filter))
  const selected: SpecialCard | null = cards.find((c) => c.id === selectedId) ?? null
  const ultraCount = cards.filter((c) => cardRarityOf(c) === 'ultra').length
  const platinumCount = cards.filter((c) => cardRarityOf(c) === 'platinum').length
  const hasLegacyDiamond = cards.some((c) => cardRarityOf(c) === 'diamond')
  const visibleFilters = hasLegacyDiamond ? FILTERS : FILTERS.filter((f) => f.id !== 'diamond')
  const levelCounts: Record<DailyLevel, number> = {
    easy: cards.filter((c) => cardLevelOf(c) === 'easy').length,
    medium: cards.filter((c) => cardLevelOf(c) === 'medium').length,
    hard: cards.filter((c) => cardLevelOf(c) === 'hard').length
  }

  const inspectOnGlobe = (card: SpecialCard): void => {
    setPreviewCity({ name: card.city, country: card.country, lat: card.lat, lon: card.lon })
    setView('globe')
  }

  const flyFromHome = (card: SpecialCard): void => {
    if (!home) {
      inspectOnGlobe(card)
      return
    }
    startFlight(
      { name: home.name, country: home.country, lat: home.lat, lon: home.lon },
      { name: card.city, country: card.country, lat: card.lat, lon: card.lon }
    )
    setView('globe')
  }

  return (
    <div className="vault">
      {/* Summary deck header */}
      <div className="vault-head">
        <div className="vault-stats">
          <div className="vault-stat">
            <span className="vault-stat-val">{cards.length}</span>
            <span className="vault-stat-lbl">Special Cards</span>
          </div>
          <div className="vault-stat">
            <span className="vault-stat-val">{platinumCount}</span>
            <span className="vault-stat-lbl">🪙 Platinum</span>
          </div>
          <div className="vault-stat">
            <span className="vault-stat-val">{ultraCount}</span>
            <span className="vault-stat-lbl">⚡ Ultra Rare</span>
          </div>
          <div className="vault-stat">
            <span className="vault-stat-val">
              {bestKmOverall !== null ? `${bestKmOverall.toLocaleString()} km` : '—'}
            </span>
            <span className="vault-stat-lbl">Closest Landfall</span>
          </div>
          <div className="vault-stat">
            <span className="vault-stat-val">
              {streak} / {bestStreak}
            </span>
            <span className="vault-stat-lbl">🔥 Streak / Best</span>
          </div>
        </div>

        <div className="vault-filter-stack">
          <div className="vault-level-tabs" role="tablist" aria-label="Divide cards by level">
            <button
              className={levelFilter === 'all' ? 'vault-level-tab active' : 'vault-level-tab'}
              onClick={() => setLevelFilter('all')}
            >
              All Levels <span className="vault-lvl-count">{cards.length}</span>
            </button>
            {LEVEL_ORDER.map((id) => {
              const lv = LEVEL_CONFIG[id]
              return (
                <button
                  key={id}
                  className={levelFilter === id ? `vault-level-tab active is-${id}` : `vault-level-tab is-${id}`}
                  onClick={() => setLevelFilter(id)}
                >
                  {lv.icon} {lv.label} <span className="vault-lvl-count">{levelCounts[id]}</span>
                </button>
              )
            })}
          </div>

          <div className="vault-filters" role="tablist" aria-label="Filter special cards by tier">
            {visibleFilters.map((f) => (
              <button
                key={f.id}
                className={filter === f.id ? 'vault-filter active' : 'vault-filter'}
                onClick={() => setFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Empty deck */}
      {cards.length === 0 ? (
        <div className="vault-empty">
          <div className="vault-empty-icon"><CardsIcon size={40} /></div>
          <h2>No Special Cards collected yet</h2>
          <p>
            Explorer (4): 1 Gold, 2–3 Silver · Navigator (4): 1 Ultra Rare, 2 Platinum · Master (3, 3:00 timer): 1 Ultra Rare, 2 Platinum. Later wins keep your streak only.
          </p>
          <button className="daily-btn-primary" onClick={onPlayToday}>
            Play Today&rsquo;s Landfall
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className="vault-empty">
          <p>No cards match this level and tier filter yet.</p>
        </div>
      ) : (
        <div className="vault-grid">
          {visible.map((card) => {
            const meta = cardEditionMeta(card.edition)
            const levelId = cardLevelOf(card)
            const levelMeta = LEVEL_CONFIG[levelId]
            const rarity = cardRarityOf(card)
            const rMeta = rarityMeta(rarity)
            const maxG = card.maxGuesses ?? levelMeta.maxGuesses
            return (
              <button
                key={card.id}
                className={`sc-card sc-card--${card.edition} is-${rarity}`}
                onClick={() => setSelectedId(card.id)}
              >
                {card.photoUrl && (
                  <div className="sc-card-photo" style={{ backgroundImage: `url(${card.photoUrl})` }} aria-hidden="true" />
                )}
                <div className="sc-card-tint" aria-hidden="true" />
                <div className="sc-card-scrim" aria-hidden="true" />
                <div className="sc-card-sheen" aria-hidden="true" />
                <div className="sc-card-inner">
                  <div className="sc-card-top">
                    <span className={`rarity-pill rarity-${rarity}`}>
                      {rMeta.icon} {rMeta.label}
                    </span>
                    <span className={`level-pill level-${levelId}`}>
                      {levelMeta.icon} {levelMeta.label}
                    </span>
                  </div>

                  <div className="sc-card-body">
                    <span className="sc-card-edition-tag">{meta.badge}</span>
                    {card.nativeTitle && card.nativeTitle !== card.city && (
                      <div className="sc-card-native">{card.nativeTitle}</div>
                    )}
                    <div className="sc-card-city">{card.city}</div>
                    <div className="sc-card-country">{card.countryLabel}</div>
                  </div>

                  <div className="sc-card-foot">
                    <span>{card.dateKey}</span>
                    <span>
                      {card.guessesUsed}/{maxG} · {card.bestKm} km
                    </span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}

      {/* Detailed card modal / showcase */}
      {selected && (() => {
        const levelId = cardLevelOf(selected)
        const levelMeta = LEVEL_CONFIG[levelId]
        const rarity = cardRarityOf(selected)
        const rMeta = rarityMeta(rarity)
        const maxG = selected.maxGuesses ?? levelMeta.maxGuesses
        return (
          <div className="vault-modal-backdrop" onClick={() => setSelectedId(null)}>
            <article
              className={`vault-modal sc-card--${selected.edition} is-${rarity}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="vault-modal-hero"
                style={selected.photoUrl ? { backgroundImage: `url(${selected.photoUrl})` } : undefined}
              >
                <div className="sc-card-tint" aria-hidden="true" />
                <div className="vault-modal-shade" />
                <button className="vault-modal-close" onClick={() => setSelectedId(null)} aria-label="Close card">
                  ×
                </button>
                <div className="vault-modal-badges">
                  <span className={`level-pill level-${levelId}`}>
                    {levelMeta.icon} {levelMeta.label}
                  </span>
                  <span className={`rarity-pill rarity-${rarity}`}>
                    {rMeta.icon} {rMeta.label}
                  </span>
                  <span className="sc-card-badge">{cardEditionMeta(selected.edition).title}</span>
                </div>
                <div className="vault-modal-titles">
                  {selected.nativeTitle && selected.nativeTitle !== selected.city && (
                    <span className="vault-modal-native">{selected.nativeTitle}</span>
                  )}
                  <h2>{selected.city}</h2>
                  <span>
                    {selected.countryLabel} · {selected.dateKey} · Solved {selected.guessesUsed}/{maxG} ({selected.bestKm} km)
                  </span>
                </div>
              </div>

              <div className="vault-modal-content">
                {selected.fact && <p className="vault-modal-fact">{selected.fact}</p>}

                {/* Edition-specific Special Card artifact */}
                {selected.edition === 'boarding_pass' && home && (
                  <div className="vault-artifact">
                    <div className="vault-artifact-title">🎫 Expedition Flight Route</div>
                    <div className="vault-artifact-row">
                      <span>
                        {home.name} → {selected.city}
                      </span>
                      <strong>
                        {Math.round(distanceKm(home.lat, home.lon, selected.lat, selected.lon)).toLocaleString()} km ·{' '}
                        {flightTimeText(distanceKm(home.lat, home.lon, selected.lat, selected.lon))}
                      </strong>
                    </div>
                  </div>
                )}

                {selected.edition === 'observatory' && (() => {
                  const sun = sunInfo(selected.dateKey, selected.lat, selected.lon)
                  const moon = moonPhase(new Date(`${selected.dateKey}T12:00:00Z`))
                  const guide = selected.lat >= 0 ? 'Polaris (North Star)' : 'Crux (Southern Cross)'
                  return (
                    <div className="vault-artifact">
                      <div className="vault-artifact-title">🔭 Sky Observatory</div>
                      <div className="vault-artifact-row">
                        <span>Daylight ({selected.dateKey})</span>
                        <strong>{sun.kind === 'normal' ? dayLength(sun.dayLengthMin) : sun.kind}</strong>
                      </div>
                      <div className="vault-artifact-row">
                        <span>Moon phase</span>
                        <strong>
                          {moon.emoji} {moon.name} ({moon.illumination}%)
                        </strong>
                      </div>
                      <div className="vault-artifact-row">
                        <span>Navigator star</span>
                        <strong>{guide}</strong>
                      </div>
                    </div>
                  )
                })()}

                {selected.edition === 'heritage' && (
                  <div className="vault-artifact">
                    <div className="vault-artifact-title">📜 Civic Archive</div>
                    <div className="vault-artifact-row">
                      <span>Hemisphere</span>
                      <strong>{hemisphereLabel(selected.lat, selected.lon)}</strong>
                    </div>
                    <div className="vault-artifact-row">
                      <span>Scale</span>
                      <strong>{populationBand(selected.population)}</strong>
                    </div>
                  </div>
                )}

                {selected.edition === 'parallel' && (() => {
                  const twin = findLatitudeTwin({
                    name: selected.city,
                    country: selected.country,
                    lat: selected.lat,
                    lng: selected.lon,
                    population: selected.population
                  })
                  const anti = findAntipodeSummary({ lat: selected.lat, lon: selected.lon })
                  return (
                    <div className="vault-artifact">
                      <div className="vault-artifact-title">🪞 Global Parallels</div>
                      {twin && (
                        <div className="vault-artifact-row">
                          <span>Same-latitude twin</span>
                          <strong>{twin.name}</strong>
                        </div>
                      )}
                      <div className="vault-artifact-row">
                        <span>Opposite side of Earth</span>
                        <strong>
                          {anti.city.name} ({anti.kmFromExact.toLocaleString()} km from exact point)
                        </strong>
                      </div>
                    </div>
                  )
                })()}

                {/* Editable personal memory note */}
                <label className="vault-note-field">
                  <span>Memory note</span>
                  <input
                    type="text"
                    maxLength={90}
                    placeholder="Add a short note on this card…"
                    value={selected.note ?? ''}
                    onChange={(e) => updateCard(selected.id, { note: e.target.value })}
                  />
                </label>

                <div className="vault-modal-actions">
                  <button className="daily-btn-secondary" onClick={() => inspectOnGlobe(selected)}>
                    <GlobeIcon size={14} /> Open on Weather Globe
                  </button>
                  <button className="daily-btn-primary" onClick={() => flyFromHome(selected)}>
                    <PlaneIcon size={14} /> Fly 3D Plane There
                  </button>
                </div>
              </div>
            </article>
          </div>
        )
      })()}
    </div>
  )
}

export default CardVault

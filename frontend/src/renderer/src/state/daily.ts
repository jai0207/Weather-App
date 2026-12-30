import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useLocations } from './locations'
import {
  chooseCardEdition,
  chooseCardRarity,
  effectiveStreak,
  formatCountry,
  LEVEL_CONFIG,
  nextStreakOnWin,
  todayKey,
  type DailyGuess,
  type DailyLevel,
  type SpecialCard,
  type StreakMode
} from '../utils/dailyLandfall'
import { compassBearingDeg, compassDirection, distanceKm, type WorldCity } from '../utils/worldCities'

export type DailyStatus = 'playing' | 'won' | 'lost'

interface DailyState {
  dateKey: string
  level: DailyLevel
  levelLocked: boolean
  timerEndsAt: number | null
  timedOut: boolean
  guesses: DailyGuess[]
  status: DailyStatus
  cards: SpecialCard[]
  streak: number
  bestStreak: number
  streakMode: StreakMode
  lastSolvedDate: string | null
  bestKmOverall: number | null
  ensureToday: () => void
  setLevel: (level: DailyLevel) => void
  expireTimer: () => void
  setStreakMode: (mode: StreakMode) => void
  submitGuess: (picked: WorldCity, target: WorldCity) => SpecialCard | null
  updateCard: (id: string, patch: Partial<Pick<SpecialCard, 'photoUrl' | 'nativeTitle' | 'fact' | 'note'>>) => void
}

type PersistedDaily = Pick<
  DailyState,
  | 'dateKey'
  | 'level'
  | 'levelLocked'
  | 'timerEndsAt'
  | 'timedOut'
  | 'guesses'
  | 'status'
  | 'cards'
  | 'streak'
  | 'bestStreak'
  | 'streakMode'
  | 'lastSolvedDate'
  | 'bestKmOverall'
>

const freshState = (): PersistedDaily => ({
  dateKey: todayKey(),
  level: 'medium',
  levelLocked: false,
  timerEndsAt: null,
  timedOut: false,
  guesses: [],
  status: 'playing',
  cards: [],
  streak: 0,
  bestStreak: 0,
  streakMode: 'gentle',
  lastSolvedDate: null,
  bestKmOverall: null
})

export const useDaily = create<DailyState>()(
  persist(
    (set, get) => ({
      ...freshState(),

      // Starts a fresh unlocked board on a new day while preserving cards, streak, and preferred level.
      ensureToday: () => {
        const s = get()
        const nowKey = todayKey()
        if (s.dateKey === nowKey) return
        const mode = s.streakMode ?? 'gentle'
        set({
          dateKey: nowKey,
          level: s.level ?? 'medium',
          levelLocked: false,
          timerEndsAt: null,
          timedOut: false,
          guesses: [],
          status: 'playing',
          streak: effectiveStreak(s.lastSolvedDate, nowKey, s.streak, mode)
        })
      },

      // Players choose 1 level per day before their first guess; once they guess, it locks until tomorrow.
      setLevel: (level) => {
        const s = get()
        if (s.levelLocked || s.guesses.length > 0 || s.status !== 'playing') return
        set({ level })
      },

      expireTimer: () => {
        const s = get()
        if (s.status !== 'playing' || !s.timerEndsAt || Date.now() < s.timerEndsAt) return
        const mode = s.streakMode ?? 'gentle'
        set({
          status: 'lost',
          timerEndsAt: null,
          timedOut: true,
          streak: mode === 'strict' ? 0 : effectiveStreak(s.lastSolvedDate, todayKey(), s.streak, mode)
        })
      },

      setStreakMode: (mode) =>
        set((s) => ({
          streakMode: mode,
          streak: effectiveStreak(s.lastSolvedDate, todayKey(), s.streak, mode)
        })),

      submitGuess: (picked, target) => {
        const s = get()
        const nowKey = todayKey()
        const sameDay = s.dateKey === nowKey
        const activeLevel: DailyLevel = s.level ?? 'medium'
        const cfg = LEVEL_CONFIG[activeLevel]
        const currentGuesses = sameDay ? s.guesses : []
        const currentStatus = sameDay ? s.status : 'playing'
        if (currentStatus !== 'playing') return null
        if (currentGuesses.some((g) => g.name === picked.name && g.country === picked.country)) return null

        const km = distanceKm(picked.lat, picked.lng, target.lat, target.lng)
        const arrow = compassDirection(picked.lat, picked.lng, target.lat, target.lng)
        const bearing = Math.round(compassBearingDeg(picked.lat, picked.lng, target.lat, target.lng))
        const nextGuesses: DailyGuess[] = [
          ...currentGuesses,
          { name: picked.name, country: picked.country, lat: picked.lat, lon: picked.lng, km, arrow, bearing }
        ]

        const exactCity = picked.name === target.name && picked.country === target.country
        const won = exactCity || km <= cfg.winKm
        const lost = !won && nextGuesses.length >= cfg.maxGuesses
        const nextStatus: DailyStatus = won ? 'won' : lost ? 'lost' : 'playing'

        let mintedCard: SpecialCard | null = null
        let nextCards = s.cards
        const mode = s.streakMode ?? 'gentle'
        let nextStreak = effectiveStreak(s.lastSolvedDate, nowKey, s.streak, mode)
        let nextBestStreak = s.bestStreak ?? nextStreak
        let nextLastSolved = s.lastSolvedDate

        if (won) {
          const id = `${nowKey}:${activeLevel}:${target.name}:${target.country}`
          const bestKm = Math.round(Math.min(...nextGuesses.map((g) => g.km)))
          const { edition, gold } = chooseCardEdition(target, nextGuesses.length, bestKm, nowKey)
          const rarity = chooseCardRarity(nextGuesses.length, activeLevel)
          if (
            rarity !== null &&
            !s.cards.some((c) => c.dateKey === nowKey && c.city === target.name && c.country === target.country)
          ) {
            mintedCard = {
              id,
              dateKey: nowKey,
              city: target.name,
              country: target.country,
              countryLabel: formatCountry(target.country),
              lat: target.lat,
              lon: target.lng,
              population: target.population,
              edition,
              rarity,
              level: activeLevel,
              maxGuesses: cfg.maxGuesses,
              gold,
              guessesUsed: nextGuesses.length,
              bestKm
            }
            nextCards = [mintedCard, ...s.cards]
          }
          nextStreak = nextStreakOnWin(s.lastSolvedDate, nowKey, s.streak, mode)
          nextBestStreak = Math.max(nextBestStreak, nextStreak)
          nextLastSolved = nowKey
          // Reward also lights up this city on the Fog-of-War globe!
          useLocations.getState().markVisited({
            name: target.name,
            country: target.country,
            lat: target.lat,
            lon: target.lng
          })
        } else if (lost && mode === 'strict') {
          nextStreak = 0
        }

        const minGuessKm = Math.round(km)
        const nextBestKm = s.bestKmOverall === null ? minGuessKm : Math.min(s.bestKmOverall, minGuessKm)
        const nextTimerEndsAt =
          nextStatus !== 'playing'
            ? null
            : s.timerEndsAt ?? (cfg.timeLimitSeconds ? Date.now() + cfg.timeLimitSeconds * 1000 : null)

        set({
          dateKey: nowKey,
          level: activeLevel,
          levelLocked: true,
          timerEndsAt: nextTimerEndsAt,
          timedOut: false,
          guesses: nextGuesses,
          status: nextStatus,
          cards: nextCards,
          streak: nextStreak,
          bestStreak: nextBestStreak,
          lastSolvedDate: nextLastSolved,
          bestKmOverall: nextBestKm
        })
        return mintedCard
      },

      updateCard: (id, patch) =>
        set((s) => ({
          cards: s.cards.map((c) => (c.id === id ? { ...c, ...patch } : c))
        }))
    }),
    {
      name: 'weatherwise-daily',
      version: 3,
      migrate: () => freshState()
    }
  )
)

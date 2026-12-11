import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useLocations } from './locations'
import {
  chooseCardEdition,
  chooseCardRarity,
  effectiveStreak,
  formatCountry,
  MAX_GUESSES,
  nextStreakOnWin,
  todayKey,
  WIN_KM,
  type DailyGuess,
  type SpecialCard,
  type StreakMode
} from '../utils/dailyLandfall'
import { compassBearingDeg, compassDirection, distanceKm, type WorldCity } from '../utils/worldCities'

export type DailyStatus = 'playing' | 'won' | 'lost'

interface DailyState {
  dateKey: string
  guesses: DailyGuess[]
  status: DailyStatus
  cards: SpecialCard[]
  streak: number
  bestStreak: number
  streakMode: StreakMode
  lastSolvedDate: string | null
  bestKmOverall: number | null
  ensureToday: () => void
  setStreakMode: (mode: StreakMode) => void
  submitGuess: (picked: WorldCity, target: WorldCity) => SpecialCard | null
  updateCard: (id: string, patch: Partial<Pick<SpecialCard, 'photoUrl' | 'nativeTitle' | 'fact' | 'note'>>) => void
}

type PersistedDaily = Pick<
  DailyState,
  'dateKey' | 'guesses' | 'status' | 'cards' | 'streak' | 'bestStreak' | 'streakMode' | 'lastSolvedDate' | 'bestKmOverall'
>

const freshState = (): PersistedDaily => ({
  dateKey: todayKey(),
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

      // Starts a fresh board on a new day and applies the user's chosen streak rule.
      ensureToday: () => {
        const s = get()
        const nowKey = todayKey()
        if (s.dateKey === nowKey) return
        const mode = s.streakMode ?? 'gentle'
        set({
          dateKey: nowKey,
          guesses: [],
          status: 'playing',
          streak: effectiveStreak(s.lastSolvedDate, nowKey, s.streak, mode)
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
        const won = exactCity || km <= WIN_KM
        const lost = !won && nextGuesses.length >= MAX_GUESSES
        const nextStatus: DailyStatus = won ? 'won' : lost ? 'lost' : 'playing'

        let mintedCard: SpecialCard | null = null
        let nextCards = s.cards
        const mode = s.streakMode ?? 'gentle'
        let nextStreak = effectiveStreak(s.lastSolvedDate, nowKey, s.streak, mode)
        let nextBestStreak = s.bestStreak ?? nextStreak
        let nextLastSolved = s.lastSolvedDate

        if (won) {
          const id = `${nowKey}:${target.name}:${target.country}`
          const bestKm = Math.round(Math.min(...nextGuesses.map((g) => g.km)))
          const { edition, gold } = chooseCardEdition(target, nextGuesses.length, bestKm, nowKey)
          const rarity = chooseCardRarity(nextGuesses.length)
          if (!s.cards.some((c) => c.id === id)) {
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

        set({
          dateKey: nowKey,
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

import type { ConditionCode } from '../api/types' // we only need the type, so "import type"

// The look for one weather condition.
interface ConditionLook {
  background: string // layered radial + directional sky gradient
  accent: string     // primary highlight color matched to this sky
  accentSoft: string // translucent halo / pill tint for this sky
}

interface ConditionTheme {
  day: ConditionLook
  night: ConditionLook
  icon: string // an emoji for now; real icons can come later
}

// "Record<ConditionCode, ...>" forces us to define a theme for EVERY condition code.
// Multi-layer gradients add atmospheric depth (solar bloom, moonlight, storm sheen) while keeping text sharp.
const themes: Record<ConditionCode, ConditionTheme> = {
  clear: {
    day: {
      background:
        'radial-gradient(circle at 82% 16%, rgba(255, 214, 130, 0.34), transparent 44%), linear-gradient(155deg, #103b7a 0%, #1d5fae 48%, #3c91d8 100%)',
      accent: '#ffd166',
      accentSoft: 'rgba(255, 209, 102, 0.24)'
    },
    night: {
      background:
        'radial-gradient(circle at 78% 18%, rgba(130, 172, 255, 0.22), transparent 46%), linear-gradient(155deg, #060b1c 0%, #0e1d42 52%, #1b2f66 100%)',
      accent: '#93c5fd',
      accentSoft: 'rgba(147, 197, 253, 0.22)'
    },
    icon: '☀️'
  },
  partly_cloudy: {
    day: {
      background:
        'radial-gradient(circle at 80% 18%, rgba(255, 226, 170, 0.2), transparent 44%), linear-gradient(155deg, #1b3c62 0%, #2e5d8c 52%, #5284b0 100%)',
      accent: '#8ad4ff',
      accentSoft: 'rgba(138, 212, 255, 0.22)'
    },
    night: {
      background:
        'radial-gradient(circle at 76% 20%, rgba(120, 160, 235, 0.18), transparent 48%), linear-gradient(155deg, #091122 0%, #162340 52%, #28395e 100%)',
      accent: '#8cb4ff',
      accentSoft: 'rgba(140, 180, 255, 0.22)'
    },
    icon: '⛅'
  },
  cloudy: {
    day: {
      background:
        'radial-gradient(circle at 22% 18%, rgba(226, 236, 248, 0.14), transparent 48%), linear-gradient(155deg, #273342 0%, #405163 55%, #607486 100%)',
      accent: '#cbd5e1',
      accentSoft: 'rgba(203, 213, 225, 0.2)'
    },
    night: {
      background:
        'radial-gradient(circle at 24% 20%, rgba(148, 163, 184, 0.14), transparent 48%), linear-gradient(155deg, #0d121b 0%, #1a2330 55%, #2b3746 100%)',
      accent: '#94a3b8',
      accentSoft: 'rgba(148, 163, 184, 0.2)'
    },
    icon: '☁️'
  },
  rain: {
    day: {
      background:
        'radial-gradient(circle at 75% 15%, rgba(103, 232, 249, 0.16), transparent 46%), linear-gradient(155deg, #122234 0%, #1f3954 52%, #325573 100%)',
      accent: '#67e8f9',
      accentSoft: 'rgba(103, 232, 249, 0.22)'
    },
    night: {
      background:
        'radial-gradient(circle at 75% 15%, rgba(56, 189, 248, 0.15), transparent 48%), linear-gradient(155deg, #070e18 0%, #101f31 55%, #1d344a 100%)',
      accent: '#5eead4',
      accentSoft: 'rgba(94, 234, 212, 0.2)'
    },
    icon: '🌧️'
  },
  thunderstorm: {
    day: {
      background:
        'radial-gradient(circle at 72% 18%, rgba(167, 139, 250, 0.24), transparent 46%), linear-gradient(155deg, #101424 0%, #212846 52%, #333e63 100%)',
      accent: '#c4b5fd',
      accentSoft: 'rgba(196, 181, 253, 0.24)'
    },
    night: {
      background:
        'radial-gradient(circle at 72% 18%, rgba(139, 92, 246, 0.22), transparent 48%), linear-gradient(155deg, #050710 0%, #12152a 55%, #1f2442 100%)',
      accent: '#a78bfa',
      accentSoft: 'rgba(167, 139, 250, 0.24)'
    },
    icon: '⛈️'
  },
  snow: {
    day: {
      background:
        'radial-gradient(circle at 22% 18%, rgba(224, 242, 254, 0.22), transparent 46%), linear-gradient(155deg, #2b425c 0%, #466482 55%, #6b8ca8 100%)',
      accent: '#bae6fd',
      accentSoft: 'rgba(186, 230, 253, 0.24)'
    },
    night: {
      background:
        'radial-gradient(circle at 22% 18%, rgba(186, 230, 253, 0.16), transparent 48%), linear-gradient(155deg, #101b2b 0%, #20324a 55%, #37516e 100%)',
      accent: '#bae6fd',
      accentSoft: 'rgba(186, 230, 253, 0.22)'
    },
    icon: '❄️'
  },
  fog: {
    day: {
      background:
        'radial-gradient(circle at 26% 24%, rgba(153, 246, 228, 0.16), transparent 50%), linear-gradient(155deg, #2f3b40 0%, #48585d 55%, #677a7e 100%)',
      accent: '#99f6e4',
      accentSoft: 'rgba(153, 246, 228, 0.2)'
    },
    night: {
      background:
        'radial-gradient(circle at 26% 24%, rgba(94, 234, 212, 0.12), transparent 50%), linear-gradient(155deg, #0f1518 0%, #1c272b 55%, #2f3f43 100%)',
      accent: '#7dd3c8',
      accentSoft: 'rgba(125, 211, 200, 0.2)'
    },
    icon: '🌁'
  }
}

// Icons that change at night: a sun at night looks wrong. Other conditions keep their day icon.
const NIGHT_ICONS: Partial<Record<ConditionCode, string>> = {
  clear: '🌙',         // clear night sky
  partly_cloudy: '☁️'  // the sun half behind a cloud makes no sense at night
}

// Returns the background, adaptive accent colors, and icon for a condition, choosing day or night.
export function getTheme(
  code: ConditionCode,
  isDay: boolean
): { background: string; accent: string; accentSoft: string; icon: string } {
  const theme = themes[code]
  const look = isDay ? theme.day : theme.night
  return {
    background: look.background,
    accent: look.accent,
    accentSoft: look.accentSoft,
    icon: isDay ? theme.icon : (NIGHT_ICONS[code] ?? theme.icon)
  }
}

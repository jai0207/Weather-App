import { useId } from 'react'
import type { ConditionCode } from '../api/types'
import './conditionIcon.css'

interface ConditionIconProps {
  code: ConditionCode
  isDay?: boolean
  size?: number
  className?: string
}

/**
 * Animated weather icon matching our glass UI and condition accents,
 * replacing OS-dependent emoji glyphs.
 */
function ConditionIcon({
  code,
  isDay = true,
  size = 24,
  className
}: ConditionIconProps): React.JSX.Element {
  const uid = useId().replace(/:/g, '')
  const sunId = `ci-sun-${uid}`
  const moonId = `ci-moon-${uid}`
  const cloudId = `ci-cloud-${uid}`
  const stormId = `ci-storm-${uid}`

  const classes = ['cond-icon', `cond-${code}`, isDay ? 'is-day' : 'is-night', className]
    .filter(Boolean)
    .join(' ')

  return (
    <svg
      className={classes}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={sunId} x1="12" y1="8" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffe58f" />
          <stop offset="100%" stopColor="#ff9f43" />
        </linearGradient>
        <linearGradient id={moonId} x1="14" y1="10" x2="34" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#eef6ff" />
          <stop offset="100%" stopColor="#8ec5ff" />
        </linearGradient>
        <linearGradient id={cloudId} x1="14" y1="16" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#cbd8eb" />
        </linearGradient>
        <linearGradient id={stormId} x1="14" y1="14" x2="36" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#b8c6de" />
          <stop offset="100%" stopColor="#64748b" />
        </linearGradient>
      </defs>

      {/* Clear Day: glowing sun with rotating rays */}
      {code === 'clear' && isDay && (
        <g className="ci-sun-group">
          <g className="ci-rays" stroke="#ffd166" strokeWidth="2.6" strokeLinecap="round">
            <line x1="24" y1="5" x2="24" y2="9.5" />
            <line x1="24" y1="38.5" x2="24" y2="43" />
            <line x1="5" y1="24" x2="9.5" y2="24" />
            <line x1="38.5" y1="24" x2="43" y2="24" />
            <line x1="10.6" y1="10.6" x2="13.8" y2="13.8" />
            <line x1="34.2" y1="34.2" x2="37.4" y2="37.4" />
            <line x1="37.4" y1="10.6" x2="34.2" y2="13.8" />
            <line x1="13.8" y1="34.2" x2="10.6" y2="37.4" />
          </g>
          <circle cx="24" cy="24" r="10.2" fill={`url(#${sunId})`} className="ci-sun-core" />
        </g>
      )}

      {/* Clear Night: crescent moon + twinkling stars */}
      {code === 'clear' && !isDay && (
        <g>
          <path
            className="ci-moon"
            d="M31.5 29.8A11.5 11.5 0 0 1 18.2 12.2a11.8 11.8 0 1 0 17.6 15.6c-1.3.9-2.8 1.6-4.3 2z"
            fill={`url(#${moonId})`}
          />
          <circle className="ci-star ci-star-1" cx="35" cy="12" r="1.6" fill="#dbeafe" />
          <circle className="ci-star ci-star-2" cx="39" cy="19" r="1.2" fill="#93c5fd" />
        </g>
      )}

      {/* Partly Cloudy Day: sun peeking behind floating cloud */}
      {code === 'partly_cloudy' && isDay && (
        <g>
          <g className="ci-sun-peek">
            <circle cx="18" cy="17.5" r="7.5" fill={`url(#${sunId})`} />
            <g stroke="#ffd166" strokeWidth="2.1" strokeLinecap="round">
              <line x1="18" y1="6.2" x2="18" y2="8.4" />
              <line x1="8" y1="17.5" x2="10.2" y2="17.5" />
              <line x1="10.2" y1="9.8" x2="11.8" y2="11.4" />
              <line x1="25.8" y1="9.8" x2="24.2" y2="11.4" />
            </g>
          </g>
          <path
            className="ci-cloud"
            d="M17 36h18.5a6.5 6.5 0 0 0 1.1-12.9A8.5 8.5 0 0 0 20 20.5a6.5 6.5 0 0 0-3 15.5z"
            fill={`url(#${cloudId})`}
          />
        </g>
      )}

      {/* Partly Cloudy Night: moon peeking behind floating cloud */}
      {code === 'partly_cloudy' && !isDay && (
        <g>
          <path
            className="ci-moon"
            d="M21 10.5a7.5 7.5 0 0 0 5.4 9.2 7.6 7.6 0 1 1-9.9-9.9A7.5 7.5 0 0 0 21 10.5z"
            fill={`url(#${moonId})`}
          />
          <circle className="ci-star ci-star-1" cx="34" cy="12" r="1.3" fill="#dbeafe" />
          <path
            className="ci-cloud"
            d="M17 36h18.5a6.5 6.5 0 0 0 1.1-12.9A8.5 8.5 0 0 0 20 20.5a6.5 6.5 0 0 0-3 15.5z"
            fill={`url(#${cloudId})`}
          />
        </g>
      )}

      {/* Cloudy: layered softly drifting clouds */}
      {code === 'cloudy' && (
        <g>
          <path
            className="ci-cloud-back"
            d="M15 27h16a5.5 5.5 0 0 0 .8-10.9 7.2 7.2 0 0 0-14-1.7A5.5 5.5 0 0 0 15 27z"
            fill="#94a3b8"
            opacity="0.72"
          />
          <path
            className="ci-cloud"
            d="M13 35.5h21a6.5 6.5 0 0 0 1.1-12.9 8.8 8.8 0 0 0-17.1-2.1 6.5 6.5 0 0 0-5 15z"
            fill={`url(#${cloudId})`}
          />
        </g>
      )}

      {/* Rain: drifting cloud + staggered raindrops */}
      {code === 'rain' && (
        <g>
          <path
            className="ci-cloud"
            d="M13 30h21a6 6 0 0 0 1-11.9 8.2 8.2 0 0 0-16-2A6 6 0 0 0 13 30z"
            fill={`url(#${stormId})`}
          />
          <g stroke="#67e8f9" strokeWidth="2.4" strokeLinecap="round">
            <line className="ci-drop ci-drop-1" x1="17" y1="33" x2="15" y2="39" />
            <line className="ci-drop ci-drop-2" x1="24" y1="34" x2="22" y2="40" />
            <line className="ci-drop ci-drop-3" x1="31" y1="33" x2="29" y2="39" />
          </g>
        </g>
      )}

      {/* Thunderstorm: storm cloud + pulsing lightning bolt + rain */}
      {code === 'thunderstorm' && (
        <g>
          <path
            className="ci-cloud"
            d="M13 29h21a6 6 0 0 0 1-11.9 8.2 8.2 0 0 0-16-2A6 6 0 0 0 13 29z"
            fill={`url(#${stormId})`}
          />
          <polygon
            className="ci-bolt"
            points="25,25 19.5,34 24,34 22,43 30,32 25.5,32"
            fill="#fde047"
          />
          <line className="ci-drop ci-drop-1" x1="15" y1="32" x2="13.5" y2="37.5" stroke="#7dd3fc" strokeWidth="2.2" strokeLinecap="round" />
          <line className="ci-drop ci-drop-3" x1="33" y1="32" x2="31.5" y2="37.5" stroke="#7dd3fc" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {/* Snow: icy cloud + swaying flakes */}
      {code === 'snow' && (
        <g>
          <path
            className="ci-cloud"
            d="M13 30h21a6 6 0 0 0 1-11.9 8.2 8.2 0 0 0-16-2A6 6 0 0 0 13 30z"
            fill={`url(#${cloudId})`}
          />
          <circle className="ci-flake ci-flake-1" cx="17" cy="36" r="2.1" fill="#e0f2fe" />
          <circle className="ci-flake ci-flake-2" cx="24.5" cy="38.5" r="2.2" fill="#bae6fd" />
          <circle className="ci-flake ci-flake-3" cx="31.5" cy="35.5" r="2.0" fill="#e0f2fe" />
        </g>
      )}

      {/* Fog: soft mist layers sliding gently */}
      {code === 'fog' && (
        <g>
          <path
            className="ci-cloud"
            d="M14 26.5h19.5a5.5 5.5 0 0 0 .9-10.9 7.6 7.6 0 0 0-14.8-1.8 5.5 5.5 0 0 0-5.6 12.7z"
            fill={`url(#${cloudId})`}
            opacity="0.88"
          />
          <g stroke="#cbd5e1" strokeWidth="2.6" strokeLinecap="round">
            <line className="ci-mist ci-mist-1" x1="10" y1="31.5" x2="35" y2="31.5" opacity="0.82" />
            <line className="ci-mist ci-mist-2" x1="14" y1="36.5" x2="39" y2="36.5" opacity="0.64" />
            <line className="ci-mist ci-mist-3" x1="11" y1="41.5" x2="31" y2="41.5" opacity="0.48" />
          </g>
        </g>
      )}
    </svg>
  )
}

export default ConditionIcon

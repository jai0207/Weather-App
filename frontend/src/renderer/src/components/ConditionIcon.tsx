import { useId } from 'react'                                  // unique ids for the moon mask
import type { ConditionCode } from '../api/types'              // clear, rain, snow, ...
import './conditionIcon.css'                                   // the animations

interface ConditionIconProps {
  code: ConditionCode                                          // which weather
  isDay: boolean                                               // day or night
  size?: number | string                                       // default "1em": follows the text size
  animated?: boolean                                           // false = a still picture
  className?: string                                           // extra class from the caller
}

// Colors, taken from the app's palette.
const SUN = '#ffd45e'                                          // sun body
const RAY = '#ffb938'                                          // sun rays
const MOON = '#e8eeff'                                         // moon body
const CLOUD = '#f4f8ff'                                        // front cloud
const CLOUD_DARK = '#c5cfdd'                                   // stormy or back cloud
const DROP = '#7cc4ff'                                         // rain (the accent sky blue)
const BOLT = '#ffd84a'                                         // lightning

// One cloud, drawn in a 64 x 64 box (about x 13 to 56, y 21 to 49).
function Cloud({ fill = CLOUD }: { fill?: string }): React.JSX.Element {
  return (
    <g fill={fill}>
      <circle cx="22" cy="40" r="9" />
      <circle cx="34" cy="33" r="12" />
      <circle cx="47" cy="40" r="9" />
      <rect x="22" y="40" width="25" height="9" />
    </g>
  )
}

// The sun, centred on (cx, cy). The rays turn slowly.
function Sun({ cx, cy, scale = 1 }: { cx: number; cy: number; scale?: number }): React.JSX.Element {
  return (
    <g transform={`translate(${cx} ${cy}) scale(${scale})`}>
      <g className="ci-spin" stroke={RAY} strokeWidth="3" strokeLinecap="round">
        {Array.from({ length: 8 }, (_, i) => (
          <line key={i} x1="0" y1="-15" x2="0" y2="-21" transform={`rotate(${i * 45})`} />
        ))}
      </g>
      <circle r="10" fill={SUN} />
    </g>
  )
}

// The moon as a crescent (a circle with a bite taken out), plus two twinkling stars.
function Moon({ cx, cy, scale = 1, maskId }: { cx: number; cy: number; scale?: number; maskId: string }): React.JSX.Element {
  return (
    <g transform={`translate(${cx} ${cy}) scale(${scale})`}>
      <mask id={maskId}>
        <rect x="-30" y="-30" width="60" height="60" fill="#fff" />
        <circle cx="9" cy="-7" r="13" fill="#000" />
      </mask>
      <circle r="17" fill={MOON} mask={`url(#${maskId})`} />
      <circle className="ci-twinkle" cx="16" cy="-14" r="1.6" fill={MOON} />
      <circle className="ci-twinkle" cx="21" cy="3" r="1.1" fill={MOON} style={{ animationDelay: '1.2s' }} />
    </g>
  )
}

function ConditionIcon({ code, isDay, size = '1em', animated = true, className }: ConditionIconProps): React.JSX.Element {
  const maskId = `ci-m-${useId().replace(/[^a-zA-Z0-9]/g, '')}` // safe id for url(#...)

  let art: React.JSX.Element
  switch (code) {
    case 'clear':
      art = isDay ? <Sun cx={32} cy={32} /> : <Moon cx={32} cy={34} maskId={maskId} />
      break
    case 'partly_cloudy':
      art = (
        <>
          {isDay ? <Sun cx={24} cy={24} scale={0.8} /> : <Moon cx={25} cy={25} scale={0.8} maskId={maskId} />}
          <g transform="translate(4 7)">
            <g className="ci-drift"><Cloud /></g>
          </g>
        </>
      )
      break
    case 'cloudy':
      art = (
        <>
          <g transform="translate(10 -8) scale(0.8)"><Cloud fill="#aebbcf" /></g>
          <g transform="translate(0 3)"><g className="ci-drift"><Cloud /></g></g>
        </>
      )
      break
    case 'rain':
      art = (
        <>
          <g transform="translate(0 -6)"><Cloud fill="#dfe8f5" /></g>
          {[24, 34, 44].map((x, i) => (
            <line key={x} className="ci-drop" x1={x} y1="47" x2={x - 2} y2="53" stroke={DROP} strokeWidth="3" strokeLinecap="round" style={{ animationDelay: `${i * 0.35}s` }} />
          ))}
        </>
      )
      break
    case 'thunderstorm':
      art = (
        <>
          <g transform="translate(0 -6)"><Cloud fill={CLOUD_DARK} /></g>
          <polygon className="ci-flash" points="34,42 26,54 32,54 29,62 40,49 34,49 38,42" fill={BOLT} />
        </>
      )
      break
    case 'snow':
      art = (
        <>
          <g transform="translate(0 -6)"><Cloud fill="#e6eefb" /></g>
          {[24, 34, 44].map((x, i) => (
            <circle key={x} className="ci-flake" cx={x} cy={i === 1 ? 52 : 49} r="2.4" fill="#fff" style={{ animationDelay: `${i * 0.7}s` }} />
          ))}
        </>
      )
      break
    default: // fog
      art = (
        <>
          <g transform="translate(0 -6)"><Cloud fill="#d9e1ea" /></g>
          <g stroke="#d5dee6" strokeWidth="3" strokeLinecap="round">
            <line className="ci-fog" x1="16" y1="48" x2="46" y2="48" />
            <line className="ci-fog" x1="22" y1="54" x2="52" y2="54" style={{ animationDelay: '1.2s' }} />
            <line className="ci-fog" x1="16" y1="60" x2="40" y2="60" style={{ animationDelay: '2.4s' }} />
          </g>
        </>
      )
  }

  return (
    <svg
      className={`ci${animated ? '' : ' ci-still'}${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      {art}
    </svg>
  )
}

export default ConditionIcon // lets the screens import it
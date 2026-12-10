import { toPoints, smoothPath } from '../../utils/curve' // our two math helpers

// The drawing box size. SVG scales it to fit the real width, so these are just "units".
const WIDTH = 700
const HEIGHT = 120

// Props: the list of temperatures and which day is selected.
interface TemperatureCurveProps {
  temps: number[]
  selectedIndex: number
}

function TemperatureCurve({ temps, selectedIndex }: TemperatureCurveProps): React.JSX.Element {
  // Convert temperatures to coordinates, keeping 22 units of space at top and bottom.
  const points = toPoints(temps, WIDTH, HEIGHT, 22)
  const linePath = smoothPath(points)
  const areaPath =
    linePath && points.length >= 2
      ? `${linePath} L ${points[points.length - 1].x} ${HEIGHT} L ${points[0].x} ${HEIGHT} Z`
      : ''

  // The point where the glowing dot should sit.
  const selected = points[selectedIndex]

  return (
    <div className="curve">
      {/* viewBox sets the internal coordinate system. "none" lets the drawing stretch to any width. */}
      <svg className="curve-svg" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id="curveAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--weather-accent, #ffffff)" stopOpacity="0.28" />
            <stop offset="75%" stopColor="#ffffff" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="curveLineGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(255, 255, 255, 0.78)" />
            <stop offset="50%" stopColor="var(--weather-accent, #ffffff)" />
            <stop offset="100%" stopColor="rgba(255, 255, 255, 0.86)" />
          </linearGradient>
        </defs>

        {/* Subtle vertical day ticks; the selected day gets a stronger drop line. */}
        {points.map((p, idx) => (
          <line
            key={idx}
            x1={p.x}
            y1={idx === selectedIndex ? p.y : 16}
            x2={p.x}
            y2={HEIGHT}
            className={idx === selectedIndex ? 'curve-guide active' : 'curve-guide'}
            vectorEffect="non-scaling-stroke"
          />
        ))}

        {/* Soft translucent gradient fill beneath the 7-day curve. */}
        {areaPath && <path className="curve-area" d={areaPath} fill="url(#curveAreaGrad)" />}

        {/* vectorEffect keeps the line thickness constant even when the drawing stretches. */}
        <path
          className="curve-line"
          d={linePath}
          stroke="url(#curveLineGrad)"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {/* The dot is a normal HTML element, not part of the SVG, so stretching can't squash it into an oval.
          Its position is a percentage of the container, so it moves with the window size. */}
      {selected && (
        <div
          className="curve-dot"
          style={{ left: `${(selected.x / WIDTH) * 100}%`, top: `${(selected.y / HEIGHT) * 100}%` }}
        />
      )}
    </div>
  )
}

export default TemperatureCurve // lets Dashboard.tsx import it

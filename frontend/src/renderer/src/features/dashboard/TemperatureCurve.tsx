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
  // Convert temperatures to coordinates, keeping 20 units of space at top and bottom.
  const points = toPoints(temps, WIDTH, HEIGHT, 20)

  // The point where the glowing dot should sit.
  const selected = points[selectedIndex]

  return (
    <div className="curve">
      {/* viewBox sets the internal coordinate system. "none" lets the drawing stretch to any width. */}
      <svg className="curve-svg" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none">
        {/* vectorEffect keeps the line thickness constant even when the drawing stretches. */}
        <path className="curve-line" d={smoothPath(points)} vectorEffect="non-scaling-stroke" />
      </svg>

      {/* The dot is a normal HTML element, not part of the SVG, so stretching can't squash it into an oval.
          Its position is a percentage of the container, so it moves with the window size. */}
      <div
        className="curve-dot"
        style={{ left: `${(selected.x / WIDTH) * 100}%`, top: `${(selected.y / HEIGHT) * 100}%` }}
      />
    </div>
  )
}

export default TemperatureCurve // lets Dashboard.tsx import it
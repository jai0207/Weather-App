// A point on the drawing canvas. x goes left to right, y goes TOP to bottom.
export interface Point {
  x: number
  y: number
}

// Turns a list of temperatures into x/y coordinates inside a width x height box.
export function toPoints(values: number[], width: number, height: number, padding: number): Point[] {
  const min = Math.min(...values)           // coldest value; "..." spreads the list into separate arguments
  const max = Math.max(...values)           // warmest value
  const range = max - min || 1              // "|| 1" avoids dividing by zero if all values are equal

  return values.map((value, i) => ({        // build one point per value
    // Put each point in the CENTER of its slot, so it lines up with its weekday button.
    x: ((i + 0.5) / values.length) * width,
    // (value - min) / range gives 0..1. SVG's y grows downward, so "1 -" flips it:
    // warmer days end up higher on screen. "padding" keeps the line off the edges.
    y: padding + (1 - (value - min) / range) * (height - padding * 2)
  }))
}

// Builds an SVG path string that passes smoothly through every point.
// This uses the Catmull-Rom to Bezier trick: each segment gets two control points
// calculated from the neighboring points, which makes the curve flow without sharp corners.
export function smoothPath(points: Point[]): string {
  if (points.length < 2) return ''                          // a line needs at least 2 points

  let d = `M ${points[0].x} ${points[0].y}`                 // "M" = move the pen to the first point

  for (let i = 0; i < points.length - 1; i++) {             // one curved segment between each pair
    const p0 = points[i - 1] ?? points[i]                   // point before; at the start, reuse the first
    const p1 = points[i]                                    // segment start
    const p2 = points[i + 1]                                // segment end
    const p3 = points[i + 2] ?? p2                          // point after; at the end, reuse the last

    const c1x = p1.x + (p2.x - p0.x) / 6                    // first control point: pulled along the
    const c1y = p1.y + (p2.y - p0.y) / 6                    // direction from p0 to p2
    const c2x = p2.x - (p3.x - p1.x) / 6                    // second control point: mirrored at the end
    const c2y = p2.y - (p3.y - p1.y) / 6

    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}` // "C" = draw a cubic Bezier curve
  }

  return d                                                  // the finished path text
}
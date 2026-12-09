import { useEffect, useRef } from 'react'                 // React hooks
import type { ConditionCode } from '../../api/types'      // clear, rain, snow, ...

// One moving particle (a raindrop, a snowflake or a mist cloud).
interface Particle {
  x: number      // position from the left, in pixels
  y: number      // position from the top, in pixels
  speed: number  // how fast it falls or drifts, pixels per second
  size: number   // length of a drop, radius of a flake or a cloud
  phase: number  // random start for the swaying of snow
}

const MAX = 120                                           // never more than this many particles

// Which effect each weather gets.
function kindOf(code: ConditionCode): 'rain' | 'snow' | 'mist' | 'none' {
  if (code === 'rain' || code === 'thunderstorm') return 'rain'
  if (code === 'snow') return 'snow'
  if (code === 'fog' || code === 'cloudy' || code === 'partly_cloudy') return 'mist'
  return 'none'                                           // clear sky: nothing falls
}

function WeatherParticles({ code }: { code: ConditionCode }): React.JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null)             // the drawing surface

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return undefined                 // nothing to draw on

    const kind = kindOf(code)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches // user asked for no motion
    if (kind === 'none' || reduced) return undefined      // draw nothing

    const dpr = Math.min(window.devicePixelRatio, 1.5)    // cap sharpness to stay light
    let w = 0                                             // width in CSS pixels
    let h = 0                                             // height in CSS pixels

    // Match the canvas to its size on screen.
    const resize = (): void => {
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)              // draw in CSS pixels
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    // Create the particles once.
    const count = kind === 'mist' ? 8 : kind === 'snow' ? 90 : MAX
    const particles: Particle[] = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      speed:
        kind === 'rain' ? 900 + Math.random() * 400       // rain falls fast
        : kind === 'snow' ? 40 + Math.random() * 50       // snow floats down
        : 12 + Math.random() * 14,                        // mist barely drifts
      size:
        kind === 'rain' ? 12 + Math.random() * 10         // drop length
        : kind === 'snow' ? 1.5 + Math.random() * 2       // flake radius
        : 120 + Math.random() * 140,                      // cloud radius
      phase: Math.random() * Math.PI * 2
    }))

    const storm = code === 'thunderstorm'
    let flash = 0                                         // brightness of the current lightning flash
    let nextFlash = performance.now() + 5000 + Math.random() * 8000 // when the next one comes
    let last = performance.now()                          // time of the previous frame
    let frame = 0                                         // id of the animation frame

    const draw = (now: number): void => {
      const dt = Math.min((now - last) / 1000, 0.05)      // seconds since the last frame (capped)
      last = now
      ctx.clearRect(0, 0, w, h)

      for (const p of particles) {
        if (kind === 'rain') {
          p.y += p.speed * dt
          p.x -= 150 * dt                                 // a slight slant
          if (p.y > h + 30) { p.y = -30; p.x = Math.random() * (w + 200) } // back to the top
          if (p.x < -30) p.x = w + 30
          ctx.strokeStyle = 'rgba(200, 220, 255, 0.45)'
          ctx.lineWidth = 1.2
          ctx.beginPath()
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(p.x + 2.2, p.y - p.size)             // the drop is a short slanted line
          ctx.stroke()
        } else if (kind === 'snow') {
          p.y += p.speed * dt
          p.x += Math.sin(now / 1000 + p.phase) * 18 * dt // gentle sway
          if (p.y > h + 10) { p.y = -10; p.x = Math.random() * w }
          ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
          ctx.fill()
        } else {
          p.x += p.speed * dt                             // mist drifts sideways
          if (p.x - p.size > w) p.x = -p.size             // and comes back on the other side
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size)
          g.addColorStop(0, 'rgba(255, 255, 255, 0.10)')
          g.addColorStop(1, 'rgba(255, 255, 255, 0)')
          ctx.fillStyle = g
          ctx.fillRect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2)
        }
      }

      // Lightning: a brief white flash that fades quickly.
      if (storm) {
        if (now > nextFlash) {
          flash = 1
          nextFlash = now + 6000 + Math.random() * 10000
        }
        if (flash > 0.01) {
          ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.3})`
          ctx.fillRect(0, 0, w, h)
          flash *= 0.9
        }
      }

      frame = requestAnimationFrame(draw)
    }

    // Stop drawing while the window is hidden, start again when it comes back.
    const onVisibility = (): void => {
      cancelAnimationFrame(frame)
      if (!document.hidden) {
        last = performance.now()
        frame = requestAnimationFrame(draw)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    frame = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', onVisibility)
      observer.disconnect()
    }
  }, [code])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 1 }}
    />
  )
}

export default WeatherParticles
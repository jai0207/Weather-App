import { useEffect, useRef } from 'react'                   // React hooks
import Globe from 'globe.gl'                                // the 3D globe library (built on three.js)
       // saved cities + active city
import dayTexture from '../../assets/earth/blue-marble.jpg' // satellite photo of Earth
import bumpTexture from '../../assets/earth/topology.png'   // height map: makes mountains look raised
import skyTexture from '../../assets/earth/night-sky.png'   // star field behind the globe

function EarthGlobe(): React.JSX.Element {
  // A reference to the <div> that will contain the 3D canvas.
  const containerRef = useRef<HTMLDivElement>(null)

  // Saved cities, the active one, and the action that changes it.

  // Runs once after the <div> exists: creates the globe.
  useEffect(() => {
    const container = containerRef.current
    if (!container) return // nothing to draw into yet

    // Create the globe inside the container and set its look.
    const globe = new Globe(container)
      .globeImageUrl(dayTexture)              // wrap the satellite photo around the sphere
      .bumpImageUrl(bumpTexture)              // add terrain relief
      .backgroundImageUrl(skyTexture)         // stars in the background
      .showAtmosphere(true)                   // thin blue glow around the edge
      .atmosphereColor('#6fb1ff')             // glow color
      .atmosphereAltitude(0.18)               // glow thickness
      .width(container.clientWidth)           // match the container size
      .height(container.clientHeight)

    // Slow automatic spin; the user can still drag to rotate.
    const controls = globe.controls()
    controls.autoRotate = true
    controls.autoRotateSpeed = 0.4

    // Keep the canvas sized correctly when the window is resized.
    const observer = new ResizeObserver(() => {
      globe.width(container.clientWidth).height(container.clientHeight)
    })
    observer.observe(container)

    // Cleanup: runs when the component is removed, so we don't leak GPU memory.
    return () => {
      observer.disconnect()
      globe._destructor()
      container.innerHTML = ''
    }
  }, []) // empty list = create the globe only once

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
}

export default EarthGlobe // lets App.tsx import it 
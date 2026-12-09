// Every mp3 in the sounds folder (the same folder the ambient mode uses).
const files = import.meta.glob('../assets/sounds/*.mp3', {
  eager: true, query: '?url', import: 'default'
}) as Record<string, string>

// Turn "../assets/sounds/rain.mp3" into "rain".
function nameOf(path: string): string {
  return path.split('/').pop()!.replace('.mp3', '')       // last part of the path, without ".mp3"
}

// The names the user can pick from, sorted A to Z.
export const soundNames: string[] = Object.keys(files).map(nameOf).sort()

let audio: HTMLAudioElement | null = null                 // the sound that is playing now
let current = ''                                          // its name

// Starts a looping sound (or only changes the volume if it already plays).
export function playSound(name: string, volume: number): void {
  if (audio && current === name) {
    audio.volume = volume                                 // same sound: just the volume
    return
  }
  stopSound()                                             // a different sound: stop the old one
  const key = Object.keys(files).find((k) => nameOf(k) === name) // find its file
  if (!key) return                                        // file not found: stay silent
  audio = new Audio(files[key])                           // load it
  audio.loop = true                                       // repeat forever
  audio.volume = volume                                   // 0 to 1
  current = name                                          // remember the name
  audio.play().catch((e) => console.warn('Sound could not play', e)) // play (may be blocked)
}

// Stops the sound.
export function stopSound(): void {
  if (audio) audio.pause()                                // stop playing
  audio = null                                            // forget it
  current = ''
}

// A short two-note chime made with Web Audio, so no file is needed.
export function playChime(): void {
  try {
    const ctx = new AudioContext()                        // the audio engine
    ;[880, 1175].forEach((freq, i) => {                   // two notes, one after the other
      const osc = ctx.createOscillator()                  // makes the tone
      const gain = ctx.createGain()                       // controls its loudness
      const start = ctx.currentTime + i * 0.25            // second note starts 0.25 s later
      osc.frequency.value = freq                          // pitch
      gain.gain.setValueAtTime(0.0001, start)             // start silent
      gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02) // quick rise
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9) // slow fade
      osc.connect(gain).connect(ctx.destination)          // tone -> loudness -> speakers
      osc.start(start)                                    // begin
      osc.stop(start + 1)                                 // end
    })
    setTimeout(() => void ctx.close(), 1500)              // free the audio engine
  } catch {
    // no audio available: the notification still tells the user
  }
}
interface SoramiMarkProps {
  size?: number
  className?: string
}

/**
 * Minimalist Sorami (空見) sky-horizon emblem: a soft sun/moon ring over drifting cloud lines.
 */
function SoramiMark({ size = 24, className }: SoramiMarkProps): React.JSX.Element {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="14" cy="14" r="12" stroke="rgba(165, 214, 255, 0.45)" strokeWidth="1.5" />
      <circle cx="14" cy="12" r="5.2" fill="#d9eeff" />
      <path d="M5.5 18.5C8 16.5 20 16.5 22.5 18.5" stroke="#7cc4ff" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8.5 21.8C10.8 20.6 17.2 20.6 19.5 21.8" stroke="rgba(195, 226, 255, 0.6)" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

export default SoramiMark

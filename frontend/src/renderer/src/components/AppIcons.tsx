interface IconProps {
  size?: number
  className?: string
}

const baseProps = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
  'aria-hidden': true as const
})

export function HomeIcon({ size = 18, className }: IconProps): React.JSX.Element {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
      <path d="M9.5 21v-6h5v6" />
    </svg>
  )
}

export function PinIcon({ size = 18, className }: IconProps): React.JSX.Element {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 21s6.5-5.6 6.5-10.5a6.5 6.5 0 1 0-13 0C5.5 15.4 12 21 12 21Z" />
      <circle cx="12" cy="10.5" r="2.3" />
    </svg>
  )
}

export function GlobeIcon({ size = 18, className }: IconProps): React.JSX.Element {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c2.6 2.5 4 5.6 4 9s-1.4 6.5-4 9c-2.6-2.5-4-5.6-4-9s1.4-6.5 4-9Z" />
    </svg>
  )
}

export function TargetIcon({ size = 18, className }: IconProps): React.JSX.Element {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function LuggageIcon({ size = 18, className }: IconProps): React.JSX.Element {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="4" y="7" width="16" height="13" rx="2.5" />
      <path d="M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2" />
      <path d="M9 11v5M15 11v5" />
    </svg>
  )
}

export function TimerIcon({ size = 18, className }: IconProps): React.JSX.Element {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M9.5 3h5" />
      <path d="M12 6v-3" />
      <path d="M12 13.5l3-2.5" />
    </svg>
  )
}

export function SettingsIcon({ size = 18, className }: IconProps): React.JSX.Element {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.54V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.54-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.33-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.54V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.51 1.7 1.7 0 0 0 1.87-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1Z" />
    </svg>
  )
}

export function WidgetIcon({ size = 18, className }: IconProps): React.JSX.Element {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <rect x="12" y="12" width="6" height="5" rx="1" fill="currentColor" stroke="none" opacity="0.7" />
    </svg>
  )
}

export function DropletIcon({ size = 14, className }: IconProps): React.JSX.Element {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 3s6 6.7 6 11a6 6 0 1 1-12 0c0-4.3 6-11 6-11Z" />
    </svg>
  )
}

export function WindIcon({ size = 14, className }: IconProps): React.JSX.Element {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M3 8h11a2.5 2.5 0 1 0-2.4-3.2" />
      <path d="M3 12h15a2.5 2.5 0 1 1-2.4 3.2" />
      <path d="M3 16h7" />
    </svg>
  )
}

export function SunMiniIcon({ size = 14, className }: IconProps): React.JSX.Element {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" />
    </svg>
  )
}

export function AlertIcon({ size = 14, className }: IconProps): React.JSX.Element {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 3.5 21 19.5H3L12 3.5Z" />
      <path d="M12 9.5v4.5" />
      <circle cx="12" cy="16.8" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  )
}

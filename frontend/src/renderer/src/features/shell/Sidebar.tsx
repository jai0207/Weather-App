import { useEffect } from 'react'
import { useView, type View } from '../../state/view'
import { useSidebar } from '../../state/sidebar'
import {
  GlobeIcon,
  HomeIcon,
  LuggageIcon,
  PinIcon,
  SettingsIcon,
  TargetIcon,
  TimerIcon,
  WidgetIcon
} from '../../components/AppIcons'
import SoramiMark from '../../components/SoramiMark'
import './shell.css'

interface NavItem {
  id: View
  label: string
  Icon: (props: { size?: number; className?: string }) => React.JSX.Element
}

const ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', Icon: HomeIcon },
  { id: 'places', label: 'Places', Icon: PinIcon },
  { id: 'globe', label: 'Globe', Icon: GlobeIcon },
  { id: 'daily', label: 'Daily', Icon: TargetIcon },
  { id: 'trips', label: 'Trips', Icon: LuggageIcon },
  { id: 'focus', label: 'Focus', Icon: TimerIcon },
  { id: 'settings', label: 'Settings', Icon: SettingsIcon }
]

function ChevronIcon({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m9 6 6 6-6 6" />
    </svg>
  )
}

function HidePanelIcon(): React.JSX.Element {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M9 4v16" />
      <path d="m15 9-3 3 3 3" />
    </svg>
  )
}

function Sidebar(): React.JSX.Element {
  const { view, setView } = useView()
  const mode = useSidebar((s) => s.mode)
  const toggleWidth = useSidebar((s) => s.toggleWidth)
  const toggleHidden = useSidebar((s) => s.toggleHidden)
  const show = useSidebar((s) => s.show)

  // Ctrl+B (or Cmd+B on a Mac) hides and shows the sidebar from anywhere in the app.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        toggleHidden()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggleHidden])

  const isOpen = mode === 'open'
  const isHidden = mode === 'hidden'
  const activeIndex = Math.max(0, ITEMS.findIndex((item) => item.id === view))

  return (
    <>
      <nav className={`sidebar sidebar--${mode}`} aria-label="Main navigation">
        <div className="side-inner">
          {/* Sorami brand lockup — emblem stays pinned while the wordmark glides out. */}
          <div className="side-brand" title="Sorami · 空見">
            <span className="side-icon">
              <SoramiMark size={26} className="side-brand-mark" />
            </span>
            <div className="side-label side-brand-text">
              <span className="side-brand-name">Sorami</span>
              <span className="side-brand-sub">空見 · SKY CONSOLE</span>
            </div>
          </div>

          <div className="side-divider" aria-hidden="true" />

          {/* Main navigation items with a single spring-gliding active glass pill. */}
          <div
            className="side-nav"
            style={{ '--active-idx': activeIndex } as React.CSSProperties}
          >
            <span className="side-indicator" aria-hidden="true" />
            {ITEMS.map((item) => {
              const Icon = item.Icon
              const isActive = item.id === view
              return (
                <button
                  key={item.id}
                  type="button"
                  className={isActive ? 'side-btn active' : 'side-btn'}
                  onClick={() => setView(item.id)}
                  title={isOpen ? undefined : item.label}
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <span className="side-icon">
                    <Icon size={18} />
                  </span>
                  <span className="side-label">{item.label}</span>
                </button>
              )
            })}
          </div>

          {/* Bottom utility group: expand/collapse, mini widget, and hide. */}
          <div className="side-footer">
            <div className="side-divider" aria-hidden="true" />

            <button
              type="button"
              className="side-btn side-util"
              onClick={toggleWidth}
              title={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              aria-label={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            >
              <span className="side-icon">
                <ChevronIcon className={isOpen ? 'side-chevron is-open' : 'side-chevron'} />
              </span>
              <span className="side-label">Collapse</span>
            </button>

            {typeof window.api?.openWidget === 'function' && (
              <button
                type="button"
                className="side-btn side-util side-widget"
                onClick={() => void window.api.openWidget()}
                title="Mini widget (Alt+W)"
                aria-label="Open mini widget"
              >
                <span className="side-icon">
                  <WidgetIcon size={17} />
                </span>
                <span className="side-label side-label-row">
                  <span>Widget</span>
                  <kbd className="side-kbd">Alt+W</kbd>
                </span>
              </button>
            )}

            <button
              type="button"
              className="side-btn side-util"
              onClick={toggleHidden}
              title="Hide sidebar (Ctrl+B)"
              aria-label="Hide sidebar"
            >
              <span className="side-icon">
                <HidePanelIcon />
              </span>
              <span className="side-label side-label-row">
                <span>Hide</span>
                <kbd className="side-kbd">^B</kbd>
              </span>
            </button>
          </div>
        </div>
      </nav>

      {/* Sleek floating edge handle to slide the sidebar back in when hidden. */}
      <button
        type="button"
        className={isHidden ? 'side-reveal is-visible' : 'side-reveal'}
        onClick={show}
        title="Show sidebar (Ctrl+B)"
        aria-label="Show sidebar"
        tabIndex={isHidden ? 0 : -1}
      >
        <ChevronIcon className="side-reveal-icon" />
      </button>
    </>
  )
}

export default Sidebar

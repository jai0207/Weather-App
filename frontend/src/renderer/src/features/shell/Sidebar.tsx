import { useEffect } from 'react'                      // React hook
import { useView, type View } from '../../state/view'  // which screen is showing + how to change it
import { useSidebar } from '../../state/sidebar'       // open / rail / hidden state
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
import SoramiMark from '../../components/SoramiMark'   // Sorami emblem
import './shell.css'                                   // styles for the sidebar and the page frame

// One button in the sidebar.
interface NavItem {
  id: View                                             // which screen the button opens
  label: string                                        // text for the label, the tooltip and screen readers
  Icon: (props: { size?: number; className?: string }) => React.JSX.Element
}

// The buttons, from top to bottom.
const ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', Icon: HomeIcon },
  { id: 'places', label: 'Places', Icon: PinIcon },
  { id: 'globe', label: 'Globe', Icon: GlobeIcon },
  { id: 'daily', label: 'Daily', Icon: TargetIcon },
  { id: 'trips', label: 'Trips', Icon: LuggageIcon },
  { id: 'focus', label: 'Focus', Icon: TimerIcon },
  { id: 'settings', label: 'Settings', Icon: SettingsIcon }
]

function Sidebar(): React.JSX.Element {
  const { view, setView } = useView() // the current screen and the action that changes it

  // Read each piece of the sidebar state separately, so we only redraw when it changes.
  const mode = useSidebar((s) => s.mode)
  const toggleWidth = useSidebar((s) => s.toggleWidth)
  const toggleHidden = useSidebar((s) => s.toggleHidden)
  const show = useSidebar((s) => s.show)

  // Ctrl+B (or Cmd+B on a Mac) hides and shows the sidebar from anywhere in the app.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault() // stop any default action of the key combination
        toggleHidden()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey) // remove the listener when the sidebar closes
  }, [toggleHidden])

  const isOpen = mode === 'open'       // wide, with names next to the icons
  const isHidden = mode === 'hidden'   // fully tucked away

  return (
    <>
      {/* The sidebar itself. The mode becomes a CSS class that sets its width. */}
      <nav className={`sidebar sidebar--${mode}`} aria-label="Main navigation">
        {/* Brand header + wide <-> narrow toggle. */}
        <div className="side-header">
          <div className="side-brand" title="Sorami · 空見">
            <SoramiMark size={24} className="side-brand-mark" />
            <div className="side-brand-text">
              <span className="side-brand-name">Sorami</span>
              <span className="side-brand-sub">空見</span>
            </div>
          </div>
          <button
            className="side-btn side-toggle"
            onClick={toggleWidth}
            title={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            aria-label={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          >
            {isOpen ? '«' : '»'}
          </button>
        </div>

        {/* One button per screen; the current one gets the "active" class. */}
        {ITEMS.map((item) => {
          const Icon = item.Icon
          return (
            <button
              key={item.id}
              className={item.id === view ? 'side-btn active' : 'side-btn'}
              onClick={() => setView(item.id)}               // clicking opens that screen
              title={isOpen ? undefined : item.label}        // tooltip only when the name is not already visible
              aria-label={item.label}                        // name for screen readers
            >
              <span className="side-icon">
                <Icon size={18} />
              </span>
              <span className="side-label">{item.label}</span>
            </button>
          )
        })}

        {/* Pop out the always-on-top mini desk widget (Electron only). */}
        {typeof window.api?.openWidget === 'function' && (
          <button
            className="side-btn side-widget"
            onClick={() => void window.api.openWidget()}
            title="Mini widget (Alt+W)"
            aria-label="Open mini widget"
          >
            <span className="side-icon">
              <WidgetIcon size={18} />
            </span>
            <span className="side-label">Widget</span>
          </button>
        )}

        {/* Tuck the whole sidebar away. */}
        <button
          className="side-btn side-hide"
          onClick={toggleHidden}
          title="Hide sidebar (Ctrl+B)"
          aria-label="Hide sidebar"
        >
          <span className="side-icon">‹</span>
          <span className="side-label">Hide</span>
        </button>
      </nav>

      {/* A small tab on the left edge that brings the sidebar back while it is hidden. */}
      {isHidden && (
        <button className="side-reveal" onClick={show} title="Show sidebar (Ctrl+B)" aria-label="Show sidebar">
          ›
        </button>
      )}
    </>
  )
}

export default Sidebar // lets App.tsx import it
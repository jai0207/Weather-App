import { useView, type View } from '../../state/view' // which screen is showing + how to change it
import './shell.css'                                   // styles for the sidebar and the page frame

// One button in the sidebar.
interface NavItem {
  id: View        // which screen the button opens
  label: string   // text for screen readers and the hover tooltip
  icon: string    // an emoji for now; real icons can come later
}

// The buttons, from top to bottom.
const ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: '🏠' },
  { id: 'places', label: 'Places', icon: '📍' },
  { id: 'globe', label: 'Globe', icon: '🌍' },
  { id: 'settings', label: 'Settings', icon: '⚙️' }
]

function Sidebar(): React.JSX.Element {
  const { view, setView } = useView() // the current screen and the action that changes it

  return (
    <nav className="sidebar">
      {/* One button per screen; the current one gets the "active" class. */}
      {ITEMS.map((item) => (
        <button
          key={item.id}
          className={item.id === view ? 'side-btn active' : 'side-btn'}
          onClick={() => setView(item.id)} // clicking opens that screen
          title={item.label}               // tooltip on hover
          aria-label={item.label}          // name for screen readers
        >
          {item.icon}
        </button>
      ))}
    </nav>
  )
}

export default Sidebar // lets App.tsx import it
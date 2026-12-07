import { useEffect, useState } from 'react'           // React hooks
import { useFreshness } from '../../state/freshness'  // when the weather arrived
import { timeAgo } from '../../utils/timeAgo'         // milliseconds -> "5 min ago"

// What the label needs from its parent.
interface UpdatedLabelProps {
  isStale?: boolean   // true when the backend says it served old, cached data
}

function UpdatedLabel({ isStale }: UpdatedLabelProps): React.JSX.Element | null {
  const updatedAt = useFreshness((state) => state.updatedAt)  // the time the weather arrived
  const [now, setNow] = useState(() => Date.now())           // "now", refreshed every 30 seconds so the text stays correct

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000) // tick twice a minute
    return () => clearInterval(id)                           // stop ticking when the screen closes
  }, [])

  if (updatedAt === null) return null                        // no weather yet, nothing to say

  return (
    <span className="updated-label">
      Updated {timeAgo(now - updatedAt)}
      {isStale ? ' · cached data' : ''}
    </span>
  )
}

export default UpdatedLabel // lets the screens import it
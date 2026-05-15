import { useGame } from '../store/useGameStore'

function timeAgo(ts) {
  const diff = Math.floor((Date.now() - ts) / 1000)
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  return `${Math.floor(diff / 3600)}h ago`
}

function eventMessage(event) {
  const { type, playerName, amount } = event
  if (type === 'join') {
    return <><strong>{playerName}</strong> joined the table.</>
  }
  if (type === 'bet') {
    return <><strong>{playerName}</strong> bet {amount} chips.</>
  }
  if (type === 'blind') {
    return <><strong>{playerName}</strong> posted the {event.blind} blind for {amount} chips.</>
  }
  if (type === 'roundStart') {
    return <>A new round started.</>
  }
  if (type === 'pokerAction') {
    if (event.action === 'fold') {
      return <><strong>{playerName}</strong> folded.</>
    }
    if (event.action === 'call') {
      return amount > 0
        ? <><strong>{playerName}</strong> called {amount} chips.</>
        : <><strong>{playerName}</strong> checked.</>
    }
    if (event.action === 'raise') {
      return <><strong>{playerName}</strong> raised {amount} chips.</>
    }
  }
  if (type === 'take') {
    return <><strong>{playerName}</strong> took {amount} chips{event.potLabel ? ` from ${event.potLabel}` : ''}.</>
  }
  if (type === 'winnerVote') {
    return <><strong>{playerName}</strong> confirmed <strong>{event.winnerName}</strong> as winner.</>
  }
  if (type === 'winnerAward') {
    return <><strong>{playerName}</strong> won {amount} chips.</>
  }
  if (type === 'showdownConfirm') {
    return <><strong>{playerName}</strong> confirmed the showdown ranks.</>
  }
  if (type === 'potAward') {
    return <><strong>{event.winnerNames.join(', ')}</strong> won {amount} chips from {event.potLabel}.</>
  }
  return null
}

export default function Feed() {
  const { game } = useGame()
  const events = game?.events ?? []
  const sorted = [...events].reverse()

  if (sorted.length === 0) {
    return (
      <div className="feed">
        <div className="feed-empty">No activity yet.</div>
      </div>
    )
  }

  return (
    <div className="feed">
      {sorted.map(event => (
        <div key={event.id} className="feed-item">
          <span className="msg">{eventMessage(event)}</span>
          <span className="time">{timeAgo(event.timestamp)}</span>
        </div>
      ))}
    </div>
  )
}

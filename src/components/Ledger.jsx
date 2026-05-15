import { useGame } from '../store/useGameStore'

function initials(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('')
}

export default function Ledger() {
  const { game, currentPlayerId } = useGame()
  const players = game ? Object.values(game.players) : []
  const sorted = [...players].sort((a, b) => b.chips - a.chips)

  if (sorted.length === 0) {
    return (
      <div className="ledger">
        <div className="ledger-empty">No players yet.</div>
      </div>
    )
  }

  return (
    <div className="ledger">
      {sorted.map(player => (
        <div key={player.id} className="ledger-row">
          <div className="avatar">{initials(player.name)}</div>
          <div className="ledger-name">
            {player.name}
            {player.id === currentPlayerId && (
              <span className="ledger-you"> (you)</span>
            )}
          </div>
          <div className="ledger-chips">{player.chips}</div>
        </div>
      ))}
    </div>
  )
}

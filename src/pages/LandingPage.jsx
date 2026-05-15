import { useState } from 'react'
import { generateGameCode, generateId } from '../utils/gameCode'
import { loadGame, saveGame } from '../store/storage'

export default function LandingPage() {
  const [name, setName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [error, setError] = useState('')

  const handleCreate = () => {
    if (!name.trim()) return
    const gameCode = generateGameCode()
    const id = generateId()
    const game = {
      gameCode,
      createdAt: Date.now(),
      settings: {
        smallBlind: 10,
        bigBlind: 20,
        betUnit: 'bb',
        enforceOrder: true,
      },
      bettingRound: {
        currentTurnIndex: 0,
        currentBet: 0,
        contributions: {},
        foldedPlayerIds: [],
        potPaidOut: 0,
        potPayouts: {},
        showdownVotes: {},
        showdownRanks: {},
        showdownHands: {},
        showdownConfirmations: {},
        dealerIndex: 0,
        smallBlindPlayerId: null,
        bigBlindPlayerId: null,
      },
      players: {
        [id]: { id, name: name.trim(), chips: 1000, joinedAt: Date.now() },
      },
      events: [
        {
          id: generateId(),
          type: 'join',
          playerId: id,
          playerName: name.trim(),
          amount: null,
          timestamp: Date.now(),
        },
      ],
    }
    saveGame(gameCode, game)
    sessionStorage.setItem('poker_player_id', id)
    window.location.hash = '#' + gameCode
  }

  const handleJoin = () => {
    const code = joinCode.trim().toUpperCase()
    if (!code) return
    setError('')
    const existing = loadGame(code)
    if (!existing) {
      setError('Game not found.')
      return
    }
    window.location.hash = '#' + code
  }

  return (
    <div className="screen">
      <div className="card">
        <div className="landing-title">Poker Chips</div>
        <div className="landing-subtitle">Track chips across all players at the table.</div>

        <div className="form-group">
          <input
            className="input"
            placeholder="Your name"
            value={name}
            onChange={e => setName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && name.trim() && handleCreate()}
          />
          <button
            className="btn btn-primary"
            onClick={handleCreate}
            disabled={!name.trim()}
          >
            Create Table
          </button>
        </div>

        <div className="divider">or</div>

        <div className="join-row">
          <input
            className="input"
            placeholder="Game code"
            value={joinCode}
            onChange={e => {
              setJoinCode(e.target.value)
              setError('')
            }}
            onKeyDown={e => e.key === 'Enter' && joinCode.trim() && handleJoin()}
          />
          <button
            className="btn btn-secondary"
            onClick={handleJoin}
            disabled={!joinCode.trim()}
          >
            Join
          </button>
        </div>

        {error && <div className="error-msg">{error}</div>}
      </div>
    </div>
  )
}

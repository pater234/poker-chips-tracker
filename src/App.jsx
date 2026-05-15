import { useState, useEffect } from 'react'
import { GameProvider, useGame } from './store/useGameStore'
import LandingPage from './pages/LandingPage'
import GamePage from './pages/GamePage'
import { loadGame } from './store/storage'

function AppInner() {
  const { game, currentPlayerId, dispatch } = useGame()
  const [hash, setHash] = useState(window.location.hash)
  const [showJoin, setShowJoin] = useState(false)
  const [joinName, setJoinName] = useState('')

  useEffect(() => {
    const handler = () => setHash(window.location.hash)
    window.addEventListener('hashchange', handler)
    return () => window.removeEventListener('hashchange', handler)
  }, [])

  const gameCode = hash.replace('#', '').toUpperCase()

  useEffect(() => {
    if (!gameCode) return
    const existingGame = loadGame(gameCode)
    if (!existingGame) return
    const existingPlayerId = sessionStorage.getItem('poker_player_id')
    const isKnownPlayer = existingPlayerId && existingGame.players[existingPlayerId]
    if (isKnownPlayer) {
      dispatch({ type: 'LOAD_GAME', game: existingGame, playerId: existingPlayerId })
    } else {
      setShowJoin(true)
    }
  }, [gameCode])

  if (!gameCode) return <LandingPage />

  if (showJoin && (!game || !currentPlayerId)) {
    return (
      <div className="join-overlay">
        <div className="join-box">
          <h2>Join Table</h2>
          <p>Game code: <strong>{gameCode}</strong></p>
          <div className="form-group">
            <input
              className="input"
              placeholder="Your name"
              value={joinName}
              onChange={e => setJoinName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && joinName.trim() && handleJoin()}
              autoFocus
            />
            <button className="btn btn-primary" onClick={handleJoin} disabled={!joinName.trim()}>
              Join Table
            </button>
          </div>
        </div>
      </div>
    )
  }

  function handleJoin() {
    if (!joinName.trim()) return
    const existingGame = loadGame(gameCode)
    if (!existingGame) return
    dispatch({ type: 'LOAD_GAME', game: existingGame, playerId: null })
    setTimeout(() => dispatch({ type: 'JOIN', name: joinName.trim() }), 0)
    setShowJoin(false)
  }

  if (game && currentPlayerId) return <GamePage />
  return <LandingPage />
}

export default function App() {
  return (
    <GameProvider>
      <AppInner />
    </GameProvider>
  )
}

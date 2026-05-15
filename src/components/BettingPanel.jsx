import { useState } from 'react'
import { useGame } from '../store/useGameStore'

const TAKE_MAX = 500
const DEFAULT_AMOUNT = 50

export default function BettingPanel() {
  const { game, currentPlayerId, dispatch } = useGame()
  const [mode, setMode] = useState('bet')
  const [amount, setAmount] = useState(DEFAULT_AMOUNT)

  const player = game?.players[currentPlayerId]
  if (!player) return null

  const max = mode === 'bet' ? Math.max(0, player.chips) : TAKE_MAX
  const clamp = (val) => Math.min(max, Math.max(1, val))

  const handleAmountChange = (val) => {
    const clamped = Math.min(max, Math.max(1, val))
    setAmount(clamped)
  }

  const handleSlider = (e) => {
    setAmount(Number(e.target.value))
  }

  const handleMinus = () => setAmount(prev => clamp(prev - 10))
  const handlePlus = () => setAmount(prev => clamp(prev + 10))

  const handleAction = () => {
    if (amount <= 0) return
    if (mode === 'bet' && player.chips === 0) return
    dispatch({ type: mode === 'bet' ? 'BET' : 'TAKE', playerId: currentPlayerId, amount })
    setAmount(DEFAULT_AMOUNT)
  }

  const isDisabled = amount <= 0 || (mode === 'bet' && player.chips === 0)

  // Percentage for slider fill: how far through [1, max] the current amount is
  const pct = max > 1 ? `${Math.round(((amount - 1) / (max - 1)) * 100)}%` : '100%'

  return (
    <div className="betting-panel">
      <div className="chip-count-row">
        <div className="chip-count-label">Your chips</div>
        <div className="chip-count">{player.chips}</div>
      </div>

      <div className="mode-toggle">
        {['bet', 'take'].map(m => (
          <button
            key={m}
            className={`mode-btn ${mode === m ? 'active' : ''}`}
            onClick={() => {
              setMode(m)
              setAmount(DEFAULT_AMOUNT)
            }}
          >
            {m.charAt(0).toUpperCase() + m.slice(1)}
          </button>
        ))}
      </div>

      <div className="amount-row">
        <button className="stepper-btn" onClick={handleMinus}>-</button>
        <input
          type="range"
          className="slider"
          min={1}
          max={max || 1}
          value={Math.min(amount, max || 1)}
          step={1}
          onChange={handleSlider}
          style={{ '--pct': pct }}
        />
        <button className="stepper-btn" onClick={handlePlus}>+</button>
      </div>

      <div style={{ textAlign: 'center', fontWeight: 700, fontSize: 20, color: 'var(--text-dark)' }}>
        {amount} chips
      </div>

      <button
        className="btn btn-primary"
        onClick={handleAction}
        disabled={isDisabled}
      >
        {mode === 'bet' ? `Bet ${amount}` : `Take ${amount}`}
      </button>
    </div>
  )
}

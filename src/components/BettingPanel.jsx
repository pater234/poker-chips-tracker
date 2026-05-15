import { useMemo, useState } from 'react'
import { useGame } from '../store/useGameStore'

function orderedPlayers(game) {
  return Object.values(game.players).sort((a, b) => a.joinedAt - b.joinedAt)
}

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val))
}

function BlindBadge({ role }) {
  if (!role) return null
  return <span className={`blind-badge ${role.toLowerCase()}`}>{role}</span>
}

const HAND_RANKS = [
  'Royal flush',
  'Straight flush',
  'Four of a kind',
  'Full house',
  'Flush',
  'Straight',
  'Three of a kind',
  'Two pair',
  'One pair',
  'High card',
]

export default function BettingPanel() {
  const { game, currentPlayerId, dispatch } = useGame()
  const [raiseUnits, setRaiseUnits] = useState(1)
  const [takeAmount, setTakeAmount] = useState(50)

  const player = game?.players[currentPlayerId]
  const settings = game?.settings ?? { smallBlind: 10, bigBlind: 20, betUnit: 'bb', enforceOrder: true }
  const bettingRound = game?.bettingRound ?? { currentTurnIndex: 0, currentBet: 0, contributions: {}, foldedPlayerIds: [] }
  const players = useMemo(() => (game ? orderedPlayers(game) : []), [game])
  if (!player) return null

  const potTotal = Object.values(bettingRound.contributions).reduce((sum, value) => sum + value, 0)
  const potAmount = Math.max(0, potTotal - (bettingRound.potPaidOut ?? 0))
  const unitValue = settings.betUnit === 'sb' ? settings.smallBlind : settings.bigBlind
  const unitLabel = settings.betUnit.toUpperCase()
  const contribution = bettingRound.contributions[currentPlayerId] ?? 0
  const toCall = Math.max(0, bettingRound.currentBet - contribution)
  const currentTurnPlayer = players[bettingRound.currentTurnIndex]
  const isFolded = bettingRound.foldedPlayerIds.includes(currentPlayerId)
  const isYourTurn = !settings.enforceOrder || currentTurnPlayer?.id === currentPlayerId
  const maxRaiseUnits = Math.max(1, Math.floor(Math.max(0, player.chips - toCall) / unitValue))
  const safeRaiseUnits = clamp(raiseUnits, 1, maxRaiseUnits)
  const raiseBy = safeRaiseUnits * unitValue
  const raiseTotal = Math.min(player.chips, toCall + raiseBy)
  const raisePct = maxRaiseUnits > 1 ? `${Math.round(((safeRaiseUnits - 1) / (maxRaiseUnits - 1)) * 100)}%` : '100%'
  const canAct = isYourTurn && !isFolded && player.chips > 0
  const canCall = isYourTurn && !isFolded && toCall <= player.chips
  const canRaise = canAct && raiseTotal > toCall
  const settleMax = Math.max(0, potAmount)
  const settleStep = Math.min(unitValue, Math.max(1, settleMax))
  const take = settleMax > 0 ? clamp(takeAmount, 1, settleMax) : 0
  const takePct = settleMax > 1 ? `${Math.round(((take - 1) / (settleMax - 1)) * 100)}%` : '100%'

  const blindRoleFor = playerId => {
    if (playerId === bettingRound.smallBlindPlayerId) return 'SB'
    if (playerId === bettingRound.bigBlindPlayerId) return 'BB'
    return null
  }

  const updateSettings = settingsUpdate => {
    dispatch({ type: 'UPDATE_SETTINGS', settings: settingsUpdate })
  }

  const handleCall = () => {
    if (!canCall) return
    dispatch({ type: 'POKER_ACTION', playerId: currentPlayerId, pokerAction: 'call' })
  }

  const handleRaise = () => {
    if (!canRaise) return
    dispatch({ type: 'POKER_ACTION', playerId: currentPlayerId, pokerAction: 'raise', amount: raiseTotal })
    setRaiseUnits(1)
  }

  const handleFold = () => {
    if (!isYourTurn || isFolded) return
    dispatch({ type: 'POKER_ACTION', playerId: currentPlayerId, pokerAction: 'fold' })
  }

  const handleTake = () => {
    if (take <= 0) return
    dispatch({ type: 'TAKE', playerId: currentPlayerId, amount: take })
    setTakeAmount(50)
  }

  return (
    <div className="betting-panel">
      <div className="chip-count-row">
        <div className="chip-count-label">Your chips</div>
        <div className="chip-count">{player.chips}</div>
      </div>

      <div className="table-flow">
        <div className="pot-card">
          <span className="status-label">Pot</span>
          <strong>{potAmount}</strong>
          <span>{Object.keys(bettingRound.contributions).length} in this round</span>
        </div>

        <div className="order-card">
          <div className="order-heading">
            <span className="status-label">Betting order</span>
            <strong>{settings.enforceOrder ? 'Active' : 'Free act'}</strong>
          </div>
          <div className="order-list">
            {players.map((tablePlayer, index) => {
              const isCurrent = currentTurnPlayer?.id === tablePlayer.id
              const hasFolded = bettingRound.foldedPlayerIds.includes(tablePlayer.id)
              const playerContribution = bettingRound.contributions[tablePlayer.id] ?? 0
              return (
                <div
                  key={tablePlayer.id}
                  className={`order-row ${isCurrent ? 'current' : ''} ${hasFolded ? 'folded' : ''}`}
                >
                  <span className="order-position">{index + 1}</span>
                  <span className="order-name">
                    {tablePlayer.name}
                    <BlindBadge role={blindRoleFor(tablePlayer.id)} />
                    {tablePlayer.id === currentPlayerId && <em>you</em>}
                  </span>
                  <span className="order-amount">{hasFolded ? 'Folded' : playerContribution}</span>
                </div>
              )
            })}
          </div>
        </div>

        <div className="hand-rank-card">
          <div className="order-heading">
            <span className="status-label">Best hands</span>
            <strong>High to low</strong>
          </div>
          <ol className="hand-rank-list">
            {HAND_RANKS.map(hand => (
              <li key={hand}>{hand}</li>
            ))}
          </ol>
        </div>
      </div>

      <div className="betting-status">
        <div>
          <span className="status-label">To act</span>
          <strong>{currentTurnPlayer?.name ?? 'No players'}</strong>
        </div>
        <div>
          <span className="status-label">Current bet</span>
          <strong>{bettingRound.currentBet}</strong>
        </div>
      </div>

      <div className="settings-grid">
        <label className="setting-field">
          <span>SB</span>
          <input
            className="blind-input"
            type="number"
            min="1"
            step="1"
            value={settings.smallBlind}
            onChange={e => updateSettings({ smallBlind: Math.max(1, Number(e.target.value) || 1) })}
          />
        </label>
        <label className="setting-field">
          <span>BB</span>
          <input
            className="blind-input"
            type="number"
            min="1"
            step="1"
            value={settings.bigBlind}
            onChange={e => updateSettings({ bigBlind: Math.max(1, Number(e.target.value) || 1) })}
          />
        </label>
      </div>

      <div className="mode-toggle" aria-label="Bet unit">
        {['sb', 'bb'].map(unit => (
          <button
            key={unit}
            className={`mode-btn ${settings.betUnit === unit ? 'active' : ''}`}
            onClick={() => {
              updateSettings({ betUnit: unit })
              setRaiseUnits(1)
            }}
          >
            {unit.toUpperCase()}
          </button>
        ))}
      </div>

      <label className="order-toggle">
        <input
          type="checkbox"
          checked={settings.enforceOrder}
          onChange={e => updateSettings({ enforceOrder: e.target.checked })}
        />
        <span>Use betting order</span>
      </label>

      <div className="amount-row">
        <button className="stepper-btn" onClick={() => setRaiseUnits(prev => clamp(prev - 1, 1, maxRaiseUnits))}>-</button>
        <input
          type="range"
          className="slider"
          min={1}
          max={maxRaiseUnits}
          value={safeRaiseUnits}
          step={1}
          onChange={e => setRaiseUnits(Number(e.target.value))}
          style={{ '--pct': raisePct }}
        />
        <button className="stepper-btn" onClick={() => setRaiseUnits(prev => clamp(prev + 1, 1, maxRaiseUnits))}>+</button>
      </div>

      <div className="amount-summary">
        Raise by {raiseBy} chips <span>({safeRaiseUnits} {unitLabel})</span>
      </div>

      {!isYourTurn && (
        <div className="turn-note">Waiting for {currentTurnPlayer?.name ?? 'the next player'}.</div>
      )}
      {isFolded && <div className="turn-note">You folded this betting round.</div>}

      <div className="action-grid">
        <button className="btn btn-secondary" onClick={handleCall} disabled={!canCall}>
          {toCall > 0 ? `Call ${toCall}` : 'Check'}
        </button>
        <button className="btn btn-primary" onClick={handleRaise} disabled={!canRaise}>
          {bettingRound.currentBet > 0 ? `Raise ${raiseTotal}` : `Bet ${raiseTotal}`}
        </button>
        <button className="btn btn-danger" onClick={handleFold} disabled={!isYourTurn || isFolded}>
          Fold
        </button>
      </div>

      <div className="round-controls">
        <button className="btn btn-secondary" onClick={() => dispatch({ type: 'ADVANCE_TURN' })}>
          Next turn
        </button>
        <button className="btn btn-secondary" onClick={() => dispatch({ type: 'RESET_BETTING_ROUND' })}>
          New round
        </button>
      </div>

      <div className="take-panel">
        <div className="take-heading">Settle chips</div>
        <div className="amount-row">
          <button
            className="stepper-btn"
            onClick={() => setTakeAmount(prev => clamp(prev - settleStep, 1, settleMax))}
            disabled={settleMax === 0}
          >
            -
          </button>
          <input
            type="range"
            className="slider"
            min={settleMax > 0 ? 1 : 0}
            max={settleMax || 1}
            value={take}
            step={settleStep}
            onChange={e => setTakeAmount(Number(e.target.value))}
            style={{ '--pct': takePct }}
            disabled={settleMax === 0}
          />
          <button
            className="stepper-btn"
            onClick={() => setTakeAmount(prev => clamp(prev + settleStep, 1, settleMax))}
            disabled={settleMax === 0}
          >
            +
          </button>
        </div>
        <button className="btn btn-secondary" onClick={handleTake} disabled={settleMax === 0}>
          {settleMax > 0 ? `Take ${take}` : 'Pot empty'}
        </button>
      </div>
    </div>
  )
}

import { useMemo, useState } from 'react'
import { useGame } from '../store/useGameStore'
import { buildPots, remainingPotAmount } from '../utils/pots'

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

  const player = game?.players[currentPlayerId]
  const settings = game?.settings ?? { smallBlind: 10, bigBlind: 20, betUnit: 'bb', enforceOrder: true }
  const bettingRound = game?.bettingRound ?? { currentTurnIndex: 0, currentBet: 0, contributions: {}, foldedPlayerIds: [] }
  const players = useMemo(() => (game ? orderedPlayers(game) : []), [game])
  if (!player) return null

  const pots = buildPots(bettingRound.contributions, bettingRound.foldedPlayerIds, game.players)
  const potPayouts = bettingRound.potPayouts ?? {}
  const potTotal = pots.reduce((sum, pot) => sum + remainingPotAmount(pot, potPayouts), 0)
  const showdownRanks = bettingRound.showdownRanks ?? {}
  const showdownHands = bettingRound.showdownHands ?? {}
  const showdownConfirmations = bettingRound.showdownConfirmations ?? {}
  const confirmedCount = players.filter(tablePlayer => showdownConfirmations[tablePlayer.id]).length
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
  const canCall = isYourTurn && !isFolded && (toCall === 0 || player.chips > 0)
  const canRaise = canAct && raiseTotal > toCall
  const allPotsHaveRankedEligiblePlayer = pots.length > 0 && pots.every(pot =>
    pot.eligiblePlayerIds.some(playerId => showdownRanks[playerId])
  )
  const canConfirmShowdown = potTotal > 0 && allPotsHaveRankedEligiblePlayer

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

  const updateShowdownResult = (playerId, update) => {
    dispatch({
      type: 'UPDATE_SHOWDOWN_RESULT',
      playerId,
      rank: update.rank ?? showdownRanks[playerId],
      handRank: update.handRank ?? showdownHands[playerId],
    })
  }

  const handleConfirmShowdown = () => {
    dispatch({ type: 'CONFIRM_SHOWDOWN', voterId: currentPlayerId })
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
          <strong>{potTotal}</strong>
          <span>{pots.length || 1} pot{pots.length === 1 ? '' : 's'} live</span>
        </div>

        <div className="side-pot-card">
          <div className="order-heading">
            <span className="status-label">Pots</span>
            <strong>Main + side</strong>
          </div>
          <div className="pot-list">
            {(pots.length > 0 ? pots : [{ id: 'main', label: 'Main pot', amount: 0, eligibleNames: [] }]).map(pot => {
              const remaining = remainingPotAmount(pot, potPayouts)
              return (
                <button
                  key={pot.id}
                  className="pot-row"
                  disabled
                  type="button"
                >
                  <span>
                    <strong>{pot.label}</strong>
                    <em>{pot.eligibleNames.length > 0 ? pot.eligibleNames.join(', ') : 'No eligible players'}</em>
                  </span>
                  <b>{remaining}</b>
                </button>
              )
            })}
          </div>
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
          {toCall > player.chips ? `All-in ${player.chips}` : toCall > 0 ? `Call ${toCall}` : 'Check'}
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

      <div className="showdown-panel">
        <div className="take-heading">
          Showdown ranks
          <span>{confirmedCount}/{players.length} confirmed</span>
        </div>
        <div className="showdown-list">
          {players.map(tablePlayer => {
            const folded = bettingRound.foldedPlayerIds.includes(tablePlayer.id)
            const rank = showdownRanks[tablePlayer.id] ?? ''
            const handRank = showdownHands[tablePlayer.id] ?? ''
            return (
              <div
                key={tablePlayer.id}
                className={`showdown-row ${folded ? 'folded' : ''}`}
              >
                <span className="showdown-player">{tablePlayer.name}</span>
                <select
                  className="showdown-select"
                  value={handRank}
                  disabled={folded}
                  onChange={e => updateShowdownResult(tablePlayer.id, { handRank: e.target.value })}
                >
                  <option value="">Hand</option>
                  {HAND_RANKS.map(hand => (
                    <option key={hand} value={hand}>{hand}</option>
                  ))}
                </select>
                <select
                  className="rank-select"
                  value={rank}
                  disabled={folded}
                  onChange={e => updateShowdownResult(tablePlayer.id, { rank: e.target.value })}
                >
                  <option value="">Rank</option>
                  {players.map((_, index) => {
                    const value = index + 1
                    return <option key={value} value={value}>{value}</option>
                  })}
                </select>
              </div>
            )
          })}
        </div>
        <button
          className="btn btn-primary"
          onClick={handleConfirmShowdown}
          disabled={!canConfirmShowdown}
        >
          Confirm ranks
        </button>
        <div className="turn-note">
          Rank 1 wins first. Give tied players the same rank and the app will split eligible pots.
        </div>
      </div>
    </div>
  )
}

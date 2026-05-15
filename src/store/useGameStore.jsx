import React, { createContext, useContext, useReducer, useEffect, useRef } from 'react'
import { saveGame } from './storage'
import { generateId } from '../utils/gameCode'

const GameContext = createContext(null)

function reducer(state, action) {
  const { game, currentPlayerId } = state
  switch (action.type) {
    case 'LOAD_GAME':
      return { game: action.game, currentPlayerId: action.playerId }

    case 'JOIN': {
      const id = generateId()
      const player = { id, name: action.name, chips: 1000, joinedAt: Date.now() }
      const event = { id: generateId(), type: 'join', playerId: id, playerName: action.name, amount: null, timestamp: Date.now() }
      const newGame = {
        ...game,
        players: { ...game.players, [id]: player },
        events: [...game.events, event],
      }
      saveGame(newGame.gameCode, newGame)
      sessionStorage.setItem('poker_player_id', id)
      return { game: newGame, currentPlayerId: id }
    }

    case 'BET': {
      const { playerId, amount } = action
      const player = game.players[playerId]
      if (!player) return state
      const newChips = Math.max(0, player.chips - amount)
      const event = { id: generateId(), type: 'bet', playerId, playerName: player.name, amount, timestamp: Date.now() }
      const newGame = {
        ...game,
        players: { ...game.players, [playerId]: { ...player, chips: newChips } },
        events: [...game.events, event],
      }
      saveGame(newGame.gameCode, newGame)
      return { ...state, game: newGame }
    }

    case 'TAKE': {
      const { playerId, amount } = action
      const player = game.players[playerId]
      if (!player) return state
      const newChips = player.chips + amount
      const event = { id: generateId(), type: 'take', playerId, playerName: player.name, amount, timestamp: Date.now() }
      const newGame = {
        ...game,
        players: { ...game.players, [playerId]: { ...player, chips: newChips } },
        events: [...game.events, event],
      }
      saveGame(newGame.gameCode, newGame)
      return { ...state, game: newGame }
    }

    default:
      return state
  }
}

export function GameProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, { game: null, currentPlayerId: null })
  const gameCodeRef = useRef(null)

  useEffect(() => {
    if (state.game) gameCodeRef.current = state.game.gameCode
  }, [state.game])

  useEffect(() => {
    const handler = (e) => {
      if (state.game && e.key === `poker_game_${state.game.gameCode}`) {
        try {
          const updated = JSON.parse(e.newValue)
          if (updated) dispatch({ type: 'LOAD_GAME', game: updated, playerId: state.currentPlayerId })
        } catch {}
      }
    }
    window.addEventListener('storage', handler)
    return () => window.removeEventListener('storage', handler)
  }, [state.game, state.currentPlayerId])

  return <GameContext.Provider value={{ ...state, dispatch }}>{children}</GameContext.Provider>
}

export const useGame = () => useContext(GameContext)

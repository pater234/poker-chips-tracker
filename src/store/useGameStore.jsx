import React, { createContext, useContext, useReducer, useEffect, useRef } from 'react'
import { saveGame } from './storage'
import { generateId } from '../utils/gameCode'

const GameContext = createContext(null)

const DEFAULT_SETTINGS = {
  smallBlind: 10,
  bigBlind: 20,
  betUnit: 'bb',
  enforceOrder: true,
}

const emptyBettingRound = {
  currentTurnIndex: 0,
  currentBet: 0,
  contributions: {},
  foldedPlayerIds: [],
  potPaidOut: 0,
  dealerIndex: 0,
  smallBlindPlayerId: null,
  bigBlindPlayerId: null,
}

function getBlindPositions(players, dealerIndex) {
  if (players.length < 2) {
    return {
      dealerIndex: 0,
      smallBlindPlayerId: null,
      bigBlindPlayerId: null,
      firstToActIndex: 0,
    }
  }

  const safeDealerIndex = ((dealerIndex % players.length) + players.length) % players.length
  const smallBlindIndex = players.length === 2 ? safeDealerIndex : (safeDealerIndex + 1) % players.length
  const bigBlindIndex = players.length === 2 ? (safeDealerIndex + 1) % players.length : (safeDealerIndex + 2) % players.length

  return {
    dealerIndex: safeDealerIndex,
    smallBlindPlayerId: players[smallBlindIndex].id,
    bigBlindPlayerId: players[bigBlindIndex].id,
    firstToActIndex: (bigBlindIndex + 1) % players.length,
  }
}

function normalizeGame(game) {
  if (!game) return game
  const players = getOrderedPlayers(game)
  const bettingRound = { ...emptyBettingRound, ...(game.bettingRound ?? {}) }
  const blindPositions = getBlindPositions(players, bettingRound.dealerIndex)
  return {
    ...game,
    settings: { ...DEFAULT_SETTINGS, ...(game.settings ?? {}) },
    bettingRound: {
      ...bettingRound,
      dealerIndex: blindPositions.dealerIndex,
      smallBlindPlayerId: bettingRound.smallBlindPlayerId ?? blindPositions.smallBlindPlayerId,
      bigBlindPlayerId: bettingRound.bigBlindPlayerId ?? blindPositions.bigBlindPlayerId,
    },
  }
}

function getOrderedPlayers(game) {
  return Object.values(game.players).sort((a, b) => a.joinedAt - b.joinedAt)
}

function nextTurnIndex(game, fromIndex) {
  const players = getOrderedPlayers(game)
  if (players.length === 0) return 0

  const folded = new Set(game.bettingRound?.foldedPlayerIds ?? [])
  for (let offset = 1; offset <= players.length; offset += 1) {
    const candidate = (fromIndex + offset) % players.length
    if (!folded.has(players[candidate].id)) return candidate
  }
  return fromIndex % players.length
}

function reducer(state, action) {
  const { game, currentPlayerId } = state
  switch (action.type) {
    case 'LOAD_GAME':
      return { game: normalizeGame(action.game), currentPlayerId: action.playerId }

    case 'JOIN': {
      const id = generateId()
      const player = { id, name: action.name, chips: 1000, joinedAt: Date.now() }
      const event = { id: generateId(), type: 'join', playerId: id, playerName: action.name, amount: null, timestamp: Date.now() }
      const normalized = normalizeGame(game)
      const nextPlayers = { ...normalized.players, [id]: player }
      const orderedPlayers = Object.values(nextPlayers).sort((a, b) => a.joinedAt - b.joinedAt)
      const blindPositions = getBlindPositions(orderedPlayers, normalized.bettingRound.dealerIndex)
      const newGame = {
        ...normalized,
        players: nextPlayers,
        bettingRound: {
          ...normalized.bettingRound,
          dealerIndex: blindPositions.dealerIndex,
          smallBlindPlayerId: blindPositions.smallBlindPlayerId,
          bigBlindPlayerId: blindPositions.bigBlindPlayerId,
          currentTurnIndex: blindPositions.firstToActIndex,
        },
        events: [...normalized.events, event],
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

    case 'POKER_ACTION': {
      const normalized = normalizeGame(game)
      const { playerId, pokerAction, amount = 0 } = action
      const player = normalized.players[playerId]
      if (!player) return state

      const orderedPlayers = getOrderedPlayers(normalized)
      const activeIndex = orderedPlayers.findIndex(p => p.id === playerId)
      const bettingRound = normalized.bettingRound
      const folded = new Set(bettingRound.foldedPlayerIds)
      if (folded.has(playerId)) return { ...state, game: normalized }

      if (normalized.settings.enforceOrder) {
        const currentPlayer = orderedPlayers[bettingRound.currentTurnIndex]
        if (currentPlayer?.id !== playerId) return { ...state, game: normalized }
      }

      const previousContribution = bettingRound.contributions[playerId] ?? 0
      let chipChange = 0
      let currentBet = bettingRound.currentBet
      let contributions = bettingRound.contributions
      let foldedPlayerIds = bettingRound.foldedPlayerIds

      if (pokerAction === 'fold') {
        foldedPlayerIds = [...new Set([...foldedPlayerIds, playerId])]
      } else if (pokerAction === 'call') {
        chipChange = Math.min(player.chips, Math.max(0, currentBet - previousContribution))
        contributions = { ...contributions, [playerId]: previousContribution + chipChange }
      } else if (pokerAction === 'raise') {
        chipChange = Math.min(player.chips, Math.max(0, amount))
        const newContribution = previousContribution + chipChange
        currentBet = Math.max(currentBet, newContribution)
        contributions = { ...contributions, [playerId]: newContribution }
      }

      const event = {
        id: generateId(),
        type: 'pokerAction',
        action: pokerAction,
        playerId,
        playerName: player.name,
        amount: chipChange,
        unit: normalized.settings.betUnit,
        timestamp: Date.now(),
      }
      const nextGameForTurn = {
        ...normalized,
        bettingRound: { ...bettingRound, foldedPlayerIds },
      }
      const newGame = {
        ...normalized,
        players: {
          ...normalized.players,
          [playerId]: { ...player, chips: Math.max(0, player.chips - chipChange) },
        },
        bettingRound: {
          ...bettingRound,
          currentTurnIndex: nextTurnIndex(nextGameForTurn, activeIndex >= 0 ? activeIndex : bettingRound.currentTurnIndex),
          currentBet,
          contributions,
          foldedPlayerIds,
        },
        events: [...normalized.events, event],
      }
      saveGame(newGame.gameCode, newGame)
      return { ...state, game: newGame }
    }

    case 'UPDATE_SETTINGS': {
      const normalized = normalizeGame(game)
      const newGame = {
        ...normalized,
        settings: { ...normalized.settings, ...action.settings },
      }
      saveGame(newGame.gameCode, newGame)
      return { ...state, game: newGame }
    }

    case 'ADVANCE_TURN': {
      const normalized = normalizeGame(game)
      const currentIndex = normalized.bettingRound.currentTurnIndex
      const newGame = {
        ...normalized,
        bettingRound: {
          ...normalized.bettingRound,
          currentTurnIndex: nextTurnIndex(normalized, currentIndex),
        },
      }
      saveGame(newGame.gameCode, newGame)
      return { ...state, game: newGame }
    }

    case 'RESET_BETTING_ROUND': {
      const normalized = normalizeGame(game)
      const players = getOrderedPlayers(normalized)
      const nextDealerIndex = players.length > 0
        ? (normalized.bettingRound.dealerIndex + 1) % players.length
        : 0
      const blindPositions = getBlindPositions(players, nextDealerIndex)
      const newGame = {
        ...normalized,
        bettingRound: {
          ...emptyBettingRound,
          currentTurnIndex: blindPositions.firstToActIndex,
          dealerIndex: blindPositions.dealerIndex,
          smallBlindPlayerId: blindPositions.smallBlindPlayerId,
          bigBlindPlayerId: blindPositions.bigBlindPlayerId,
        },
      }
      saveGame(newGame.gameCode, newGame)
      return { ...state, game: newGame }
    }

    case 'TAKE': {
      const { playerId, amount } = action
      const normalized = normalizeGame(game)
      const player = normalized.players[playerId]
      if (!player) return state
      const potTotal = Object.values(normalized.bettingRound.contributions).reduce((sum, value) => sum + value, 0)
      const availablePot = Math.max(0, potTotal - normalized.bettingRound.potPaidOut)
      const settledAmount = Math.min(amount, availablePot)
      if (settledAmount <= 0) return { ...state, game: normalized }
      const newChips = player.chips + settledAmount
      const event = { id: generateId(), type: 'take', playerId, playerName: player.name, amount: settledAmount, timestamp: Date.now() }
      const newGame = {
        ...normalized,
        bettingRound: {
          ...normalized.bettingRound,
          potPaidOut: normalized.bettingRound.potPaidOut + settledAmount,
        },
        players: { ...normalized.players, [playerId]: { ...player, chips: newChips } },
        events: [...normalized.events, event],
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

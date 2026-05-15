export const generateGameCode = () =>
  Math.random().toString(36).slice(2, 8).toUpperCase()

export const generateId = () =>
  Math.random().toString(36).slice(2) + Date.now().toString(36)

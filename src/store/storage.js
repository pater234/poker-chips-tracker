export const loadGame = (code) => {
  try { return JSON.parse(localStorage.getItem(`poker_game_${code}`)) ?? null }
  catch { return null }
}
export const saveGame = (code, game) =>
  localStorage.setItem(`poker_game_${code}`, JSON.stringify(game))

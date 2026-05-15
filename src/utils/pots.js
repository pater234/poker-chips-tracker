export function buildPots(contributions = {}, foldedPlayerIds = [], playersById = {}) {
  const folded = new Set(foldedPlayerIds)
  const entries = Object.entries(contributions)
    .map(([playerId, amount]) => ({ playerId, amount: Number(amount) || 0 }))
    .filter(entry => entry.amount > 0)

  const caps = [...new Set(entries.map(entry => entry.amount))].sort((a, b) => a - b)
  let previousCap = 0

  return caps
    .map((cap, index) => {
      const contributors = entries.filter(entry => entry.amount >= cap)
      const amount = (cap - previousCap) * contributors.length
      previousCap = cap

      const eligiblePlayerIds = contributors
        .map(entry => entry.playerId)
        .filter(playerId => !folded.has(playerId))

      return {
        id: index === 0 ? 'main' : `side-${index}`,
        label: index === 0 ? 'Main pot' : `Side pot ${index}`,
        amount,
        cap,
        contributorIds: contributors.map(entry => entry.playerId),
        eligiblePlayerIds,
        eligibleNames: eligiblePlayerIds.map(playerId => playersById[playerId]?.name ?? 'Unknown'),
      }
    })
    .filter(pot => pot.amount > 0)
}

export function remainingPotAmount(pot, payouts = {}) {
  return Math.max(0, pot.amount - (payouts[pot.id] ?? 0))
}

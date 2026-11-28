/**
 * Clover Coins v1 — funciones puras para simulaciones y pruebas.
 * No realiza escrituras ni acredita saldos. La fuente de verdad será Supabase.
 * Política aprobada: ARS 1.000 cobrados = 1 Coin; 200/300/500 Coins
 * equivalen a ARS 10.000/15.000/25.000.
 */
export const COINS_PACKAGES = [
  { coins: 200, discountArs: 10000 },
  { coins: 300, discountArs: 15000 },
  { coins: 500, discountArs: 25000 },
] as const

export const MAX_DISCOUNT_PERCENT = 25

function assertAmount(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0 || !Number.isSafeInteger(Math.round(value * 100))) {
    throw new RangeError(`${label} debe ser un importe válido, no negativo y representable en centavos.`)
  }
}

/** Redondea a 2 decimales por pago; el servidor debe replicar esta regla exactamente. */
export function coinsForPayment(amountArs: number): number {
  assertAmount(amountArs, "El pago")
  const cents = Math.round(amountArs * 100)
  return Math.round(cents / 1000) / 100
}

/** Incluir pagos únicamente si fueron REGISTRADOS desde la activación; no solo paid_at. */
export function isEligiblePayment(
  recordedAt: string,
  launchAt: string,
): boolean {
  const recorded = Date.parse(recordedAt)
  const launch = Date.parse(launchAt)
  if (!Number.isFinite(recorded) || !Number.isFinite(launch)) {
    throw new RangeError("Las fechas deben ser ISO válidas.")
  }
  return recorded >= launch
}

export function availablePackages(
  availableCoins: number,
  budgetArs: number,
  alreadyAppliedCoinsOrInvita: boolean,
) {
  assertAmount(availableCoins, "Los Coins disponibles")
  assertAmount(budgetArs, "El presupuesto")
  if (alreadyAppliedCoinsOrInvita) return []
  const budgetCents = Math.round(budgetArs * 100)
  return COINS_PACKAGES.filter(
    (offer) =>
      availableCoins >= offer.coins &&
      offer.discountArs * 100 * 100 <= budgetCents * MAX_DISCOUNT_PERCENT,
  )
}

/** Reserva por lotes más antiguos primero, sin usar Coins vencidos. */
export function planReservation(
  lots: ReadonlyArray<{ id: string; availableCoins: number; expiresAt: string }>,
  coinsNeeded: number,
  nowIso: string,
): Array<{ lotId: string; coins: number }> | null {
  assertAmount(coinsNeeded, "Coins solicitados")
  const now = Date.parse(nowIso)
  if (!Number.isFinite(now)) throw new RangeError("Fecha inválida")
  let pendingHundredths = Math.round(coinsNeeded * 100)
  const allocated: Array<{ lotId: string; coins: number }> = []
  for (const lot of [...lots].sort((a,b) => Date.parse(a.expiresAt) - Date.parse(b.expiresAt))) {
    assertAmount(lot.availableCoins, "Coins del lote")
    const expiry = Date.parse(lot.expiresAt)
    if (!Number.isFinite(expiry)) throw new RangeError("Vencimiento inválido")
    if (expiry <= now || pendingHundredths <= 0) continue
    const taken = Math.min(pendingHundredths, Math.round(lot.availableCoins * 100))
    if (taken > 0) allocated.push({ lotId: lot.id, coins: taken / 100 })
    pendingHundredths -= taken
  }
  return pendingHundredths === 0 ? allocated : null
}

/** Normalize user-entered piece quantities without silently turning 1.5 into 15. */
export function normalizeWholeQuantity(value: unknown, max = Number.MAX_SAFE_INTEGER) {
  const match = String(value ?? '').trim().match(/^\d+/)
  const parsed = match ? Number(match[0]) : 0
  const safeValue = Number.isSafeInteger(parsed) ? parsed : 0
  const safeMax = Number.isFinite(max) ? Math.max(0, Math.floor(max)) : Number.MAX_SAFE_INTEGER
  return Math.min(safeValue, safeMax)
}

/** Keep the visible native/H5 input value in sync when invalid characters are rejected. */
export function syncWholeQuantityInput(event: any, value: number) {
  const text = String(value)
  if (event?.detail) event.detail.value = text
  if (event?.target && event.target.value !== text) event.target.value = text
  return text
}

export function isWholeQuantity(value: unknown) {
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed >= 0
}

export const BATCH_TASK_LIMIT = 20


export const wholeQuantityLimit = (max: number) =>
  Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(max)))

export const wholeQuantityInput = (input: unknown, previous: number, max = Number.MAX_SAFE_INTEGER) => {
  const raw = String(input ?? '')
  const parsed = Number(raw)
  return /^\d*$/.test(raw) && isWholeQuantity(parsed)
    ? (raw === '' ? '' : String(Math.min(parsed, wholeQuantityLimit(max))))
    : (previous === 0 ? '' : String(previous))
}

import type { TapConversation, TapPayload } from '@/shared/boss-chat/types'
import { TAP_ATTRIBUTE } from '@/shared/boss-chat/types'

export const TAP_STALE_MS = 10 * 60_000

/**
 * Parse the MAIN-world handoff attribute defensively. Returns null for absent,
 * malformed or obsolete payloads instead of throwing into the content script.
 */
export function parseTapPayload(raw: string | null): TapPayload | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object') return null
    const record = value as Record<string, unknown>
    if (!Array.isArray(record.list)) return null
    const list = record.list.filter(
      (item): item is TapConversation =>
        !!item &&
        typeof item === 'object' &&
        typeof (item as TapConversation).encryptBossId === 'string' &&
        (item as TapConversation).encryptBossId.length > 0,
    )
    return {
      version: Number(record.version) || 0,
      ts: Number(record.ts) || 0,
      list,
    }
  } catch {
    return null
  }
}

/**
 * Watch document.documentElement's data-boss-chat-tap attribute (the jitou
 * cross-world handoff) and emit parsed payloads. Tolerates the attribute being
 * absent, stale or malformed.
 */
export function observeTapAttribute(onPayload: (payload: TapPayload) => void): () => void {
  const root = document.documentElement
  if (!root) return () => {}
  let lastRaw = ''
  const emit = () => {
    const raw = root.getAttribute(TAP_ATTRIBUTE)
    if (!raw || raw === lastRaw) return
    lastRaw = raw
    const payload = parseTapPayload(raw)
    if (payload) onPayload(payload)
  }
  const observer = new MutationObserver(emit)
  observer.observe(root, { attributes: true, attributeFilter: [TAP_ATTRIBUTE] })
  emit()
  return () => observer.disconnect()
}

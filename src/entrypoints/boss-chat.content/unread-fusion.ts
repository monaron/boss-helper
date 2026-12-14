import { conversationKeyOf } from '@/shared/boss-chat/normalize'
import type { TapConversation } from '@/shared/boss-chat/types'

/**
 * Unread fusion from the rendered conversation list (OpenFuckJob/FuckJob):
 * getGeekFriendList's unreadMsgCount is often 0; the real red badge appears in
 * the DOM 3-4.5 s after cards render as `.notice-badge` / `未读(N)`. We read the
 * visible badge read-only and never click a conversation (clicking marks read).
 */
export interface DomUnreadCard {
  name: string
  preview: string
  unread: number
}

function normalizeText(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim()
}

function isVisible(element: Element): boolean {
  if (typeof (element as HTMLElement).getClientRects !== 'function') return true
  return element.getClientRects().length > 0
}

function readCardUnread(card: Element): number {
  let max = 0
  const badgeEls = card.querySelectorAll(
    '.notice-badge, .badge-count, .unread-count, [class*="unread"]',
  )
  for (const badge of badgeEls) {
    if (!isVisible(badge)) continue
    const text = normalizeText(badge.textContent)
    if (!text) continue
    const match = text.match(/\d+/)
    if (match) max = Math.max(max, Number(match[0]))
  }
  if (!max) {
    const label = card.querySelector('.label-name')
    if (label && isVisible(label)) {
      const match = normalizeText(label.textContent).match(/未读\s*[（(]?\s*(\d+)/)
      if (match) max = Number(match[1])
    }
  }
  return max
}

export function collectDomUnreadCards(): DomUnreadCard[] {
  const friendCards = Array.from(document.querySelectorAll('.user-list-content .friend-content'))
  const cards = friendCards.length
    ? friendCards
    : Array.from(document.querySelectorAll('.user-list-content li'))
  const result: DomUnreadCard[] = []
  for (const card of cards) {
    const name = normalizeText(
      card.querySelector('.name-text')?.textContent ?? card.querySelector('.name-box')?.textContent,
    )
    const msgEl = card.querySelector('.last-msg-text') ?? card.querySelector('.msg-text')
    const preview = normalizeText(msgEl?.textContent)
    if (!name && !preview) continue
    result.push({ name, preview, unread: readCardUnread(card) })
  }
  return result
}

function prefixMatches(a: string, b: string): boolean {
  if (!a || !b) return false
  if (a === b) return true
  const head = Math.min(a.length, b.length, 24)
  if (head < 4) return false
  return a.slice(0, head) === b.slice(0, head)
}

function scoreCard(name: string, preview: string, card: DomUnreadCard): number {
  const nameMatch =
    !!name &&
    !!card.name &&
    (card.name === name || card.name.includes(name) || name.includes(card.name))
  const previewMatch = prefixMatches(preview, card.preview)
  if (!nameMatch && !previewMatch) return 0
  let score = 0
  if (nameMatch) score += 100
  if (previewMatch) score += 40
  return score
}

/**
 * Match API conversations to DOM cards by HR name and last-message preview,
 * returning fused unread counts keyed by conversation_key. Unmatched
 * conversations fall back to the API's unreadMsgCount in buildReplyEvents.
 */
export function fuseUnreadCounts(
  items: TapConversation[],
  cards: DomUnreadCard[],
): Map<string, number> {
  const fused = new Map<string, number>()
  if (!items.length || !cards.length) return fused

  const pairs: Array<{ key: string; cardIndex: number; score: number }> = []
  for (const item of items) {
    const key = conversationKeyOf(item)
    if (!key) continue
    const name = normalizeText(item.name)
    const preview = normalizeText(item.lastMessageInfo?.showText ?? item.lastMsg)
    cards.forEach((card, cardIndex) => {
      const score = scoreCard(name, preview, card)
      if (score > 0) pairs.push({ key, cardIndex, score })
    })
  }
  pairs.sort((a, b) => b.score - a.score)

  const usedCards = new Set<number>()
  for (const pair of pairs) {
    if (fused.has(pair.key) || usedCards.has(pair.cardIndex)) continue
    fused.set(pair.key, cards[pair.cardIndex]!.unread)
    usedCards.add(pair.cardIndex)
  }
  return fused
}

/**
 * Observe conversation-list DOM changes with microtask coalescing (no timers).
 * Only mutations touching the list/badge subtree trigger the callback.
 */
export function observeChatListChanges(onChange: () => void): () => void {
  const root = document.documentElement
  if (!root) return () => {}
  let scheduled = false
  const schedule = () => {
    if (scheduled) return
    scheduled = true
    queueMicrotask(() => {
      scheduled = false
      onChange()
    })
  }
  const LIST_SELECTOR =
    '.user-list-content, .friend-content, .notice-badge, .badge-count, .unread-count, .label-name'
  const touchesList = (node: Node | null): boolean => {
    if (!node) return false
    const element = node instanceof Element ? node : node.parentElement
    if (!element) return false
    if (element.closest(LIST_SELECTOR)) return true
    if (element.matches(LIST_SELECTOR)) return true
    return !!element.querySelector(LIST_SELECTOR)
  }

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (touchesList(record.target)) {
        schedule()
        return
      }
      if (record.type === 'childList') {
        for (const node of record.addedNodes) {
          if (touchesList(node)) {
            schedule()
            return
          }
        }
        for (const node of record.removedNodes) {
          if (touchesList(node)) {
            schedule()
            return
          }
        }
      }
    }
  })
  observer.observe(root, { childList: true, subtree: true, characterData: true })
  return () => observer.disconnect()
}

import { defineContentScript } from '#imports'
import { buildReplyEvents } from '@/shared/boss-chat/normalize'
import { getAllReplyEvents, getReplyStats, upsertReplyEvents } from '@/shared/boss-chat/store'
import type { TapPayload } from '@/shared/boss-chat/types'

import { downloadText, eventsToCsv, eventsToJson } from './export'
import { createChatPanel } from './panel'
import { observeTapAttribute, TAP_STALE_MS } from './read-tap'
import { collectDomUnreadCards, fuseUnreadCounts, observeChatListChanges } from './unread-fusion'

/**
 * Isolated-world reader for /web/geek/chat*. It consumes the MAIN-world response
 * tap attribute, fuses DOM unread badges (read-only, never clicking a
 * conversation), and stores deduplicated ReplyEvents in IndexedDB.
 *
 * It performs zero HTTP requests and uses no timers: cadence stays at the page's
 * own request rate (measured safe floor for any request is 30 s + jitter).
 */
function timestampSlug(): string {
  const date = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(
    date.getHours(),
  )}${pad(date.getMinutes())}${pad(date.getSeconds())}`
}

function fusedSignature(fused: Map<string, number>): string {
  return Array.from(fused.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('|')
}

export default defineContentScript({
  matches: ['*://zhipin.com/web/geek/chat*', '*://*.zhipin.com/web/geek/chat*'],
  runAt: 'document_start',
  world: 'ISOLATED',
  main() {
    let latest: TapPayload | null = null
    let lastFusedSignature = ''

    const panel = createChatPanel({
      async onExportJson() {
        try {
          const events = await getAllReplyEvents()
          downloadText(
            `boss-replies-${timestampSlug()}.json`,
            eventsToJson(events),
            'application/json;charset=utf-8',
          )
        } catch (error) {
          console.warn('[boss-chat] export JSON failed', error)
        }
      },
      async onExportCsv() {
        try {
          const events = await getAllReplyEvents()
          downloadText(
            `boss-replies-${timestampSlug()}.csv`,
            eventsToCsv(events),
            'text/csv;charset=utf-8',
          )
        } catch (error) {
          console.warn('[boss-chat] export CSV failed', error)
        }
      },
    })

    async function refreshCounts() {
      try {
        panel.setCounts(await getReplyStats())
      } catch (error) {
        console.warn('[boss-chat] read stats failed', error)
      }
    }

    async function persistSnapshot(payload: TapPayload) {
      latest = payload
      const fused = fuseUnreadCounts(payload.list, collectDomUnreadCards())
      lastFusedSignature = fusedSignature(fused)
      const events = buildReplyEvents(payload.list, fused, Date.now())
      try {
        if (events.length) {
          const result = await upsertReplyEvents(events)
          if (result.inserted > 0 || result.updated > 0) await refreshCounts()
        }
      } catch (error) {
        console.warn('[boss-chat] persist reply events failed', error)
      }
      panel.setStatus({
        ts: payload.ts || null,
        conversations: payload.list.length,
        stale: payload.ts > 0 && Date.now() - payload.ts > TAP_STALE_MS,
      })
    }

    function onDomMutation() {
      if (!latest) return
      const fused = fuseUnreadCounts(latest.list, collectDomUnreadCards())
      const signature = fusedSignature(fused)
      if (signature === lastFusedSignature) return
      lastFusedSignature = signature
      const events = buildReplyEvents(latest.list, fused, Date.now())
      if (!events.length) return
      void upsertReplyEvents(events)
        .then((result) => {
          if (result.inserted > 0 || result.updated > 0) void refreshCounts()
        })
        .catch((error) => {
          console.warn('[boss-chat] unread fusion update failed', error)
        })
    }

    observeTapAttribute((payload) => {
      void persistSnapshot(payload)
    })
    observeChatListChanges(onDomMutation)
    void refreshCounts()
  },
})

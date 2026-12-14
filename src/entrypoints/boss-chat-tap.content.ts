import { defineContentScript } from '#imports'
import type { TapKind } from '@/shared/boss-chat/normalize'
import { detectTapKind, mergeConversation, parseTapResponse } from '@/shared/boss-chat/normalize'
import type { TapConversation, TapPayload } from '@/shared/boss-chat/types'
import { TAP_ATTRIBUTE, TAP_PAYLOAD_VERSION } from '@/shared/boss-chat/types'

/**
 * Response tap copied from impengpong/jitou's chatlist-collector.js (MIT).
 * Survey excerpt (research/outreach-models/boss-chat-scraping-survey.md §7.1):
 *
 * "a `document_start` + `world: "MAIN"` content script that wraps `fetch` and
 * `XMLHttpRequest`, parses `getGeekFriendList.json` / `geekFilterByLabel`
 * responses, merges by `encryptBossId`, caps the map, and publishes `{ts, list}`
 * on a `data-*` attribute of `document.documentElement`."
 *
 * jitou's original comment on the same ingest:
 * "响应 zpData.result[] 每条明文带 encryptBossId（= 我们点「立即沟通」拿到的 encBossId）"
 *
 * No request is issued here: the page produces the request with its own token /
 * stoken / traceid, we only read the response it already received.
 */
const MAX_CONVERSATIONS = 300

interface TapWindow extends Window {
  __bossChatTapInstalled?: boolean
}

export default defineContentScript({
  matches: ['*://zhipin.com/web/geek/chat*', '*://*.zhipin.com/web/geek/chat*'],
  runAt: 'document_start',
  world: 'MAIN',
  main() {
    const tapWindow = window as TapWindow
    if (tapWindow.__bossChatTapInstalled) return
    tapWindow.__bossChatTapInstalled = true

    const byBoss = new Map<string, TapConversation>()

    const root = () => document.documentElement || document.body

    function publish() {
      const element = root()
      if (!element) return
      const payload: TapPayload = {
        version: TAP_PAYLOAD_VERSION,
        ts: Date.now(),
        list: Array.from(byBoss.values()),
      }
      try {
        // Explicit empty baseline so the isolated world can tell "not captured yet"
        // from "captured an empty conversation list" (jitou technique).
        element.setAttribute(TAP_ATTRIBUTE, JSON.stringify(payload))
      } catch {
        // Never let a DOM write break the page.
      }
    }

    function ingest(kind: TapKind, body: string) {
      try {
        const items = parseTapResponse(kind, body)
        let changed = false
        for (const item of items) {
          const key = item.encryptBossId
          if (!key) continue
          const previous = byBoss.get(key)
          if (!previous) {
            byBoss.set(key, item)
            changed = true
            continue
          }
          const merged = mergeConversation(previous, item)
          if (JSON.stringify(merged) !== JSON.stringify(previous)) {
            byBoss.delete(key)
            byBoss.set(key, merged)
            changed = true
          }
        }
        while (byBoss.size > MAX_CONVERSATIONS) {
          const oldest = byBoss.keys().next().value
          if (oldest === undefined) break
          byBoss.delete(oldest)
        }
        if (changed) publish()
      } catch {
        // Ignore malformed/partial responses.
      }
    }

    publish()

    const originalFetch = window.fetch
    if (typeof originalFetch === 'function') {
      window.fetch = function (this: Window, ...args: Parameters<typeof fetch>) {
        let url = ''
        try {
          const input = args[0]
          if (typeof input === 'string') url = input
          else if (input instanceof URL) url = input.href
          else if (input && typeof input === 'object' && 'url' in input) {
            url = String((input as Request).url)
          }
        } catch {}
        const kind = detectTapKind(url)
        const promise = originalFetch.apply(this, args)
        if (kind) {
          promise
            .then((response) => {
              try {
                if (!response || typeof response.clone !== 'function') return
                response
                  .clone()
                  .text()
                  .then((text) => ingest(kind, text))
                  .catch(() => {})
              } catch {}
            })
            .catch(() => {})
        }
        return promise
      } as typeof window.fetch
    }

    const XHR = window.XMLHttpRequest
    if (XHR?.prototype) {
      const originalOpen = Object.getOwnPropertyDescriptor(XHR.prototype, 'open')?.value as
        | typeof XHR.prototype.open
        | undefined
      const originalSend = Object.getOwnPropertyDescriptor(XHR.prototype, 'send')?.value as
        | typeof XHR.prototype.send
        | undefined
      if (!originalOpen || !originalSend) return
      type TapXhr = XMLHttpRequest & { __bhTapKind?: TapKind }

      XHR.prototype.open = function (this: TapXhr, ...args: Parameters<typeof originalOpen>) {
        try {
          const url = args[1] instanceof URL ? args[1].href : String(args[1] ?? '')
          this.__bhTapKind = detectTapKind(url) ?? undefined
        } catch {}
        return originalOpen.apply(this, args)
      } as typeof XHR.prototype.open

      XHR.prototype.send = function (this: TapXhr, ...args: Parameters<typeof originalSend>) {
        const kind = this.__bhTapKind
        if (kind) {
          this.addEventListener(
            'load',
            () => {
              try {
                if (this.responseType === '' || this.responseType === 'text') {
                  if (this.responseText) ingest(kind, this.responseText)
                } else if (this.responseType === 'json' && this.response) {
                  ingest(kind, JSON.stringify(this.response))
                }
              } catch {}
            },
            { once: true },
          )
        }
        return originalSend.apply(this, args)
      } as typeof XHR.prototype.send
    }
  },
})

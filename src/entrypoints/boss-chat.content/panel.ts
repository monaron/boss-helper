import type { ReplyStats } from '@/shared/boss-chat/store'

export interface PanelHandlers {
  onExportJson: () => void | Promise<void>
  onExportCsv: () => void | Promise<void>
}

export interface PanelStatus {
  ts: number | null
  conversations: number
  stale: boolean
}

export interface ChatPanel {
  setCounts(stats: ReplyStats): void
  setStatus(status: PanelStatus): void
}

const PANEL_STYLE = `
.panel {
  width: 232px;
  padding: 10px 12px;
  border: 1px solid #d4d4d8;
  border-radius: 10px;
  background: #ffffff;
  color: #18181b;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.16);
  font: 12px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 600;
}
.tag {
  padding: 1px 6px;
  border-radius: 999px;
  background: #ecfdf5;
  color: #047857;
  font-size: 11px;
  font-weight: 500;
}
.status {
  margin-bottom: 6px;
  color: #52525b;
  font-size: 11px;
  word-break: break-all;
}
.replies {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin-bottom: 2px;
}
.replies strong { font-size: 22px; line-height: 1.2; color: #0f766e; }
.meta { color: #71717a; font-size: 11px; }
.actions {
  display: flex;
  gap: 6px;
  margin-top: 8px;
}
button {
  flex: 1;
  padding: 4px 6px;
  border: 1px solid #d4d4d8;
  border-radius: 6px;
  background: #fafafa;
  color: #27272a;
  font: inherit;
  cursor: pointer;
}
button:hover { background: #f4f4f5; }
`

export function createChatPanel(handlers: PanelHandlers): ChatPanel {
  const host = document.createElement('div')
  host.id = 'boss-helper-chat-panel'
  host.setAttribute('data-boss-helper', 'chat-reply-panel')
  host.style.cssText =
    'position:fixed;right:16px;bottom:16px;z-index:2147483000;pointer-events:auto;'

  const shadow = host.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = PANEL_STYLE
  shadow.appendChild(style)

  const panel = document.createElement('section')
  panel.className = 'panel'

  const head = document.createElement('div')
  head.className = 'head'
  const title = document.createElement('span')
  title.textContent = '回复记录'
  const tag = document.createElement('span')
  tag.className = 'tag'
  tag.textContent = '只读'
  head.append(title, tag)

  const statusEl = document.createElement('div')
  statusEl.className = 'status'
  statusEl.textContent = '等待会话列表响应…'

  const replies = document.createElement('div')
  replies.className = 'replies'
  const repliesCount = document.createElement('strong')
  repliesCount.textContent = '0'
  const repliesLabel = document.createElement('span')
  repliesLabel.textContent = '条回复'
  replies.append(repliesCount, repliesLabel)

  const metaEl = document.createElement('div')
  metaEl.className = 'meta'
  metaEl.textContent = '0 事件 · 0 会话'

  const actions = document.createElement('div')
  actions.className = 'actions'
  const jsonButton = document.createElement('button')
  jsonButton.type = 'button'
  jsonButton.textContent = '导出 JSON'
  const csvButton = document.createElement('button')
  csvButton.type = 'button'
  csvButton.textContent = '导出 CSV'
  actions.append(jsonButton, csvButton)

  panel.append(head, statusEl, replies, metaEl, actions)
  shadow.appendChild(panel)

  for (const eventName of ['click', 'mousedown', 'pointerdown'] as const) {
    host.addEventListener(eventName, (event) => event.stopPropagation())
  }
  jsonButton.addEventListener('click', () => {
    void handlers.onExportJson()
  })
  csvButton.addEventListener('click', () => {
    void handlers.onExportCsv()
  })

  function mount() {
    const append = () => {
      const parent = document.documentElement || document.body
      if (parent && !host.isConnected) parent.appendChild(host)
    }
    if (document.documentElement) append()
    else document.addEventListener('DOMContentLoaded', append, { once: true })
  }
  mount()

  return {
    setCounts(stats) {
      repliesCount.textContent = String(stats.inbound)
      metaEl.textContent = `${stats.total} 事件 · ${stats.conversations} 会话`
    },
    setStatus(status) {
      if (status.ts === null) {
        statusEl.textContent = '等待会话列表响应…'
        return
      }
      const time = new Date(status.ts).toLocaleTimeString('zh-CN', { hour12: false })
      statusEl.textContent = `已捕获 ${status.conversations} 个会话 · ${time}${
        status.stale ? ' · 数据较旧' : ''
      }`
    },
  }
}

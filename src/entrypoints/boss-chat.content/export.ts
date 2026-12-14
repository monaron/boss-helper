import type { ReplyEvent } from '@/shared/boss-chat/types'

export const REPLY_EVENT_COLUMNS: Array<keyof ReplyEvent> = [
  'event_id',
  'conversation_key',
  'encrypt_boss_id',
  'uid',
  'friend_id',
  'delivery_id',
  'encrypt_job_id',
  'job_id',
  'company',
  'job_name',
  'boss_name',
  'boss_title',
  'direction',
  'msg_id',
  'text',
  'msg_time',
  'first_seen_at',
  'unread_count',
  'read_state',
  'relation_type',
  'is_top',
  'is_filtered',
  'source',
  'observed_via',
]

function csvCell(value: ReplyEvent[keyof ReplyEvent]): string {
  if (value === null || value === undefined) return ''
  const text =
    typeof value === 'string'
      ? value
      : typeof value === 'number' || typeof value === 'boolean'
        ? String(value)
        : ''
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function eventsToCsv(events: ReplyEvent[]): string {
  const header = REPLY_EVENT_COLUMNS.join(',')
  const rows = events.map((event) =>
    REPLY_EVENT_COLUMNS.map((column) => csvCell(event[column])).join(','),
  )
  return `\uFEFF${[header, ...rows].join('\r\n')}\r\n`
}

export function eventsToJson(events: ReplyEvent[]): string {
  return JSON.stringify(events, null, 2)
}

export function downloadText(filename: string, text: string, mime: string): void {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'
  document.documentElement.appendChild(link)
  link.click()
  link.remove()
}

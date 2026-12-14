import type { Direction, ReplyEvent, TapConversation, TapLastMessageInfo } from './types'

export type TapKind = 'friendList' | 'label'

type UnknownRecord = Record<string, unknown>

function asRecord(value: unknown): UnknownRecord | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null
}

function toText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function toNumber(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }
  return 0
}

function toOptionalNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const parsed = toNumber(value)
  return Number.isFinite(parsed) ? parsed : null
}

/** Identify the two conversation-list endpoints the tap is allowed to read. */
export function detectTapKind(url: string): TapKind | null {
  if (!url) return null
  if (url.includes('geekFilterByLabel')) return 'label'
  if (url.includes('getGeekFriendList')) return 'friendList'
  return null
}

function normalizeScalar(value: unknown): string | number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
  if (typeof value === 'string') return value
  return undefined
}

function normalizeTextScalar(value: unknown): string | undefined {
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return undefined
}

function normalizeLastMessageInfo(record: UnknownRecord): TapLastMessageInfo | undefined {
  const info: TapLastMessageInfo = {}
  const msgId = normalizeScalar(record.msgId)
  if (msgId !== undefined) info.msgId = msgId
  const showText = normalizeTextScalar(record.showText)
  if (showText !== undefined) info.showText = showText
  const fromId = normalizeScalar(record.fromId)
  if (fromId !== undefined) info.fromId = fromId
  const toId = normalizeScalar(record.toId)
  if (toId !== undefined) info.toId = toId
  const msgTime = normalizeScalar(record.msgTime)
  if (msgTime !== undefined) info.msgTime = msgTime
  const status = normalizeScalar(record.status)
  if (status !== undefined) info.status = status
  return Object.keys(info).length ? info : undefined
}

function normalizeFriendListItem(record: UnknownRecord): TapConversation | null {
  const encryptBossId = toText(record.encryptBossId) || toText(record.encryptFriendId)
  if (!encryptBossId) return null
  const item: TapConversation = { encryptBossId }

  const uid = toNumber(record.uid)
  if (uid > 0) item.uid = uid
  const friendId = toNumber(record.friendId)
  if (friendId > 0) item.friendId = friendId
  const encryptJobId = toText(record.encryptJobId)
  if (encryptJobId) item.encryptJobId = encryptJobId
  const jobId = toNumber(record.jobId)
  if (jobId > 0) item.jobId = jobId
  const brandName = toText(record.brandName)
  if (brandName) item.brandName = brandName
  const name = toText(record.name)
  if (name) item.name = name
  // `title` is the HR's job title (招聘经理), never the job name (survey §3.1 trap).
  const title = toText(record.title)
  if (title) item.title = title
  const bossTitle = toText(record.bossTitle)
  if (bossTitle) item.bossTitle = bossTitle
  const jobName = toText(record.jobName)
  if (jobName) item.jobName = jobName
  const positionName = toText(record.positionName)
  if (positionName) item.positionName = positionName
  const jobCity = toText(record.jobCity)
  if (jobCity) item.jobCity = jobCity
  const lastMsg = toText(record.lastMsg)
  if (lastMsg) item.lastMsg = lastMsg
  if (record.lastTS !== undefined) item.lastTS = toNumber(record.lastTS)
  if (record.unreadMsgCount !== undefined) item.unreadMsgCount = toNumber(record.unreadMsgCount)
  const securityId = toText(record.securityId)
  if (securityId) item.securityId = securityId
  if (record.relationType !== undefined) item.relationType = toNumber(record.relationType)
  if (typeof record.lastIsSelf === 'boolean') item.lastIsSelf = record.lastIsSelf
  if (typeof record.isSelf === 'boolean') item.isSelf = record.isSelf
  if (record.lastMsgStatus !== undefined) item.lastMsgStatus = toNumber(record.lastMsgStatus)
  if (record.isTop !== undefined) item.isTop = toNumber(record.isTop)
  if (typeof record.isFiltered === 'boolean') item.isFiltered = record.isFiltered
  if (record.updateTime !== undefined) item.updateTime = toNumber(record.updateTime)

  const lastMessageInfo = asRecord(record.lastMessageInfo)
  if (lastMessageInfo) {
    const normalized = normalizeLastMessageInfo(lastMessageInfo)
    if (normalized) item.lastMessageInfo = normalized
  }
  return item
}

function normalizeLabelItem(record: UnknownRecord): TapConversation | null {
  const encryptBossId = toText(record.encryptBossId) || toText(record.encryptFriendId)
  if (!encryptBossId) return null
  // geekFilterByLabel carries the real job name and city that the friend-list
  // response often lacks (survey §3.1 / §4.1).
  const item: TapConversation = { encryptBossId }
  const friendId = toNumber(record.friendId)
  if (friendId > 0) item.friendId = friendId
  const brandName = toText(record.brandName)
  if (brandName) item.brandName = brandName
  const name = toText(record.name)
  if (name) item.name = name
  const jobName = toText(record.jobName)
  if (jobName) item.jobName = jobName
  const positionName = toText(record.positionName)
  if (positionName) item.positionName = positionName
  const jobCity = toText(record.jobCity)
  if (jobCity) item.jobCity = jobCity
  const bossTitle = toText(record.bossTitle)
  if (bossTitle) item.bossTitle = bossTitle
  if (record.updateTime !== undefined) item.updateTime = toNumber(record.updateTime)
  return item
}

/**
 * Parse a getGeekFriendList / geekFilterByLabel response body into normalised
 * conversation entries. Never throws on malformed payloads (returns []).
 */
export function parseTapResponse(kind: TapKind, input: unknown): TapConversation[] {
  let parsed: unknown = input
  if (typeof input === 'string') {
    try {
      parsed = JSON.parse(input)
    } catch {
      return []
    }
  }
  const root = asRecord(parsed)
  const zpData = asRecord(root?.zpData)
  if (!zpData) return []

  const candidates: unknown[] =
    kind === 'label' ? [zpData.friendList, zpData.result] : [zpData.result, zpData.friendList]
  const rows = candidates.find((value): value is unknown[] => Array.isArray(value))
  if (!rows) return []

  const result: TapConversation[] = []
  for (const row of rows) {
    const record = asRecord(row)
    if (!record) continue
    const item = kind === 'label' ? normalizeLabelItem(record) : normalizeFriendListItem(record)
    if (item) result.push(item)
  }
  return result
}

const EMPTY_MERGE_VALUES = new Set<unknown>([undefined, null, ''])

/**
 * Merge a fresh response into the existing conversation entry without letting
 * missing fields erase already-known values.
 */
export function mergeConversation(
  existing: TapConversation,
  incoming: TapConversation,
): TapConversation {
  const next: TapConversation = { ...existing }
  const target = next as unknown as UnknownRecord
  for (const [key, value] of Object.entries(incoming)) {
    if (EMPTY_MERGE_VALUES.has(value)) continue
    if (key === 'lastMessageInfo') {
      const info = asRecord(value)
      if (info) target[key] = { ...info } as TapLastMessageInfo
      continue
    }
    target[key] = value
  }
  return next
}

/** Stable conversation identity: numeric HR uid, falling back to encryptBossId. */
export function conversationKeyOf(item: TapConversation): string {
  const uid = toNumber(item.uid)
  return uid > 0 ? String(uid) : item.encryptBossId
}

/**
 * Direction rule from OpenFuckJob/FuckJob (survey §6.1):
 * lastMessageInfo.fromId == conversation.uid → inbound;
 * lastMessageInfo.toId == conversation.uid → outbound;
 * else lastIsSelf/isSelf, else unreadMsgCount > 0, else unknown.
 */
export function resolveDirection(item: TapConversation): Direction {
  const uid = toNumber(item.uid)
  const info = item.lastMessageInfo
  const fromId = toNumber(info?.fromId)
  const toId = toNumber(info?.toId)
  if (uid > 0) {
    if (fromId === uid) return 'inbound'
    if (toId === uid) return 'outbound'
  }
  if (typeof item.lastIsSelf === 'boolean') return item.lastIsSelf ? 'outbound' : 'inbound'
  if (typeof item.isSelf === 'boolean') return item.isSelf ? 'outbound' : 'inbound'
  if (toNumber(item.unreadMsgCount) > 0) return 'inbound'
  return 'unknown'
}

function hashText(text: string): string {
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

/**
 * Build deduplicated reply events from the merged list snapshot.
 * Dedupe key is `${conversation_key}:${msg_id}` (fallback derived from
 * msg_time + text when msgId is absent). securityId never participates.
 */
export function buildReplyEvents(
  items: TapConversation[],
  fusedUnread: Map<string, number> | undefined,
  now: number,
): ReplyEvent[] {
  const events: ReplyEvent[] = []
  for (const item of items) {
    if (!item || typeof item !== 'object') continue
    const key = conversationKeyOf(item)
    if (!key) continue
    const info = item.lastMessageInfo
    const msgId = info?.msgId != null && `${info.msgId}` !== '' ? String(info.msgId) : ''
    const text = String(info?.showText ?? item.lastMsg ?? '').trim()
    const msgTime = toNumber(info?.msgTime) || toNumber(item.lastTS) || 0
    if (!msgId && !text && !msgTime) continue

    const eventId = msgId ? `${key}:${msgId}` : `${key}:fallback:${msgTime}:${hashText(text)}`
    const apiUnread = Math.max(0, toNumber(item.unreadMsgCount))
    const fused = fusedUnread?.get(key)
    const unreadCount = fused === undefined ? apiUnread : Math.max(0, fused)
    const readState =
      info?.status !== undefined && info?.status !== null
        ? toOptionalNumber(info.status)
        : toOptionalNumber(item.lastMsgStatus)
    const direction = resolveDirection(item)

    events.push({
      event_id: eventId,
      conversation_key: key,
      encrypt_boss_id: item.encryptBossId,
      uid: toNumber(item.uid),
      friend_id: toNumber(item.friendId ?? item.uid),
      delivery_id: null,
      encrypt_job_id: toText(item.encryptJobId),
      job_id: toNumber(item.jobId),
      company: toText(item.brandName),
      // title is the HR title; the real job name comes from jobName/positionName.
      job_name: toText(item.jobName) || toText(item.positionName),
      boss_name: toText(item.name),
      boss_title: toText(item.title) || toText(item.bossTitle),
      direction,
      msg_id: msgId,
      text,
      msg_time: msgTime,
      first_seen_at: now,
      unread_count: unreadCount,
      read_state: readState,
      relation_type: item.relationType === undefined ? null : toOptionalNumber(item.relationType),
      is_top: toNumber(item.isTop),
      is_filtered: Boolean(item.isFiltered),
      source: 'list',
      observed_via: 'tap',
    })
  }
  return events
}

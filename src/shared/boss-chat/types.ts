export const TAP_ATTRIBUTE = 'data-boss-chat-tap'
export const TAP_PAYLOAD_VERSION = 1

/**
 * BOSS code 37 ("您的环境存在异常") appeared on the 3rd request at 15 s spacing,
 * while 30 s / 60 s / 90 s passed 9/9 (boss-agent-cli measurement summarised in
 * research/outreach-models/boss-chat-scraping-survey.md §3.4 / §6.5).
 *
 * This module issues no HTTP requests of its own: it only reads responses the
 * chat page already made. Any future request helper added here must floor its
 * cadence at MIN_REQUEST_INTERVAL_MS (30 s) plus jitter.
 */
export const MIN_REQUEST_INTERVAL_MS = 30_000

export type Direction = 'inbound' | 'outbound' | 'unknown'

export interface TapLastMessageInfo {
  msgId?: string | number | null
  showText?: string | null
  fromId?: string | number | null
  toId?: string | number | null
  msgTime?: number | string | null
  status?: number | string | null
}

/** One conversation entry as merged from getGeekFriendList / geekFilterByLabel. */
export interface TapConversation {
  encryptBossId: string
  uid?: number
  friendId?: number
  encryptJobId?: string
  jobId?: number
  brandName?: string
  name?: string
  title?: string
  bossTitle?: string
  jobName?: string
  positionName?: string
  jobCity?: string
  lastMsg?: string
  lastTS?: number
  unreadMsgCount?: number
  securityId?: string
  relationType?: number
  lastIsSelf?: boolean
  isSelf?: boolean
  lastMsgStatus?: number
  lastMessageInfo?: TapLastMessageInfo
  isTop?: number
  isFiltered?: boolean
  updateTime?: number
}

export interface TapPayload {
  version: number
  ts: number
  list: TapConversation[]
}

/**
 * Isolated-world view of a conversation. `securityId` lives only on this
 * transient snapshot; it is never written to a ReplyEvent (it rotates per request).
 */
export interface ConversationSnapshot {
  conversation_key: string
  encrypt_boss_id: string
  uid: number
  friend_id: number
  encrypt_job_id: string
  job_id: number
  company: string
  job_name: string
  boss_name: string
  boss_title: string
  direction: Direction
  msg_id: string
  text: string
  msg_time: number
  unread_count: number
  read_state: number | null
  relation_type: number | null
  is_top: number
  is_filtered: boolean
  security_id: string
  source: 'list'
  observed_via: 'tap'
}

/**
 * Reply-event record, following every field required by the survey §7.3 table.
 * The slash/comma rows of that table are flattened into their component columns
 * (uid/friend_id, encrypt_job_id/job_id, boss_name/boss_title, is_top/is_filtered).
 *
 * `delivery_id` is nullable; the fork has no persistent per-delivery record id to
 * join against yet, so `encrypt_boss_id` (+ job fields) is the delivery join key.
 */
export interface ReplyEvent {
  event_id: string
  conversation_key: string
  encrypt_boss_id: string
  uid: number
  friend_id: number
  delivery_id: string | null
  encrypt_job_id: string
  job_id: number
  company: string
  job_name: string
  boss_name: string
  boss_title: string
  direction: Direction
  msg_id: string
  text: string
  msg_time: number
  first_seen_at: number
  unread_count: number
  read_state: number | null
  relation_type: number | null
  is_top: number
  is_filtered: boolean
  source: 'list' | 'history'
  observed_via: 'tap' | 'vue' | 'dom'
}

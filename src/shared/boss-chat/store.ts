import type { DBSchema, IDBPDatabase } from 'idb'
import { openDB } from 'idb'

import type { ReplyEvent } from './types'

const DB_NAME = 'boss-chat-reply-events'
const DB_VERSION = 1
const STORE_NAME = 'reply_events'

interface BossChatDb extends DBSchema {
  reply_events: {
    key: string
    value: ReplyEvent
    indexes: {
      'by-boss': string
      'by-conversation': string
      'by-msg-time': number
    }
  }
}

let dbPromise: Promise<IDBPDatabase<BossChatDb>> | null = null

function getDb(): Promise<IDBPDatabase<BossChatDb>> {
  if (!dbPromise) {
    dbPromise = openDB<BossChatDb>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'event_id' })
          store.createIndex('by-boss', 'encrypt_boss_id')
          store.createIndex('by-conversation', 'conversation_key')
          store.createIndex('by-msg-time', 'msg_time')
        }
      },
    }).catch((error) => {
      dbPromise = null
      throw error
    })
  }
  return dbPromise
}

function mergeReplyEvent(existing: ReplyEvent, incoming: ReplyEvent): ReplyEvent | null {
  const merged: ReplyEvent = {
    ...existing,
    uid: existing.uid || incoming.uid,
    friend_id: existing.friend_id || incoming.friend_id,
    delivery_id: existing.delivery_id ?? incoming.delivery_id,
    encrypt_job_id: existing.encrypt_job_id || incoming.encrypt_job_id,
    job_id: existing.job_id || incoming.job_id,
    company: existing.company || incoming.company,
    job_name: existing.job_name || incoming.job_name,
    boss_name: existing.boss_name || incoming.boss_name,
    boss_title: existing.boss_title || incoming.boss_title,
    text: existing.text || incoming.text,
    msg_time: existing.msg_time || incoming.msg_time,
    // Conversation-level unread is corrected by late DOM badge fusion (3-4.5 s
    // after cards render); never lower an already recorded unread signal.
    unread_count: Math.max(existing.unread_count, incoming.unread_count),
    read_state: incoming.read_state ?? existing.read_state,
    relation_type: incoming.relation_type ?? existing.relation_type,
    is_top: incoming.is_top,
    is_filtered: incoming.is_filtered,
  }
  return JSON.stringify(merged) === JSON.stringify(existing) ? null : merged
}

export interface UpsertResult {
  inserted: number
  updated: number
}

/** Append-only event log; each event_id is stored once and only refined later. */
export async function upsertReplyEvents(events: ReplyEvent[]): Promise<UpsertResult> {
  if (!events.length) return { inserted: 0, updated: 0 }
  const db = await getDb()
  const tx = db.transaction(STORE_NAME, 'readwrite')
  const store = tx.objectStore(STORE_NAME)
  let inserted = 0
  let updated = 0
  try {
    for (const event of events) {
      const existing = await store.get(event.event_id)
      if (!existing) {
        await store.put(event)
        inserted++
        continue
      }
      const merged = mergeReplyEvent(existing, event)
      if (merged) {
        await store.put(merged)
        updated++
      }
    }
    await tx.done
  } catch (error) {
    try {
      tx.abort()
    } catch {}
    throw error
  }
  return { inserted, updated }
}

export async function getAllReplyEvents(): Promise<ReplyEvent[]> {
  const db = await getDb()
  const events = await db.getAll(STORE_NAME)
  return events.sort(
    (a, b) =>
      (a.msg_time || a.first_seen_at) - (b.msg_time || b.first_seen_at) ||
      a.first_seen_at - b.first_seen_at,
  )
}

export interface ReplyStats {
  total: number
  inbound: number
  conversations: number
}

export async function getReplyStats(): Promise<ReplyStats> {
  const events = await getAllReplyEvents()
  const conversations = new Set<string>()
  let inbound = 0
  for (const event of events) {
    conversations.add(event.conversation_key)
    if (event.direction === 'inbound') inbound++
  }
  return { total: events.length, inbound, conversations: conversations.size }
}

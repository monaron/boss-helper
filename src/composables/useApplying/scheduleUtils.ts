/** 定时开始的激活状态, 存在 chrome.storage.local (local: 前缀) */
export const scheduleStateKey = 'local:boss-helper-scheduled-start'
/** 待执行的自动复活状态, 存在 chrome.storage.local (local: 前缀) */
export const autoReviveKey = 'local:boss-helper-auto-revive'

export const defaultScheduledStartTime = '14:00'
export const defaultScheduledStartDays = 1
export const defaultAutoReviveInterval = 20

export interface ScheduleState {
  /** 启用定时的那一天 (YYYY-MM-DD, 本地日期), 有效期从这天起算 */
  anchorDate: string
  /** 最近一次自动开始投递的日期 (YYYY-MM-DD) */
  lastFiredDate?: string
  /** 有效期已结束并已自动关闭 */
  expired?: boolean
}

export interface AutoReviveState {
  /** 到点后可自动重新开始投递的时间戳 */
  reviveAt: number
  /** 安排复活时的本地日期 (YYYY-MM-DD) */
  date: string
  /** 安排复活时的今日成功投递数 */
  success?: number
}

/** 今日成功投递数是否已达每日投递上限 */
export function hasReachedDailyLimit(success: number, limit: number): boolean {
  return success >= limit
}

export function parseScheduleTime(value: unknown): { hours: number; minutes: number } | null {
  const text =
    typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value).trim() : ''
  const match = text.match(/^(\d{1,2}):(\d{1,2})$/)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null
  return { hours, minutes }
}

export function normalizeScheduleTime(value: unknown): string {
  const parsed = parseScheduleTime(value)
  if (!parsed) return defaultScheduledStartTime
  return `${String(parsed.hours).padStart(2, '0')}:${String(parsed.minutes).padStart(2, '0')}`
}

export function normalizeScheduleDays(value: unknown): number {
  const days = Math.floor(Number(value) || defaultScheduledStartDays)
  return Math.max(1, days)
}

function parseDay(day: string): Date {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year ?? 1970, (month ?? 1) - 1, date ?? 1)
}

function formatDay(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDays(day: string, count: number): string {
  const date = parseDay(day)
  date.setDate(date.getDate() + count)
  return formatDay(date)
}

/** 有效期最后一天: 启用当天 D 起连续 N 天, 即 D..D+N-1 */
export function scheduleExpiryDate(anchorDate: string, days: unknown): string {
  return addDays(anchorDate, normalizeScheduleDays(days) - 1)
}

export function isScheduleExpired(
  state: ScheduleState | null | undefined,
  days: unknown,
  today = formatDay(new Date()),
): boolean {
  if (!state?.anchorDate) return state?.expired === true
  return state.expired === true || today > scheduleExpiryDate(state.anchorDate, days)
}

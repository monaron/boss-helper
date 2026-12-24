import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

import { useConf } from '@/composables/conf'
import {
  autoReviveKey,
  isScheduleExpired,
  normalizeScheduleDays,
  normalizeScheduleTime,
  parseScheduleTime,
  scheduleStateKey,
} from '@/composables/useApplying/scheduleUtils'
import type { AutoReviveState, ScheduleState } from '@/composables/useApplying/scheduleUtils'
import { useHelper } from '@/composables/useHelper'
import { counter } from '@/message'
import { getCurDay } from '@/utils'
import { logger } from '@/utils/logger'

export type PanelPhase = 'idle' | 'running' | 'revive' | 'scheduled' | 'limit' | 'paused'

export type StatusPillColor = 'primary' | 'neutral' | 'warning'

const POLL_INTERVAL = 1000
const STORAGE_REFRESH_TICKS = 5

/**
 * 面板共享状态: 今日投递进度、投递阶段、定时/复活待执行状态。
 * 定时与复活状态存在 storage 中, 面板内轮询读取 (每 5 秒)。
 */
export function usePanelStatus() {
  const helper = useHelper()
  const conf = useConf()

  const today = ref(getCurDay())
  const now = ref(Date.now())
  const scheduleState = ref<ScheduleState | null>(null)
  const reviveState = ref<AutoReviveState | null>(null)
  const startedAt = ref<number | null>(null)

  const running = computed(() => helper.workflow?.status.value === 'running')
  const stopped = computed(() => helper.workflow?.status.value === 'stop')
  const success = computed(() => helper.statistics.todayData.value.success)
  const jobCount = computed(() => helper.jobList.value.length)
  const limit = computed(() => {
    const value = Number(conf.formData.deliveryLimit.value)
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
  })
  const limitReached = computed(() => limit.value > 0 && success.value >= limit.value)
  const progress = computed(() =>
    limit.value > 0 ? Math.min(100, Math.round((success.value / limit.value) * 100)) : 0,
  )

  async function refreshStates() {
    today.value = getCurDay()
    try {
      const [revive, schedule] = await Promise.all([
        counter.storageGet<AutoReviveState | null>(autoReviveKey, null),
        counter.storageGet<ScheduleState | null>(scheduleStateKey, null),
      ])
      reviveState.value = revive
      scheduleState.value = schedule
    } catch (e) {
      logger.warn('面板状态: 读取定时/复活状态失败', e)
    }
  }

  const pendingRevive = computed(() => {
    if (conf.formData.autoRevive === false) return null
    const state = reviveState.value
    if (!state || state.date !== today.value) return null
    if (!Number.isFinite(state.reviveAt) || state.reviveAt <= 0) return null
    return state
  })

  const scheduled = computed(() => {
    if (conf.formData.scheduledStart !== true) return null
    const parsed = parseScheduleTime(conf.formData.scheduledStartTime)
    if (!parsed) return null
    const days = normalizeScheduleDays(conf.formData.scheduledStartDays)
    const state = scheduleState.value
    if (state && isScheduleExpired(state, days, today.value)) return null
    if (state?.lastFiredDate === today.value) return null
    const target = new Date(now.value)
    target.setHours(parsed.hours, parsed.minutes, 0, 0)
    return {
      time: normalizeScheduleTime(conf.formData.scheduledStartTime),
      due: now.value >= target.getTime(),
    }
  })

  const phase = computed<PanelPhase>(() => {
    if (running.value) return 'running'
    if (pendingRevive.value) return 'revive'
    if (scheduled.value) return 'scheduled'
    if (limitReached.value) return 'limit'
    if (stopped.value) return 'paused'
    return 'idle'
  })

  const elapsed = computed(() => {
    if (!running.value || startedAt.value === null) return ''
    const seconds = Math.max(0, Math.floor((now.value - startedAt.value) / 1000))
    const minutes = String(Math.floor(seconds / 60)).padStart(2, '0')
    const secondsText = String(seconds % 60).padStart(2, '0')
    return `${minutes}:${secondsText}`
  })

  const stateLine = computed(() => {
    switch (phase.value) {
      case 'running': {
        const current = helper.workflow?.current.value ?? 0
        const total = helper.workflow?.total.value ?? 0
        const elapsedSuffix = elapsed.value ? ` · 已用时 ${elapsed.value}` : ''
        return `投递中 · 正在处理 ${current}/${total}${elapsedSuffix}`
      }
      case 'revive': {
        const reviveAt = new Date(pendingRevive.value!.reviveAt)
        const hours = String(reviveAt.getHours()).padStart(2, '0')
        const minutes = String(reviveAt.getMinutes()).padStart(2, '0')
        return `等待复活 · ${hours}:${minutes} 重新开始`
      }
      case 'scheduled':
        return `定时 ${scheduled.value!.time} 待触发`
      case 'limit':
        return `已达今日上限 ${success.value}/${limit.value} · 明天再来`
      case 'paused':
        return '已停止'
      default:
        return '空闲'
    }
  })

  const pill = computed<{ label: string; color: StatusPillColor }>(() => {
    if (phase.value === 'running') return { label: '投递中', color: 'primary' }
    if (phase.value === 'limit') return { label: '已达上限', color: 'warning' }
    if (phase.value === 'paused') return { label: '已暂停', color: 'neutral' }
    return { label: '空闲', color: 'neutral' }
  })

  watch(
    running,
    (value) => {
      startedAt.value = value ? Date.now() : null
      void refreshStates()
    },
    { immediate: true },
  )

  let timer: ReturnType<typeof setInterval> | undefined
  let ticks = 0
  onMounted(() => {
    void refreshStates()
    timer = setInterval(() => {
      now.value = Date.now()
      ticks += 1
      if (ticks % STORAGE_REFRESH_TICKS === 0) void refreshStates()
    }, POLL_INTERVAL)
  })
  onUnmounted(() => {
    if (timer) clearInterval(timer)
  })

  return {
    today,
    now,
    phase,
    running,
    stopped,
    success,
    limit,
    limitReached,
    progress,
    jobCount,
    pendingRevive,
    scheduled,
    elapsed,
    stateLine,
    pill,
    refreshStates,
  }
}

import { counter } from '@/message'
import { delay, getCurDay } from '@/utils'
import { logger } from '@/utils/logger'

import type { HelperContext } from '../useHelper'
import { isCityRotationResuming, isJobListUrl } from './cityRotation'
import type { AutoReviveState, ScheduleState } from './scheduleUtils'
import {
  autoReviveKey,
  defaultAutoReviveInterval,
  hasReachedDailyLimit,
  isScheduleExpired,
  normalizeScheduleDays,
  normalizeScheduleTime,
  parseScheduleTime,
  scheduleExpiryDate,
  scheduleStateKey,
} from './scheduleUtils'

export * from './scheduleUtils'

export type SchedulerContext = HelperContext<any, any, any>

export async function saveAutoRevivePending(
  intervalMinutes: unknown,
  success: number,
): Promise<AutoReviveState> {
  const minutes = Math.max(1, Math.floor(Number(intervalMinutes) || defaultAutoReviveInterval))
  const state: AutoReviveState = {
    reviveAt: Date.now() + minutes * 60_000,
    date: getCurDay(),
    success,
  }
  await counter.storageSet(autoReviveKey, state)
  return state
}

export async function clearAutoRevivePending() {
  try {
    await counter.storageRm(autoReviveKey)
  } catch (e) {
    logger.warn('自动复活: 清理待复活状态失败', e)
  }
}

async function waitForJobs(ctx: SchedulerContext, timeoutMs: number) {
  const deadline = Date.now() + timeoutMs
  while (!ctx.jobList.value.length && Date.now() < deadline) {
    await delay(0.5)
  }
}

/**
 * 等待岗位列表就绪后执行一次自动开始投递 (与点击开始投递相同, auto 模式).
 * prepare 在真正开始前执行最后一次校验并持久化标记; 返回 false 表示放弃本次开始.
 */
async function startAutoRun(
  ctx: SchedulerContext,
  prepare: () => Promise<boolean>,
): Promise<boolean> {
  if (ctx.workflowRunning.value || ctx.jobActionBusy.value || isCityRotationResuming()) {
    return false
  }
  if (!isJobListUrl(new URL(location.href))) return false
  await waitForJobs(ctx, 15_000)
  if (!ctx.jobList.value.length) return false
  if (ctx.workflowRunning.value || ctx.jobActionBusy.value || isCityRotationResuming()) {
    return false
  }
  if (!(await prepare())) return false
  void ctx.start('auto')
  return true
}

async function runTick(ctx: SchedulerContext) {
  const formData = ctx.conf.formData
  const now = new Date()
  const today = getCurDay(now)
  const running = ctx.workflowRunning.value || ctx.jobActionBusy.value || isCityRotationResuming()
  const onJobList = isJobListUrl(new URL(location.href))
  const days = normalizeScheduleDays(formData.scheduledStartDays)
  const enabled = formData.scheduledStart === true
  // 今日统计(且日期确为今天)已达上限时, 跳过定时检查, 避免每 10 秒重复做无效工作
  const limitReachedToday =
    ctx.statistics.todayData.value.date === today &&
    hasReachedDailyLimit(
      ctx.statistics.todayData.value.success,
      Number(formData.deliveryLimit?.value ?? 0),
    )

  // ---------- 定时开始 ----------
  let state = await counter.storageGet<ScheduleState | null>(scheduleStateKey, null)
  if (enabled) {
    if (!state?.anchorDate) {
      state = { anchorDate: today }
      await counter.storageSet(scheduleStateKey, state)
    } else if (state.expired) {
      // 过期后用户重新开启: 重新从今天起算有效期
      state = { anchorDate: today }
      await counter.storageSet(scheduleStateKey, state)
    } else if (today > scheduleExpiryDate(state.anchorDate, days)) {
      logger.info('定时开始: 起效天数已过, 自动关闭')
      await counter.storageSet(scheduleStateKey, { ...state, expired: true })
      try {
        // 先读取最新配置, 避免用本页旧配置覆盖设置页已保存的修改
        await ctx.conf.confInit()
        if (ctx.conf.formData.scheduledStart === true) {
          ctx.conf.formData.scheduledStart = false
          await ctx.conf.confSaving({ silent: true })
        }
      } catch (e) {
        logger.warn('定时开始: 自动关闭后保存配置失败', e)
      }
      return
    }
  }

  const time = parseScheduleTime(formData.scheduledStartTime)
  if (
    enabled &&
    time &&
    onJobList &&
    !running &&
    !limitReachedToday &&
    state?.lastFiredDate !== today
  ) {
    const target = new Date(now)
    target.setHours(time.hours, time.minutes, 0, 0)
    if (now.getTime() >= target.getTime()) {
      const fired = await startAutoRun(ctx, async () => {
        await ctx.conf.confInit()
        const fresh = ctx.conf.formData
        if (fresh.scheduledStart !== true) return false
        // 跨天之后页面上的今日统计可能还是昨天的, 开始前刷新一次
        await ctx.statistics.updateStatistics()
        const limit = Number(fresh.deliveryLimit?.value ?? 0)
        if (hasReachedDailyLimit(ctx.statistics.todayData.value.success, limit)) {
          // 已达今日上限: 不开始投递, 也不写入 lastFiredDate
          logger.info('定时开始: 今日投递数已达上限, 跳过本次自动开始')
          return false
        }
        const freshDays = normalizeScheduleDays(fresh.scheduledStartDays)
        const freshNow = new Date()
        const freshToday = getCurDay(freshNow)
        const freshTime = parseScheduleTime(fresh.scheduledStartTime)
        if (!freshTime) return false
        const freshTarget = new Date(freshNow)
        freshTarget.setHours(freshTime.hours, freshTime.minutes, 0, 0)
        if (freshNow.getTime() < freshTarget.getTime()) return false
        const current = await counter.storageGet<ScheduleState | null>(scheduleStateKey, null)
        if (!current?.anchorDate) return false
        if (isScheduleExpired(current, freshDays, freshToday)) return false
        if (current.lastFiredDate === freshToday) return false
        await counter.storageSet(scheduleStateKey, { ...current, lastFiredDate: freshToday })
        return true
      })
      if (fired) {
        logger.info(
          `定时开始: 已到 ${normalizeScheduleTime(formData.scheduledStartTime)}, 自动开始投递`,
        )
        return
      }
    }
  }

  // ---------- 自动复活 ----------
  if (running || !onJobList) return
  const pending = await counter.storageGet<AutoReviveState | null>(autoReviveKey, null)
  if (!pending) return
  if (formData.autoRevive === false) {
    logger.info('自动复活: 配置已关闭, 取消待复活')
    await clearAutoRevivePending()
    return
  }
  if (pending.date !== today) {
    await clearAutoRevivePending()
    return
  }
  if (now.getTime() < pending.reviveAt) return

  const fired = await startAutoRun(ctx, async () => {
    await ctx.conf.confInit()
    const fresh = ctx.conf.formData
    if (fresh.autoRevive === false) {
      await clearAutoRevivePending()
      return false
    }
    await ctx.statistics.updateStatistics()
    const limit = Number(fresh.deliveryLimit?.value ?? 0)
    if (hasReachedDailyLimit(ctx.statistics.todayData.value.success, limit)) {
      logger.info('自动复活: 今日投递数已达上限, 取消复活')
      await clearAutoRevivePending()
      return false
    }
    const current = await counter.storageGet<AutoReviveState | null>(autoReviveKey, null)
    if (!current || current.date !== getCurDay() || Date.now() < current.reviveAt) {
      return false
    }
    await clearAutoRevivePending()
    return true
  })
  if (fired) logger.info('自动复活: 间隔已到, 自动重新开始投递')
}

/** 页面内定时器: 定时开始 + 自动复活, 每 10 秒检查一次 */
export function startAutoScheduler(ctx: SchedulerContext) {
  let ready = false
  let ticking = false
  const tick = async () => {
    if (ticking || !ready) return
    ticking = true
    try {
      await runTick(ctx)
    } catch (e) {
      logger.warn('定时任务检查失败', e)
    } finally {
      ticking = false
    }
  }
  void (async () => {
    try {
      await ctx.conf.confInit()
    } catch (e) {
      logger.warn('定时任务: 配置初始化失败', e)
    }
    ready = true
    await tick()
  })()
  const timer = setInterval(() => void tick(), 10_000)
  return () => clearInterval(timer)
}

import type { FormData } from '@/types/formData'

export type DelayPacingConf = Pick<
  FormData,
  | 'delayJitter'
  | 'delayJitterMin'
  | 'delayJitterMax'
  | 'delayBreakEvery'
  | 'delayBreakMinS'
  | 'delayBreakMaxS'
>

const MIN_RATIO = 0.1

/** 抖动倍率区间, 上下限写反时自动交换, 最小 0.1 倍 */
export function jitterRange(conf: DelayPacingConf): [number, number] {
  const min = Math.max(MIN_RATIO, Number(conf.delayJitterMin) || MIN_RATIO)
  const max = Math.max(MIN_RATIO, Number(conf.delayJitterMax) || MIN_RATIO)
  return min <= max ? [min, max] : [max, min]
}

/** base 秒抖动后的等待秒数; 关闭抖动时保持原有固定间隔 */
export function jitterDelay(base: number, conf: DelayPacingConf): number {
  if (!conf.delayJitter) return base
  const [min, max] = jitterRange(conf)
  return base * (min + Math.random() * (max - min))
}

/** 每投递多少个岗位插入一次长休息 */
export function breakEvery(conf: DelayPacingConf): number {
  return Math.max(1, Math.floor(Number(conf.delayBreakEvery) || 1))
}

/** 长休息秒数, 在 [最短, 最长] 内均匀随机 */
export function breakDelay(conf: DelayPacingConf): number {
  const min = Math.max(0, Number(conf.delayBreakMinS) || 0)
  const max = Math.max(0, Number(conf.delayBreakMaxS) || 0)
  return Math.min(min, max) + Math.random() * Math.abs(max - min)
}

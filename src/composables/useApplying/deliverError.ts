export class BossHelperError extends Error {
  state: 'warning' | 'danger'
  error_type: 'boss-helper'

  constructor(message: string, state: 'warning' | 'danger' = 'warning', options?: ErrorOptions) {
    super(message, options)
    this.state = state
    this.error_type = 'boss-helper'
    Object.setPrototypeOf(this, new.target.prototype)
  }
}

export class UnknownError extends BossHelperError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 'danger', options)
    this.name = '未知错误'
  }
}

export class PublishError extends BossHelperError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 'danger', options)
    this.name = '投递出错'
  }
}

export class GreetError extends BossHelperError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 'danger', options)
    this.name = '打招呼出错'
  }
}

export class LimitError extends BossHelperError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 'danger', options)
    this.name = '达到限制'
  }
}

export class RateLimitError extends BossHelperError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 'danger', options)
    this.name = '操作频繁'
  }
}

/** BOSS 每日沟通上限(150次)的弹窗文案 */
const dailyLimitPatterns = [/您今天已与1[5-9]\d位BOSS沟通/, /今日.{0,6}沟通.{0,6}(上限|限制)/]

/** 是否是每日沟通上限(150次)导致的失败 */
export function isDailyLimitError(error: unknown): boolean {
  if (error instanceof LimitError) return true
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  return dailyLimitPatterns.some((pattern) => pattern.test(message))
}

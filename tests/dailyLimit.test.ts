import { describe, expect, it } from 'vitest'

import { hasReachedDailyLimit } from '../src/composables/useApplying/scheduleUtils'

describe('hasReachedDailyLimit', () => {
  it('未达上限时返回 false', () => {
    expect(hasReachedDailyLimit(0, 135)).toBe(false)
    expect(hasReachedDailyLimit(134, 135)).toBe(false)
  })

  it('达到或超过上限时返回 true', () => {
    expect(hasReachedDailyLimit(135, 135)).toBe(true)
    expect(hasReachedDailyLimit(136, 135)).toBe(true)
  })

  it('上限为 0 时视为已达上限', () => {
    expect(hasReachedDailyLimit(0, 0)).toBe(true)
  })
})

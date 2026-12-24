import { describe, expect, it, vi } from 'vitest'

vi.mock('@/utils/logger', () => ({
  logger: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}))

import { resolveCityPool } from '../src/composables/useApplying/cityRotation'
import type { CityPool } from '../src/types/formData'

const pool = (name: string, keywords: string[], code: string): CityPool => ({
  name,
  keywords,
  cities: [{ name: `${name}城`, code }],
})

const pools: CityPool[] = [
  pool('跨境电商', ['跨境电商', '跨境'], '101280600'),
  pool('AI', ['AI', '算法'], '101010100'),
  pool('默认', [], '101280100'),
]

const url = (query?: string) =>
  new URL(`https://www.zhipin.com/web/geek/job${query === undefined ? '' : `?query=${encodeURIComponent(query)}`}`)

describe('resolveCityPool', () => {
  it('关键词为 query 子串时命中对应池', () => {
    expect(resolveCityPool(pools, url('跨境电商运营'))?.name).toBe('跨境电商')
    expect(resolveCityPool(pools, url('跨境'))?.name).toBe('跨境电商')
    // 大小写不敏感
    expect(resolveCityPool(pools, url('ai工程师'))?.name).toBe('AI')
  })

  it('按池顺序首个命中生效', () => {
    const overlapping = [
      pool('A', ['运营'], '1'),
      pool('B', ['电商运营'], '2'),
      pool('默认', [], '3'),
    ]
    expect(resolveCityPool(overlapping, url('电商运营'))?.name).toBe('A')
  })

  it('query 未命中任何关键词时回退到默认池', () => {
    expect(resolveCityPool(pools, url('前端开发'))?.name).toBe('默认')
  })

  it('无 query 参数时使用默认池', () => {
    expect(resolveCityPool(pools, url())?.name).toBe('默认')
    expect(resolveCityPool(pools, url('   '))?.name).toBe('默认')
  })

  it('没有关键词全空的池时回退到第一个池', () => {
    const noDefault = [pool('A', ['运营'], '1'), pool('B', ['设计'], '2')]
    expect(resolveCityPool(noDefault, url('前端'))?.name).toBe('A')
  })

  it('未命中的关键词池不会跳过默认池去匹配后面的关键词池', () => {
    const noDefault = [pool('A', ['运营'], '1'), pool('B', ['设计'], '2')]
    expect(resolveCityPool(noDefault, url('设计'))?.name).toBe('B')
  })

  it('pools 为 undefined 或空数组时返回 null', () => {
    expect(resolveCityPool(undefined, url('运营'))).toBeNull()
    expect(resolveCityPool([], url('运营'))).toBeNull()
  })

  it('忽略 cities 不是数组的池', () => {
    const broken = [
      { name: '坏池', keywords: ['运营'] } as unknown as CityPool,
    ]
    expect(resolveCityPool(broken, url('运营'))).toBeNull()
  })
})

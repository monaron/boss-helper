import type { CityOption, CityPool } from '@/types/formData'
import { logger } from '@/utils/logger'

export const cityRotationResumeKey = 'boss-helper:city-rotation-resume'
export const directionStartKey = 'boss-helper:direction-start'

/** 续跑标记有效期, 避免用户手动打开旧标签页时误触发 */
const resumeTtl = 60 * 1000

/** 页面重新加载后城市轮换/方向开始续跑正在进行, 此时定时器不要同时自动开始 */
let cityRotationResuming = false

export function isCityRotationResuming(): boolean {
  return cityRotationResuming
}

export function clearCityRotationResuming() {
  cityRotationResuming = false
}

/** 岗位列表页 (可翻页/换城市), 含搜索列表 /web/geek/job 与推荐列表 */
export function isJobListUrl(url: URL): boolean {
  const path = url.pathname.replace(/\/+$/, '')
  return path === '/web/geek/job' || path === '/web/geek/jobs' || path === '/web/geek/job-recommend'
}

/** 只替换 city, 保留 query/jobType/degree 等其余参数 */
export function withCity(url: URL, code: string): string {
  const next = new URL(url.toString())
  next.searchParams.set('city', code)
  return next.toString()
}

/** 下一个城市; 当前城市不在列表内(或为空)时从第一个开始, 列表末尾返回 null 表示已用尽 */
export function nextCity(
  list: CityOption[] | undefined,
  current: string | null,
): CityOption | null {
  if (!list?.length) return null
  const index = current ? list.findIndex((city) => city.code === current) : -1
  return list[index + 1] ?? null
}

/** 开始投递时的对齐目标: 当前 URL 的 city 与列表首项不同(含缺失)时返回首项, 否则 null */
export function startCityForUrl(list: CityOption[] | undefined, url: URL): CityOption | null {
  const first = list?.[0]
  if (!first) return null
  return url.searchParams.get('city') === first.code ? null : first
}

/**
 * 按 URL 的 query 参数 (BOSS 搜索关键词) 匹配岗位池:
 * 关键词 (去空格转小写, 忽略空串) 任一为 query 子串即命中, 按池顺序首个命中生效;
 * 未命中或无 query 时回退到关键词全空的默认池, 没有默认池则取第一个池; 无可用池返回 null.
 */
export function resolveCityPool(pools: CityPool[] | undefined, url: URL): CityPool | null {
  const candidates = (pools ?? []).filter((pool) => Array.isArray(pool.cities))
  if (!candidates.length) return null
  const q = (url.searchParams.get('query') ?? '').trim().toLowerCase()
  if (q) {
    for (const pool of candidates) {
      const keywords = (pool.keywords ?? [])
        .map((keyword) => String(keyword).trim().toLowerCase())
        .filter(Boolean)
      if (keywords.some((keyword) => q.includes(keyword))) return pool
    }
  }
  const defaultPool = candidates.find(
    (pool) =>
      !(pool.keywords ?? []).map((keyword) => String(keyword).trim()).filter(Boolean).length,
  )
  return defaultPool ?? candidates[0]!
}

/** 记录一次待续跑的城市轮换(页面跳转会销毁当前上下文) */
export function saveCityRotationResume() {
  try {
    sessionStorage.setItem(cityRotationResumeKey, String(Date.now()))
  } catch (e) {
    logger.warn('城市轮换: 续跑标记写入失败', e)
  }
}

/** 取出并清除续跑标记, 过期的标记不生效 */
export function takeCityRotationResume(): boolean {
  try {
    const at = Number(sessionStorage.getItem(cityRotationResumeKey))
    sessionStorage.removeItem(cityRotationResumeKey)
    const valid = Number.isFinite(at) && at > 0 && Date.now() - at < resumeTtl
    if (valid) cityRotationResuming = true
    return valid
  } catch {
    return false
  }
}

/** 丢弃城市轮换续跑标记, 不改动续跑进行中的状态 (方向开始优先时使用) */
export function discardCityRotationResume() {
  try {
    sessionStorage.removeItem(cityRotationResumeKey)
  } catch {
    // ignore storage errors
  }
}

/** 面板方向一键开始: 记录待自动开始标记 (页面跳转会销毁当前上下文) */
export function saveDirectionStart() {
  try {
    sessionStorage.setItem(directionStartKey, String(Date.now()))
  } catch (e) {
    logger.warn('方向开始: 标记写入失败', e)
  }
}

/** 取出并清除方向开始标记, 过期的标记不生效 */
export function takeDirectionStart(): boolean {
  try {
    const at = Number(sessionStorage.getItem(directionStartKey))
    sessionStorage.removeItem(directionStartKey)
    const valid = Number.isFinite(at) && at > 0 && Date.now() - at < resumeTtl
    if (valid) cityRotationResuming = true
    return valid
  } catch {
    return false
  }
}

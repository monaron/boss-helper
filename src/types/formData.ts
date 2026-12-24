export interface Statistics {
  date: string
  success: number
  total: number
  repeat: number
  activityFilter: number
  tasks: {
    [key: string]: { [key: string]: number }
  }
}

const ConfigLevels = ['beginner', 'intermediate', 'advanced', 'expert'] as const
export type ConfigLevel = (typeof ConfigLevels)[number]

export interface CityOption {
  /** 城市名, 仅用于展示和日志 */
  name: string
  /** BOSS 城市编码, 即岗位列表 URL 中的 city 参数 */
  code: string
}

export interface CityPool {
  /** 池名称, 仅用于展示和日志 */
  name: string
  /** 匹配 URL query 参数的关键词; 全空表示默认池 */
  keywords: string[]
  /** 池内城市, 按顺序轮换 */
  cities: CityOption[]
}

export interface FormData {
  configLevel: ConfigLevel
  company: FormDataSelect
  jobTitle: FormDataSelect
  jobContent: FormDataSelect
  hrPosition: FormDataSelect
  jobAddress: FormDataSelect
  salaryRange: FormSalaryRangeInput
  companySizeRange: FormDataRangeInput
  customGreeting: FormDataInput
  deliveryLimit: FormDataInputNumber
  greetingVariable: FormDataCheckbox
  activityFilter: FormDataCheckbox
  friendStatus: FormDataCheckbox
  bossGoldMedalHr: FormDataCheckbox
  sameCompanyFilter: FormDataCheckbox & { expire?: number }
  sameHrFilter: FormDataCheckbox & { expire?: number }
  goldHunterFilter: FormDataCheckbox
  notification: FormDataCheckbox
  useCache: FormDataCheckbox & { expire: number }
  aiGreeting: FormDataAi & {
    json?: boolean
    beforeImages?: string[]
    afterImages?: string[]
  }
  aiFiltering: FormDataAi & { score: number }
  aiReply: FormDataAi
  amap: {
    key: string
    origins: string
    straightDistance: number
    drivingDistance: number
    drivingDuration: number
    walkingDistance: number
    walkingDuration: number
    enable: boolean
  }
  record: { model?: string[]; enable: boolean }
  // animation?: "frame" | "card" | "together";
  delayDeliveryStarts: number
  delayDeliveryInterval: number
  delayDeliveryPageNext: number
  /** 投递节流: 开启后各延迟在倍率区间内随机, 并按投递次数插入长休息 */
  delayJitter: boolean
  /** 抖动倍率下限, 0.6 表示最短为原间隔的 60% */
  delayJitterMin: number
  /** 抖动倍率上限, 1.8 表示最长为原间隔的 180% */
  delayJitterMax: number
  /** 每投递多少个岗位插入一次长休息 */
  delayBreakEvery: number
  /** 长休息最短秒数 */
  delayBreakMinS: number
  /** 长休息最长秒数 */
  delayBreakMaxS: number
  /** 连续 AI 筛选拒绝达到阈值后轮换城市 */
  cityRotation: boolean
  /** 轮换城市列表, 按顺序切换 (已废弃, 请使用 cityPools) */
  cityList: CityOption[]
  /** 岗位池: 按 URL query 关键词匹配的轮换城市池 */
  cityPools: CityPool[]
  /** 连续 AI 筛选拒绝多少次后切换城市 */
  cityRejectThreshold: number
  /** 定时开始: 每天到点自动开始投递 */
  scheduledStart: boolean
  /** 定时开始时间, HH:MM */
  scheduledStartTime: string
  /** 定时开始起效天数, 含开启当天 */
  scheduledStartDays: number
  /** 岗位池耗尽后自动复活 */
  autoRevive: boolean
  /** 自动复活间隔(分钟) */
  autoReviveInterval: number

  version: string

  [key: string]: any
}

export interface FormInfoAi {
  label: string
  'data-help'?: string
}

export interface FormDataSelect {
  include: boolean
  value: string[]
  options: string[]
  enable: boolean
}

export interface FormDataInput {
  value: string | Array<CustomGreetingItem>
  enable: boolean
}

export type FormDataRange = [number, number, boolean]

export interface FormDataRangeInput {
  value: FormDataRange
  enable: boolean
}

export interface FormSalaryRangeInput {
  // 宽松/严格 默认宽松false
  value: FormDataRange // 8-13K
  advancedValue: {
    H: FormDataRange // 45-75元/时
    D: FormDataRange // 360-600元/天
    M: FormDataRange // 8000-13000元/月
  }
  enable: boolean
}

export interface FormDataInputNumber {
  value: number
}

export interface FormDataCheckbox {
  value: boolean
}

export type Prompt = Array<{
  role: 'system' | 'user' | 'assistant'
  content: string
}>

export interface FormDataAi {
  model?: string
  prompt: Prompt
  enable: boolean
}

export type CustomGreetingItemText = {
  type: 'text'
  content: string
}

export type CustomGreetingItemImage = {
  type: 'image'
  // image: Record<
  //   string,
  //   { meta?: any; model?: File } & (
  //     | { url: string; base64?: undefined }
  //     | { url?: undefined; base64: string }
  //   )
  // >
  image: string
  model?: File
}

export type CustomGreetingItem = CustomGreetingItemText | CustomGreetingItemImage

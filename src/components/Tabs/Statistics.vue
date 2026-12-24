<script lang="ts" setup>
import type { DropdownMenuItem } from '@nuxt/ui'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import Alert from '@/components/Alert.vue'
import { usePanelStatus } from '@/components/usePanelStatus'
import { useConf } from '@/composables/conf'
import {
  autoReviveKey,
  isScheduleExpired,
  normalizeScheduleDays,
  scheduleStateKey,
} from '@/composables/useApplying/scheduleUtils'
import { resolveCityPool } from '@/composables/useApplying/cityRotation'
import type { ScheduleState } from '@/composables/useApplying/scheduleUtils'
import { useHelper } from '@/composables/useHelper'
import { useJobActions } from '@/composables/useJobActions'
import { counter } from '@/message'
import { getCurDay } from '@/utils'

const helper = useHelper()
const status = usePanelStatus()
const actions = useJobActions()
const conf = useConf()
const { todayData, statisticsData } = helper.statistics

const running = status.running
const stopped = status.stopped
const hasJobs = computed(() => helper.jobList.value.length > 0)
const statsLoading = computed(() => !hasJobs.value && todayData.value.total === 0)
const currentPoolName = computed(() => {
  try {
    return resolveCityPool(conf.formData.cityPools, new URL(location.href))?.name ?? ''
  } catch {
    return ''
  }
})

const deliveryMode = computed(() => {
  const mode = helper.workflow?.lastMode.value
  return mode === 'filter' || mode === 'generate' || mode === 'delivery' ? 'delivery' : 'auto'
})
const deliveryLabel = computed(() =>
  helper.workflow?.status.value === 'stop' &&
  (helper.workflow?.lastMode.value === 'auto' || helper.workflow?.lastMode.value === 'delivery')
    ? '继续投递'
    : '开始投递',
)
const filterLabel = computed(() =>
  helper.workflow?.status.value === 'stop' && helper.workflow?.lastMode.value === 'filter'
    ? '继续仅筛选'
    : '开始仅筛选',
)
const generateLabel = computed(() =>
  helper.workflow?.status.value === 'stop' && helper.workflow?.lastMode.value === 'generate'
    ? '继续仅生成'
    : '开始仅生成',
)

const deliveryHelp = computed(() =>
  deliveryMode.value === 'delivery' ? '仅投递现有 ready 队列中的岗位' : '筛选、生成招呼语并投递',
)

const startDisabled = computed(
  () => running.value || helper.jobActionBusy.value || status.limitReached.value || !hasJobs.value,
)
const secondaryDisabled = computed(
  () => running.value || helper.jobActionBusy.value || !hasJobs.value,
)

const startTitle = computed(() => {
  if (status.limitReached.value) return '今日已达上限'
  if (!hasJobs.value) return '尚未扫描到岗位，请先打开岗位列表'
  return ''
})
const startHint = computed(() => {
  if (running.value) return ''
  if (status.limitReached.value)
    return `今日已达上限 ${status.limit.value}/${status.limit.value}，明天再来`
  if (!hasJobs.value) return '尚未扫描到岗位，请先打开 BOSS 岗位列表页'
  return ''
})

const moreItems = computed<DropdownMenuItem[]>(() => [
  {
    label: filterLabel.value,
    icon: 'i-lucide-list-filter',
    disabled: secondaryDisabled.value,
    onSelect: () => {
      void actions.run(filterLabel.value, () => helper.start('filter'))
    },
  },
  {
    label: generateLabel.value,
    icon: 'i-lucide-pencil-line',
    disabled: secondaryDisabled.value,
    onSelect: () => {
      void actions.run(generateLabel.value, () => helper.start('generate'))
    },
  },
])

function runDelivery() {
  if (startDisabled.value) return
  void actions.run(deliveryLabel.value, () => helper.start(deliveryMode.value))
}

// ---------- 快速开关: 直接写入配置并保存 ----------
let persistTimer: ReturnType<typeof setTimeout> | undefined

async function persistNow() {
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = undefined
  }
  try {
    await conf.confSaving({ silent: true })
  } catch {
    // confSaving 内部已提示错误
  }
}

function schedulePersist() {
  if (persistTimer) clearTimeout(persistTimer)
  persistTimer = setTimeout(() => {
    persistTimer = undefined
    void persistNow()
  }, 400)
}

onBeforeUnmount(() => {
  if (persistTimer) void persistNow()
})

async function syncScheduledState(enabled: boolean) {
  if (enabled) {
    const current = await counter.storageGet<ScheduleState | null>(scheduleStateKey, null)
    const days = normalizeScheduleDays(conf.formData.scheduledStartDays)
    if (!current?.anchorDate || isScheduleExpired(current, days, getCurDay())) {
      await counter.storageSet(scheduleStateKey, { anchorDate: getCurDay() })
    }
  } else {
    await counter.storageRm(scheduleStateKey)
  }
}

async function updateFlag(
  key: 'scheduledStart' | 'autoRevive' | 'activityFilter' | 'cityRotation',
  value: boolean,
) {
  if (key === 'scheduledStart') conf.formData.scheduledStart = value
  else if (key === 'autoRevive') conf.formData.autoRevive = value
  else if (key === 'cityRotation') conf.formData.cityRotation = value
  else conf.formData.activityFilter.value = value
  try {
    if (key === 'scheduledStart') await syncScheduledState(value)
    if (key === 'autoRevive' && !value) await counter.storageRm(autoReviveKey)
  } catch {
    // 存储同步失败不阻塞配置保存
  }
  await persistNow()
  void status.refreshStates()
}

function normalizeLimit() {
  const value = Number(conf.formData.deliveryLimit.value)
  if (!Number.isFinite(value) || value < 1) conf.formData.deliveryLimit.value = 1
  else if (value > 150) conf.formData.deliveryLimit.value = 150
  else conf.formData.deliveryLimit.value = Math.floor(value)
  void persistNow()
}

const stateClass = computed(() => {
  switch (status.phase.value) {
    case 'running':
      return 'text-primary font-medium'
    case 'revive':
    case 'scheduled':
      return 'text-info'
    case 'limit':
      return 'text-warning font-medium'
    case 'paused':
      return 'text-warning'
    default:
      return 'text-muted'
  }
})

// ---------- 统计 ----------

const statisticCycle = ref(1)
const statisticCycleData = [
  {
    label: '近三日投递',
    help: '愿你每一次投递都能得到回应',
    date: 3,
  },
  {
    label: '本周投递',
    help: '愿你早日找到心满意足的工作',
    date: 7,
  },
  {
    label: '本月投递',
    help: '愿你在面试中得到满意的结果',
    date: 30,
  },
  {
    label: '历史投递',
    help: '愿你能早九晚五还双休带五险',
    date: -1,
  },
]
const cycleItems = statisticCycleData.map((item, index) => ({
  label: item.label,
  value: index,
}))

const cycle = computed(() => {
  const date = statisticCycleData[statisticCycle.value]?.date
  let ans = 0
  if (!date) return ans
  for (
    let i = 0;
    // eslint-disable-next-line no-unmodified-loop-condition
    (date === -1 || i < date - 1) && i < statisticsData.value.length;
    i++
  ) {
    ans += statisticsData.value[i]?.success ?? 0
  }
  return ans
})

function ratio(numerator: number, total: number): number | null {
  if (!total) return null
  return Math.round((numerator / total) * 100)
}

const filterRatio = computed(() =>
  ratio(todayData.value.total - todayData.value.success, todayData.value.total),
)
const repeatRatio = computed(() => ratio(todayData.value.repeat, todayData.value.total))
const activityRatio = computed(() => ratio(todayData.value.activityFilter, todayData.value.total))

onMounted(() => {
  void helper.statistics.updateStatistics()
})
</script>

<template>
  <div class="flex gap-3 flex-col">
    <Alert
      v-if="helper.workflow?.dailyLimitReached.value"
      id="daily-limit-reached"
      title="今日沟通已达150次上限，已停止"
      description="BOSS 每日沟通上限为150次, 明天再继续投递; 本次运行在触发上限时已停止, 其余岗位未投递也不会标记为执行失败"
      color="error"
      show-icon
    />

    <div class="flex items-center gap-1">
      <h2 class="text-base font-semibold">统计</h2>
      <UPopover mode="hover" :content="{ side: 'right' }">
        <UButton
          color="neutral"
          variant="ghost"
          size="xs"
          icon="i-lucide-circle-help"
          aria-label="统计说明"
        />
        <template #content>
          <p class="max-w-64 p-3 text-xs leading-relaxed text-muted">
            数据并不完全准确，投递上限根据自身情况调整，建议 120–140，BOSS 每日沟通上限 150。
          </p>
        </template>
      </UPopover>
    </div>

    <!-- 状态卡 -->
    <section class="rounded-lg border border-default bg-elevated/50 p-3 flex flex-col gap-2">
      <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div class="flex items-baseline gap-1.5">
          <span class="text-sm text-muted">今日投递</span>
          <span class="text-2xl font-semibold tabular-nums">{{ status.success.value }}</span>
          <span class="text-sm text-muted tabular-nums">/ {{ status.limit.value }}</span>
        </div>
        <UBadge v-if="status.phase.value === 'limit'" color="warning" variant="soft" size="sm">
          已达今日上限
        </UBadge>
      </div>
      <UProgress
        :model-value="status.progress.value"
        :color="status.phase.value === 'limit' ? 'warning' : 'primary'"
        size="sm"
      />
      <p class="text-sm" :class="stateClass">{{ status.stateLine.value }}</p>

      <div class="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-default pt-2">
        <span
          data-help="开启后每天到点自动开始投递，需保持或打开岗位列表页；超过起效天数会自动关闭"
        >
          <USwitch
            :model-value="conf.formData.scheduledStart"
            size="sm"
            label="定时开始"
            @update:model-value="(v) => updateFlag('scheduledStart', v === true)"
          />
        </span>
        <span data-help="岗位池耗尽后, 等待间隔时间刷新页面并自动重新开始投递">
          <USwitch
            :model-value="conf.formData.autoRevive"
            size="sm"
            label="自动复活"
            @update:model-value="(v) => updateFlag('autoRevive', v === true)"
          />
        </span>
        <span data-help="只投今日活跃的招聘者岗位, 避免浪费每天的机会">
          <USwitch
            :model-value="conf.formData.activityFilter.value"
            size="sm"
            label="只投今日活跃"
            @update:model-value="(v) => updateFlag('activityFilter', v === true)"
          />
        </span>
        <span data-help="连续 AI 筛选拒绝达到阈值后, 自动切换到当前岗位池中的下一个城市">
          <USwitch
            :model-value="conf.formData.cityRotation"
            size="sm"
            label="城市轮换"
            @update:model-value="(v) => updateFlag('cityRotation', v === true)"
          />
        </span>
        <span
          v-if="currentPoolName"
          class="text-xs text-muted"
          data-help="按当前 URL 的 query 参数匹配到的岗位池"
        >
          城市池: {{ currentPoolName }}
        </span>
        <span
          class="flex items-center gap-1.5 text-xs text-muted"
          data-help="每日投递上限, 建议 120–140, BOSS 每日沟通上限 150"
        >
          <span>投递上限</span>
          <UInputNumber
            v-model="conf.formData.deliveryLimit.value"
            :min="1"
            :max="150"
            :step="1"
            size="xs"
            class="w-20"
            @update:model-value="schedulePersist"
            @blur="normalizeLimit"
          />
        </span>
      </div>
    </section>

    <div
      v-if="conf.configLevel.intermediate && statsLoading"
      class="grid grid-cols-5 gap-4"
      aria-hidden="true"
    >
      <div v-for="i in 5" :key="i" class="flex flex-col gap-2">
        <USkeleton class="h-4 w-16" />
        <USkeleton class="h-8 w-24" />
      </div>
    </div>
    <div v-else-if="conf.configLevel.intermediate" class="grid grid-cols-5 gap-4">
      <div data-help="统计当天脚本扫描过的所有岗位">
        <div class="text-sm text-muted">岗位总数：</div>
        <div class="text-2xl font-semibold tabular-nums">
          {{ todayData.total }}
          <span class="text-sm text-muted font-normal">份</span>
        </div>
      </div>
      <div data-help="统计当天岗位过滤的比例,被过滤/总数">
        <div class="text-sm text-muted">过滤比例：</div>
        <div v-if="filterRatio === null" class="text-2xl font-normal text-muted">—</div>
        <div v-else class="text-2xl font-semibold tabular-nums">
          {{ filterRatio }}
          <span class="text-sm text-muted font-normal">%</span>
        </div>
      </div>
      <div data-help="统计当天刷到了多少处理过的岗位,重复/总数">
        <div class="text-sm text-muted">重复比例：</div>
        <div v-if="repeatRatio === null" class="text-2xl font-normal text-muted">—</div>
        <div v-else class="text-2xl font-semibold tabular-nums">
          {{ repeatRatio }}
          <span class="text-sm text-muted font-normal">%</span>
        </div>
      </div>
      <div data-help="统计当天岗位中的活跃情况,不活跃/总数">
        <div class="text-sm text-muted">活跃比例：</div>
        <div v-if="activityRatio === null" class="text-2xl font-normal text-muted">—</div>
        <div v-else class="text-2xl font-semibold tabular-nums">
          {{ activityRatio }}
          <span class="text-sm text-muted font-normal">%</span>
        </div>
      </div>
      <div :data-help="statisticCycleData[statisticCycle]?.help">
        <div class="text-sm text-muted">周期统计：</div>
        <div class="flex items-center gap-2">
          <USelect
            v-model="statisticCycle"
            :items="cycleItems"
            size="xs"
            class="w-28"
            aria-label="统计周期"
          />
          <span class="text-2xl font-semibold tabular-nums">
            {{ cycle + todayData.success }}
            <span class="text-sm text-muted font-normal">份</span>
          </span>
        </div>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <span :title="startTitle" class="inline-flex">
        <UButton
          color="primary"
          variant="solid"
          :data-help="deliveryHelp"
          :loading="running"
          :disabled="startDisabled"
          @click="runDelivery"
        >
          {{ deliveryLabel }}
        </UButton>
      </span>
      <UDropdownMenu :items="moreItems" :content="{ align: 'start' }">
        <UButton
          color="neutral"
          variant="outline"
          trailing-icon="i-lucide-chevron-down"
          data-help="更多启动方式：仅筛选岗位 / 仅生成招呼语草稿"
        >
          更多方式
        </UButton>
        <template #content-top>
          <p class="px-2 py-1.5 text-xs text-muted">选择启动方式</p>
        </template>
      </UDropdownMenu>
      <UButton
        v-if="stopped"
        color="warning"
        variant="outline"
        data-help="重置已被筛选的岗位，下次开始将重新处理"
        @click="helper.reset()"
      >
        重置筛选
      </UButton>
      <UButton
        v-if="running"
        color="warning"
        variant="outline"
        data-help="暂停当前投递，可稍后继续"
        @click="helper.stop()"
      >
        暂停
      </UButton>
      <span v-if="startHint" class="text-xs text-muted">{{ startHint }}</span>
    </div>
  </div>
</template>

<style lang="scss"></style>

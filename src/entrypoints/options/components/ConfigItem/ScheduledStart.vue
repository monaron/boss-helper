<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { useConf } from '@/composables/conf'
import type { ScheduleState } from '@/composables/useApplying/scheduleUtils'
import {
  isScheduleExpired,
  normalizeScheduleDays,
  normalizeScheduleTime,
  scheduleExpiryDate,
  scheduleStateKey,
} from '@/composables/useApplying/scheduleUtils'
import { counter } from '@/message'
import { getCurDay } from '@/utils'
import { logger } from '@/utils/logger'

const conf = useConf()
const toast = useToast()

const state = ref<ScheduleState | null>(null)
let timer: ReturnType<typeof setInterval> | undefined

async function refreshState() {
  try {
    state.value = await counter.storageGet<ScheduleState | null>(scheduleStateKey, null)
  } catch (e) {
    logger.warn('定时开始: 读取状态失败', e)
  }
}

onMounted(() => {
  void refreshState()
  timer = setInterval(() => void refreshState(), 3000)
})
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

const days = computed(() => normalizeScheduleDays(conf.formData.scheduledStartDays))
const enabled = computed(() => conf.formData.scheduledStart === true)
const expiryDate = computed(() =>
  scheduleExpiryDate(state.value?.anchorDate ?? getCurDay(), days.value),
)
const expired = computed(() => isScheduleExpired(state.value, days.value))
const stateText = computed(() => {
  if (expired.value) return '已过期'
  if (enabled.value) return `有效期至 ${expiryDate.value}`
  return '未启用'
})

watch(
  () => conf.formData.scheduledStart,
  async (value, oldValue) => {
    if (value === oldValue) return
    if (value === true) {
      const current = await counter.storageGet<ScheduleState | null>(scheduleStateKey, null)
      if (!current?.anchorDate || isScheduleExpired(current, days.value)) {
        await counter.storageSet(scheduleStateKey, { anchorDate: getCurDay() })
      }
      await refreshState()
    } else {
      await counter.storageRm(scheduleStateKey)
      await refreshState()
    }
  },
)

// 内容脚本到点自动关闭后, 同步面板开关并显示已过期
watch(expired, (value) => {
  if (value && conf.formData.scheduledStart === true) {
    conf.formData.scheduledStart = false
  }
})

function onTimeBlur() {
  const normalized = normalizeScheduleTime(conf.formData.scheduledStartTime)
  if (conf.formData.scheduledStartTime !== normalized) {
    conf.formData.scheduledStartTime = normalized
  }
}

async function disableSchedule() {
  conf.formData.scheduledStart = false
  try {
    await counter.storageRm(scheduleStateKey)
    await conf.confSaving({ silent: true })
    await refreshState()
    toast.add({ title: '定时开始已关闭', color: 'success' })
  } catch (e) {
    toast.add({
      title: '关闭定时失败',
      description: String(e),
      color: 'error',
    })
  }
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex flex-wrap items-center gap-4">
      <span
        data-help="开启后, 在有效期内每天的开始时间自动开始投递(与点击开始投递相同); 需要保持/打开BOSS岗位列表页, 当天开始时间后再打开页面会立即开始; 每天最多自动开始一次; 超过起效天数后自动关闭并显示已过期"
      >
        <UCheckbox v-model="conf.formData.scheduledStart" label="定时开始" />
      </span>
      <UFormField label="开始时间" data-help="每天自动开始投递的时间, 24小时制 HH:MM, 默认 14:00">
        <UInput
          v-model="conf.formData.scheduledStartTime"
          placeholder="14:00"
          class="w-28"
          :maxlength="5"
          @blur="onTimeBlur"
        />
      </UFormField>
      <UFormField
        label="起效天数"
        data-help="从开启当天算起连续有效的天数(含当天), 默认1天, 最少1天"
      >
        <UInputNumber v-model="conf.formData.scheduledStartDays" :min="1" :max="365" />
      </UFormField>
      <UButton
        label="关闭定时"
        color="warning"
        variant="outline"
        size="sm"
        @click="disableSchedule"
      />
    </div>
    <div class="text-sm" data-help="定时开始当前状态">
      状态：<span :class="expired ? 'text-error' : enabled ? 'text-success' : 'text-muted'">{{
        stateText
      }}</span>
    </div>
    <span class="text-xs text-muted">
      定时器运行在BOSS页面内, 无需后台创建标签页; 请保持或打开岗位列表页。
    </span>
  </div>
</template>

<script lang="ts" setup>
import { useFavicon, useTitle } from '@vueuse/core'
import { watch, watchEffect } from 'vue'

import { appearanceConf, useConf } from '@/composables/conf'
import { useHelper } from '@/composables/useHelper'
import { counter } from '@/message'

const title = useTitle(undefined, { observe: true })
const helper = useHelper()
const toast = useToast()
const { todayData } = helper.statistics
const { formData } = useConf()
const ctx = useHelper()

const appearanceDefaults = {
  jobView: 'cards' as const,
  tableHeight: 42,
  hideHeader: false,
  changeIcon: false,
  dynamicTitle: false,
  changeBackground: false,
  blurCard: false,
  listSink: false,
  contentWidth: 1136,
  contentOffset: 25,
  leftChat: false,
  chatBoxWidth: 600,
  defaultShowChatBox: false,
}

function resetAppearance() {
  Object.assign(appearanceConf.value, appearanceDefaults)
  toast.add({ title: '外观已恢复默认', color: 'success' })
}

const dismissedAlertIds = [
  'daily-limit-reached',
  'config-statistics',
  'appearance-alert-1',
  'config-alert-1',
  'filter-config-alert-enable',
  'config-alert-2',
  'config-amap-2',
]

async function restoreAlerts() {
  const ids = new Set(dismissedAlertIds)
  for (const item of helper.netConf?.value?.notification ?? []) {
    if (item.type === 'alert' && item.key) ids.add(`netConf-${item.key}`)
  }
  try {
    await Promise.all([...ids].map((id) => counter.storageRm(`local:alert:${id}`)))
    toast.add({ title: '已恢复所有关闭的提示', color: 'success' })
  } catch (e) {
    toast.add({ title: '恢复提示失败', description: String(e), color: 'error' })
  }
}

watch(
  () => appearanceConf.value.changeIcon,
  (v) => {
    if (!v) {
      return
    }
    const icon = useFavicon()
    icon.value = 'https://onlinecalculator.cc/public/favicon.svg'
  },
  {
    immediate: true,
  },
)

watch(
  () => appearanceConf.value.hideHeader,
  (val) => {
    const h = document.getElementById('header')
    if (!h) return
    h.style.display = val ? 'none' : ''
  },
  {
    immediate: true,
  },
)

watch(
  () => appearanceConf.value.chatBoxWidth,
  (val) => {
    const h = ctx.shadowRoot?.querySelector<HTMLDivElement>('div.boss-chat-box')
    if (!h) return
    h.style.width = val + 'px'
  },
  {
    immediate: true,
  },
)

let dynamicTitle: ReturnType<typeof watchEffect> | null = null

watch(
  () => appearanceConf.value.dynamicTitle,
  (val) => {
    if (!val) {
      dynamicTitle?.stop()
    } else {
      dynamicTitle = watchEffect(() => {
        title.value = `${todayData.value.success}/${formData.deliveryLimit.value} - 在线计算器`
      })
    }
  },
  {
    immediate: true,
  },
)

let ticking = false

watch(
  () => appearanceConf.value.blurCard,
  (val) => {
    const root = document.querySelector('boss-helper-job')?.shadowRoot
    if (!root) return
    const card = root.querySelector<HTMLDivElement>('.boss-helper-card')
    const blur = card?.querySelector<HTMLDivElement>('.card-grid-overlay')
    if (!blur || !card) return
    if (!val) {
      blur.style.display = 'none'
      card.onmousemove = null
      card.onmouseleave = null
    } else {
      blur.style.display = 'unset'
      card.onmousemove = (e) => {
        if (!ticking) {
          window.requestAnimationFrame(() => {
            const rect = card.getBoundingClientRect()
            card.style.setProperty('--x', `${e.clientX - rect.left}px`)
            card.style.setProperty('--y', `${e.clientY - rect.top}px`)
            card.style.setProperty('--r', '120px')
            ticking = false
          })
          ticking = true
        }
        card.onmouseleave = () => {
          card.style.setProperty('--r', '0px')
        }
      }
    }
  },
  {
    immediate: true,
  },
)

watch(
  () => appearanceConf.value.listSink,
  (val) => {
    const h = ctx.shadowRoot?.getElementById('app-root')
    if (!h) return
    h.style.marginBottom = val ? '300px' : 'unset'
  },
  {
    immediate: true,
  },
)
</script>

<template>
  <div class="flex flex-col gap-4">
    <p class="text-sm text-muted">
      以下外观调整即时生效并自动保存；数值超出范围会自动回退。需要还原时点击底部「恢复默认外观」。
    </p>

    <section class="flex flex-col gap-3 rounded-lg border border-default p-3">
      <h3 class="text-sm font-semibold">面板</h3>
      <div class="flex flex-wrap gap-x-4 gap-y-2">
        <UCheckbox
          v-model="appearanceConf.hideHeader"
          label="隐藏顶栏"
          data-help="隐藏 BOSS 页面原生的顶部导航栏"
        />
        <UCheckbox
          v-model="appearanceConf.changeIcon"
          label="更换页面图标"
          data-help="将页面 favicon 替换为计算器样式图标"
        />
        <UCheckbox
          v-model="appearanceConf.dynamicTitle"
          label="动态标题"
          data-help="在标签页标题显示今日投递进度"
        />
        <UCheckbox
          v-model="appearanceConf.listSink"
          label="列表下沉"
          data-help="在面板底部预留滚动空间，避免最后一行岗位被遮挡"
        />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <UFormField label="内容宽度（px）" hint="范围 600–5000，默认 1136">
          <UInputNumber
            v-model="appearanceConf.contentWidth"
            :step="10"
            :min="600"
            :max="5000"
            size="sm"
            class="w-full"
          />
        </UFormField>
        <UFormField label="内容偏移（%）" hint="0–25，25 表示居中">
          <UInputNumber
            v-model="appearanceConf.contentOffset"
            :step="0.5"
            :min="0"
            :max="25"
            size="sm"
            class="w-full"
          />
        </UFormField>
      </div>
    </section>

    <section class="flex flex-col gap-3 rounded-lg border border-default p-3">
      <h3 class="text-sm font-semibold">卡片与列表</h3>
      <div class="grid grid-cols-2 gap-3">
        <UFormField label="岗位展示方式" hint="卡片网格按宽度自动排列 2–3 列">
          <USelect
            v-model="appearanceConf.jobView"
            :items="[
              { label: '卡片网格', value: 'cards' },
              { label: '表格视图', value: 'table' },
            ]"
            class="w-full"
          />
        </UFormField>
        <UFormField
          v-if="appearanceConf.jobView === 'table'"
          label="表格高度（×10px）"
          hint="30–500，默认 42（即 420px）"
        >
          <UInputNumber
            v-model="appearanceConf.tableHeight"
            :step="1"
            :min="30"
            :max="500"
            size="sm"
            class="w-full"
          />
        </UFormField>
      </div>
      <UCheckbox
        v-model="appearanceConf.blurCard"
        label="模糊卡片"
        data-help="鼠标悬停位置周围清晰，其余卡片模糊"
      />
    </section>

    <section class="flex flex-col gap-3 rounded-lg border border-default p-3">
      <h3 class="text-sm font-semibold">聊天框</h3>
      <div class="flex flex-wrap gap-x-4 gap-y-2">
        <UCheckbox
          v-model="appearanceConf.leftChat"
          label="左侧聊天"
          data-help="对话面板固定显示在页面左侧"
        />
        <UCheckbox
          v-model="appearanceConf.defaultShowChatBox"
          label="默认显示聊天框"
          data-help="打开页面时默认展开对话面板"
        />
      </div>
      <UFormField label="聊天框宽度（px）" hint="200–1500，默认 600">
        <UInputNumber
          v-model="appearanceConf.chatBoxWidth"
          :step="10"
          :min="200"
          :max="1500"
          size="sm"
          class="w-full"
        />
      </UFormField>
    </section>

    <div class="flex flex-wrap items-center gap-2">
      <UButton
        color="neutral"
        variant="outline"
        size="sm"
        icon="i-lucide-rotate-ccw"
        @click="resetAppearance"
      >
        恢复默认外观
      </UButton>
      <UButton
        color="neutral"
        variant="outline"
        size="sm"
        icon="i-lucide-bell-off"
        data-help="清除已关闭提示的记录，让被关闭的提示重新显示"
        @click="restoreAlerts"
      >
        恢复已关闭提示
      </UButton>
    </div>
  </div>
</template>

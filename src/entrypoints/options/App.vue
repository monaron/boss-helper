<script setup lang="ts">
import type { DropdownMenuItem, SelectItem } from '@nuxt/ui'
import { useResizeObserver } from '@vueuse/core'
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'

import { useConf } from '@/composables/conf'
import { useConfigSections } from '@/composables/conf/sections'
import { HelperKey } from '@/composables/useHelper'
import type { HelperContext } from '@/composables/useHelper'
import { useModel, ChatModel } from '@/composables/useModel'
import { counter } from '@/message'
import { exportJson } from '@/utils/jsonImportExport'

import AIPage from './pages/AIPage.vue'
import CachePage from './pages/CachePage.vue'
import FeishuPage from './pages/FeishuPage.vue'
import GeneralPage from './pages/GeneralPage.vue'
import ManagementPage from './pages/ManagementPage.vue'
import ProvidersPage from './pages/ProvidersPage.vue'

const formDataPresetsKey = 'local:FormDataPreses'

const formDataPresets = ref<{ label: string; value: string; search?: string }[]>([
  { label: '默认配置', value: 'default' },
])

async function initPresets() {
  formDataPresets.value = await counter.storageGet(formDataPresetsKey, [
    { label: '默认配置', value: 'default' },
  ])
}

const header = ref<HTMLElement>()
const headerHeight = ref(0)
useResizeObserver(header, () => {
  headerHeight.value = header.value?.getBoundingClientRect().height ?? 0
})

const toast = useToast()
const conf = useConf()
const model = useModel()
const schema = useConfigSections()
const sections = computed(() => schema.value[1].filter((item) => item !== false))
const sectionIcons: Record<string, string> = {
  basic: 'i-lucide-sliders-horizontal',
  filter: 'i-lucide-filter',
  greetings: 'i-lucide-message-square-text',
  address: 'i-lucide-map-pin',
  delay: 'i-lucide-timer',
  city: 'i-lucide-map',
  schedule: 'i-lucide-calendar-clock',
  revive: 'i-lucide-refresh-cw',
}
function sectionIcon(value: string) {
  return sectionIcons[value] ?? 'i-lucide-circle-dot'
}

const helpText = ref('悬浮或聚焦配置项，即可在这里查看说明。')
const hoveredHelp = ref('')
const focusedHelp = ref('')

function readHelp(target: EventTarget | null) {
  if (!(target instanceof Element)) return ''
  let element: Element | null = target
  while (element) {
    const text = element.getAttribute('data-help')?.trim()
    if (text && text !== 'no-help') return text
    element = element.parentElement
  }
  return ''
}

function updateHelp(event: Event) {
  if (event.type === 'pointerover') hoveredHelp.value = readHelp(event.target)
  if (event.type === 'pointerleave') hoveredHelp.value = ''
  if (event.type === 'focusin') focusedHelp.value = readHelp(event.target)
  if (event.type === 'focusout') focusedHelp.value = readHelp((event as FocusEvent).relatedTarget)
  helpText.value =
    hoveredHelp.value || focusedHelp.value || '悬浮或聚焦配置项，即可在这里查看说明。'
}

const page = ref('general')
const activeSection = ref('basic')
const ready = ref(false)
const busy = ref(false)
const error = ref('')
const errorSource = ref<(() => Promise<void> | void) | null>(null)
const baseline = ref('')
const modelBaseline = ref('')
const aiEditor = ref<InstanceType<typeof AIPage>>()
const revision = ref(0)
let observerLockUntil = 0
const snapshot = () => JSON.stringify(conf.formData)
const modelSnapshot = () => JSON.stringify(model.modelData.value)
const dirty = computed(
  () =>
    ready.value &&
    (snapshot() !== baseline.value ||
      modelSnapshot() !== modelBaseline.value ||
      aiEditor.value?.isDirty),
)

const activeNav = computed(() =>
  page.value === 'general' ? `general:${activeSection.value}` : page.value,
)
const mobileNavItems = computed<SelectItem[]>(() => [
  { type: 'label', label: '常规设置' },
  { label: '基础设置', value: 'general:basic', icon: sectionIcon('basic') },
  ...sections.value.map((section) => ({
    label: section.label,
    value: `general:${section.value}`,
    icon: sectionIcon(section.value),
  })),
  { type: 'separator' },
  { label: '缓存管理', value: 'cache', icon: 'i-lucide-database' },
  { label: 'AI 配置', value: 'ai', icon: 'i-lucide-sparkles' },
  { label: 'AI 模型配置', value: 'providers', icon: 'i-lucide-server' },
  { label: '飞书多维表格集成', value: 'feishu', icon: 'i-lucide-table-properties' },
  { label: '预设/账号管理', value: 'management', icon: 'i-lucide-settings' },
])
const footerMenuItems: DropdownMenuItem[] = [
  { label: '重载', icon: 'i-lucide-rotate-cw', onSelect: () => void reload() },
  { label: '推荐配置', icon: 'i-lucide-wand-sparkles', onSelect: () => conf.confRecommend() },
]

// Configuration components expect a helper, but options has no website session or jobs.
const context = {
  key: 'boss',
  label: 'Boss直聘',
  workflowRunning: ref(false),
  statistics: { todayData: ref({ success: 0 }) },
  jobList: ref([]),
  jobMaps: new Map(),
  models: model,
  onJobCardClick: async () => {},
} as unknown as HelperContext<any, unknown, unknown>
context.chatModel = new ChatModel(context)
provide(HelperKey, context)

function markClean() {
  baseline.value = snapshot()
  modelBaseline.value = modelSnapshot()
}
function allowDiscard() {
  return (
    !dirty.value || window.confirm('存在未保存的配置或编辑器草稿，继续将丢弃这些修改。是否继续？')
  )
}
async function run(action: () => Promise<void> | void) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  errorSource.value = action
  try {
    await action()
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

const errorSummary = computed(() => {
  const raw = error.value
  if (!raw) return ''
  if (/quota/i.test(raw)) return '本地存储空间不足，无法完成当前操作。请清理缓存后重试。'
  if (/network|fetch|timeout|abort/i.test(raw)) return '无法连接到所需服务，请检查网络后重试。'
  if (/json|syntax/i.test(raw)) return '文件内容不是有效的配置 JSON，请检查文件后重试。'
  if (!ready.value) return '配置加载失败，未能读取扩展本地存储中的配置。请检查扩展权限后重试。'
  return '操作未完成，请稍后重试。'
})
function retry() {
  const action = errorSource.value
  if (action) void run(action)
}

async function initialize() {
  await Promise.all([initPresets(), conf.confInit(), model.initModel()])
  ready.value = true
  markClean()
}

async function save() {
  await run(async () => {
    if ((await aiEditor.value?.save({ silent: true })) === false) return
    const saved = snapshot()
    const savedModels = modelSnapshot()
    await conf.confSaving({ silent: true })
    await model.saveModel({ silent: true })
    baseline.value = saved
    modelBaseline.value = savedModels
    toast.add({
      title: '配置与模型已保存',
      color: 'success',
      description: '回到投递页面后请手动刷新，避免配置不同步。',
    })
  })
}
async function reload() {
  if (!allowDiscard()) return
  await run(async () => {
    await initialize()
    revision.value++
  })
}

async function switchPreset(value: string) {
  if (value === conf.formDataPreset.value || !allowDiscard()) return
  await run(async () => {
    await conf.switchPreset(value)
    await model.initModel()
    markClean()
    revision.value++
  })
}

async function manage(action: () => Promise<unknown> | unknown, reload = true) {
  if (!allowDiscard()) return
  await run(async () => {
    if (reload) await initialize()
    await action()
    if (reload) await initialize()
    else await model.initModel()
    markClean()
    revision.value++
  })
}
async function navigate(value: string | undefined) {
  if (!value) return
  observerLockUntil = performance.now() + 800
  page.value = 'general'
  activeSection.value = value
  await nextTick()
  document
    .getElementById(`section-${value}`)
    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
function onMobileNav(value: unknown) {
  if (typeof value !== 'string' || !value) return
  if (value.startsWith('general:')) {
    void navigate(value.slice('general:'.length))
    return
  }
  page.value = value
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

let sectionObserver: IntersectionObserver | undefined
const intersectingSections = new Map<string, number>()
function stopSectionObserver() {
  sectionObserver?.disconnect()
  sectionObserver = undefined
  intersectingSections.clear()
}
function observeSections() {
  stopSectionObserver()
  if (page.value !== 'general' || !ready.value || typeof IntersectionObserver === 'undefined')
    return
  const elements = Array.from(
    document.querySelectorAll<HTMLElement>('.options-main [id^="section-"]'),
  )
  if (!elements.length) return
  const offset = headerHeight.value + 32
  sectionObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const value = entry.target.id.replace(/^section-/, '')
        if (entry.isIntersecting) intersectingSections.set(value, entry.boundingClientRect.top)
        else intersectingSections.delete(value)
      }
      if (!intersectingSections.size) return
      if (performance.now() < observerLockUntil) return
      const [closest] = [...intersectingSections.entries()].sort(
        (a, b) => Math.abs(a[1] - offset) - Math.abs(b[1] - offset),
      )
      if (closest && closest[0] !== activeSection.value) activeSection.value = closest[0]
    },
    { root: null, rootMargin: `-${offset}px 0px -55% 0px`, threshold: 0 },
  )
  for (const element of elements) sectionObserver.observe(element)
}
watch([page, ready, revision], async () => {
  await nextTick()
  observeSections()
})

function beforeUnload(event: BeforeUnloadEvent) {
  if (!dirty.value) return
  event.preventDefault()
  event.returnValue = ''
}
onMounted(() => {
  window.addEventListener('beforeunload', beforeUnload)
  void run(initialize)
})
onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', beforeUnload)
  stopSectionObserver()
})
</script>

<template>
  <UApp>
    <div
      class="options-page min-h-screen bg-default text-default"
      :style="{ '--options-header-height': `${headerHeight}px` }"
      @pointerover="updateHelp"
      @focusin="updateHelp"
      @focusout="updateHelp"
      @pointerleave="updateHelp"
    >
      <header ref="header" class="sticky top-0 z-20 border-b border-default bg-default px-4 py-3">
        <div class="mx-auto max-w-240 flex items-center justify-between gap-4">
          <div>
            <h1 class="text-lg font-semibold">BossHelper 设置</h1>
          </div>
          <UBadge :color="dirty ? 'warning' : 'neutral'" variant="soft">{{
            dirty ? '有未保存修改 / 草稿' : '已同步'
          }}</UBadge>
        </div>
        <div
          class="header-help mx-auto mt-2 max-w-240 text-sm text-muted"
          role="note"
          aria-label="设置帮助"
        >
          <span class="font-medium text-default">设置帮助：</span>
          <span class="wrap-break-word text-wrap">{{ helpText }}</span>
        </div>
      </header>
      <div class="options-layout">
        <div
          class="options-mobile-nav sticky z-10 bg-default/95 py-2 backdrop-blur md:hidden"
          :style="{ top: `${headerHeight}px` }"
        >
          <USelect
            :model-value="activeNav"
            :items="mobileNavItems"
            aria-label="设置目录"
            class="w-full"
            @update:model-value="onMobileNav"
          />
        </div>
        <aside class="options-sidebar">
          <div class="options-sidebar-pinned space-y-3">
            <div class="flex flex-col gap-2">
              <USelect
                :model-value="conf.formDataPreset.value"
                :items="formDataPresets"
                :disabled="!ready || busy"
                class="w-full"
                aria-label="当前预设"
                @update:model-value="switchPreset"
              />
              <UButton
                label="预设/账号管理"
                icon="i-lucide-settings"
                :color="page === 'management' ? 'primary' : 'neutral'"
                :variant="page === 'management' ? 'soft' : 'outline'"
                block
                class="justify-start"
                :disabled="!ready || busy"
                @click="page = 'management'"
              />
            </div>
            <div class="space-y-1.5">
              <p class="px-2 text-xs font-medium text-muted">数据</p>
              <div class="flex flex-col gap-1">
                <UButton
                  label="导入全部配置"
                  icon="i-lucide-upload"
                  color="neutral"
                  variant="outline"
                  block
                  class="justify-start"
                  :disabled="!ready || busy"
                  @click="run(conf.confImport)"
                />
                <UButton
                  label="导出全部配置"
                  icon="i-lucide-download"
                  color="neutral"
                  variant="outline"
                  block
                  class="justify-start"
                  :disabled="!ready || busy"
                  @click="exportJson(JSON.parse(snapshot()), 'BossHelper配置')"
                />
              </div>
            </div>
          </div>
          <div class="options-sidebar-scroll">
            <nav aria-label="设置目录" class="flex flex-col gap-1">
              <p class="px-2 py-1 text-xs font-medium text-muted">常规设置</p>
              <UButton
                label="基础设置"
                :icon="sectionIcon('basic')"
                :color="activeNav === 'general:basic' ? 'primary' : 'neutral'"
                :variant="activeNav === 'general:basic' ? 'soft' : 'ghost'"
                block
                class="justify-start"
                :aria-current="activeNav === 'general:basic' ? 'page' : undefined"
                @click="navigate('basic')"
              />
              <UButton
                v-for="section in sections"
                :key="section.value"
                :label="section.label"
                :icon="sectionIcon(section.value)"
                :color="activeNav === `general:${section.value}` ? 'primary' : 'neutral'"
                :variant="activeNav === `general:${section.value}` ? 'soft' : 'ghost'"
                block
                class="justify-start"
                :aria-current="activeNav === `general:${section.value}` ? 'page' : undefined"
                @click="navigate(section.value)"
              />
              <USeparator class="my-2" />
              <p class="px-2 py-1 text-xs font-medium text-muted">功能</p>
              <UButton
                label="缓存管理"
                icon="i-lucide-database"
                :color="page === 'cache' ? 'primary' : 'neutral'"
                :variant="page === 'cache' ? 'soft' : 'ghost'"
                block
                class="justify-start"
                :aria-current="page === 'cache' ? 'page' : undefined"
                @click="page = 'cache'"
              />
              <UButton
                label="AI 配置"
                icon="i-lucide-sparkles"
                :color="page === 'ai' ? 'primary' : 'neutral'"
                :variant="page === 'ai' ? 'soft' : 'ghost'"
                block
                class="justify-start"
                :aria-current="page === 'ai' ? 'page' : undefined"
                @click="page = 'ai'"
              />
              <UButton
                label="AI 模型配置"
                icon="i-lucide-server"
                :color="page === 'providers' ? 'primary' : 'neutral'"
                :variant="page === 'providers' ? 'soft' : 'ghost'"
                block
                class="justify-start"
                :aria-current="page === 'providers' ? 'page' : undefined"
                @click="page = 'providers'"
              />
              <UButton
                label="飞书多维表格集成"
                icon="i-lucide-table-properties"
                :color="page === 'feishu' ? 'primary' : 'neutral'"
                :variant="page === 'feishu' ? 'soft' : 'ghost'"
                block
                class="justify-start"
                :aria-current="page === 'feishu' ? 'page' : undefined"
                @click="page = 'feishu'"
              />
            </nav>
          </div>
        </aside>
        <main class="options-main min-w-0 flex flex-col gap-5">
          <UAlert
            v-if="error"
            color="error"
            variant="soft"
            :title="ready ? '操作未完成' : '配置加载失败'"
            :description="errorSummary"
          >
            <template #description>
              <p>{{ errorSummary }}</p>
              <details class="mt-1 text-xs">
                <summary class="cursor-pointer select-none">查看错误详情</summary>
                <pre class="mt-1 whitespace-pre-wrap wrap-anywhere">{{ error }}</pre>
              </details>
            </template>
            <template #actions>
              <UButton
                label="重试"
                icon="i-lucide-rotate-cw"
                color="neutral"
                variant="outline"
                size="sm"
                :loading="busy"
                @click="retry"
              />
            </template>
          </UAlert>
          <div v-if="!ready && !error" class="space-y-4" aria-busy="true" aria-label="正在加载配置">
            <UCard v-for="n in 2" :key="n">
              <div class="space-y-3">
                <USkeleton class="h-5 w-36" />
                <USkeleton class="h-4 w-full" />
                <USkeleton class="h-4 w-4/5" />
                <USkeleton class="h-4 w-2/3" />
                <div class="flex gap-2 pt-1">
                  <USkeleton class="h-9 w-28" />
                  <USkeleton class="h-9 w-24" />
                </div>
              </div>
            </UCard>
          </div>
          <div v-if="ready" :key="revision" class="flex flex-col gap-5">
            <ManagementPage
              v-show="page === 'management'"
              :busy="busy"
              v-model="formDataPresets"
              :manage="manage"
            />
            <GeneralPage v-show="page === 'general'" :busy="busy" />
            <CachePage v-if="page === 'cache'" />
            <AIPage v-show="page === 'ai'" ref="aiEditor" />
            <ProvidersPage v-show="page === 'providers'" />
            <FeishuPage v-show="page === 'feishu'" />
          </div>
        </main>
        <aside class="options-help" aria-label="设置帮助">
          <UCard>
            <template #header><h2 class="text-sm font-semibold">设置帮助</h2></template>
            <p class="text-sm text-muted whitespace-pre-line wrap-break-word text-wrap">
              {{ helpText }}
            </p>
          </UCard>
        </aside>
      </div>
      <footer
        class="options-footer fixed inset-x-0 bottom-0 z-10 border-t border-default bg-default/95 backdrop-blur px-4 py-3"
      >
        <div class="mx-auto max-w-240 flex items-center gap-3">
          <UButton
            label="保存配置与模型"
            icon="i-lucide-save"
            color="primary"
            variant="solid"
            :loading="busy"
            :disabled="!ready"
            @click="save"
          />
          <div class="hidden items-center gap-3 md:flex">
            <UButton
              label="重载"
              color="neutral"
              variant="outline"
              :disabled="busy"
              @click="reload"
            />
            <UButton
              label="推荐配置"
              color="neutral"
              variant="outline"
              :disabled="!ready || busy"
              @click="conf.confRecommend"
            />
          </div>
          <div class="md:hidden">
            <UDropdownMenu :items="footerMenuItems" :content="{ align: 'end' }">
              <UButton
                icon="i-lucide-ellipsis"
                color="neutral"
                variant="outline"
                square
                aria-label="更多操作"
                :disabled="!ready || busy"
              />
            </UDropdownMenu>
          </div>
          <span class="hidden text-xs text-muted md:ml-auto md:inline">{{
            page === 'management' || page === 'cache'
              ? '管理操作即时保存'
              : page === 'feishu'
                ? '飞书配置请在页面内单独保存'
                : '修改后请点击保存'
          }}</span>
        </div>
      </footer>
    </div>
  </UApp>
</template>

<style scoped>
.options-page {
  padding-bottom: 100px;
}
.options-layout {
  display: grid;
  align-items: start;
  gap: 24px;
  padding: 20px 16px;
  max-width: 1504px;
  margin-inline: auto;
}
.options-main :deep([id^='section-']) {
  scroll-margin-top: calc(var(--options-header-height) + 20px);
}
.header-help {
  max-height: 25dvh;
  overflow-y: auto;
}
.options-main {
  width: 100%;
  max-width: 960px;
}
.options-help {
  display: none;
}
.options-sidebar {
  display: flex;
  min-height: 0;
  flex-direction: column;
  gap: 16px;
}
.options-sidebar-pinned {
  flex: none;
}
.options-sidebar-scroll {
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  mask-image: linear-gradient(
    to bottom,
    transparent 0,
    black 10px,
    black calc(100% - 12px),
    transparent 100%
  );
  -webkit-mask-image: linear-gradient(
    to bottom,
    transparent 0,
    black 10px,
    black calc(100% - 12px),
    transparent 100%
  );
}
@media (max-width: 767px) {
  .options-sidebar {
    display: none;
  }
  .options-page {
    padding-bottom: 88px;
  }
  .options-layout {
    padding-top: 0;
  }
}
@media (min-width: 768px) {
  .options-layout {
    grid-template-columns: 200px minmax(0, 960px);
  }
  .options-sidebar {
    position: sticky;
    top: calc(var(--options-header-height) + 20px);
    max-height: calc(100dvh - var(--options-header-height) - 140px);
    overflow: hidden;
  }
  .options-sidebar-scroll {
    flex: 1 1 auto;
  }
}
@media (min-width: 1440px) {
  .options-layout {
    grid-template-columns: 224px minmax(0, 960px) 224px;
  }
  .options-help {
    display: block;
    position: sticky;
    top: calc(var(--options-header-height) + 20px);
    max-height: calc(100dvh - var(--options-header-height) - 120px);
    overflow-y: auto;
  }
  .header-help {
    display: none;
  }
}
</style>

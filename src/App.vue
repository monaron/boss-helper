<script lang="ts" setup>
import type { DropdownMenuItem, TabsItem } from '@nuxt/ui'
import { computed, onMounted, onUnmounted, ref } from 'vue'

import ChatBox from '@/components/ChatBox.vue'
import JobCards from '@/components/JobCards.vue'
import About from '@/components/Tabs/About.vue'
import Appearance from '@/components/Tabs/ConfigItem/Appearance.vue'
import Filter from '@/components/Tabs/Filter.vue'
import Logs from '@/components/Tabs/Logs.vue'
import Statistics from '@/components/Tabs/Statistics.vue'
import { usePanelStatus } from '@/components/usePanelStatus'
import Version from '@/components/Version.vue'
import { useConf, appearanceConf } from '@/composables/conf'
import type { FormDataPreset } from '@/composables/conf'
import { useAccounts } from '@/composables/useAccounts'
import {
  resolveCityPool,
  saveDirectionStart,
  withCity,
} from '@/composables/useApplying/cityRotation'
import { useJobActions } from '@/composables/useJobActions'
import { useModel } from '@/composables/useModel'
import { counter } from '@/message'
import { logger } from '@/utils/logger'

import { useHelper, VITE_VERSION } from './composables/useHelper'
import { get_system_version } from './utils'

const model = useModel()

const helper = useHelper()
const status = usePanelStatus()
const actions = useJobActions()
const conf = useConf()
const accounts = useAccounts()
const switchingAccount = ref(false)
const toast = useToast()
const protocolShow = ref(false)
const fullProtocolShow = ref(false)
const protocol = 'boss-protocol'
// 修改此日期后，用户需要重新阅读并同意协议。
const protocolVal = '2026/10/21'

async function onProtocol() {
  await counter.storageSet(protocol, protocolVal)
  protocolShow.value = false
  fullProtocolShow.value = false
}
const presetOptions = ref<FormDataPreset[]>([])
const directionChips = computed<FormDataPreset[]>(() => {
  const list = presetOptions.value
  const hasDefault = list.some((preset) => preset.value === 'default')
  return hasDefault ? list : [{ label: '默认配置', value: 'default' }, ...list]
})
const presetName = computed(() => {
  if (conf.formDataPreset.value === accounts.currentAccount.value?.preset) return ''
  return (
    presetOptions.value.find((preset) => preset.value === conf.formDataPreset.value)?.label ?? ''
  )
})
async function loadPresetOptions() {
  presetOptions.value = await counter.storageGet('local:FormDataPreses', [
    { label: '默认配置', value: 'default' },
  ])
}
const presetLabel = computed(
  () =>
    presetName.value ||
    presetOptions.value.find((preset) => preset.value === conf.formDataPreset.value)?.label ||
    '默认配置',
)
async function switchPreset(value: string) {
  if (helper.workflowRunning.value || switchingAccount.value) return
  switchingAccount.value = true
  try {
    await conf.switchPreset(value)
    await model.initModel()
  } finally {
    switchingAccount.value = false
  }
}

const directionBusy = computed(
  () => helper.workflowRunning.value || switchingAccount.value || helper.jobActionBusy.value,
)

function onDirectionClick(preset: FormDataPreset) {
  if (directionBusy.value) return
  if (preset.value === conf.formDataPreset.value) {
    if (status.limitReached.value) {
      toast.add({ title: '今日已达上限', color: 'warning' })
      return
    }
    if (!helper.jobList.value.length) {
      toast.add({ title: '尚未扫描到岗位，请先打开岗位列表', color: 'warning' })
      return
    }
    void actions.run('开始投递', () => helper.start('auto'))
    return
  }
  void switchDirection(preset)
}

async function switchDirection(preset: FormDataPreset) {
  if (directionBusy.value) return
  switchingAccount.value = true
  try {
    await conf.switchPreset(preset.value)
    await model.initModel()
    const search = preset.search?.trim()
    if (!search) return
    let url: URL
    try {
      url = new URL(search)
    } catch {
      toast.add({ title: '搜索链接格式无效', color: 'error' })
      return
    }
    const pools = conf.formData.cityPools
    const resolved = resolveCityPool(pools, url)
    const pool = resolved?.cities?.length
      ? resolved
      : (pools ?? []).find((item) => item.cities?.length)
    const code = pool?.cities[0]?.code
    if (!code) {
      toast.add({ title: '岗位池为空，未跳转搜索链接', color: 'warning' })
      return
    }
    saveDirectionStart()
    location.assign(withCity(url, code))
  } catch (error) {
    toast.add({ title: `预设切换失败: ${String(error)}`, color: 'error' })
  } finally {
    switchingAccount.value = false
  }
}
async function switchAccount() {
  if (helper.workflowRunning.value || switchingAccount.value) return
  switchingAccount.value = true
  try {
    await accounts.init()
    const list = accounts.accounts.value
    const index = list.findIndex((a) => a.value === accounts.activeAccount.value)
    const next = list[(index + 1) % list.length]
    if (!next) return
    await accounts.selectAccount(next.value)
    await helper.statistics.updateStatistics()
    await conf.switchPreset(next.preset)
    await model.initModel()
  } catch (error) {
    toast.add({ title: `账号切换失败: ${String(error)}`, color: 'error' })
  } finally {
    switchingAccount.value = false
  }
}

const items = computed<TabsItem[]>(() => {
  const configs = [
    { slot: 'statistics', label: '统计' },
    { slot: 'filter', label: '筛选' },
    { slot: 'appearance', label: '外观' },

    { slot: 'logs', label: '日志' },
    {
      slot: 'about',
      label: '关于&赞赏',
    },
  ] satisfies (TabsItem | boolean | null | undefined | '')[]

  return configs.filter((item) => !!item) as TabsItem[]
})

const container = ref<HTMLElement>()
const chatOpen = ref(appearanceConf.value.defaultShowChatBox)

async function refreshConfiguration() {
  if (helper.workflowRunning.value || switchingAccount.value) return
  await conf.confInit()
  await Promise.all([helper.statistics.updateStatistics(), loadPresetOptions(), model.initModel()])
}

onUnmounted(() => window.removeEventListener('focus', refreshConfiguration))

onMounted(async () => {
  window.addEventListener('focus', refreshConfiguration)
  void refreshConfiguration()
  chatOpen.value = appearanceConf.value.defaultShowChatBox

  logger.info('BossHelper挂载成功')

  const protocolDate = await counter.storageGet<string>(protocol)
  protocolShow.value = protocolDate !== protocolVal
})

// ---------- 反馈 ----------
const feedbackOpen = ref(false)
const feedbackText = ref('')
const feedbackUrl = computed(() => helper.netConf.value?.feedback ?? '')

function feedback() {
  if (!feedbackUrl.value) {
    toast.add({ title: '暂无反馈地址', color: 'error' })
    return
  }
  feedbackText.value = get_system_version()
  feedbackOpen.value = true
}

async function copyFeedback() {
  try {
    await navigator.clipboard.writeText(feedbackText.value)
    toast.add({ title: '环境信息已复制到剪贴板', color: 'success' })
  } catch {
    toast.add({ title: '复制失败，请手动选择文本复制', color: 'warning' })
  }
}

function selectFeedbackText(event: Event) {
  const target = event.target
  if (target instanceof HTMLTextAreaElement) target.select()
}

function openFeedbackUrl() {
  if (!feedbackUrl.value) return
  window.open(feedbackUrl.value, '_blank')
}

// ---------- 远程可关闭提示 (面板内最多一条) ----------
const netAlert = computed(() => {
  const list = helper.netConf.value?.notification
  if (!list?.length) return null
  return list.find((item) => item.type === 'alert') ?? null
})

// ---------- data-help 帮助读取器 ----------
const helpText = ref('')
const helpPos = ref({ x: 0, y: 0 })

function readHelp(target: EventTarget | null): string {
  if (!(target instanceof Element)) return ''
  let element: Element | null = target
  while (element) {
    const text = element.getAttribute('data-help')?.trim()
    if (text && text !== 'no-help') return text
    element = element.parentElement
  }
  return ''
}

function placeHelp(clientX: number, clientY: number) {
  const width = 288
  const left = Math.min(Math.max(8, clientX + 12), Math.max(8, window.innerWidth - width - 8))
  const top = clientY + 18 > window.innerHeight - 48 ? Math.max(8, clientY - 44) : clientY + 18
  helpPos.value = { x: left, y: top }
}

function onHelpPointerOver(event: PointerEvent) {
  const text = readHelp(event.target)
  if (!text) {
    helpText.value = ''
    return
  }
  helpText.value = text
  placeHelp(event.clientX, event.clientY)
}

function onHelpFocusIn(event: FocusEvent) {
  const text = readHelp(event.target)
  if (!text) return
  helpText.value = text
  if (event.target instanceof Element) {
    const rect = event.target.getBoundingClientRect()
    placeHelp(rect.left + rect.width / 2, rect.bottom)
  }
}

function clearHelp() {
  helpText.value = ''
}

// ---------- 头部操作菜单 ----------
const actionItems = computed<DropdownMenuItem[][]>(() => {
  const groups: DropdownMenuItem[][] = [
    [
      {
        label: '打开设置',
        icon: 'i-lucide-settings',
        onSelect: () => {
          void counter.openOptionsPage()
        },
      },
    ],
  ]
  if (accounts.accounts.value.length > 1) {
    groups.push([
      {
        label: switchingAccount.value ? '切换账号中…' : '切换账号',
        icon: 'i-lucide-user-round-cog',
        disabled: helper.workflowRunning.value || switchingAccount.value,
        onSelect: () => {
          void switchAccount()
        },
      },
    ])
  }
  groups.push([
    { type: 'label', label: '切换预设' },
    ...presetOptions.value.map((preset) => ({
      label: preset.value === conf.formDataPreset.value ? `${preset.label}（当前）` : preset.label,
      icon: preset.value === conf.formDataPreset.value ? 'i-lucide-check' : 'i-lucide-layers',
      disabled: helper.workflowRunning.value || switchingAccount.value,
      onSelect: () => {
        void switchPreset(preset.value)
      },
    })),
  ])
  if (feedbackUrl.value) {
    groups.push([
      {
        label: '反馈问题',
        icon: 'i-lucide-message-circle',
        onSelect: () => feedback(),
      },
    ])
  }
  return groups
})

const overlay = useOverlay()

function openStore() {
  overlay
    .create(Version, {
      destroyOnClose: true,
    })
    .open()
}
</script>

<template>
  <div
    class="shadow-wrapper m-10 mx-auto mb-24"
    :style="{
      width: `${appearanceConf.contentWidth}px`,
      marginRight:
        appearanceConf.leftChat && appearanceConf.contentOffset != 25
          ? `${appearanceConf.contentOffset}%`
          : undefined,
      marginLeft:
        !appearanceConf.leftChat && appearanceConf.contentOffset != 25
          ? `${appearanceConf.contentOffset}%`
          : undefined,
    }"
    ref="container"
    @pointerover="onHelpPointerOver"
    @pointerleave="clearHelp"
    @focusin="onHelpFocusIn"
    @focusout="clearHelp"
  >
    <UApp :portal="container" :toaster="{ position: 'top-right', ui: { viewport: 'z-100000' } }">
      <div class="bg-default rounded-xl overflow-hidden">
        <div class="pt-3 pb-3 px-4 flex flex-col gap-1">
          <!-- 第一行: 品牌 + 预设 + 状态 + 版本 -->
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-xl font-semibold tracking-tight"
              >{{ !appearanceConf.hideHeader ? 'Boss-Helper' : 'Helper'
              }}<template v-if="accounts.activeAccount.value !== 'default'">
                ({{ accounts.currentAccount.value?.label }})</template
              ></span
            >
            <span v-if="presetLabel" class="text-xs text-muted">预设：{{ presetLabel }}</span>
            <UBadge :color="status.pill.value.color" variant="subtle" size="sm">
              {{ status.pill.value.label }}
            </UBadge>
            <span v-if="status.running.value" class="text-xs text-muted tabular-nums">
              正在处理 {{ helper.workflow?.current.value ?? 0 }}/{{
                helper.workflow?.total.value ?? 0
              }}
            </span>
            <UButton
              class="ml-auto"
              size="xs"
              color="neutral"
              variant="outline"
              data-help="查看当前版本信息"
              @click="openStore"
            >
              v{{ VITE_VERSION }}
            </UButton>
          </div>

          <div v-if="netAlert" :key="netAlert.key" class="netAlerts">
            <Alert :id="`netConf-${netAlert.key}`" v-bind="netAlert.data" />
          </div>
          <!-- 方向: 一键切换预设/跳转岗位列表并自动开始 -->
          <div class="flex flex-wrap items-center gap-1.5 pb-1" aria-label="投递方向">
            <span class="text-xs text-muted">方向</span>
            <UButton
              v-for="chip in directionChips"
              :key="chip.value"
              size="xs"
              :color="chip.value === conf.formDataPreset.value ? 'primary' : 'neutral'"
              :variant="chip.value === conf.formDataPreset.value ? 'soft' : 'ghost'"
              :disabled="directionBusy"
              :aria-pressed="chip.value === conf.formDataPreset.value"
              :data-help="
                chip.search?.trim() ? '切换到该方向并打开岗位列表, 自动开始投递' : '切换到该预设'
              "
              @click="onDirectionClick(chip)"
            >
              {{ chip.label }}
            </UButton>
          </div>
          <UTabs
            :items="items"
            variant="link"
            :ui="{ list: 'items-center w-full' }"
            :unmount-on-hide="false"
          >
            <template #statistics>
              <Statistics />
            </template>
            <template #filter>
              <Filter />
            </template>

            <template #appearance><Appearance /></template>
            <template #logs><Logs /></template>
            <template #about><About /></template>
            <template #list-trailing>
              <div class="ml-auto flex items-center gap-1 pl-2">
                <UButton
                  size="xs"
                  color="neutral"
                  :variant="chatOpen ? 'soft' : 'ghost'"
                  :icon="chatOpen ? 'i-lucide-message-square-text' : 'i-lucide-message-square'"
                  :aria-pressed="chatOpen"
                  data-help="打开或收起对话面板"
                  @click="chatOpen = !chatOpen"
                >
                  对话
                </UButton>
                <UDropdownMenu
                  :items="actionItems"
                  :content="{ align: 'end' }"
                  @update:open="(open) => open && loadPresetOptions()"
                >
                  <UButton
                    size="xs"
                    color="neutral"
                    variant="ghost"
                    icon="i-lucide-ellipsis"
                    aria-label="更多操作"
                    data-help="设置、账号与预设、反馈"
                  />
                </UDropdownMenu>
              </div>
            </template>
          </UTabs>
        </div>
        <JobCards />
      </div>
      <ChatBox v-model:open="chatOpen" />

      <div
        v-if="helpText"
        class="pointer-events-none fixed z-[100001] max-w-72 rounded-lg bg-inverted px-2.5 py-1.5 text-xs leading-relaxed text-inverted shadow-lg"
        :style="{ left: `${helpPos.x}px`, top: `${helpPos.y}px` }"
        role="tooltip"
      >
        {{ helpText }}
      </div>

      <UModal
        v-model:open="protocolShow"
        title="Boss-Helper 使用协议"
        :close="false"
        :dismissible="false"
      >
        <template #body>
          <ol
            class="max-h-[45vh] list-decimal space-y-2 overflow-y-auto pl-5 pr-1 text-sm leading-relaxed"
          >
            <li>本扩展完全免费且 100% 开源；若你是付费购买，请立即申请退款并举报商家。</li>
            <li>
              本项目仅供学习交流，禁止用于商业用途；使用存在账号风险（如降权、封号等），本项目不承担任何责任。
            </li>
            <li>
              暂不维护文档，配置项均内置帮助说明（悬停或聚焦可见）；不理解的地方可反馈优化文案。
            </li>
            <li>
              欢迎提交优化建议与 PR；TG 交流群：
              <ULink to="https://t.me/ocyss_boss_helper" target="_blank">
                https://t.me/ocyss_boss_helper
              </ULink>
            </li>
            <li>
              反馈前请先确认是否为插件自身问题，并更新到最新版本；若不同意本协议，请手动卸载本插件。
            </li>
          </ol>
        </template>
        <template #footer>
          <div class="flex w-full items-center justify-between gap-2">
            <UButton color="neutral" variant="ghost" size="sm" @click="fullProtocolShow = true">
              查看完整协议
            </UButton>
            <UButton color="primary" variant="solid" @click="onProtocol">我已阅读并同意</UButton>
          </div>
        </template>
      </UModal>

      <UModal v-model:open="fullProtocolShow" title="完整协议" :ui="{ footer: 'justify-end' }">
        <template #body>
          <div class="max-h-[60vh] space-y-2 overflow-y-auto pr-1 text-sm leading-relaxed">
            <p>1. 本插件完全免费且 100% 开源，如果你是付费购买则是被骗了，请投诉并举报商家。</p>
            <p>
              2.
              暂时不维护文档（维护了也不会有多少人看），所以各配置项都会添加帮助说明，足够理解用途，不理解可反馈进行文案优化。
            </p>
            <p>
              3. 非常欢迎大家来提优化意见、提交 PR（需参考 CONTRIBUTING）、加入 TG 交流群交流：
              <ULink to="https://t.me/ocyss_boss_helper" target="_blank">
                https://t.me/ocyss_boss_helper
              </ULink>
            </p>
            <p>
              4. 遇到 bug
              反馈之前请先确认是否为插件问题，以及插件是否已更新到最新版本。原生筛选并不严格，无法下一页时请手动滚到底部看看能否加载；大量与插件无关的反馈会导致插件不再公开维护，仅小范围自用更新。
            </p>
            <p>5. 投递在达到上限，或者页面无法滚动时会结束投递。</p>
            <p>
              6. 不再维护暗黑模式，可改用
              <ULink to="https://darkreader.org" target="_blank">darkreader 扩展</ULink>
              实现（会帮忙兼容）。
            </p>
            <p>
              7. 不再维护多账号模式的 ck 保存与切换，请自行退出或使用其他插件/浏览器容器来实现。
            </p>
            <p>本项目仅供学习交流，禁止用于商业用途。</p>
            <p>使用该脚本有一定风险（如黑号、封号、权重降低等），本项目不承担任何责任。</p>
            <p>如果不同意该协议，请手动卸载本插件。</p>
            <p>
              Github 开源地址：
              <ULink to="https://github.com/ocyss/boss-helper" target="_blank">
                https://github.com/ocyss/boss-helper
              </ULink>
            </p>
          </div>
        </template>
        <template #footer>
          <UButton color="neutral" variant="outline" @click="fullProtocolShow = false">
            关闭
          </UButton>
        </template>
      </UModal>

      <UModal v-model:open="feedbackOpen" title="反馈问题" :ui="{ footer: 'justify-end' }">
        <template #body>
          <p class="text-sm text-muted">反馈时请附上下面的环境信息，方便定位问题。</p>
          <textarea
            readonly
            :value="feedbackText"
            aria-label="环境信息"
            class="mt-3 h-52 w-full resize-none rounded-lg border border-default bg-elevated p-2 font-mono text-xs"
            @focus="selectFeedbackText"
          />
        </template>
        <template #footer>
          <UButton color="neutral" variant="outline" @click="feedbackOpen = false">取消</UButton>
          <UButton color="neutral" variant="outline" icon="i-lucide-copy" @click="copyFeedback">
            复制环境信息
          </UButton>
          <UButton
            color="primary"
            variant="solid"
            icon="i-lucide-external-link"
            @click="openFeedbackUrl"
          >
            前往反馈
          </UButton>
        </template>
      </UModal>
    </UApp>
  </div>
</template>

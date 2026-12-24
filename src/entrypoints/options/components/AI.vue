<script lang="ts" setup>
import { computed, ref } from 'vue'

import { useConf } from '@/composables/conf'
import { useHelper } from '@/composables/useHelper'

import LLMPromptEdit from './AI/LLMPromptEdit.vue'

const conf = useConf()
const helper = useHelper()
const active = ref('aiGreeting')
const greetingEditor = ref<InstanceType<typeof LLMPromptEdit> | null>(null)
const filteringEditor = ref<InstanceType<typeof LLMPromptEdit> | null>(null)
const isDirty = computed(() =>
  Boolean(greetingEditor.value?.isDirty || filteringEditor.value?.isDirty),
)

async function save(options?: { silent?: boolean }): Promise<boolean> {
  for (const editor of [greetingEditor.value, filteringEditor.value]) {
    if (editor?.isDirty && !(await editor.save(options))) return false
  }
  return true
}

defineExpose({ save, isDirty })
const running = computed(() => helper.workflow?.status.value === 'running')
const items = [
  {
    label: '招呼语',
    value: 'aiGreeting',
    slot: 'greeting' as const,
    icon: 'i-lucide-message-square-text',
  },
  { label: '筛选', value: 'aiFiltering', slot: 'filtering' as const, icon: 'i-lucide-filter' },
]

async function toggle(data: 'aiGreeting' | 'aiFiltering', enabled: boolean) {
  conf.formData[data].enable = enabled
}
</script>

<template>
  <div
    class="flex min-w-0 flex-col gap-4"
    data-help="AI 配置：使用 AI 招呼语前建议禁用 Boss 自带招呼语。"
  >
    <p class="text-sm text-muted">
      请先在「AI 模型配置」中创建模型，再分别设置 AI 招呼语和岗位筛选。提示词支持变量渲染，详见
      <ULink
        to="https://github.com/ocyss/boss-helper/blob/main/TEMPLATE_VARIABLES.md"
        target="_blank"
      >
        模板变量表</ULink
      >。
    </p>
    <UTabs
      v-model="active"
      :items="items"
      :unmount-on-hide="false"
      size="sm"
      :ui="{ list: 'w-fit' }"
    >
      <template #greeting>
        <div class="flex flex-col gap-4 pt-4">
          <div class="flex flex-wrap items-center gap-2">
            <USwitch
              :model-value="conf.formData.aiGreeting.enable"
              :disabled="running"
              label="AI 招呼语"
              @update:model-value="toggle('aiGreeting', $event)"
            />
            <UBadge
              :color="conf.formData.aiGreeting.enable ? 'primary' : 'neutral'"
              variant="subtle"
              size="sm"
            >
              {{ conf.formData.aiGreeting.enable ? '已启用' : '未启用' }}
            </UBadge>
          </div>
          <LLMPromptEdit ref="greetingEditor" data="aiGreeting" />
        </div>
      </template>
      <template #filtering>
        <div class="flex flex-col gap-4 pt-4">
          <div class="flex flex-wrap items-center gap-2">
            <USwitch
              :model-value="conf.formData.aiFiltering.enable"
              :disabled="running"
              label="AI 岗位筛选"
              @update:model-value="toggle('aiFiltering', $event)"
            />
            <UBadge
              :color="conf.formData.aiFiltering.enable ? 'primary' : 'neutral'"
              variant="subtle"
              size="sm"
            >
              {{ conf.formData.aiFiltering.enable ? '已启用' : '未启用' }}
            </UBadge>
          </div>
          <LLMPromptEdit ref="filteringEditor" data="aiFiltering" />
        </div>
      </template>
    </UTabs>
  </div>
</template>

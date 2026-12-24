<script setup lang="ts">
import { ref } from 'vue'

import { formDataPresetsKey, useConf } from '@/composables/conf'
import type { FormDataPreset } from '@/composables/conf'
import { useAccounts } from '@/composables/useAccounts'
import type { Account } from '@/composables/useAccounts'
import { counter } from '@/message'
import { jsonClone } from '@/utils/deepmerge'

const props = defineProps<{
  busy: boolean
  manage: (action: () => Promise<unknown> | unknown, reload?: boolean) => Promise<void>
}>()
const formDataPresets = defineModel<FormDataPreset[]>({
  required: true,
})
const conf = useConf()
const {
  accounts,
  activeAccount,
  init,
  createAccount: addAccount,
  deleteAccount: removeAccount,
  setDefaultPreset: updateDefaultPreset,
} = useAccounts()
const toast = useToast()
const presetsKey = formDataPresetsKey
const accountsKey = 'local:HelperAccounts'

const newPresetName = ref('')
const newAccountName = ref('')
const copyCurrentConfig = ref(true)
const editingPreset = ref<string | null>(null)
const editingAccount = ref<string | null>(null)
const renameValue = ref('')
const searchDrafts = ref<Record<string, string>>({})

function presetSearch(preset: FormDataPreset) {
  return searchDrafts.value[preset.value] ?? preset.search ?? ''
}

function setPresetSearchDraft(value: string, search: string | number) {
  searchDrafts.value = { ...searchDrafts.value, [value]: String(search ?? '') }
}

function clearPresetSearchDraft(value: string) {
  if (!(value in searchDrafts.value)) return
  const drafts = { ...searchDrafts.value }
  delete drafts[value]
  searchDrafts.value = drafts
}

async function createPreset() {
  const label = newPresetName.value.trim()
  if (!label) return
  await props.manage(async () => {
    const value = Date.now().toString()
    if (copyCurrentConfig.value) {
      await counter.storageSet(`local:web-geek-job-FormData-${value}`, jsonClone(conf.formData))
    }
    const presets = [...formDataPresets.value, { label, value }]
    await counter.storageSet(presetsKey, jsonClone(presets))
    formDataPresets.value = presets
    newPresetName.value = ''
    toast.add({ title: '预设已创建', color: 'success' })
  }, false)
}

async function savePresetSearch(preset: FormDataPreset) {
  const draft = searchDrafts.value[preset.value]
  if (draft === undefined) return
  const search = draft.trim()
  if (search === (preset.search ?? '').trim()) {
    clearPresetSearchDraft(preset.value)
    return
  }
  await props.manage(async () => {
    const presets = formDataPresets.value.map((item) => {
      if (item.value !== preset.value) return item
      const next: FormDataPreset = { ...item }
      if (search) next.search = search
      else delete next.search
      return next
    })
    await counter.storageSet(presetsKey, jsonClone(presets))
    formDataPresets.value = presets
    clearPresetSearchDraft(preset.value)
    toast.add({ title: '搜索链接已保存', color: 'success' })
  }, false)
}

async function deletePreset(value: string, label: string) {
  if (value === 'default' || !window.confirm(`确定删除预设“${label}”？`)) return
  await props.manage(async () => {
    await init()
    for (const account of accounts.value) {
      if (account.preset === value) await updateDefaultPreset(account.value, 'default')
    }
    const presets = formDataPresets.value.filter((item) => item.value !== value)
    await counter.storageSet(presetsKey, jsonClone(presets))
    formDataPresets.value = presets
    // An empty slot prevents deleted configuration from being reused.
    await counter.storageSet(`local:web-geek-job-FormData-${value}`, {})
    if (conf.formDataPreset.value === value) await conf.switchPreset('default')
  })
}

function startRenamePreset(preset: { label: string; value: string }) {
  editingAccount.value = null
  editingPreset.value = preset.value
  renameValue.value = preset.label
}

async function savePresetRename(preset: { label: string; value: string }) {
  const label = renameValue.value.trim()
  if (!label || label === preset.label) {
    cancelRename()
    return
  }
  await props.manage(async () => {
    const presets = formDataPresets.value.map((item) =>
      item.value === preset.value ? { ...item, label } : item,
    )
    await counter.storageSet(presetsKey, jsonClone(presets))
    formDataPresets.value = presets
    toast.add({ title: '预设已重命名', color: 'success' })
  }, false)
  cancelRename()
}

async function createAccount() {
  const label = newAccountName.value.trim()
  if (!label) return
  await props.manage(() => addAccount(label, conf.formDataPreset.value))
  newAccountName.value = ''
}

async function deleteAccount(value: string, label: string) {
  if (value === 'default' || !window.confirm(`确定删除账号“${label}”？`)) return
  await props.manage(() => removeAccount(value))
}

function startRenameAccount(account: Account) {
  editingPreset.value = null
  editingAccount.value = account.value
  renameValue.value = account.label
}

async function saveAccountRename(account: Account) {
  const label = renameValue.value.trim()
  if (!label || label === account.label) {
    cancelRename()
    return
  }
  await props.manage(async () => {
    account.label = label
    await counter.storageSet(accountsKey, jsonClone(accounts.value))
    toast.add({ title: '账号已重命名', color: 'success' })
  }, false)
  cancelRename()
}

function cancelRename() {
  editingPreset.value = null
  editingAccount.value = null
  renameValue.value = ''
}

async function setDefaultPreset(value: string, preset: string) {
  if (accounts.value.find((account) => account.value === value)?.preset === preset) return
  await props.manage(() => updateDefaultPreset(value, preset))
}
</script>

<template>
  <div class="space-y-5">
    <UAlert
      color="warning"
      variant="soft"
      icon="i-lucide-triangle-alert"
      title="不可多账号同时运行"
      description="管理操作即时保存；默认预设和默认账号不可删除。同一时间只运行一个账号，切换账号前请先停止投递。"
    />
    <UCard>
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="font-semibold">预设管理</h2>
          <form class="flex flex-wrap items-center gap-2" @submit.prevent="createPreset">
            <UInput
              v-model="newPresetName"
              placeholder="新预设名称"
              size="sm"
              class="w-44"
              aria-label="新预设名称"
              :disabled="busy"
            />
            <UCheckbox
              v-model="copyCurrentConfig"
              label="复制当前配置"
              data-help="勾选后新预设从当前配置复制一份；不勾选则使用默认配置"
              :disabled="busy"
            />
            <UButton
              type="submit"
              label="创建预设"
              icon="i-lucide-plus"
              color="primary"
              variant="solid"
              size="sm"
              :disabled="busy || !newPresetName.trim()"
            />
          </form>
        </div>
      </template>
      <div class="divide-y divide-default">
        <div v-for="preset in formDataPresets" :key="preset.value" class="py-3 space-y-2">
          <div class="flex items-center justify-between gap-3">
            <div
              v-if="editingPreset === preset.value"
              class="flex min-w-0 flex-1 items-center gap-2"
            >
              <UInput
                v-model="renameValue"
                size="sm"
                class="min-w-0 flex-1"
                aria-label="预设名称"
                :disabled="busy"
                @keydown.enter.prevent="savePresetRename(preset)"
                @keydown.esc="cancelRename"
              />
              <UButton
                label="保存"
                size="sm"
                color="primary"
                variant="solid"
                :disabled="busy || !renameValue.trim()"
                @click="savePresetRename(preset)"
              />
              <UButton
                label="取消"
                size="sm"
                color="neutral"
                variant="outline"
                :disabled="busy"
                @click="cancelRename"
              />
            </div>
            <template v-else>
              <span class="min-w-0 flex-1 wrap-break-word">{{ preset.label }}</span>
              <UTooltip text="重命名">
                <UButton
                  icon="i-lucide-pencil"
                  color="neutral"
                  variant="ghost"
                  size="xs"
                  square
                  aria-label="重命名预设"
                  :disabled="busy"
                  @click="startRenamePreset(preset)"
                />
              </UTooltip>
              <UButton
                label="删除"
                color="error"
                variant="ghost"
                :disabled="busy || preset.value === 'default'"
                @click="deletePreset(preset.value, preset.label)"
              />
            </template>
          </div>
          <UInput
            v-if="editingPreset !== preset.value"
            :model-value="presetSearch(preset)"
            placeholder="岗位列表URL(可选)"
            size="sm"
            class="w-full"
            :aria-label="`${preset.label}的搜索链接`"
            data-help="该方向对应的 BOSS 岗位列表 URL（可选）；面板点击此方向时跳转到该链接并自动开始投递。留空仅切换预设"
            :disabled="busy"
            @update:model-value="(v) => setPresetSearchDraft(preset.value, v)"
            @blur="savePresetSearch(preset)"
            @keydown.enter.prevent="savePresetSearch(preset)"
            @keydown.esc="clearPresetSearchDraft(preset.value)"
          />
        </div>
      </div>
    </UCard>
    <UCard>
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="font-semibold">账号管理</h2>
          <form class="flex items-center gap-2" @submit.prevent="createAccount">
            <UInput
              v-model="newAccountName"
              placeholder="新账号名称"
              size="sm"
              class="w-44"
              aria-label="新账号名称"
              :disabled="busy"
            />
            <UButton
              type="submit"
              label="创建账号"
              icon="i-lucide-plus"
              color="primary"
              variant="solid"
              size="sm"
              :disabled="busy || !newAccountName.trim()"
            />
          </form>
        </div>
      </template>
      <div class="divide-y divide-default">
        <div
          v-for="account in accounts"
          :key="account.value"
          class="flex flex-wrap items-center gap-3 py-3"
        >
          <template v-if="editingAccount === account.value">
            <div class="flex min-w-0 flex-1 items-center gap-2">
              <UInput
                v-model="renameValue"
                size="sm"
                class="min-w-0 flex-1"
                aria-label="账号名称"
                :disabled="busy"
                @keydown.enter.prevent="saveAccountRename(account)"
                @keydown.esc="cancelRename"
              />
              <UButton
                label="保存"
                size="sm"
                color="primary"
                variant="solid"
                :disabled="busy || !renameValue.trim()"
                @click="saveAccountRename(account)"
              />
              <UButton
                label="取消"
                size="sm"
                color="neutral"
                variant="outline"
                :disabled="busy"
                @click="cancelRename"
              />
            </div>
          </template>
          <template v-else>
            <span class="min-w-0 flex-1 wrap-break-word">{{ account.label }}</span>
            <UBadge v-if="account.value === activeAccount" color="neutral" variant="soft"
              >当前账号</UBadge
            >
            <USelect
              :model-value="account.preset"
              :items="formDataPresets"
              :aria-label="`${account.label}的默认预设`"
              :disabled="busy"
              class="w-48"
              @update:model-value="setDefaultPreset(account.value, $event)"
            />
            <UTooltip text="重命名">
              <UButton
                icon="i-lucide-pencil"
                color="neutral"
                variant="ghost"
                size="xs"
                square
                aria-label="重命名账号"
                :disabled="busy"
                @click="startRenameAccount(account)"
              />
            </UTooltip>
            <UButton
              label="删除"
              color="error"
              variant="ghost"
              :disabled="busy || account.value === 'default'"
              @click="deleteAccount(account.value, account.label)"
            />
          </template>
        </div>
      </div>
    </UCard>
  </div>
</template>

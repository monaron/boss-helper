<script lang="ts" setup>
import type { DropdownMenuItem, TableColumn } from '@nuxt/ui'
import { ref } from 'vue'

import type { ModelConf } from '@/composables/useModel'
import { useModel, migrateModelConfig } from '@/composables/useModel'
import { jsonClone } from '@/utils/deepmerge'
import { exportJson, importJson } from '@/utils/jsonImportExport'

import CreateLLM from './LLMModelEdit.vue'

const modelStore = useModel()
const createBoxShow = ref(false)
const toast = useToast()

const columns: TableColumn<ModelConf>[] = [
  { id: 'name', header: '名称', meta: { class: { th: 'w-[200px]', td: 'w-[200px]' } } },
  { id: 'model', header: '模型 ID', meta: { class: { th: 'w-[220px]', td: 'w-[220px]' } } },
  { id: 'desc', header: '地址' },
  { id: 'manage', header: '管理', meta: { class: { th: 'w-[180px]', td: 'w-[180px]' } } },
]

function del(d: ModelConf) {
  if (!window.confirm(`确定删除模型配置“${d.name}”吗？`)) return
  modelStore.modelData.value = modelStore.modelData.value.filter((v) => d.key !== v.key)
}

function copy(d: ModelConf) {
  d = jsonClone(d)
  d.key = new Date().getTime().toString()
  d.name = `${d.name} 副本`
  modelStore.modelData.value.push(d)
}

const createModelData = ref()

function edit(d: ModelConf) {
  createModelData.value = d
  createBoxShow.value = true
}

function newllm() {
  createModelData.value = undefined
  createBoxShow.value = true
}

function create(d: ModelConf) {
  if (d.key) {
    const old = modelStore.modelData.value.find((v) => v.key === d.key)
    if (old) {
      Object.assign(old, d)
    } else {
      d.key = new Date().getTime().toString()
      modelStore.modelData.value.push(d)
    }
  } else {
    d.key = new Date().getTime().toString()
    modelStore.modelData.value.push(d)
  }
  createBoxShow.value = false
}

function exportllm() {
  exportJson(jsonClone(modelStore.modelData.value), 'Ai模型配置')
}

function importllm() {
  importJson<ModelConf[]>().then((data) => {
    modelStore.modelData.value = data.map(migrateModelConfig)
    toast.add({
      title: '导入成功, 请手动保存',
      color: 'success',
    })
  })
}

const menuItems: DropdownMenuItem[] = [
  { label: '导出模型', icon: 'i-lucide-download', onSelect: exportllm },
  { label: '导入模型', icon: 'i-lucide-upload', onSelect: importllm },
]
</script>

<template>
  <UCard
    data-help="添加 AI 提供商，填写 API 地址、密钥及模型名称。密钥仅在插件配置页编辑，请勿分享含密钥的导出文件。"
  >
    <template #header>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="font-semibold">AI 模型配置</h2>
        <div class="flex items-center gap-2">
          <UDropdownMenu :items="menuItems" :content="{ align: 'end' }">
            <UButton
              icon="i-lucide-ellipsis"
              color="neutral"
              variant="outline"
              square
              aria-label="更多操作"
              title="更多操作"
            />
          </UDropdownMenu>
          <UButton
            label="新建模型"
            icon="i-lucide-plus"
            color="primary"
            variant="solid"
            @click="newllm"
          />
        </div>
      </div>
    </template>
    <div class="flex min-w-0 flex-col gap-4">
      <UAlert
        title="先连接提供商，再配置 AI 功能"
        description="新建模型 → 填写 API 地址、API Key 和模型 ID → 测试连接 → 应用到列表 → 点击页面底部「保存配置与模型」。然后在招呼语或筛选中选择模型。支持 OpenAI Compatible、OpenAI Responses 与 Anthropic Messages 协议。"
        color="neutral"
        variant="soft"
      />
      <p class="text-sm text-muted">
        列表修改、复制、删除和导入不会自动保存，请点击页面底部「保存配置与模型」。API Key
        属于敏感信息，导出文件也包含密钥，请勿分享。
      </p>
      <div class="overflow-x-auto">
        <UTable
          :data="modelStore.modelData.value"
          :columns="columns"
          :ui="{ base: 'w-full' }"
        >
          <template #name-cell="{ row }">
            <span class="block truncate" :title="row.original.name">{{ row.original.name }}</span>
          </template>
          <template #model-cell="{ row }">
            <span class="block truncate" :title="row.original.data?.model">{{
              row.original.data?.model
            }}</span>
          </template>
          <template #desc-cell="{ row }">
            <p class="line-clamp-1" :title="row.original.data?.base_url">
              {{ row.original.data && row.original.data.base_url }}
            </p>
          </template>
          <template #manage-cell="{ row }">
            <div class="flex items-center gap-1">
              <UTooltip text="编辑">
                <UButton
                  icon="i-lucide-pencil"
                  color="neutral"
                  variant="ghost"
                  size="xs"
                  square
                  aria-label="编辑模型"
                  @click="edit(row.original)"
                />
              </UTooltip>
              <UTooltip text="复制">
                <UButton
                  icon="i-lucide-copy"
                  color="neutral"
                  variant="ghost"
                  size="xs"
                  square
                  aria-label="复制模型"
                  @click="copy(row.original)"
                />
              </UTooltip>
              <UTooltip text="删除">
                <UButton
                  icon="i-lucide-trash-2"
                  color="error"
                  variant="ghost"
                  size="xs"
                  square
                  aria-label="删除模型"
                  @click="del(row.original)"
                />
              </UTooltip>
            </div>
          </template>
          <template #empty>尚无模型，点击右上角「新建模型」连接你的提供商。</template>
        </UTable>
      </div>
      <CreateLLM
        v-if="createBoxShow"
        v-model="createBoxShow"
        :model="createModelData"
        @create="create"
      />
    </div>
  </UCard>
</template>

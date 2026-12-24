<script lang="ts" setup>
import { store } from '@/components/StoreIcons'
import { useHelper, VITE_VERSION } from '@/composables/useHelper'

const helper = useHelper()

const emits = defineEmits<{
  close: [value: boolean]
}>()
</script>

<template>
  <UModal title="BossHelper 扩展信息" @open="helper.initNetConf">
    <template #body>
      <div class="flex flex-col gap-1 text-sm">
        <div class="text-center text-muted">你的版本：{{ VITE_VERSION }}</div>
        <div class="text-center text-muted">
          最新版本：{{ helper.netConf.value?.version ?? '暂未获取到版本信息' }}
        </div>
        <div class="mt-3 text-center text-base font-medium">更新内容：</div>
        <div class="text-center text-muted whitespace-pre-line">
          {{ helper.netConf.value?.version_description ?? '暂未获取到更新日志' }}
        </div>
      </div>
      <div class="mt-4 flex flex-wrap gap-2">
        <a
          v-for="(item, key) in store"
          :key="key"
          class="group"
          :href="helper.netConf.value?.store?.[key]?.[1] ?? item[2]"
          target="_blank"
        >
          <div
            class="flex h-45 w-35 flex-col items-center gap-2.5 rounded-[12px] border border-default bg-elevated p-2.5 shadow-sm transition-[border-color,background-color] duration-250 hover:border-primary/60 hover:bg-primary/10"
          >
            <component :is="item[0]" />
            <img
              :src="helper.netConf.value?.store?.[key]?.[2] ?? item[3]"
              alt="store"
              class="h-5"
            />
            <span class="text-sm">{{ helper.netConf.value?.store?.[key]?.[0] ?? item[1] }}</span>
          </div>
        </a>
      </div>
    </template>
    <template #footer>
      <div class="dialog-footer">
        <UButton color="primary" variant="solid" @click="emits('close', false)">关闭</UButton>
      </div>
    </template>
  </UModal>
</template>

<style lang="scss" scoped></style>

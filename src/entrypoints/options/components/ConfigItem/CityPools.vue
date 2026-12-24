<script lang="ts" setup>
import { reactive } from 'vue'

import { useConf } from '@/composables/conf'
import type { CityPool } from '@/types/formData'

const conf = useConf()

// 关键词输入的本地草稿: 按池对象记录, 避免输入逗号/空格时被立即拆分导致光标跳动
const keywordDrafts = reactive(new Map<CityPool, string>())

function keywordsText(pool: CityPool): string {
  return keywordDrafts.get(pool) ?? (pool.keywords ?? []).join('，')
}

function setKeywordsText(pool: CityPool, value: string | number) {
  const text = String(value)
  keywordDrafts.set(pool, text)
  pool.keywords = text
    .split(/[,，\s]+/)
    .map((keyword) => keyword.trim())
    .filter(Boolean)
}

function clearKeywordDraft(pool: CityPool) {
  keywordDrafts.delete(pool)
}

function addPool() {
  conf.formData.cityPools.push({ name: '', keywords: [], cities: [] })
}

function removePool(index: number) {
  if (conf.formData.cityPools.length <= 1) return
  const [removed] = conf.formData.cityPools.splice(index, 1)
  if (removed) keywordDrafts.delete(removed)
}

function addCity(pool: CityPool) {
  pool.cities.push({ name: '', code: '' })
}

function removeCity(pool: CityPool, index: number) {
  pool.cities.splice(index, 1)
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <span
      class="text-sm"
      data-help="岗位池按 URL 的 query 参数(搜索关键词)匹配: 池内任一关键词是 query 的子串即命中, 按列表顺序取首个命中的池; 关键词全空的池为默认池, 未命中时使用; 每个池内城市按列表顺序轮换。城市编码为BOSS城市代码, 即岗位列表URL中的 city 参数"
    >
      岗位池(按搜索关键词匹配, 池内城市按顺序轮换)
    </span>
    <div class="flex flex-col gap-2">
      <div
        v-for="(pool, poolIndex) in conf.formData.cityPools"
        :key="poolIndex"
        class="flex flex-col gap-2 rounded-md border border-default p-2"
      >
        <div class="flex flex-row flex-wrap items-center gap-2">
          <UInput v-model="pool.name" placeholder="池名称" class="w-36" />
          <UInput
            :model-value="keywordsText(pool)"
            placeholder="关键词(逗号分隔)"
            class="min-w-0 flex-1"
            @update:model-value="(v) => setKeywordsText(pool, v)"
            @blur="clearKeywordDraft(pool)"
          />
          <UBadge
            v-if="!(pool.keywords ?? []).length"
            label="默认池"
            color="neutral"
            variant="soft"
            size="sm"
          />
          <UButton
            icon="i-lucide-trash-2"
            color="error"
            variant="outline"
            size="xs"
            title="删除该池"
            :disabled="conf.formData.cityPools.length <= 1"
            @click="removePool(poolIndex)"
          />
        </div>
        <div class="flex flex-col gap-2">
          <div
            v-for="(city, cityIndex) in pool.cities"
            :key="cityIndex"
            class="flex flex-row items-center gap-2"
          >
            <UInput v-model="city.name" placeholder="城市名" class="w-28" />
            <UInput v-model="city.code" placeholder="城市编码" class="w-40" />
            <UButton
              icon="i-lucide-trash-2"
              color="error"
              variant="outline"
              size="xs"
              title="删除该城市"
              @click="removeCity(pool, cityIndex)"
            />
          </div>
          <UButton
            label="添加城市"
            color="neutral"
            variant="outline"
            size="xs"
            class="self-start"
            @click="addCity(pool)"
          />
        </div>
      </div>
    </div>
    <span class="text-xs text-muted">按列表顺序匹配，关键词全空的池 = 默认池</span>
    <UButton
      label="添加池"
      color="neutral"
      variant="outline"
      size="xs"
      class="self-start"
      @click="addPool"
    />
  </div>
</template>

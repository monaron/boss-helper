<script lang="ts" setup>
import { reactive, ref } from 'vue'

import { useConf } from '@/composables/conf'
import type { CityPool } from '@/types/formData'

interface DragSource {
  poolIndex: number
  cityIndex: number
}

const conf = useConf()

// 关键词输入的本地草稿: 按池对象记录, 避免输入逗号/空格时被立即拆分导致光标跳动
const keywordDrafts = reactive(new Map<CityPool, string>())

// 拖拽状态: 源城市、当前悬停的池 / 城市行
const dragSource = ref<DragSource | null>(null)
const dragOverPool = ref<number | null>(null)
const dragOverCity = ref<DragSource | null>(null)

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

function resetDragState() {
  dragSource.value = null
  dragOverPool.value = null
  dragOverCity.value = null
}

function onDragStart(event: DragEvent, poolIndex: number, cityIndex: number) {
  const source: DragSource = { poolIndex, cityIndex }
  dragSource.value = source
  dragOverPool.value = null
  dragOverCity.value = null
  const dt = event.dataTransfer
  if (dt) {
    dt.effectAllowed = 'move'
    // Firefox 需要 dataTransfer 有数据才会开始拖拽
    dt.setData('text/plain', JSON.stringify(source))
    const handle = event.currentTarget as HTMLElement | null
    const row = handle?.parentElement
    if (row) dt.setDragImage(row, 8, 8)
  }
}

function onDragEnd() {
  resetDragState()
}

function onPoolDragEnter(poolIndex: number) {
  if (!dragSource.value) return
  dragOverPool.value = poolIndex
}

function onPoolDragOver(poolIndex: number) {
  if (!dragSource.value) return
  dragOverPool.value = poolIndex
  dragOverCity.value = null
}

function onPoolDragLeave(event: DragEvent, poolIndex: number) {
  const card = event.currentTarget as HTMLElement | null
  const next = event.relatedTarget as Node | null
  if (card && next && card.contains(next)) return
  if (dragOverPool.value === poolIndex) dragOverPool.value = null
  if (dragOverCity.value?.poolIndex === poolIndex) dragOverCity.value = null
}

function onCityDragOver(poolIndex: number, cityIndex: number) {
  if (!dragSource.value) return
  dragOverPool.value = poolIndex
  dragOverCity.value = { poolIndex, cityIndex }
}

function onCityDragLeave(event: DragEvent, poolIndex: number, cityIndex: number) {
  const row = event.currentTarget as HTMLElement | null
  const next = event.relatedTarget as Node | null
  if (row && next && row.contains(next)) return
  if (dragOverCity.value?.poolIndex === poolIndex && dragOverCity.value.cityIndex === cityIndex) {
    dragOverCity.value = null
  }
}

function readDragSource(event: DragEvent): DragSource | null {
  if (dragSource.value) return dragSource.value
  const raw = event.dataTransfer?.getData('text/plain')
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<DragSource>
    if (typeof parsed.poolIndex === 'number' && typeof parsed.cityIndex === 'number') {
      return { poolIndex: parsed.poolIndex, cityIndex: parsed.cityIndex }
    }
  } catch {
    // 非本组件写入的数据, 忽略
  }
  return null
}

function dropCity(event: DragEvent, targetPoolIndex: number, targetCityIndex: number | null) {
  const source = readDragSource(event)
  const pools = conf.formData.cityPools
  resetDragState()
  if (!source) return
  const fromPool = pools[source.poolIndex]
  const toPool = pools[targetPoolIndex]
  if (!fromPool || !toPool) return
  if (source.cityIndex < 0 || source.cityIndex >= fromPool.cities.length) return
  const samePool = source.poolIndex === targetPoolIndex
  const [moved] = fromPool.cities.splice(source.cityIndex, 1)
  if (!moved) return
  let insertAt: number
  if (targetCityIndex === null) {
    // 拖到池空白处 / 卡片: 追加到末尾
    insertAt = toPool.cities.length
  } else if (samePool && source.cityIndex < targetCityIndex) {
    // 同池向下移动: 移除后目标行索引前移一位
    insertAt = targetCityIndex - 1
  } else {
    insertAt = targetCityIndex
  }
  insertAt = Math.max(0, Math.min(insertAt, toPool.cities.length))
  toPool.cities.splice(insertAt, 0, moved)
}

function onPoolDrop(event: DragEvent, poolIndex: number) {
  dropCity(event, poolIndex, null)
}

function onCityDrop(event: DragEvent, poolIndex: number, cityIndex: number) {
  dropCity(event, poolIndex, cityIndex)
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
        class="flex flex-col gap-2 rounded-md border p-2 transition-colors"
        :class="dragOverPool === poolIndex ? 'border-primary bg-primary/5 ring-1 ring-primary/40' : 'border-default'"
        @dragover.prevent="onPoolDragOver(poolIndex)"
        @dragenter.prevent="onPoolDragEnter(poolIndex)"
        @dragleave="onPoolDragLeave($event, poolIndex)"
        @drop.prevent="onPoolDrop($event, poolIndex)"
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
            class="flex flex-row items-center gap-2 rounded px-1 transition-colors"
            :class="[
              dragOverCity && dragOverCity.poolIndex === poolIndex && dragOverCity.cityIndex === cityIndex
                ? 'bg-primary/10 ring-1 ring-primary/40'
                : '',
              dragSource && dragSource.poolIndex === poolIndex && dragSource.cityIndex === cityIndex
                ? 'opacity-40'
                : '',
            ]"
            @dragover.stop.prevent="onCityDragOver(poolIndex, cityIndex)"
            @dragleave="onCityDragLeave($event, poolIndex, cityIndex)"
            @drop.stop.prevent="onCityDrop($event, poolIndex, cityIndex)"
          >
            <span
              class="flex size-5 shrink-0 cursor-grab select-none items-center justify-center text-muted hover:text-default active:cursor-grabbing"
              draggable="true"
              title="拖动以移动或排序"
              aria-label="拖动城市"
              @dragstart="onDragStart($event, poolIndex, cityIndex)"
              @dragend="onDragEnd"
            >
              <UIcon name="i-lucide-grip-vertical" />
            </span>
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
    <span class="text-xs text-muted">可拖动城市行在池之间移动或排序</span>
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

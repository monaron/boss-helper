<script lang="ts" setup>
import type { DropdownMenuItem } from '@nuxt/ui'
import { createReusableTemplate } from '@vueuse/core'
import { computed, ref, watch } from 'vue'

import JobCard from '@/components/JobCard.vue'
import JobTable from '@/components/JobTable.vue'
import { appearanceConf } from '@/composables/conf'
import { jobStatusText } from '@/composables/useApplying/utils'
import { useHelper } from '@/composables/useHelper'

const [DefineFollowing, FollowingControl] = createReusableTemplate()
const [DefineFilter, FilterControl] = createReusableTemplate()

const following = ref(true)

const helper = useHelper()
const hasJobs = computed(() => helper.jobList.value.length > 0)

const filterItemsChecked = ref<Record<string, boolean>>({})

const filterItems = computed<(DropdownMenuItem & { value: string })[]>(() =>
  [
    ...new Set(helper.jobList.value.map((job) => jobStatusText(helper.jobResultMaps.get(job.key)))),
  ].map((value) => ({
    type: 'checkbox',
    value,
    label: value,
    checked: filterItemsChecked.value[value] ?? true,
    onUpdateChecked(checked: boolean) {
      filterItemsChecked.value[value] = checked
    },
    onSelect(e: Event) {
      e.preventDefault()
    },
  })),
)

const jobList = computed(() =>
  helper.jobList.value.filter(
    (job) => filterItemsChecked.value[jobStatusText(helper.jobResultMaps.get(job.key))] ?? true,
  ),
)

function filterSelectAll() {
  filterItems.value.forEach((item) => (filterItemsChecked.value[item.value] = true))
}

function filterToggle() {
  filterItems.value.forEach(
    (item) =>
      (filterItemsChecked.value[item.value] = !(filterItemsChecked.value[item.value] ?? true)),
  )
}

function scrollHandler(key = helper.currentJob.value) {
  if (!key) {
    return
  }
  helper.shadowRoot?.getElementById(`boss-card-${key}`)?.scrollIntoView({
    behavior: 'smooth',
    block: 'nearest',
    inline: 'nearest',
  })
}

watch(
  () => helper.currentJob.value,
  (v) => {
    if (following.value && v) {
      scrollHandler(v)
    }
  },
)
</script>

<template>
  <div style="order: -1" class="boss-helper-card relative">
    <div
      v-if="!hasJobs"
      class="m-4 rounded-xl border border-dashed border-default bg-elevated/40 p-6"
    >
      <p class="text-base font-medium">尚未扫描岗位</p>
      <p class="mt-1 text-sm text-muted">
        请在 BOSS 直聘的岗位列表页打开本面板，加载岗位后即可开始投递。
      </p>
      <ol class="mt-4 flex flex-col gap-2 text-sm">
        <li class="flex items-start gap-2">
          <span
            class="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-elevated text-xs font-medium text-muted"
            >1</span
          >
          <span>在设置中配置筛选条件与 AI（可选）</span>
        </li>
        <li class="flex items-start gap-2">
          <span
            class="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-elevated text-xs font-medium text-muted"
            >2</span
          >
          <span>打开 BOSS 岗位列表页，等待岗位加载</span>
        </li>
        <li class="flex items-start gap-2">
          <span
            class="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-elevated text-xs font-medium text-muted"
            >3</span
          >
          <span>回到统计页点击「开始投递」</span>
        </li>
      </ol>
    </div>
    <template v-else>
      <JobTable
        v-if="appearanceConf.jobView === 'table'"
        :jobs="jobList"
        v-model:following="following"
      >
        <template #following><FollowingControl /></template>
        <template #filter><FilterControl /></template>
      </JobTable>
      <template v-else>
        <div class="card-grid">
          <JobCard v-for="job in jobList" :key="job.key" :job="job" hover />
        </div>
        <p v-if="jobList.length === 0" class="px-4 pb-4 text-sm text-muted">
          当前筛选条件下没有岗位，请调整右上角的过滤条件。
        </p>
      </template>
      <DefineFollowing>
        <UButton
          size="md"
          :color="following ? 'primary' : 'neutral'"
          variant="outline"
          @click="following = !following"
          icon="i-lucide-accessibility"
          title="自动跟随"
        />
      </DefineFollowing>
      <DefineFilter>
        <UDropdownMenu :items="filterItems" :content="{ side: 'top' }" :ui="{ content: 'w-48' }">
          <UButton
            size="md"
            color="neutral"
            variant="outline"
            icon="lucide:list-filter"
            title="过滤"
          />
          <template #content-top>
            <div class="p-2 flex flex-wrap gap-1">
              <UButton
                size="sm"
                color="neutral"
                variant="outline"
                @click="filterSelectAll"
                label="全选"
              />
              <UButton
                size="sm"
                color="neutral"
                variant="outline"
                @click="filterToggle"
                label="反选"
              />
            </div>
          </template>
        </UDropdownMenu>
      </DefineFilter>
      <div v-if="appearanceConf.jobView !== 'table'" class="flex gap-2 absolute bottom-6 left-2">
        <FollowingControl />
        <FilterControl />
      </div>

      <div v-show="appearanceConf.jobView !== 'table'" class="card-grid-overlay" />
    </template>
  </div>
</template>

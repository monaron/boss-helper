<script lang="ts" setup>
import { useConf } from '@/composables/conf'

const conf = useConf()

function addCity() {
  conf.formData.cityList.push({ name: '', code: '' })
}

function removeCity(index: number) {
  conf.formData.cityList.splice(index, 1)
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <span
      class="text-sm"
      data-help="按列表顺序轮换城市; 城市编码为BOSS城市代码, 即岗位列表URL中的 city 参数"
    >
      城市列表(按顺序轮换)
    </span>
    <div
      v-for="(city, index) in conf.formData.cityList"
      :key="index"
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
        @click="removeCity(index)"
      />
    </div>
    <UButton
      label="添加城市"
      color="neutral"
      variant="outline"
      size="xs"
      class="self-start"
      @click="addCity"
    />
  </div>
</template>

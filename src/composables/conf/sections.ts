import { computed } from 'vue'

import type { AlertItem, ConfigAccordionItem } from '@/composables/useHelper/type'

import { useConf } from './index'

export function useConfigSections() {
  const conf = useConf()
  return computed<[AlertItem[], (ConfigAccordionItem | false)[]]>(() => {
    return [
      [
        {
          type: 'alert',
          id: 'config-alert-1',
          showIcon: true,
          title: '悬浮或聚焦配置项即可查看帮助',
          color: 'success',
          description:
            '配置说明自动显示在右侧帮助栏，小屏幕显示在顶部。获取岗位滚动至约 150 条会自动停止，刷新页面或修改求职期望后可重新获取。',
        },
      ],
      [
        {
          label: '筛选配置',
          value: 'filter',
          items: [
            {
              type: 'alert',
              id: 'filter-config-alert-enable',
              title: '勾选复选框后该项才会生效，修改后请记得保存',
              description: '排除和包含可点击切换，混合模式适用性过低难以配置不会考虑开发',
              color: 'success',
              showIcon: true,
            },
            {
              type: 'div',
              class: 'grid grid-cols-2 gap-2 mt-2 w-full',
              items: [
                {
                  type: 'select',
                  key: 'company',
                  label: '公司名',
                  help: '不区分大小写,自动移除空格. 公司名排除或包含在集合中，可用于只投或不投某个公司/子公司',
                },
                {
                  type: 'select',
                  key: 'jobTitle',
                  label: '岗位名',
                  help: '不区分大小写,自动移除空格. 岗位名排除或包含在集合中，可用于只投或不投某个岗位名',
                },
                {
                  type: 'select',
                  key: 'jobContent',
                  label: '工作内容',
                  help: "不区分大小写,自动移除空格. 会自动检测上文(不是,不,无需),下文(系统,工具),例子：[外包,上门,销售,驾照], 排除: '外包岗位', 不排除: '不是外包'|'销售系统'",
                },
                {
                  type: 'select',
                  key: 'hrPosition',
                  label: 'Hr职位',
                  help: '不区分大小写,自动移除空格. Hr职位一定包含/排除在集合中，精确匹配, 不在内置中可手动输入,能实现只向经理等进行投递，毕竟人事干的不一定是人事',
                },
                conf.configLevel.intermediate && {
                  type: 'select',
                  key: 'jobAddress',
                  label: '工作地址',
                  help: '不区分大小写,自动移除空格. 包含模式须命中任意关键词,排除模式命中任意关键词则跳过; 地址为空按未命中处理',
                },
                {
                  type: 'div',
                },
              ],
            },
            {
              type: 'div',
              class: 'flex gap-2 mt-3',
              items: [
                conf.configLevel.intermediate && {
                  type: 'salaryRange',
                  key: 'salaryRange',
                },
                conf.configLevel.intermediate && {
                  type: 'companySizeRange',
                  key: 'companySizeRange',
                },
              ],
            },
            {
              type: 'div',
              class: 'col-span-full flex flex-wrap gap-2 mt-3',
              items: [
                conf.configLevel.intermediate && {
                  type: 'checkbox',
                  key: 'activityFilter',
                  label: '活跃度过滤',
                  help: '只投今日活跃: 打开后仅保留刚刚活跃/今日活跃的招聘者岗位, 本周活跃/本月活跃及无活跃信息都会跳过, 以免浪费每天的机会。',
                },
                {
                  type: 'checkbox',
                  key: 'goldHunterFilter',
                  label: '猎头过滤',
                  help: 'Boss中有一些猎头发布的工作，但是一般而言这种工作不太行，点击可以过滤猎头发布的职位',
                },
                {
                  type: 'checkbox',
                  key: 'friendStatus',
                  label: '好友过滤(已聊)',
                  help: '判断和hr是否建立过聊天，理论上能过滤的同hr，但是不同岗位的工作',
                },
                conf.configLevel.advanced && {
                  type: 'checkbox',
                  key: 'bossGoldMedalHr',
                  label: '过滤金牌面试官',
                  help: '通过头像框来判断是否是金牌面试官, 据小红书经验 金牌面试官多数是刷kpi,并不靠谱',
                },
                {
                  type: 'checkbox-expire',
                  key: 'useCache',
                  label: '岗位结果缓存',
                  help: '启用缓存后，按岗位缓存过滤未通过和投递成功的结果，避免重复处理同一岗位。默认关闭，启用后默认缓存7天；点击时钟可选择不限、7天、30天等过期时间。修改筛选条件后，如需重新处理岗位，可禁用缓存。',
                },
                conf.configLevel.intermediate && {
                  type: 'checkbox-expire',
                  key: 'sameCompanyFilter',
                  label: '相同公司过滤',
                  help: '投递过的公司id存储到浏览器本地，避免多次向同公司投递，即使岗位不同hr不同',
                },
                conf.configLevel.intermediate && {
                  type: 'checkbox-expire',
                  key: 'sameHrFilter',
                  label: '相同Hr过滤',
                  help: '投递过的hr存储到浏览器本地，避免多次向同hr投递。',
                },
              ],
            },
          ],
        },
        conf.configLevel.intermediate && {
          label: '招呼语配置',
          value: 'greetings',
          items: [
            {
              type: 'alert',
              id: 'config-alert-2',
              showIcon: true,
              color: 'success',
              description: '使用自定义招呼语前 推荐禁用boss直聘自带招呼语',
              actions: [
                {
                  label: '前往',
                  color: 'neutral',
                  variant: 'subtle',
                  onClick: () => {
                    window.open(
                      'https://www.zhipin.com/web/geek/notify-set?type=greetSet',
                      '_blank',
                    )
                  },
                },
              ],
            },
            { type: 'customGreeting', key: 'customGreeting' },
          ],
        },

        conf.configLevel.advanced && {
          label: '地址配置',
          value: 'address',
          items: [{ type: 'address', key: 'address' }],
        },
        conf.configLevel.intermediate && {
          label: '延迟配置',
          value: 'delay',
          items: [
            {
              type: 'div',
              class: 'grid grid-cols-2 gap-3',
              items: [
                {
                  type: 'inputNumber',
                  key: 'delayDeliveryStarts',
                  fieldProps: {
                    label: '投递开始',
                    'data-help': '点击投递按钮会等待一段时间,默认值10s',
                  },
                  inputNumberProps: {
                    min: 1,
                    max: 99999,
                  },
                },
                {
                  type: 'inputNumber',
                  key: 'delayDeliveryInterval',
                  fieldProps: {
                    label: '投递间隔',
                    'data-help': '每个投递的间隔,太快易风控,默认值2s',
                  },
                  inputNumberProps: {
                    min: 1,
                    max: 99999,
                  },
                },
                {
                  type: 'inputNumber',
                  key: 'delayDeliveryPageNext',
                  fieldProps: {
                    label: '投递翻页',
                    'data-help': '投递完下一页之后等待的间隔,太快易风控,默认值60s',
                  },
                  inputNumberProps: {
                    min: 1,
                    max: 99999,
                  },
                },
              ],
            },
            {
              type: 'div',
              class: 'grid grid-cols-2 gap-3 mt-3',
              items: [
                {
                  type: 'switch',
                  key: 'delayJitter',
                  label: '随机延迟/长休息',
                  help: '开启后投递开始/间隔/翻页的等待会在倍率区间内随机, 并每投递 N 次插入一次长休息; 关闭则完全保持上面的固定间隔',
                },
                {
                  type: 'inputNumber',
                  key: 'delayJitterMin',
                  fieldProps: {
                    label: '抖动下限(倍)',
                    'data-help':
                      '实际等待 = 间隔 × 随机倍率, 0.6 表示最短为原间隔的 60%; 关闭随机延迟时无效',
                  },
                  inputNumberProps: {
                    min: 0.1,
                    max: 10,
                    step: 0.1,
                    precision: 1,
                  },
                },
                {
                  type: 'inputNumber',
                  key: 'delayJitterMax',
                  fieldProps: {
                    label: '抖动上限(倍)',
                    'data-help':
                      '实际等待 = 间隔 × 随机倍率, 1.8 表示最长为原间隔的 180%; 关闭随机延迟时无效',
                  },
                  inputNumberProps: {
                    min: 0.1,
                    max: 10,
                    step: 0.1,
                    precision: 1,
                  },
                },
                {
                  type: 'inputNumber',
                  key: 'delayBreakEvery',
                  fieldProps: {
                    label: '长休息间隔(次)',
                    'data-help':
                      '每成功投递多少个岗位插入一次长休息, 默认 8 次; 关闭随机延迟时无效',
                  },
                  inputNumberProps: {
                    min: 1,
                    max: 200,
                  },
                },
                {
                  type: 'inputNumber',
                  key: 'delayBreakMinS',
                  fieldProps: {
                    label: '长休息最短(s)',
                    'data-help': '长休息随机区间的下限, 默认 120s; 关闭随机延迟时无效',
                  },
                  inputNumberProps: {
                    min: 1,
                    max: 99999,
                  },
                },
                {
                  type: 'inputNumber',
                  key: 'delayBreakMaxS',
                  fieldProps: {
                    label: '长休息最长(s)',
                    'data-help': '长休息随机区间的上限, 默认 300s; 关闭随机延迟时无效',
                  },
                  inputNumberProps: {
                    min: 1,
                    max: 99999,
                  },
                },
              ],
            },
          ],
        },

        conf.configLevel.intermediate && {
          label: '城市轮换',
          value: 'city',
          items: [
            {
              type: 'div',
              class: 'flex flex-col gap-3',
              items: [
                {
                  type: 'switch',
                  key: 'cityRotation',
                  label: '连续AI拒绝后轮换城市',
                  help: '仅在启用AI筛选时生效: 连续 N 个岗位被AI筛选拒绝后，保留 query/jobType/degree 等其余搜索条件，只替换 city 跳到当前匹配的岗位池中的下一个城市；池按 URL 的 query 参数关键词匹配，关键词全空的池为默认池；投递成功会重置计数，达到每日上限或池内城市用尽后停止',
                },
                {
                  type: 'inputNumber',
                  key: 'cityRejectThreshold',
                  fieldProps: {
                    label: '连续拒绝阈值(个)',
                    'data-help': '连续多少个岗位被AI筛选拒绝后切换城市, 默认 8 个',
                  },
                  inputNumberProps: {
                    min: 1,
                    max: 200,
                  },
                },
                {
                  type: 'cityPools',
                  key: 'cityPools',
                },
              ],
            },
          ],
        },

        {
          label: '定时开始',
          value: 'schedule',
          items: [{ type: 'scheduledStart' }],
        },
        {
          label: '自动复活',
          value: 'revive',
          items: [
            {
              type: 'div',
              class: 'grid grid-cols-2 gap-3',
              items: [
                {
                  type: 'switch',
                  key: 'autoRevive',
                  label: '自动复活',
                  help: '岗位池耗尽(没有新岗位可翻页)且今日投递数尚未达到投递数量时, 等待复活间隔后刷新岗位列表页并自动重新开始投递; 达到今日投递数量、BOSS每日150次上限或手动开始/暂停后不会再复活',
                },
                {
                  type: 'inputNumber',
                  key: 'autoReviveInterval',
                  fieldProps: {
                    label: '复活间隔(分钟)',
                    'data-help':
                      '岗位池耗尽后至少等待多少分钟再重新开始投递, 默认 20 分钟, 最少 1 分钟',
                  },
                  inputNumberProps: {
                    min: 1,
                    max: 1440,
                  },
                },
              ],
            },
          ],
        },
      ],
    ]
  })
}

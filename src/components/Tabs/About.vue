<script lang="ts" setup></script>

<template>
  <div class="flex flex-col gap-4">
    <Alert
      title="扩展完全免费且开源"
      description="要是付费购买请申请退款并举报, 谢谢~"
      color="primary"
    />
    <div class="flex flex-row gap-4">
      <div class="flex-1 flex flex-col gap-3">
        <section class="flex flex-col gap-1.5">
          <h3 class="text-sm font-semibold">关于</h3>
          <div class="hp-about text-sm" data-help="谢谢你的关心">
            <div data-help="愿为理想执着行，前路漫漫自铸金。">
              作者:&#12288;
              <ULink to="https://github.com/Ocyss" target="_blank">Ocyss_04</ULink>
            </div>
            <div data-help="感谢每一个人的付出">
              感谢贡献(无顺序之分):&#12288;
              <ULink to="https://github.com/yangfeng20" target="_blank">yangfeng20</ULink>
              <ULink to="https://github.com/engvuchen" target="_blank">engvuchen</ULink>
              <ULink to="https://github.com/PluviaCon" target="_blank">PluviaCon</ULink>
              <ULink to="https://github.com/a2urey" target="_blank">a2urey</ULink>
              <ULink to="https://github.com/Lqqqqqq123123" target="_blank">Lqqqqqq123123</ULink>
              <ULink to="https://github.com/FaintFlower" target="_blank">FaintFlower</ULink>
            </div>
          </div>
          <div class="text-sm" data-help="记得来个Star或者好评吧">
            该脚本分为浏览器扩展和油猴脚本，两版本皆已开源
            <br />
            Github地址:
            <ULink to="https://github.com/ocyss/boss-helper" target="_blank">
              https://github.com/ocyss/boss-helper
            </ULink>
            <br />
            greasyfork地址(暂停维护不推荐使用):
            <ULink to="https://greasyfork.org/zh-CN/scripts/491340" target="_blank">
              https://greasyfork.org/zh-CN/scripts/491340
            </ULink>
          </div>
        </section>
        <section class="flex flex-col gap-1.5">
          <h3 class="text-sm font-semibold">支持与反馈</h3>
          <div class="flex flex-wrap gap-3 text-sm">
            <ULink to="https://t.me/ocyss_boss_helper" target="_blank">TG交流群</ULink>

            <ULink
              to="https://gai06vrtbc0.feishu.cn/share/base/form/shrcnmEq2fxH9hM44hqEnoeaj8g"
              target="_blank"
            >
              飞书反馈问卷(匿名)
            </ULink>

            <ULink
              to="https://gai06vrtbc0.feishu.cn/share/base/view/shrcnrg8D0cbLQc89d7Jj7AZgMc"
              target="_blank"
            >
              飞书问卷结果
            </ULink>
          </div>
        </section>
      </div>
      <UPopover mode="hover" style="z-index: 10000" :content="{ side: 'left' }">
        <img
          data-help="感谢支持, 愿每一份投递都有回音"
          class="size-56 rounded-lg object-cover"
          src="https://qiu-config.oss-cn-beijing.aliyuncs.com/reward.png"
        />
        <template #content>
          <img
            class="size-[50svh] object-cover"
            src="https://qiu-config.oss-cn-beijing.aliyuncs.com/reward.png"
          />
        </template>
      </UPopover>
    </div>
  </div>
</template>

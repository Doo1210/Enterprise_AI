<script setup lang="ts">
import type { Platform } from '@/navigation'
import PlatformMark from '@/business/components/PlatformMark.vue'

defineProps<{ platform: Platform; logo: string; compact?: boolean }>()
const badges = { portal: '', studio: '开发', admin: '管理' } as const
</script>

<template>
  <span class="platform-logo" :class="{ folded: compact }" aria-hidden="true">
    <span class="logo-frame">
      <PlatformMark :logo="logo" :square="compact" />
      <span v-if="badges[platform]" class="platform-badge" :class="platform">{{ compact ? badges[platform].slice(0, 1) : badges[platform] }}</span>
    </span>
  </span>
</template>

<style scoped>
.platform-logo { display: block; width: 100%; container-type: inline-size; }
/* 图片框居中，标签相对图片定位，预览按同一比例缩放。 */
.logo-frame {
  --unit: min(100cqi / 175, 1px);
  position: relative; display: block; margin-inline: auto; width: calc(144 * var(--unit));
  margin-block: calc(18 * var(--unit));
}
.platform-badge {
  position: absolute; right: 0; bottom: 0; pointer-events: none;
  display: grid; place-items: center; white-space: nowrap;
  width: calc(28 * var(--unit)); height: calc(14 * var(--unit)); border-radius: calc(4 * var(--unit));
  font: 600 calc(10 * var(--unit))/1 'PingFang SC', 'Microsoft YaHei', sans-serif;
}
.studio { color: #6237b5; background: #f0eaff; }
.admin { color: #076b62; background: #dcf5ef; }
.folded .logo-frame { --unit: min(100cqi / 44, 1px); width: calc(32 * var(--unit)); margin-block: calc(20 * var(--unit)); }
.folded .platform-badge { width: calc(14 * var(--unit)); }
</style>

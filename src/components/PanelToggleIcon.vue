<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  side?: 'left' | 'right' | 'top' | 'bottom'
  expanded: boolean
  size?: number
}>(), { side: 'left', size: 16 })

const divider = computed(() => {
  if (props.side === 'left' || props.side === 'right') {
    const x = props.side === 'left' ? 5.75 : 10.25
    return props.expanded ? `M${x} 3V13` : `M${x} 6V10`
  }
  const y = props.side === 'top' ? 6.25 : 9.75
  return props.expanded ? `M2 ${y}H14` : `M5.5 ${y}H10.5`
})
</script>

<template>
  <svg class="panel-toggle-icon" :data-side="side" :width="size" :height="size" viewBox="0 0 16 16"
    fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">
    <rect x="2" y="3" width="12" height="10" rx="2.2" stroke-width="1.15" />
    <path :d="divider" stroke-width="1.15" />
  </svg>
</template>

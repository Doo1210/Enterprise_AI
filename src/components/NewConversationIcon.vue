<script setup lang="ts">
withDefaults(defineProps<{ size?: number }>(), { size: 16 })
</script>

<template>
  <svg class="new-conversation-icon" :width="size" :height="size" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true">
    <path stroke-width="1" vector-effect="non-scaling-stroke" d="M2.37 11.25A6.5 6.5 0 1 1 5.65 14.06C4.55 13.6 4 12.6 2.04 14.33M8 5v6M5 8h6" />
  </svg>
</template>

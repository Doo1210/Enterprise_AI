<script setup lang="ts">
import { computed, ref } from 'vue'
import { workbenchPreview } from '../smart/source'
import type { Experience } from './experience'
import PublicChat from './PublicChat.vue'
import BomPreviewView from '@/business/views/BomPreviewView.vue'
import { newBomSession } from '@/business/stores/bomPreview'
const props=defineProps<{view:Experience}>()
const bom=ref(newBomSession())
const preview=computed(()=>workbenchPreview('<template>'+(props.view.template||'')+'</template>',props.view.css))
</script>
<template>
  <PublicChat v-if="view.kind==='agents'" :view="view"/>
  <BomPreviewView v-else-if="view.sample==='bom'" :runtime="bom" embedded/>
  <iframe v-else title="工作台页面预览" sandbox="" :srcdoc="preview"/>
</template>
<style scoped>iframe{width:100%;min-height:320px;flex:1;border:0}</style>

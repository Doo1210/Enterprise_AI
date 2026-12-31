<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Link2Off } from 'lucide-vue-next'
import { themeVars } from '@/business/themeColors'
import '@/business/styles.css'
import WorkbenchFrame from '@/portal/WorkbenchFrame.vue'
import EnterprisePreview from './EnterprisePreview.vue'
import { readExperience, type Experience } from './experience'
import PublicChat from './PublicChat.vue'

const route=useRoute()
const view=ref<Experience>()
const loading=ref(true)
const open=ref(window.innerWidth>=1080)
onMounted(async()=>{
  try{view.value=await readExperience(String(route.query.id),String(route.query.view||''))}
  catch{view.value=undefined}
  finally{loading.value=false}
})
</script>
<template>
  <main class="business-root experience" :style="themeVars('blue')">
    <section v-if="loading" class="empty">正在打开应用…</section>
    <section v-else-if="!view" class="empty"><Link2Off :size="30"/>体验链接已停用或失效</section>
    <section v-else aria-label="应用体验" class="shell-main">
      <PublicChat v-if="view.kind==='agents'" :view="view"/>
      <WorkbenchFrame v-else v-model:open="open" :title="view.name">
        <div class="business">
          <EnterprisePreview :view="view"/>
        </div>
        <template #agent><PublicChat :view="view"/></template>
      </WorkbenchFrame>
    </section>
  </main>
</template>
<style scoped>
.experience { width:100%; height:100dvh; container-type:inline-size; background:white }
.empty { height:100%; display:grid; place-content:center; justify-items:center; gap:14px; color:var(--muted) }
.shell-main { width:100%; height:100%; min-height:0; display:flex; flex-direction:column }
.business { display:flex; flex-direction:column; min-height:0 }
.business :deep(.bom) { min-height:0; flex:1 }
.business :deep(iframe) {min-height:0}
</style>

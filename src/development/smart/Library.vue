<script setup lang="ts">
import DetailBreadcrumbs from '@/business/components/DetailBreadcrumbs.vue'
import { computed, defineAsyncComponent } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { themeVars } from '@/business/themeColors'
import '@/business/styles.css'
import ApplicationList from './ApplicationList.vue'
import AgentConfiguration from './AgentConfiguration.vue'
import { kinds, type Kind, type Resource } from './objects'
import { useBuilder } from './store'
import { useShell } from '@/store'
import { studioAppTypes as appTypes } from '@/navigation'
import ObjectEditor from './ObjectEditor.vue'
import './shared.css'
const DevelopmentView=defineAsyncComponent(()=>import('../views/DevelopmentView.vue'))
const b=useBuilder()
const shell=useShell()
const route=useRoute()
const router=useRouter()
const isApp=(kind:Kind)=>appTypes.some(type=>type===kind)
const kind=computed(()=>appTypes.find(type=>type===route.query.type))
const items=computed(()=>b.w.objects.filter(o=>kind.value ? o.kind===kind.value : isApp(o.kind)))
const selected=computed(()=>items.value.find(o=>o.id===route.query.object))
const workbench=computed(()=>selected.value?.kind==='apps'?selected.value:undefined)
const listLocation=computed(()=>({path:route.path,query:{type:kind.value,q:route.query.q}}))
function open(id:string) {
  const o=b.find(id)
  if(!o) return
  const type=!kind.value ? undefined : o.kind
  router.push(isApp(o.kind) ? {path:'/applications',query:{type,object:id,q:route.query.q}} : {path:'/'+o.kind,query:{object:id}})
}
function start(o:Resource) { b.start(o); router.push('/smart') }
function create(type:Kind) {
  const names=new Set(b.w.objects.filter(o=>o.kind===type).map(o=>o.config.name))
  const prefix='新'+kinds[type].title+' '
  let index=names.size+1
  while(names.has(prefix+index))index++
  const o=b.create(type,prefix+index,false)
  open(o.id)
}
</script>
<template>
  <DevelopmentView v-if="workbench && b.directory.edit" :key="[b.directory.me,workbench.id].join('/')"
    :workbench="workbench" :home="listLocation" @open-object="open" @smart="start(workbench)"/>
  <div v-else-if="!workbench" class="business-root applications" :style="themeVars(shell.logos.theme)">
    <AgentConfiguration v-if="selected" :key="selected.id" :item="selected" :home="listLocation" @smart="start(selected)"/>
    <ApplicationList v-else :items="items" :kind="kind" @create="create" @smart="start"/>
  </div>
  <section v-else class="builder-ui library">
    <header class="row">
      <DetailBreadcrumbs :parent="{label:'应用开发',to:listLocation}" :title="workbench.config.name" heading="h1"/>
    </header>
    <ObjectEditor :item="workbench" :key="workbench.id" standalone @open="open"/>
  </section>
</template>
<style scoped>
.applications { height:100%; overflow:auto }
.library { width:min(100%,1040px); margin:0 auto; padding:0 clamp(12px,3vw,42px); container-type:inline-size }
header { padding:24px 0; flex:none; border-bottom:1px solid var(--line) }
.detail-breadcrumbs { --page-title-size:20px; font-weight:650 }
</style>

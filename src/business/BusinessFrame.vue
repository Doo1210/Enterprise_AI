<script setup lang="ts">
import { computed,defineAsyncComponent,nextTick,onBeforeUnmount,ref,watch,watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowLeft,History } from 'lucide-vue-next'
import { ElDrawer } from 'element-plus'
import { useShell } from '@/store'
import { useAssetAccessStore } from './stores/assetAccess'
import { usePlatformStore } from './stores/platform'
import { useOrganizationAdminStore } from './stores/organizationAdmin'
import { resourceModules } from './resourceGovernance'
import { themeVars } from './themeColors'
import { sectionFor, sections, type Destination } from './sections'

const ConversationHub = defineAsyncComponent(() => import('@/portal/ConversationHub.vue'))
const HistoryList=defineAsyncComponent(()=>import('./components/ConversationHistory.vue'))
const route=useRoute()

const shell=useShell()
const platform=usePlatformStore()
const access=useAssetAccessStore()
const organization=useOrganizationAdminStore()
const history=ref(false)
const content=ref<HTMLElement>()
const active=ref<HTMLElement>()
const section=computed(()=>sectionFor(route,shell.platform))
const isAdmin=computed(()=>String(route.name).startsWith('admin-'))
const tabs=computed<Destination[]>(()=>{
  if(shell.platform==='admin' && (isAdmin.value || route.query.from==='admin'))return []
  if(section.value==='resources'){
    const directories=organization.accessibleDirectories
      .filter(item=>item.id!=='knowledge')
      .map<Destination>(item=>[item.name,item.path])
    return [...sections.resources,...directories]
  }
  if(section.value==='catalog'){
    const extensions=access.libraryMenu.flatMap<Destination>(item=>
      item.type==='能力扩展' && ['ontology','workflow'].includes(item.id)
        ? [[item.label,'/work/resources/knowledge/'+item.id]]:[])
    return [...sections.catalog,...extensions]
  }
  return sections[section.value] || []
})
const parent=computed(()=>{
  const id=section.value
  if(id==='conversation')return shell.platform==='studio'?'/applications':'/work/chat'
  if(id==='employees')return shell.platform==='admin' ? '' : '/apps?type=智能体'
  if(id==='workspace')return ''
  if(id==='catalog')return shell.platform==='studio'?'/smart':'/resources'
  if(id==='assistants')return shell.platform==='studio'?'/agents':'/apps?type=智能体'
  if(id==='build')return '/smart'
  return ''
})
const key=computed(()=>[platform.currentUser.id, section.value==='workbenches'||section.value==='studio'?route.path:'', Object.hasOwn(resourceModules,String(route.name))?route.name:'',route.params.projectId].join('/'))
const current=computed(()=>{
  const canonical=route.matched[0]?.aliasOf?.path.split('/:')[0]||route.path
  if(route.path==='/library')return '/work/resources?type=技能'
  if(canonical==='/work/resources')return canonical+'?type='+(route.query.type||'模型')
  return tabs.value.filter(([,path])=>canonical===path||canonical.startsWith(path+'/')).sort((a,b)=>b[1].length-a[1].length)[0]?.[1]
})
const isChat=computed(()=>section.value==='conversation')
const inHub = computed(() => shell.platform === 'portal' && isChat.value)
watch(()=>route.path,async()=>{
  history.value=false
  await nextTick()
  content.value?.scrollTo(0,0)
},{immediate:true})
watch(current,async()=>{
  await nextTick()
  active.value?.querySelector('.chosen')?.scrollIntoView({block:'nearest',inline:'nearest'})
},{immediate:true})
const theme=computed(()=>themeVars(organization.appearance.theme))
// Element Plus mounts dialogs and popovers outside the content root.
const popupTheme=document.createElement('style')
document.head.append(popupTheme)
watchEffect(()=>{
  const variables=Object.entries(theme.value).map(([key,value])=>key+':'+value).join(';')
  popupTheme.textContent='body.business-active > :not(#app){'+variables+'}'
})
document.body.classList.add('business-active')
onBeforeUnmount(()=>{popupTheme.remove();document.body.classList.remove('business-active')})
</script>
<template>
  <div class="business-root" :class="{'admin-mode':isAdmin}" :style="theme">
    <ConversationHub v-if="inHub">
      <div class="shell-main">
        <RouterView v-slot="{Component}"><component :is="Component" :key="key"/></RouterView>
      </div>
    </ConversationHub>
    <nav ref="active" v-if="!inHub && (parent||tabs.length>1)" class="module-links" aria-label="页面功能">
      <RouterLink v-if="parent" class="return" :to="parent"><ArrowLeft :size="15"/>返回{{ shell.links.find(l=>l.path===parent.split('?')[0])?.title }}</RouterLink>
      <RouterLink v-for="[label,url] in tabs" :key="url" :to="url" :class="{chosen:current===url}">{{ label }}</RouterLink>
      <button v-if="isChat" @click="history=true"><History :size="15"/>会话记录</button>
      <small v-if="platform.currentUser.id!=='lin'">{{platform.currentUser.name}} · 开发演示</small>
    </nav>
    <div v-if="!inHub" ref="content" class="shell-main">
      <RouterView v-slot="{Component}"><component :is="Component" :key="key"/></RouterView>
    </div>
    <ElDrawer v-model="history" title="会话记录" direction="rtl" size="min(400px,94vw)" append-to-body destroy-on-close>
      <HistoryList :compact="false" @navigate="history=false"/>
    </ElDrawer>
  </div>
</template>
<style scoped>
.business-root { height:100%; min-width:0; display:flex; flex-direction:column; --shell-header-height:calc(var(--bar) + 46px); --shell-body-height:calc(100dvh - var(--shell-header-height)) }
.business-root:not(:has(.module-links)){--shell-header-height:var(--bar)}
.business-root .shell-main { min-height:0; min-width:0; flex:1; isolation:isolate }
.module-links { display:flex; align-items:center; flex:none; gap:6px; padding:0 20px; height:46px; overflow-x:auto; border-bottom:1px solid var(--line); background:#fbfcff; white-space:nowrap }
.module-links a, .module-links button { display:inline-flex; align-items:center; gap:6px; height:30px; padding:0 11px; border-radius:7px; font-size:13px; color:#576477 }
.module-links a.chosen, .module-links :is(a,button):hover { background:var(--soft); color:var(--accent) }
.module-links small { margin-left:auto }
.module-links .return { position:sticky; left:0; z-index:1; background:#fbfcff; padding-left:3px; margin-right:8px; box-shadow:0 0 0 5px #fbfcff }
.module-links:has(.return) a.chosen { scroll-margin-inline-start:135px }
@media(max-width:700px){.module-links{padding-inline:10px}}
</style>

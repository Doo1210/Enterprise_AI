<script setup lang="ts">
import { ref, computed, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { ElDialog,ElMessage,ElSelect,ElOption } from 'element-plus'
import { ChevronDown,Folder,Users,UserRound,UsersRound,Plus,Settings2,Search,ArrowRight } from 'lucide-vue-next'
import SpaceMenu from './SpaceMenu.vue'
import { useSpaces } from './store'
import { useShell } from '@/store'
import './spaces.css'

defineProps<{compact:boolean}>()
const d=useSpaces()
const router=useRouter()
const shell=useShell()
const dialog=ref('')
const name=ref('')
const description=ref('')
const admins=ref<string[]>([])
const error=ref('')
const filter=ref('')
const spaces=computed(()=>d.mine.filter(s=>s.name.toLowerCase().includes(filter.value.trim().toLowerCase())))
const trigger=ref<HTMLButtonElement>()
const menu=ref<HTMLElement>()
const open=ref(false)
function position(){
  if(!trigger.value || !menu.value)return
  const box=trigger.value.getBoundingClientRect()
  const top=box.bottom+6
  Object.assign(menu.value.style,{
    top:top+'px', left:box.left+'px', maxHeight:Math.max(0,window.innerHeight-top-8)+'px',
  })
}
function beforeToggle(event:Event){
  open.value=(event as ToggleEvent).newState==='open'
  if(open.value){
    position()
    window.addEventListener('resize',position)
  }else window.removeEventListener('resize',position)
}
onBeforeUnmount(()=>window.removeEventListener('resize',position))
function close(){
  if(!menu.value?.matches(':popover-open'))return false
  menu.value.hidePopover()
  return true
}
defineExpose({close})
async function choose(id:string){
  close()
  shell.mobileOpen=false
  if(id==='create'||id==='manage'){
    name.value=description.value=filter.value=error.value=''
    admins.value=[]
    dialog.value=id
    return
  }
  if(id===d.current.id)return
  const {path,query,params,name:routeName}=router.currentRoute.value
  if(params.projectId) await router.replace(routeName==='development-two'?'/evaluation':'/applications')
  d.select(id)
  if(!params.projectId && (query.object || (query.app&&!d.current.demo))) router.replace({path,query:{type:query.type}})
}
function settings(id:string){
  d.select(id)
  dialog.value=''
  router.push('/space/settings')
}
function create(){
  error.value=d.create(name.value,description.value)
  if(error.value)return
  d.add(admins.value,'空间管理员')
  settings(d.current.id)
  ElMessage.success('已创建并进入「'+d.current.name+'」')
}
</script>
<template>
  <button ref="trigger" type="button" class="space-btn" :class="{ 'space-folder': !compact }" :title="d.current.name"
    popovertarget="space-menu" aria-haspopup="dialog" :aria-expanded="open"
    aria-label="切换开发空间" :aria-description="d.current.name + '，' + d.current.members.length + ' 位成员'">
    <component v-if="compact" :is="d.current.personal?UserRound:UsersRound" :size="18"/>
    <template v-else>
      <span class="space-meta">
        <span class="space-tab"><Folder :size="13"/>开发空间</span>
        <span><Users :size="13"/>{{ d.current.members.length }} 位成员</span>
      </span>
      <span class="space-title">
        <span class="space-name">{{ d.current.name }}</span>
        <ChevronDown :size="14"/>
      </span>
    </template>
  </button>
  <div ref="menu" id="space-menu" popover="auto" role="dialog" aria-label="切换开发空间" @beforetoggle="beforeToggle">
    <SpaceMenu v-if="open" @choose="choose"/>
  </div>
  <ElDialog :model-value="!!dialog" @close="dialog=''" align-center append-to-body destroy-on-close class="spaces-dialog" :width="dialog==='manage'?'min(610px,94vw)':'min(475px,94vw)'" :title="dialog==='manage'?'管理开发空间':'新建开发空间'">
    <div v-if="dialog==='manage'" class="space-ui">
      <div class="sp-flex"><label class="sp-search"><Search :size="15"/><input v-model="filter" placeholder="搜索开发空间"/></label>
        <button v-if="d.developerCreation" class="sp-button primary" @click="choose('create')"><Plus :size="15"/>新建开发空间</button></div>
      <div class="sp-list">
        <button v-for="s in spaces" :key="s.id" class="sp-item" @click="settings(s.id)">
          <span class="sp-mark"><component :is="s.personal?UserRound:UsersRound" :size="18"/></span>
          <span class="sp-grow"><strong>{{ s.name }}</strong><small>{{ s.members.length }} 位成员 · {{ s.members.find(m=>m.id===d.me)?.role }}</small></span>
          <span v-if="s.id===d.current.id" class="sp-tag">当前空间</span><ArrowRight :size="15"/>
        </button>
        <p v-if="!spaces.length" class="sp-empty">没有匹配的空间</p>
      </div>
    </div>
    <form v-else class="space-ui" @submit.prevent="create">
      <p class="sp-note">创建团队空间后，你将成为空间所有者，可在「成员与权限」中邀请协作者。</p>
      <label class="sp-field">空间名称<input v-model="name" maxlength="32" placeholder="例如，采购业务团队" @input="error=''"/></label>
      <label class="sp-field">空间简介<textarea v-model="description" maxlength="200" rows="3" placeholder="说明团队负责的应用和资源（选填）"/></label>
      <div class="sp-field">空间管理者 · {{d.nameOf(d.me)}}（所有者）
        <ElSelect v-model="admins" multiple filterable aria-label="空间管理员" placeholder="添加其他管理员（选填）">
          <ElOption v-for="u in d.eligible.filter(u=>u.id!==d.me)" :key="u.id" :value="u.id" :label="u.name+' · '+u.loginName"/>
        </ElSelect>
      </div>
      <p class="sp-error"  v-if="error" role="alert">{{ error }}</p>
      <div class="sp-actions"><button class="sp-button" type="button" @click="dialog=''">取消</button><button type="submit" class="sp-button primary">创建并进入</button></div>
    </form>
  </ElDialog>
</template>

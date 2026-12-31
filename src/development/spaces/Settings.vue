<script setup lang="ts">
import { computed,ref } from 'vue'
import { ElMessage,ElDialog,ElMessageBox,ElButton,ElInput } from 'element-plus'
import { UsersRound,UserRound,Copy,ChevronRight,ArrowRightLeft,Trash2,LogOut } from 'lucide-vue-next'
import { useSpaces,dateLabel } from './store'
import PageHeader from './SpaceHeader.vue'
import type { Space } from './store'
import { useBuilder } from '../smart/store'
import { kinds, type Kind } from '../smart/objects'
import { spaceInventory } from './inventory'

const props=defineProps<{managed?:Space}>()
const b=props.managed?undefined:useBuilder()
const d=useSpaces()
const space=props.managed??d.current
const editable=computed(()=>props.managed?d.canManageTeam(space):d.manage)
const summary=computed(()=>spaceInventory(space))
const inventory=computed(()=>[
  {label:'成员与权限',path:'/space/members',count:space.members.length},
  ...(['agents','apps','skills','tools','knowledge','flows','connectors','plugins'] as Kind[]).map(kind=>({
    label:kinds[kind].title,path:'/'+kind,count:(b?.w.objects??summary.value.items).filter(o=>o.kind===kind).length,
  })),
])
const name=ref(space.name)
const description=ref(space.description)
const error=ref('')
const dirty=computed(()=>name.value.trim()!==space.name||description.value.trim()!==space.description)
const dialog=ref('')
const successor=ref('')
const confirmation=ref('')
const candidates=computed(()=>d.eligible.filter(u=>u.id!==d.me&&space.members.some(m=>m.id===u.id)))
function save(){
  if(!dirty.value||!editable.value)return
  error.value=d.update(name.value,description.value,props.managed)
  if(!error.value){name.value=space.name;description.value=space.description;ElMessage.success('空间设置已保存')}
}
async function copy(){
  try{await navigator.clipboard.writeText(space.id);ElMessage.success('已复制空间 ID')}
  catch{ElMessage.warning('请手动复制空间 ID')}
}
function confirm(){
  if(dialog.value==='转让空间') {
    if(!successor.value)return
    d.change(successor.value,'空间所有者')
    ElMessage.success('已转让空间，你现在是空间管理员')
  } else {
    if(confirmation.value!==space.name)return
    d.destroy(space.id)
    ElMessage.success(d.mine.length?'已删除团队空间，已返回'+d.current.name:'已删除团队空间')
  }
  dialog.value=''
}
async function leave(){
  if(await ElMessageBox.confirm('退出后将失去该空间访问权限，已创建的资源仍归团队所有。','退出空间',{confirmButtonText:'确认退出',cancelButtonText:'取消'}).catch(()=>false))
    d.change(d.me,'移除')
}
</script>
<template>
  <PageHeader :managed="managed" title="空间设置">
    <template v-if="editable" #actions>
      <ElButton v-if="dirty" @click="name=space.name;description=space.description;error=''">取消</ElButton>
      <ElButton type="primary" :disabled="!dirty" @click="save">保存更改</ElButton>
    </template>
  </PageHeader>
  <div class="page-body list-scroll catalog">
    <div class="sp-summary">
      <div>
        <div class="summary">
          <span class="app-icon"><component :is="space.personal?UserRound:UsersRound" :size="20"/></span>
          <div><h2>{{ space.name }}</h2><p>{{ space.personal?'个人空间':'团队空间' }} · {{ managed?'所有者 '+d.creator(space):d.role }}</p></div>
        </div>
        <form v-if="!managed||!space.personal" @submit.prevent="save">
          <label>空间名称<ElInput v-model="name" :readonly="!editable||space.personal" aria-label="空间名称" maxlength="32" @input="error=''"/></label>
          <p v-if="error" class="sp-error" role="alert">{{ error }}</p>
          <label>空间简介<ElInput v-model="description" type="textarea" aria-label="空间简介" :rows="3" maxlength="200" :show-word-limit="editable" :readonly="!editable" placeholder="描述此空间的用途和维护范围"/></label>
        </form>
        <dl class="details">
          <dt>空间 ID</dt><dd><code>{{ space.id }}</code><button class="copy" aria-label="复制空间 ID" title="复制空间 ID" @click="copy"><Copy :size="14"/></button></dd>
          <dt>空间所有者</dt><dd>{{ d.creator(space) }}</dd>
          <dt>创建时间</dt><dd>{{ dateLabel(space.created,true) }}</dd>
          <dt>访问范围</dt><dd>{{ managed&&space.personal?'仅所有者可见。后台仅展示空间信息、数量和汇总用量。':space.personal?'仅本人可见。可从左上角新建团队空间，与其他成员协作。':'空间成员按角色访问应用与资源，智能开发会话仅本人可见。' }}</dd>
        </dl>
      </div>
      <aside><h2>空间概览</h2>
        <RouterLink v-if="!managed&&!space.personal" to="/space/settings?tab=grants">开发授权<strong>{{ space.grants?.length??0 }}</strong><ChevronRight :size="14"/></RouterLink>
        <template v-if="managed&&space.personal">
          <p>应用<strong>{{ summary.apps }}</strong></p><p>资源<strong>{{ summary.resources }}</strong></p>
        </template>
        <RouterLink v-for="item in managed&&space.personal?[]:inventory" :key="item.path" :to="managed?{query:{...$route.query,tab:item.path==='/space/members'?'members':'assets',kind:item.path==='/space/members'?undefined:item.path.slice(1)}}:item.path">
          {{ item.label }}<strong>{{ item.count }}</strong><ChevronRight :size="14"/>
        </RouterLink>
      </aside>
    </div>
  <slot v-if="managed"/>
  <div v-else-if="!space.personal" class="space-ui management">
    <h2>空间管理</h2>
    <template v-if="d.owner">
      <div class="sp-item"><ArrowRightLeft :size="18"/><div class="sp-grow"><strong>转让空间</strong><small>{{ candidates.length?'将所有权转给团队成员，你将保留管理员权限。':'请先在「成员与权限」中添加有开发权限的成员。' }}</small></div>
        <button class="sp-button" :disabled="!candidates.length" @click="successor='';dialog='转让空间'">转让空间</button>
      </div>
      <div class="sp-item"><Trash2 :size="18"/><div class="sp-grow"><strong>删除空间</strong><small>空间中的应用、资源和记录将一并删除，所有成员都将失去访问权限。</small></div>
        <button class="sp-button danger" @click="confirmation='';dialog='删除空间'">删除空间</button>
      </div>
    </template>
    <div v-else class="sp-item"><LogOut :size="18"/><div class="sp-grow"><strong>退出空间</strong><small>已创建的应用和资源仍保留在团队中。</small></div>
      <button class="sp-button danger" @click="leave">退出空间</button></div>
  </div>
  </div>
  <ElDialog :model-value="!!dialog" :title="dialog" width="min(440px,94vw)" class="spaces-dialog" append-to-body align-center @close="dialog=''">
    <div class="space-ui">
      <template v-if="dialog==='转让空间'">
        <p class="sp-note">新所有者可以转让或删除空间。转让后，你将成为空间管理员。</p>
        <label class="sp-field">新所有者<select v-model="successor"><option value="" disabled>选择空间成员</option><option v-for="u in candidates" :key="u.id" :value="u.id">{{ u.name }} · {{ u.department }}</option></select></label>
      </template>
      <template v-else-if="dialog==='删除空间'">
        <p class="sp-error">此操作无法撤销，所有成员将失去空间内的应用、资源及记录。</p>
        <label class="sp-field">输入「{{ space.name }}」确认删除<input v-model="confirmation" aria-label="确认空间名称" autocomplete="off"/></label>
      </template>
      <div class="sp-actions"><button class="sp-button" @click="dialog=''">取消</button>
        <button class="sp-button" :class="dialog==='删除空间'?'danger':'primary'" :disabled="dialog==='删除空间'?confirmation!==space.name:!successor" @click="confirm">{{ dialog==='删除空间'?'确认删除':'确认转让' }}</button></div>
    </div>
  </ElDialog>
</template>
<style scoped src="../smart/catalog.css"></style>
<style scoped src="./management.css"></style>
<style scoped>
.sp-summary { display:grid; grid-template-columns:minmax(0,1fr) clamp(230px,26%,330px); gap:clamp(24px,5cqi,76px); margin-block:8px 28px }
.summary { margin-bottom:24px }
h2 { margin:0; color:var(--text); font-size:16px; font-weight:600; overflow-wrap:anywhere }
.summary p { margin-top:4px; color:var(--muted); font-size:13px }
form { display:grid; gap:18px; margin-bottom:24px }
form :deep(.el-input__wrapper:has(input:read-only)),form :deep(textarea:read-only) { background:var(--surface-muted); box-shadow:none }
label { display:grid; gap:8px; font-size:13px }
.details { font-size:13px; border-top:1px solid var(--line); padding-top:18px }
.copy { margin-left:10px; vertical-align:middle; color:var(--muted) }
.copy:hover,aside a:hover { color:var(--accent) }
.sp-error { color:var(--el-color-danger) }
aside { align-self:start; border:1px solid var(--line); border-radius:10px; overflow:hidden; font-size:13px }
aside h2 { padding:14px 16px; font-size:14px; background:var(--surface-subtle) }
aside a,aside p { display:flex; align-items:center; gap:8px; padding:13px 16px; color:var(--text-secondary); border-top:1px solid var(--line) }
aside strong { margin-left:auto; font-variant-numeric:tabular-nums }
aside svg { color:var(--muted) }
.management { border-top:1px solid var(--line); padding-top:22px }
@container (max-width:720px) {
  .sp-summary { grid-template-columns:1fr; gap:12px }
  aside { display:grid; grid-template-columns:1fr 1fr }
  aside h2 { grid-column:1/-1 }
  .details { grid-template-columns:72px minmax(0,1fr) }
}
</style>

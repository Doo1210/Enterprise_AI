<script setup lang="ts">
import { computed,ref } from 'vue'
import { Check, Minus, UserPlus, ShieldCheck } from 'lucide-vue-next'
import { ElButton, ElInput, ElDialog, ElSwitch, ElMessage, ElMessageBox } from 'element-plus'
import { useSpaces,roles,dateLabel,type Member, type Role } from './store'
import { roleAccess,rolePermissions } from './permissions'
import { Search } from '@element-plus/icons-vue'
import PageHeader from './SpaceHeader.vue'
import type { Space } from './store'
import ListPagination from '@/business/components/ListPagination.vue'
import { useListPaging } from '@/business/useListPaging'
import GroupMembers from './GroupMembers.vue'
import SpaceFilter from './SpaceFilter.vue'

const props=defineProps<{managed?:Space}>()
const d=useSpaces()
const space=props.managed??d.current
const tabs=['成员','角色','权限']
const tab=ref('成员')
const selected=ref<Member>()
const canManage=computed(()=>props.managed?d.canManageTeam(space):d.manage&&!space.personal)
const descriptions=['负责整个空间，可转让所有权或删除团队空间。','维护空间信息、成员和发布权限，查看用量与日志。','创建、编辑、调试和评测应用与资源。','查看应用与资源，不能修改或发布。']
function filterMembers(role:Role){
  roleFilter.value=role
  query.value=''
  tab.value='成员'
}
const query=ref('')
const roleFilter=ref('')
const adding=ref(false)
const picked=ref<string[]>([])
const search=ref('')
const role=ref<Role>('开发成员')
const appoint=computed(()=>!!props.managed||d.owner)
const choices=computed(()=>roles.slice(appoint.value?1:2))
const matches=(id:string,term:string)=>{
  const u=d.people.get(id)
  return [d.nameOf(id),u?.department,u?.loginName].join(' ').toLowerCase().includes(term.trim().toLowerCase())
}
const members=computed(()=>space.members.filter(m=>(!roleFilter.value||m.role===roleFilter.value)&&matches(m.id,query.value)))
const candidates=computed(()=>d.eligible.filter(u=>!space.members.some(m=>m.id===u.id)&&matches(u.id,search.value)))
const visibleRoles=space.personal?roles.slice(0,1):roles
const matrix=rolePermissions(space.personal)
const access=(role:Role)=>roleAccess(role,space.developerPublish)
const available=computed(()=>{
  if(!selected.value)return []
  const rights=access(selected.value.role)
  return matrix.filter(action=>rights[action.key])
})
const paging=useListPaging({directory:()=>space.id+'/members',rows:true,total:()=>members.value.length,filters:()=>[query.value,roleFilter.value,tab.value]})
const canChange=(m:Member)=>canManage.value&&(props.managed||m.id!==d.me)&&m.role!==roles[0]&&(appoint.value||m.role!=='空间管理员')
function add(){
  d.add(picked.value,role.value,props.managed)
  adding.value=false
  query.value=roleFilter.value=''
  ElMessage.success('已添加 '+picked.value.length+' 位成员')
}
async function remove(id:string){
  if(await ElMessageBox.confirm('移除「'+d.nameOf(id)+'」后，该成员将无法访问当前空间，已创建的资源保留。','移除成员',{confirmButtonText:'确认移除',cancelButtonText:'取消'}).catch(()=>false)) d.change(id,'移除',props.managed)
}
function change(e:Event,id:string){
  d.change(id,(e.target as HTMLSelectElement).value as Role,props.managed)
  ElMessage.success('已更新成员角色')
}
</script>
<template>
  <PageHeader :managed="managed" title="成员与权限">
    <template v-if="canManage&&tab==='成员'" #actions>
      <ElButton type="primary" :icon="UserPlus" @click="adding=true;search='';picked=[];role='开发成员'">添加成员</ElButton>
    </template>
    <nav class="page-tabs sp-tabs" aria-label="成员与权限选项">
      <button v-for="t in tabs" :key="t" class="page-tab" :aria-pressed="tab===t" @click="tab=t">{{ t }}</button>
    </nav>
    <div v-if="tab==='成员'" class="page-toolbar page-tab-toolbar">
      <div class="page-toolbar-filters space-filters">
        <SpaceFilter v-model="roleFilter" label="筛选角色"><option value="">全部角色</option><option v-for="r in visibleRoles" :key="r">{{ r }}</option></SpaceFilter>
        <ElInput v-model="query" class="app-search" :prefix-icon="Search" aria-label="搜索成员" placeholder="搜索姓名、账号或部门" clearable/>
      </div>
      <span class="count" aria-live="polite">{{ members.length }} 位成员</span>
    </div>
  </PageHeader>
  <div :ref="paging.bind" class="page-body list-scroll catalog">
    <template v-if="tab==='成员'">
      <table v-if="members.length" class="summary-table members" aria-label="空间成员">
        <thead><tr><th>成员</th><th>部门</th><th>空间角色</th><th>加入时间</th><th>操作</th></tr></thead>
        <tbody><tr v-for="m in paging.slice(members)" :key="m.id">
          <td class="full"><div class="summary"><span class="app-icon agent">{{ d.nameOf(m.id).slice(0,1) }}</span>
            <div class="info"><div class="name"><button @click="selected=m">{{ d.nameOf(m.id) }}</button><small v-if="m.id===d.me">我</small></div>
              <p>{{ d.people.get(m.id)?.loginName }} {{ d.eligible.some(u=>u.id===m.id)?'':'· 无开发权限' }}</p>
            </div></div></td>
          <td data-label="部门">{{ d.people.get(m.id)?.department||'—' }}</td>
          <td>
            <select v-if="canChange(m)" class="filter-field" :value="m.role" :aria-label="d.nameOf(m.id)+'的空间角色'" @change="change($event,m.id)">
              <option v-for="r in choices" :key="r">{{ r }}</option>
            </select><span v-else>{{ m.role }}</span>
          </td>
          <td data-label="加入">{{ dateLabel(m.joined) }}</td>
          <td><div class="links">
            <button class="text-action" @click="selected=m">查看权限</button>
            <button v-if="canChange(m)" class="remove" :aria-label="'移除'+d.nameOf(m.id)" @click="remove(m.id)">移除</button>
          </div></td>
        </tr></tbody>
      </table>
      <p v-else class="empty">未找到匹配成员<button @click="query=roleFilter=''">清除筛选</button></p>
      <p class="note">{{ space.personal?'个人空间仅本人可访问。可从左上角新建团队空间，邀请成员共同开发。':'成员按角色共享本空间的应用和资源。智能开发会话仅本人可见。' }}</p>
    </template>
    <table v-else-if="tab==='角色'" class="summary-table roles" aria-label="空间角色">
      <thead><tr><th>角色</th><th>职责</th><th>成员数量</th><th>操作</th></tr></thead>
      <tbody><tr v-for="(r,i) in visibleRoles" :key="r">
        <td class="full"><div class="summary"><span class="app-icon"><ShieldCheck :size="18"/></span><span class="name">{{ r }}</span></div></td>
        <td class="full">{{ space.personal?'管理个人应用、资源、版本和用量记录。':descriptions[i] }}</td>
        <td>{{ space.members.filter(m=>m.role===r).length }} 人</td>
        <td><div class="links"><button class="text-action" @click="filterMembers(r)">查看成员</button><button class="text-action" @click="tab='权限'">权限对比</button></div></td>
      </tr></tbody>
    </table>
    <template v-else>
      <div v-if="!space.personal" class="links publish"><strong>允许开发成员发布版本</strong>
        <ElSwitch aria-label="允许开发成员发布版本" :disabled="!canManage" :model-value="space.developerPublish" @change="v=>d.allowPublish(!!v,managed)"/>
      </div>
      <p v-else class="note">个人空间仅本人可管理，不提供成员协作、转让和删除功能。</p>
      <div class="matrix"><table class="rights" aria-label="角色权限对比">
        <thead><tr><th>功能权限</th><th v-for="r in visibleRoles" :key="r">{{ r }}</th></tr></thead>
        <tbody><tr v-for="action in matrix" :key="action.name"><td>{{ action.name }}</td>
          <td v-for="r in visibleRoles" :key="r"><Check v-if="access(r)[action.key]" :size="17" color="var(--accent)" aria-label="允许"/><Minus v-else :size="14" color="var(--hint)" aria-label="无权限"/></td>
        </tr></tbody>
      </table></div>
      <p class="note">权限仅在当前空间生效。发布版本不会自动向企业成员开放应用。</p>
    </template>
  </div>
  <ListPagination v-if="tab==='成员'" :paging="paging"/>
  <ElDialog :model-value="!!selected" title="成员权限" width="min(460px,94vw)" class="spaces-dialog" append-to-body align-center @close="selected=undefined">
    <dl v-if="selected" class="details">
      <dt>成员</dt><dd>{{ d.nameOf(selected.id) }} · {{ d.people.get(selected.id)?.loginName }}</dd>
      <dt>空间角色</dt><dd>{{ selected.role }}</dd>
      <dt>加入时间</dt><dd>{{ dateLabel(selected.joined,true) }}</dd>
      <dt>可用功能</dt><dd v-if="!d.eligible.some(u=>u.id===selected?.id)">账号暂无开发平台访问权限</dd>
      <dd v-else><div v-for="action in available" :key="action.name">{{ action.name }}</div></dd>
    </dl>
  </ElDialog>
  <ElDialog v-model="adding" title="添加成员" append-to-body align-center class="spaces-dialog" width="min(500px,94vw)">
    <div class="space-ui">
      <p class="sp-note">可添加已获开发平台访问权限的企业成员。</p>
      <div class="sp-flex sp-controls"><label class="sp-search"><Search :size="15"/><input v-model="search" placeholder="搜索可添加的成员"/></label>
        <select v-model="role" aria-label="添加为" @change="picked=[]"><option v-for="r in choices" :key="r">{{ r }}</option></select></div>
      <GroupMembers v-if="adding&&role!=='空间管理员'" v-model="picked" :exclude="space.members.map(m=>m.id)"/>
      <div class="sp-list">
        <label v-for="u in candidates" :key="u.id" class="sp-item"><input v-model="picked" type="checkbox" :value="u.id" :aria-label="u.name"/><span class="sp-avatar">{{ u.initials }}</span><div class="sp-grow"><strong>{{ u.name }}</strong><small>{{ u.loginName }} · {{ u.department }}</small></div></label>
        <p v-if="!candidates.length" class="sp-empty">{{ search?'没有匹配成员':'当前没有更多可添加的开发成员' }}</p>
      </div>
      <div class="sp-actions"><span class="sp-note">已选 {{ picked.length }} 人</span><button class="sp-button sp-end" @click="adding=false">取消</button><button class="sp-button primary" :disabled="!picked.length" @click="add">确认添加</button></div>
    </div>
  </ElDialog>
</template>
<style scoped src="../smart/catalog.css"></style>
<style scoped src="./management.css"></style>
<style scoped>
.members th:nth-child(3),.members th:nth-child(4),.summary-table th:last-child { width:148px }
.roles th:nth-child(2) { width:40% }
.members select { max-width:100%; cursor:pointer }
.name button:hover,.name small { color:var(--accent) }
.links { display:flex; gap:14px; align-items:center; flex-wrap:wrap }
.links button:hover { text-decoration:underline }
.remove { color:var(--el-color-danger) }
.publish { margin:5px 0 14px }
.matrix { overflow:auto }
.rights { display:table; min-width:580px }
.rights tbody { display:table-row-group }
.rights thead { display:table-header-group }
.rights tbody tr { display:table-row }
.rights th,.rights td { width:auto; text-align:center; padding:12px 8px; border-bottom:1px solid var(--line) }
.rights :is(th,td):first-child { width:32%; text-align:left }
.rights :is(th,td):first-child:nth-last-child(2) { width:60% }
.rights:has(th:nth-last-child(2):first-child) { min-width:0 }
</style>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { platformUrl } from '@/navigation'
import { useRoute, useRouter } from 'vue-router'
import { ArrowUpRight, ArrowUpDown, Plus, Search, Settings2, UsersRound, UserRound } from 'lucide-vue-next'
import { ElMessage, ElMessageBox } from 'element-plus'
import PageHeader from '../components/PageHeader.vue'
import ListPagination from '../components/ListPagination.vue'
import { useListPaging } from '../useListPaging'
import { useAdminListQuery } from '../adminListQuery'
import { useOrganizationAdminStore } from '../stores/organizationAdmin'
import { useSpaces, dateLabel, type Space } from '@/development/spaces/store'
import { spaceSections } from '@/development/spaces/sections'
import { spaceInventory } from '@/development/spaces/inventory'
import Settings from '@/development/spaces/Settings.vue'
import Members from '@/development/spaces/Members.vue'
import Usage from '@/development/spaces/Usage.vue'
import Activity from '@/development/spaces/Activity.vue'
import Assets from '@/development/spaces/Assets.vue'
import Grants from '@/development/spaces/Grants.vue'
import SpaceFilter from '@/development/spaces/SpaceFilter.vue'
import '@/development/spaces/spaces.css'

const d=useSpaces()
const org=useOrganizationAdminStore()
const route=useRoute()
const router=useRouter()
const {field}=useAdminListQuery()
const query=field('q')
const type=field('type')
const status=field('status')
const order=field('order')
const spaces=computed(()=>org.isAdmin?d.catalog.filter(s=>!s.personal||d.people.has(s.members[0].id)):[])
const space=computed(()=>spaces.value.find(s=>s.id===route.query.space))
const section=computed(()=>space.value&&spaceSections(space.value).find(t=>t.id===route.query.tab)?.id||'settings')
const detail=(s:Space,tab='settings')=>({query:{...route.query,space:s.id,tab,kind:undefined}})
const enter=(s:Space)=>org.canOpenDevelopment&&d.mine.some(item=>item.id===s.id)
const summaries=computed(()=>new Map(spaces.value.map(s=>[s.id,spaceInventory(s)])))
const filtered=computed(()=>{
  const term=query.value.trim().toLowerCase()
  const result=spaces.value.filter(s=>{
    const owner=s.members.find(m=>m.role==='空间所有者')!
    return (!type.value||type.value===(s.personal?'个人':'团队'))&&(!status.value||status.value===(s.disabled?'停用':'正常'))
      &&[s.name,s.id,d.creator(s),d.people.get(owner.id)?.loginName].join(' ').toLowerCase().includes(term)
  })
  return order.value?result.sort((a,b)=>(a.created-b.created)*(order.value==='asc'?1:-1)):result
})
const paging=useListPaging({directory:'admin-spaces',rows:true,total:()=>filtered.value.length,filters:()=>[query.value,type.value,status.value,order.value]})
const modal=ref('')
const target=ref<Space>()
const name=ref('')
const description=ref('')
const owner=ref('')
const members=ref<string[]>([])
const error=ref('')
const creation=ref(true)
const candidates=computed(()=>d.eligible.filter(u=>!target.value?.members.some(m=>m.role==='空间所有者'&&m.id===u.id)))
function open(title:string,s?:Space){
  target.value=s
  modal.value=title
  error.value=name.value=description.value=owner.value=''
  members.value=[]
  creation.value=d.developerCreation
}
function submit(){
  if(!org.isAdmin)return
  const team=target.value
  if(modal.value==='创建策略'){
    d.setCreation(creation.value)
    ElMessage.success('已保存创建策略')
  }else if(team){
    if(!d.canManageTeam(team)||!candidates.value.some(u=>u.id===owner.value))return
    d.add([owner.value],'开发成员',team)
    d.change(owner.value,'空间所有者',team)
    ElMessage.success('空间所有权已移交给'+d.nameOf(owner.value))
  }else{
    error.value=d.create(name.value,description.value,{owner:owner.value,members:members.value})
    if(error.value)return
    ElMessage.success('已创建团队空间')
    void router.push(detail(d.catalog[0]))
  }
  modal.value=''
}
async function toggle(s:Space){
  const action=s.disabled?'恢复空间':'停用空间'
  const info=s.disabled?'恢复后，原成员将重新获得对应角色的开发权限。':'停用后，成员将无法进入该空间进行开发、调试或发布。保留空间数据和授权，不影响已上线的应用。'
  if(await ElMessageBox.confirm(info,action+'「'+(s.personal?d.creator(s)+'的':'')+s.name+'」',{confirmButtonText:'确认'+action.slice(0,2),cancelButtonText:'取消',type:'warning'}).catch(()=>false)){
    d.setDisabled(s,!s.disabled)
    ElMessage.success(s.disabled?'空间已停用':'空间已恢复')
  }
}
</script>
<template>
  <section class="page-surface page-with-control-inset list-page">
    <template v-if="space" :key="space.id+'-'+section">
      <Members v-if="section==='members'" :managed="space"/>
      <Usage v-else-if="section==='usage'" :managed="space"/>
      <Activity v-else-if="section==='logs'" :managed="space"/>
      <Assets v-else-if="section==='assets'" :managed="space"/>
      <Grants v-else-if="section==='grants'" :managed="space"/>
      <Settings v-else :managed="space">
        <div class="space-ui admin-actions">
          <h2>空间管理</h2>
          <div v-if="!space.personal&&!space.disabled" class="sp-item">
            <div class="sp-grow"><strong>移交所有权</strong><small>原所有者将保留空间管理员权限。</small></div>
            <button class="sp-button" @click="open('移交所有权',space)">移交所有权</button>
          </div>
          <div class="sp-item">
            <div class="sp-grow"><strong>{{ space.disabled?'恢复空间':'停用空间' }}</strong><small>仅影响开发访问，保留空间数据和已上线应用。</small></div>
            <button class="sp-button" :class="{danger:!space.disabled}" @click="toggle(space)">{{ space.disabled?'恢复空间':'停用空间' }}</button>
          </div>
        </div>
      </Settings>
    </template>
    <template v-else>
      <PageHeader title="开发空间">
        <template #actions>
          <el-button :icon="Settings2" @click="open('创建策略')">创建策略</el-button>
          <el-button type="primary" :icon="Plus" @click="open('新建团队空间')">新建团队空间</el-button>
        </template>
        <nav class="page-tabs" aria-label="空间类型">
          <button v-for="key in ['','团队','个人']" :key="key" class="page-tab" :aria-pressed="type===key" @click="type=key">{{ key||'全部' }}空间</button>
        </nav>
        <div class="page-toolbar page-tab-toolbar">
          <div class="page-toolbar-filters space-filters">
            <SpaceFilter v-model="status" label="筛选状态"><option value="">全部状态</option><option>正常</option><option value="停用">已停用</option></SpaceFilter>
            <el-input v-model="query" class="app-search" :prefix-icon="Search" aria-label="搜索开发空间" placeholder="搜索空间名称、ID 或所有者" clearable/>
            <button v-if="status||query" class="reset" @click="router.replace({query:{type}})">重置</button>
          </div>
          <span class="count" role="status">{{ filtered.length }} 个空间</span>
        </div>
      </PageHeader>
      <div :ref="paging.bind" class="page-body list-scroll catalog">
        <table v-if="filtered.length" aria-label="开发空间列表" class="summary-table space-directory">
          <thead><tr><th>空间名称</th><th>所有者</th><th>成员</th><th>应用</th><th>资源</th><th>状态</th>
            <th :aria-sort="order==='asc'?'ascending':order?'descending':'none'"><button @click="order=order==='desc'?'asc':'desc'">创建时间 <ArrowUpDown :size="13"/></button></th><th>操作</th>
          </tr></thead>
          <tbody><tr v-for="s in paging.slice(filtered)" :key="s.id">
            <td class="full"><div class="summary">
              <span class="app-icon" :class="{agent:s.personal}"><component :is="s.personal?UserRound:UsersRound" :size="18"/></span>
              <div class="info"><div class="name"><RouterLink :to="detail(s)" :title="s.name">{{ s.name }}</RouterLink></div>
                <p :title="s.id">{{ s.personal?'个人':'团队' }} · {{ s.id }}</p></div>
            </div></td>
            <td data-label="所有者">{{ d.creator(s) }}</td>
            <td data-label="成员"><span v-if="s.personal">1</span><RouterLink v-else :to="detail(s,'members')">{{ s.members.length }}</RouterLink></td>
            <td data-label="应用">{{ summaries.get(s.id)?.apps }}</td>
            <td data-label="资源">{{ summaries.get(s.id)?.resources }}</td>
            <td><span class="state" :class="{paused:s.disabled}">{{ s.disabled?'已停用':'正常' }}</span></td>
            <td data-label="创建">{{ dateLabel(s.created) }}</td>
            <td class="full"><div class="actions">
              <RouterLink :to="detail(s)">{{ s.personal||s.disabled?'查看':'管理' }}</RouterLink>
              <a v-if="enter(s)" :href="platformUrl('studio')+'#/smart?space='+encodeURIComponent(s.id)" :aria-label="'进入'+s.name">进入<ArrowUpRight :size="13"/></a>
              <button class="status-action" @click="toggle(s)">{{ s.disabled?'恢复':'停用' }}</button>
            </div></td>
          </tr></tbody>
        </table>
        <el-empty v-else description="没有匹配的开发空间"/>
      </div>
      <ListPagination :paging="paging"/>
    </template>
    <el-dialog :model-value="!!modal" :title="modal" class="spaces-dialog" align-center append-to-body destroy-on-close width="min(490px,94vw)" @close="modal=''">
      <form class="space-ui" @submit.prevent="submit">
        <template v-if="modal==='创建策略'">
          <div class="sp-item"><div class="sp-grow"><strong>允许开发者创建团队空间</strong><small>关闭后，仅企业管理员可在后台创建团队空间。已有空间不受影响。</small></div><el-switch v-model="creation" aria-label="允许开发者创建团队空间"/></div>
          <p class="sp-note">开发者创建的空间由本人持有。新空间默认仅所有者和空间管理员可发布版本。</p>
        </template>
        <template v-else>
          <p v-if="target" class="sp-note">「{{ target.name }}」的原所有者 {{ d.creator(target) }} 将成为空间管理员。新所有者若未加入空间，将自动加入。</p>
          <template v-else>
            <label class="sp-field">空间名称<input v-model="name" maxlength="32" placeholder="例如，采购业务团队" @input="error=''"/></label>
            <label class="sp-field">空间简介<textarea v-model="description" maxlength="200" rows="3" placeholder="说明团队负责的应用和资源（选填）"/></label>
          </template>
          <div class="person">{{ target?'新所有者':'空间所有者' }}
            <el-select v-model="owner" filterable :aria-label="target?'新所有者':'空间所有者'" placeholder="选择有开发权限的企业成员" @change="members=members.filter(id=>id!==owner);error=''">
              <el-option v-for="u in candidates" :key="u.id" :value="u.id" :label="u.name+' · '+u.loginName"/>
            </el-select>
          </div>
          <div v-if="!target" class="person">初始成员
            <el-select v-model="members" multiple filterable aria-label="初始成员" placeholder="以开发成员身份加入（选填）">
              <el-option v-for="u in candidates.filter(u=>u.id!==owner)" :key="u.id" :value="u.id" :label="u.name+' · '+u.loginName"/>
            </el-select>
          </div>
          <p v-if="error" role="alert" class="sp-error">{{ error }}</p>
        </template>
        <div class="sp-actions"><button type="button" class="sp-button" @click="modal=''">取消</button>
          <button class="sp-button primary" :disabled="modal!=='创建策略'&&!owner">{{ target?'确认移交':modal==='创建策略'?'保存':'确认创建' }}</button>
        </div>
      </form>
    </el-dialog>
  </section>
</template>
<style scoped src="../../development/smart/catalog.css"></style>
<style scoped src="../../development/spaces/management.css"></style>
<style scoped>
.space-directory th:nth-child(2) {width:11%}
.space-directory th:nth-child(n+3):nth-child(-n+5) {width:7%}
.space-directory th:nth-child(6) {width:90px}
.space-directory th:nth-child(7) {width:118px}
.space-directory th:last-child {width:166px}
.space-directory :is(th,td) {padding-inline:10px}
.space-directory :is(th button,.actions a),.state {display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
.actions,td:not(:first-child) a {color:var(--link)}
.actions {gap:14px}
.actions .status-action {color:var(--text-secondary)}
.actions .status-action:hover {color:var(--link)}
.actions :is(a,button):hover,td:not(:first-child) a:hover {text-decoration:underline}
.state::before {content:'';border-radius:50%;width:6px;height:6px;background:#21a373;margin-right:3px}
.state.paused {color:var(--muted)}
.state.paused::before {background:currentColor}
.admin-actions {border-top:1px solid var(--line);padding-top:20px}
.person {display:grid;gap:7px;margin-block:16px;font-size:13px}
.app-search {flex-basis:260px}
@container(max-width:900px) {
  .space-directory :is(th,td) {padding-inline:5px}
  .space-directory th:last-child {width:146px}
  .space-directory th:nth-child(7) {width:98px}
  .space-directory th:nth-child(6) {width:74px}
  .summary {gap:6px}
}
</style>

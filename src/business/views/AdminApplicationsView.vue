<script setup lang="ts">
import { computed, ref } from 'vue'
import { isBundled, useApplicationAccess } from '../stores/applicationAccess'
import ApplicationPolicyDialog from '../components/ApplicationPolicyDialog.vue'
import { useSpaces } from '@/development/spaces/store'
import { ElDrawer, ElSwitch } from 'element-plus'
import { Bot, PanelsTopLeft, Search } from 'lucide-vue-next'
import { useOrganizationAdminStore, type AdminCapability } from '../stores/organizationAdmin'
import { usePlatformStore } from '../stores/platform'
import { useAdminListQuery } from '../adminListQuery'
import { useListPaging } from '../useListPaging'
import PageHeader from '../components/PageHeader.vue'
import ListPagination from '../components/ListPagination.vue'
import ResourcePermissionDialog from '../components/ResourcePermissionDialog.vue'
import { adminCapabilityLink } from '../adminCatalogs'
import { adminRunLocation } from '../adminRunRoutes'

const org = useOrganizationAdminStore()
const access=useApplicationAccess()
const {field} = useAdminListQuery()
const mode=field('method')
const policyId=ref('')
function editAccess(id:string){
  if(isBundled(id))policyId.value=id
  else authorization.value=id
}
function method(id:string){return platform.applicationAccess.rules[id]?.mode??'直接使用'}
const platform = usePlatformStore()
const spaces=useSpaces()
const directory=computed(()=>new Map([...platform.organizationAssistants,...platform.workbenches].map(a=>[a.id,a])))
const teams=(id:string)=>spaces.catalog.filter(s=>!s.personal&&s.grants?.includes(id))
function source(id:string){
  const app=directory.value.get(id)
  if(isBundled(id))return '平台预置'
  if(!app?.studio)return app?.deployment?'运行包':'企业接入'
  return spaces.catalog.find(s=>s.id===app.studio?.spaceId)?.name||app.studio.spaceName
}
const query = field('q')
const state = field('status')
const status = (item:AdminCapability) => !item.enabled ? '已停用' : item.ready ? '已启用' : '需配置'
const apps = computed(() => access.catalog.filter(a=>!mode.value||method(a.id)===mode.value)
  .filter(a => !state.value || status(a) === state.value)
  .filter(a => [a.name,a.description,source(a.id)].some(v=>v.toLowerCase().includes(query.value.trim().toLowerCase()))))
const paging = useListPaging({directory:'admin-applications',rows:true,routePage:true,
  total:()=>apps.value.length,filters:()=>[query.value,state.value,mode.value]})
const selectedId = field('application')
const selected = computed(() => apps.value.find(app=>app.id===selectedId.value))
const info=computed(()=>directory.value.get(selectedId.value))
const authorization = ref('')
const detail = (app:AdminCapability) => app.type==='工作台' ? '工作台' : '智能体'
const dependencyName = (id:string) => org.capabilities.find(c=>c.id===id)?.name ??
  org.connections.find(c=>c.id===id)?.name ?? platform.resources.find(c=>c.id===id)?.name ?? id
</script>
<template>
  <section class="page-surface page-with-control-inset list-page">
    <PageHeader admin-tabs title="应用管理">
      <div class="page-toolbar page-tab-toolbar admin-list-toolbar">
        <el-input v-model="query" class="filter-field admin-list-search" :prefix-icon="Search" clearable placeholder="搜索应用、描述或来源空间" aria-label="搜索应用"/>
        <el-select v-model="state" placeholder="全部状态" aria-label="应用状态" clearable class="filter-field admin-list-select">
          <el-option v-for="s in ['已启用','需配置','已停用']" :key="s" :value="s" :label="s"/>
        </el-select>
        <el-select v-model="mode" placeholder="全部使用方式" aria-label="使用方式" clearable class="filter-field admin-list-select">
          <el-option v-for="s in ['直接使用','申请使用']" :key="s" :value="s" :label="s"/>
        </el-select>
        <span class="admin-list-count">{{ apps.length }} 个应用</span>
      </div>
    </PageHeader>
    <div :ref="paging.bind" class="page-body list-scroll">
      <table v-if="apps.length" class="admin-data-table applications">
        <thead><tr><th>应用名称</th><th>类型</th><th>来源</th><th>当前版本</th><th>使用方式 / 开放范围</th><th>已授权成员</th><th v-if="org.isAdmin">开发空间</th><th>状态</th><th>在应用探索展示</th><th>操作</th></tr></thead>
        <tbody><tr v-for="app in paging.slice(apps)" :key="app.id">
          <td><button class="app-name" @click="selectedId=app.id">
            <span :class="{board:app.type==='工作台'}"><component :is="app.type==='工作台'?PanelsTopLeft:Bot" :size="18"/></span>{{ app.name }}
          </button></td>
          <td>{{ detail(app) }}</td><td>{{ source(app.id) }}</td><td>{{ directory.get(app.id)?.studio?.view.tag || app.version || '—' }}</td>
          <td><button class="policy" :class="{review:method(app.id)==='申请使用'}" :disabled="!access.canManage(app.id)" @click="policyId=app.id">{{ method(app.id) }}</button>
            <div class="audience">{{ access.scopeName(app) }}</div></td>
          <td>{{ app.memberIds.length }} 人</td>
          <td v-if="org.isAdmin">{{ teams(app.id).length }} 个</td>
          <td><span class="condition" :class="{ok:app.enabled&&app.ready,issue:app.enabled&&!app.ready}">{{ status(app) }}</span></td>
          <td><el-switch :model-value="!access.hidden.has(app.id)" :aria-label="'在应用探索展示'+app.name"
            :disabled="!org.isAdmin" @change="access.setVisible(app.id,Boolean($event))"/></td>
          <td><div class="actions">
            <button @click="selectedId=app.id">详情</button>
            <button v-if="access.canManage(app.id)||platform.canDistributeResource(app.id)" @click="editAccess(app.id)">管理授权</button>
            <RouterLink v-if="org.canViewRuns&&!isBundled(app.id)" :to="adminRunLocation(app.type==='工作台'?'workbench':'assistant',{target:app.id})">运行记录</RouterLink>
          </div></td>
        </tr></tbody>
      </table>
      <el-empty v-else description="暂无匹配的应用"/>
    </div>
    <ListPagination :paging="paging"/>
    <el-drawer v-if="selected" :model-value="true" :title="selected.name" size="min(480px,100vw)" append-to-body @close="selectedId=''">
      <p>{{ selected.description }}</p>
      <dl class="admin-facts">
        <div><dt>类型</dt><dd>{{ detail(selected) }}</dd></div>
        <div><dt>状态</dt><dd>{{ status(selected) }}</dd></div>
        <div><dt>使用方式</dt><dd>{{ method(selected.id) }} · {{ access.scopeName(selected) }}</dd></div>
        <div><dt>应用来源</dt><dd>{{ info?.studio?'开发平台 · '+source(selected.id):source(selected.id) }}</dd></div>
        <div><dt>当前版本</dt><dd>{{ info?.studio?.view.tag||selected.version || '—' }}</dd></div>
        <div><dt>依赖资源</dt><dd>{{ info?.studio?.dependencies.join('、')||selected.dependencyIds.map(dependencyName).join('、') || '无' }}</dd></div>
        <div><dt>已授权成员</dt><dd>{{ selected.memberIds.map(id=>platform.users.find(u=>u.id===id)?.name).filter(Boolean).join('、') || '无' }}</dd></div>
        <div v-if="org.isAdmin"><dt>开发授权</dt><dd>{{ teams(selected.id).map(s=>s.name).join('、')||'无' }}</dd></div>
        <div v-if="org.isAdmin&&info?.studio"><dt>启用应用</dt><dd><ElSwitch :model-value="selected.enabled" aria-label="启用应用" @change="org.setCapabilityEnabled(selected.id,Boolean($event))"/></dd></div>
      </dl>
      <section v-if="info?.studio" class="release-history">
        <strong>发布记录</strong>
        <div v-for="(record,i) in info.releases" :key="i">
          <b>v{{ record.version }}</b> · {{ record.actor }} · {{ new Date(record.at).toLocaleString('zh-CN') }}
          <p v-if="record.notes">{{ record.notes }}</p>
        </div>
      </section>
      <p v-for="issue in selected.issues" :key="issue" class="admin-note">{{ issue }}</p>
      <div class="admin-actions">
        <RouterLink v-if="!info?.studio&&!isBundled(selected.id)" class="el-button" :to="adminCapabilityLink(selected)">查看{{ detail(selected) }}</RouterLink>
        <el-button v-if="access.canManage(selected.id)||platform.canDistributeResource(selected.id)" type="primary" @click="editAccess(selected.id)">管理授权</el-button>
      </div>
    </el-drawer>
    <ApplicationPolicyDialog v-if="policyId" :id="policyId" @close="policyId=''"/>
    <ResourcePermissionDialog v-if="authorization" :resource-id="authorization" :open="true" via="admin" allow-upgrade @update:open="value=>{if(!value)authorization=''}"/>
  </section>
</template>
<style scoped>
.release-history{margin:18px 0;font-size:14px}
.release-history div{padding:12px 0;border-bottom:1px solid var(--line);font-size:13px;color:var(--muted);overflow-wrap:anywhere}
.release-history b{color:var(--text)}
.release-history p{margin:6px 0 0}
.policy{color:#16765e;font-size:13px;font-weight:550;white-space:nowrap}
.policy.review{color:#996211}
.audience{font-size:12px;color:var(--muted);margin-top:4px;max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.applications { min-width:1150px; font-size:13px; }
.applications th { position:sticky; top:0; z-index:1; white-space:nowrap; background:var(--admin-header-surface,#f7f8fa); }
.applications td { padding-block:13px; }
.applications tr:hover td { background:var(--surface-muted); }
.applications .app-name,.actions,.condition { display:flex; gap:10px; align-items:center; }
.applications .app-name { color:var(--text); font-weight:550; font-size:14px; }
.app-name span { display:grid; place-items:center; flex:none; width:32px;height:32px; border-radius:9px; background:var(--soft); color:var(--accent); }
.app-name .board {color:#0a827c; background:#e4f6f1}
.actions { white-space:nowrap;gap:16px;color:var(--link); }
.actions a:hover,.applications button:hover { color:var(--accent);text-decoration:underline; }
.condition { white-space:nowrap;gap:6px }
.condition:before {content:'';width:6px;height:6px;background:#9aa4b4;border-radius:50%}
.ok:before {background:#16a171}
.issue:before {background:#e09b25}
</style>

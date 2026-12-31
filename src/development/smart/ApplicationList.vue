<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElButton, ElDropdown, ElDropdownItem, ElDropdownMenu, ElInput, ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search } from '@element-plus/icons-vue'
import { ChevronDown, CodeXml, Pencil, Play, Tags, Trash2 } from 'lucide-vue-next'
import PageHeader from '@/business/components/PageHeader.vue'
import { assistantIconOption } from '@/business/assistantIcons'
import AssistantCardAction from '@/business/components/AssistantCardAction.vue'
import ListPagination from '@/business/components/ListPagination.vue'
import { useListPaging } from '@/business/useListPaging'
import { studioAppTypes } from '@/navigation'
import { kinds, type Kind, type Resource } from './objects'
import { useBuilder } from './store'
import { useAppDebug } from '../debug/store'
import MoreActions from '../resources/MoreActions.vue'
import VersionDialog from '../lifecycle/VersionDialog.vue'
import { hasVersion, snapshots } from '../lifecycle/versions'
import { activeTags } from '../lifecycle/channels'
import { agentIcon } from './agentProfile'
import { promptObjectName } from './objectName'

const props = defineProps<{ items: Resource[]; kind?: Kind }>()
const emit = defineEmits<{ create: [kind: Kind]; smart: [item: Resource] }>()
const debug=useAppDebug()
const b = useBuilder()
const route = useRoute()
const router = useRouter()
const versionItem=ref<Resource>()
const versionDialog=ref<InstanceType<typeof VersionDialog>>()
async function createVersion(o:Resource){
  versionItem.value=o
  await nextTick()
  versionDialog.value?.open('创建版本')
}
const search = computed({
  get: () => typeof route.query.q === 'string' ? route.query.q : '',
  set: q => router.replace({ query: { ...route.query, q: q || undefined } }),
})
const results = computed(() => {
  const query = search.value.trim().toLowerCase()
  return props.items.filter(({config}) => [config.name, config.description].some(text => text.toLowerCase().includes(query)))
})
const paging = useListPaging({
  directory: () => 'applications/' + b.directory.current.id,
  rows: true,
  total: () => results.value.length,
  filters: () => [props.kind, search.value],
})
const location = (type?: Kind, object?: string) => ({ path: '/applications', query: { type, object, q: route.query.q } })
const typeFilter = computed({
  get: () => props.kind ?? '',
  set: (value: Kind | '') => router.push(location(value || undefined)),
})
async function rename(o:Resource){
  const name=await promptObjectName(o.kind,o)
  if(!name||name===o.config.name||!b.directory.edit||!b.w.objects.includes(o))return
  b.rename(o,name)
  ElMessage.success('已重命名为「'+name+'」')
}
async function remove(o:Resource){
  const issue=b.applicationDeleteIssue(o)
  if(issue){
    await ElMessageBox.alert(issue,'暂时无法删除',{type:'warning',confirmButtonText:'知道了'}).catch(()=>{})
    return
  }
  const run=debug.find(o.id)
  const message='确认删除'+kinds[o.kind].title+'「'+o.config.name+'」？'+
    (run?'当前调试将停止。':'')+'当前开发空间中的草稿、版本和发布配置将一并删除，无法撤销。'
  const confirmed=await ElMessageBox.confirm(message,'删除应用',{
    type:'warning',confirmButtonText:'确认删除',cancelButtonText:'取消',confirmButtonClass:'el-button--danger',
  }).catch(()=>false)
  if(!confirmed||!b.deleteApplication(o))return
  if(run)debug.stop(run)
  ElMessage.success('已删除「'+o.config.name+'」')
}
</script>

<template>
  <section class="page-surface page-with-control-inset list-page" aria-label="应用开发">
    <PageHeader title="应用开发">
      <template v-if="b.directory.edit" #actions>
        <template v-if="kind">
          <RouterLink class="el-button" :to="kind==='agents'?'/work/assistants':'/work/resources/extensions?tab=workbench'">查看目录</RouterLink>
          <ElButton type="primary" :icon="Plus" @click="emit('create',kind)">新建{{ kinds[kind].title }}</ElButton>
        </template>
        <ElDropdown v-else trigger="click" @command="(type: Kind) => emit('create',type)">
          <ElButton type="primary" :icon="Plus">新建应用<ChevronDown :size="14"/></ElButton>
          <template #dropdown>
            <ElDropdownMenu>
              <ElDropdownItem v-for="type in studioAppTypes" :key="type" :command="type">{{ kinds[type].title }}</ElDropdownItem>
            </ElDropdownMenu>
          </template>
        </ElDropdown>
      </template>
      <div class="page-toolbar page-tab-toolbar">
        <div class="page-toolbar-filters filters">
          <div class="type-filter">
            <select v-model="typeFilter" class="filter-field" aria-label="应用类型">
              <option value="">全部类型</option>
              <option v-for="type in studioAppTypes" :key="type" :value="type">{{ kinds[type].title }}</option>
            </select>
            <ChevronDown :size="14" aria-hidden="true"/>
          </div>
          <ElInput v-model="search" class="app-search" :prefix-icon="Search" aria-label="搜索应用" placeholder="搜索名称或描述" clearable/>
        </div>
        <span class="count" aria-live="polite">{{ results.length }} 个应用</span>
      </div>
    </PageHeader>
    <div v-if="results.length" :ref="paging.bind" class="page-body list-scroll catalog">
      <table aria-label="应用列表">
        <thead>
          <tr><th>应用名称</th><th>应用类型</th><th>最新版本</th><th>线上版本</th><th>操作</th></tr>
        </thead>
        <tbody>
          <tr v-for="o in paging.slice(results)" :key="o.id" class="object">
            <td class="identity">
              <div class="summary">
                <span class="app-icon" :class="{agent:o.kind==='agents'}">
                  <component :is="o.kind==='agents' ? assistantIconOption(agentIcon(o.config.icon)).icon : kinds[o.kind].icon" :size="20"/>
                </span>
                <div class="info">
                  <div class="name">
                    <RouterLink :to="location(kind,o.id)" :title="o.config.name">{{ o.config.name || '未命名'+kinds[o.kind].title }}</RouterLink>
                    <RouterLink v-if="o.sample && b.directory.edit" class="code-link" :to="{path:'/smart',query:{app:o.sample}}"
                      role="button" :aria-label="'打开 '+o.config.name+' 代码编辑器'" title="打开示例代码编辑器"><CodeXml :size="16"/></RouterLink>
                  </div>
                  <p v-if="o.config.description" :title="o.config.description">{{ o.config.description }}</p>
                </div>
              </div>
            </td>
            <td>{{ kinds[o.kind].title }}</td>
            <td class="version">{{ snapshots(o)[0]?.tag||'未创建' }}
              <small v-if="b.dirty(o)">未保存</small>
              <small v-else-if="snapshots(o)[0]&&snapshots(o)[0].content!==o.saved" title="请创建新版本后再发布这些修改">草稿有更新</small>
            </td>
            <td class="version">{{ activeTags(b.quality.channels,o).join('、')||'未上线' }}</td>
            <td class="operations">
              <div class="actions">
                <template v-if="b.directory.edit">
                  <AssistantCardAction kind="chat" label="在智能开发中打开" text="智能开发" :name="o.config.name" @click="emit('smart',o)"/>
                  <AssistantCardAction :kind="o.kind==='agents'?'configure':'edit'" secondary
                    :text="o.kind==='agents'?'配置':'开发'" :label="o.kind==='agents'?'配置':'开发'"
                    :name="o.config.name" :to="location(kind,o.id)"/>
                  <button class="launch" :class="{running:debug.find(o.id)}" :aria-label="'调试预览：'+o.config.name"
                    :title="debug.find(o.id)?'重新加载并调试':'调试预览'" @click="debug.launch(o)"><Play :size="15"/>调试</button>
                </template>
                <AssistantCardAction v-else kind="view" :label="'查看'+kinds[o.kind].title" :name="o.config.name" :to="location(kind,o.id)"/>
                <MoreActions v-if="b.directory.edit||hasVersion(o)" :name="o.config.name">
                  <ElDropdownItem v-if="b.directory.edit" :icon="Plus" @click="createVersion(o)">创建版本</ElDropdownItem>
                  <ElDropdownItem v-if="hasVersion(o)" :icon="Tags" @click="router.push({path:'/release',query:{object:o.id,section:'versions'}})">版本管理</ElDropdownItem>
                  <template v-if="b.directory.edit">
                    <ElDropdownItem :icon="Pencil" @click="rename(o)">重命名</ElDropdownItem>
                    <ElDropdownItem divided :icon="Trash2" class="danger-action" style="color:var(--palette-red,#c3323a)" @click="remove(o)">删除</ElDropdownItem>
                  </template>
                </MoreActions>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-else class="empty">{{ search.trim() ? '没有符合搜索条件的应用' : '当前空间暂无'+(kind?kinds[kind].title:'应用') }}</p>
    <ListPagination :paging="paging"/>
    <VersionDialog v-if="versionItem" :key="versionItem.id" ref="versionDialog" :item="versionItem"/>
  </section>
</template>

<style scoped src="./catalog.css"></style>
<style scoped>
th:last-child { width:356px }
th:nth-child(n+2):nth-child(-n+4) { width:clamp(84px,10cqi,132px) }
.version small { display:block }
@container (max-width:880px) { .actions { gap:6px } th:last-child { width:332px } th:nth-child(n+2):nth-child(-n+4) { width:76px; padding-inline:6px } }
@container (max-width:720px) {
  tbody tr { grid-template-columns:auto auto 1fr }
  .version:nth-child(3)::before { content:'最新 ' }
  .version:nth-child(4)::before { content:'线上 ' }
}
.actions:has(.launch) { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)) auto }
.actions:has(.launch) :deep(.assistant-action-text) { min-width:0; padding-inline:4px }
@container (max-width:342px) {
  .actions:has(.launch) :deep(.assistant-action-text svg) { display:none }
  .actions { gap:4px }
}
.launch { display:flex; align-items:center; justify-content:center; gap:5px; height:34px; border-radius:8px; border:1px solid var(--line); color:var(--text-secondary); font-size:13px; font-weight:550; white-space:nowrap }
@media (pointer:coarse) { .launch { height:44px } }
.launch:hover { background:var(--soft); color:var(--accent) }
.launch.running { color:#0b9c70; background:#edfbf5 }
</style>

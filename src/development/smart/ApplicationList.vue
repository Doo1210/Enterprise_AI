<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElButton, ElDropdown, ElDropdownItem, ElDropdownMenu, ElInput } from 'element-plus'
import { Plus, Search } from '@element-plus/icons-vue'
import { ChevronDown, CodeXml } from 'lucide-vue-next'
import PageHeader from '@/business/components/PageHeader.vue'
import { assistantIconOption } from '@/business/assistantIcons'
import AssistantCardAction from '@/business/components/AssistantCardAction.vue'
import ListPagination from '@/business/components/ListPagination.vue'
import { useListPaging } from '@/business/useListPaging'
import { studioAppTypes } from '@/navigation'
import { kinds, type Kind, type Resource } from './objects'
import { useBuilder } from './store'
import { agentIcon } from './agentProfile'

const props = defineProps<{ items: Resource[]; kind?: Kind }>()
const emit = defineEmits<{ create: [kind: Kind]; smart: [item: Resource] }>()
const b = useBuilder()
const route = useRoute()
const router = useRouter()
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
          <tr><th>应用名称</th><th>应用类型</th><th>版本</th><th>操作</th></tr>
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
            <td class="version">{{ b.dirty(o) ? '未保存' : o.versions[0]?.content===o.saved ? o.versions[0].tag : '草稿' }}</td>
            <td class="operations">
              <div class="actions">
                <template v-if="b.directory.edit">
                  <AssistantCardAction kind="chat" label="在智能开发中打开" text="智能开发" :name="o.config.name" @click="emit('smart',o)"/>
                  <AssistantCardAction :kind="o.kind==='agents'?'configure':'edit'" secondary
                    :text="o.kind==='agents'?'配置智能体':'编辑工作台'" :label="o.kind==='agents'?'配置智能体':'编辑工作台'"
                    :name="o.config.name" :to="location(kind,o.id)"/>
                </template>
                <AssistantCardAction v-else kind="view" :label="'查看'+kinds[o.kind].title" :name="o.config.name" :to="location(kind,o.id)"/>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-else class="empty">{{ search.trim() ? '没有符合搜索条件的应用' : '当前空间暂无'+(kind?kinds[kind].title:'应用') }}</p>
    <ListPagination :paging="paging"/>
  </section>
</template>

<style scoped src="./catalog.css"></style>

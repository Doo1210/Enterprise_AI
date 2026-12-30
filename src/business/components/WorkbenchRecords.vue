<script setup lang="ts">
import { computed, ref } from 'vue'
import { Search } from '@element-plus/icons-vue'
import { useListPaging } from '@/business/useListPaging'
import ListPagination from './ListPagination.vue'
import FilterTabs from './FilterTabs.vue'

interface RecordItem {
  id: string
  title: string
  status: string
  detail: string
  owner?: string
  category?: string
  updatedAt?: string
}

const props = withDefaults(defineProps<{
  directory: string
  title?: string
  records: readonly RecordItem[]
  statuses: readonly string[]
  selected?: string
  searchable?: boolean
  showOwner?: boolean
  doneStatus?: string
}>(), { title: '业务记录', searchable: true, doneStatus: '已完成' })
defineEmits<{ select: [id: string] }>()

const searchText = ref('')
const statusFilter = ref('')
const categoryFilter = ref('')
const categories = computed(() => [...new Set(props.records.map(item => item.category).filter((name): name is string => !!name))])
const filteredRecords = computed(() => {
  const query = props.searchable ? searchText.value.trim().toLocaleLowerCase() : ''
  return props.records.filter(item =>
    (!statusFilter.value || item.status === statusFilter.value)
    && (!categoryFilter.value || item.category === categoryFilter.value)
    && (!query || [item.title, item.category ?? item.owner ?? '', item.id, item.detail].some(field => field.toLocaleLowerCase().includes(query))))
})

const formatter = new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })

function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : formatter.format(date)
}

const paging = useListPaging({
  directory: () => 'workbench:' + props.directory, rows: true, total: () => filteredRecords.value.length,
  filters: () => [searchText.value, statusFilter.value, categoryFilter.value],
})
</script>

<template>
  <section class="records-panel list-column" :aria-label="title">
    <div class="records-header page-toolbar page-tab-toolbar">
      <div>
        <h2 class="section-title">{{ title }}</h2>
        <span class="record-count">{{ filteredRecords.length }} 条记录</span>
      </div>
      <div class="record-filters page-toolbar-filters">
        <el-input v-if="searchable" v-model="searchText" :prefix-icon="Search" :placeholder="'搜索'+title" :aria-label="'搜索'+title" clearable />
        <FilterTabs v-model="statusFilter" label="按状态筛选"
          :options="[{ value: '', label: '全部状态' }, ...statuses.map(value => ({ value, label: value }))]" />
        <FilterTabs v-if="categories.length > 1" v-model="categoryFilter" label="按分类筛选"
          :options="[{ value: '', label: '全部分类' }, ...categories.map(value => ({ value, label: value }))]" />
      </div>
    </div>

    <div v-if="filteredRecords.length" :ref="paging.bind" class="records-table-wrap list-scroll">
      <table class="records-table">
        <thead>
          <tr>
            <th v-if="showOwner" scope="col">编号</th>
            <th scope="col">{{ title }}</th>
            <th scope="col">{{ showOwner ? '负责人' : '分类' }}</th>
            <th scope="col">状态</th>
            <th v-if="!showOwner" scope="col">最近更新</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="item in paging.slice(filteredRecords)"
            :key="item.id" class="record"
            :class="{ 'record-selected': item.id === selected }"
            @click="$emit('select', item.id)"
          >
            <td v-if="showOwner">{{ item.id }}</td>
            <th scope="row">
              <button type="button" class="record-link" :aria-current="item.id === selected ? 'true' : undefined" @click.stop="$emit('select', item.id)">
                {{ item.title }}
              </button>
            </th>
            <td>{{ (showOwner ? item.owner : item.category) || '—' }}</td>
            <td>
              <el-tag
                size="small"
                :type="item.status === doneStatus ? 'success' : item.status === '处理中' ? 'primary' : 'warning'"
              >{{ item.status }}</el-tag>
            </td>
            <td v-if="!showOwner">
              <time v-if="item.updatedAt" :datetime="item.updatedAt">{{ formatDate(item.updatedAt) }}</time>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="workbench-empty">
      <el-icon><Search /></el-icon>
      <p>{{ records.length ? '没有符合条件的记录。' : '此工作台暂无业务记录。' }}</p>
    </div>
    <ListPagination :paging="paging" />
  </section>
  <slot v-if="filteredRecords.some(item => item.id === selected)" />
</template>

<style scoped>
.records-panel { min-width: 0; }
.records-header > div:first-child { display: flex; align-items: baseline; gap: 8px; }
.records-header .section-title { margin: 0; }
.record-count { color: var(--muted); font-size: 12px; }
.record-filters .el-input { width: min(180px, 100%); }
.records-table-wrap { margin: var(--page-body-start) var(--page-control-inline) 0; overflow-x: auto; }
.records-table { width: 100%; border-collapse: collapse; text-align: left; font-size: 13px; }
.records-table th, .records-table td { padding: 10px 13px; border-top: 1px solid var(--line); }
.records-table thead th { background: var(--surface-muted); color: var(--muted); font-size: 12px; font-weight: 600; white-space: nowrap; }
.records-table td { color: var(--muted); white-space: nowrap; }
.records-table tbody tr { cursor: pointer; }
.records-table tbody tr:hover, .records-table tbody .record-selected { background: #edf2ff; }
.record-link { padding: 0; border: 0; background: transparent; color: var(--text); text-align: left; font: inherit; font-weight: 650; cursor: pointer; }
.record-link:hover { color: var(--link); }
.record-link[aria-current="true"] { color: var(--accent); }
.workbench-empty { display: grid; place-items: center; gap: 7px; padding: 36px 15px; text-align: center; }
.workbench-empty .el-icon { color: var(--muted); font-size: 25px; }

@container (max-width: 500px) {
  .records-table th, .records-table td { padding: 10px 5px; }
  .records-table { font-size: 12px; }
  .record-filters { flex-wrap: wrap; }
}
</style>

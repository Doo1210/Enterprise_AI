<script setup lang="ts">
import { workbenchPreview } from '../smart/source'
import { ElDialog, ElButton } from 'element-plus'
import { connect, drawingPoints, drawingPreview, getDocuments, queryERP, record, toMeters } from '../studioRuntime'
import { downloadProjectFile } from '../pluginProjects'
import type { Project } from '../stores/development'
import { runComparison, files } from '../stores/bomPreview'

const { project } = defineProps<{ project: Project }>()
defineEmits<{ close: [] }>()
const session = project.debug
const display = session.display
const runtime = project.runtime
const drawing=drawingPreview(project)
function addNote() {
  const text = runtime.note.trim()
  if (!text) return
  runtime.notes.push({ point: runtime.point, text })
  runtime.note = ''
  record(project, '工具调用', drawing?'已批注 ' + drawingPoints[runtime.point]:'已添加会话记录')
}
function exportResult() {
  if (!session.result) return
  const rows = session.result.map(r => [r.code, r.name, r.type, r.field, r.from, r.to].join(','))
  const csv = ['物料编码,名称,变更,字段,原值,新值', ...rows].join('\r\n')
  downloadProjectFile(new File(['\uFEFF',csv], 'BOM差异.csv', {type:'text/csv'}))
}
</script>

<template>
  <ElDialog :model-value="true" @closed="$emit('close')" width="min(740px,94vw)" align-center
    :title="display.title + ' · 模拟调试'">
    <template v-if="project.debuggingBom">
      <div class="options">
        <select v-model="session.base" aria-label="基准清单">
          <option v-for="(f,i) in files" :value="i" :key="f.name">{{ f.name }}</option>
        </select>
        <select v-model="session.target" aria-label="目标清单">
          <option v-for="(f,i) in files" :value="i" :key="f.name">{{ f.name }}</option>
        </select>
        <ElButton type="primary" @click="runComparison(session)">{{ display.compareLabel }}</ElButton>
        <ElButton v-if="display.allowExport" :disabled="!session.result" @click="exportResult">导出</ElButton>
      </div>
      <p v-if="session.error" role="alert">{{ session.error }}</p>
      <template v-else-if="session.result">
        <div v-if="display.summary" class="options">
          <strong v-for="type in ['新增','修改','删除']" :key="type">{{ type }} {{ session.result.filter(r=>r.type===type).length }}</strong>
        </div>
        <div style="overflow:auto">
          <table :class="{ dense: display.compact }">
            <thead><tr><th>物料</th><th>变更</th><th>字段</th><th>原值</th><th>新值</th></tr></thead>
            <tbody><tr v-for="r in session.result" :key="r.code"><td>{{ r.name }}</td><td>{{ r.type }}</td><td>{{ r.field }}</td><td>{{ r.from || '—' }}</td><td>{{ r.to || '—' }}</td></tr></tbody>
          </table>
        </div>
      </template>
    </template>
    <iframe v-else-if="project.debugType==='workbench' && project.debugSource['src/App.vue']" sandbox=""
      title="工作台页面预览" :srcdoc="workbenchPreview(project.debugSource['src/App.vue'],project.debugSource['src/style.css'])"/>
    <div v-else-if="project.debugType === 'tool'" class="options">
      <input v-model="runtime.length" aria-label="毫米数" placeholder="毫米数">
      <ElButton type="primary" @click="runtime.converted = toMeters(project, runtime.length)">{{ display.compareLabel }}</ElButton>
      <output>{{ runtime.converted }}</output>
    </div>
    <template v-else-if="project.debugType === 'connector'">
      <div class="options">
        <input v-model="runtime.code" aria-label="物料编码">
        <ElButton @click="runtime.authError = false; connect(project)">连接测试账号</ElButton>
        <ElButton type="primary" @click="runtime.answer = queryERP(project, runtime.code)">{{ display.compareLabel }}</ElButton>
      </div>
      <output>{{ runtime.answer }}</output>
    </template>
    <template v-else-if="project.debugType === 'session'">
      <p>{{ runtime.target }}</p>
      <div class="options">
        <select v-if="drawing" v-model="runtime.point" aria-label="批注位置">
          <option v-for="(name,i) in drawingPoints" :key="name" :value="i">{{ name }}</option>
        </select>
        <input v-model="runtime.note" :aria-label="drawing?'批注内容':'记录内容'" :placeholder="drawing?'输入批注':'输入会话记录'">
        <ElButton type="primary" :disabled="!runtime.note.trim()" @click="addNote">{{ display.compareLabel }}</ElButton>
      </div>
      <p v-for="(note,i) in runtime.notes" :key="i">{{ drawing?drawingPoints[note.point]+' · ':'' }}{{ note.text }}</p>
    </template>
    <template v-else-if="project.debugType === 'resource'">
      <input v-model="runtime.filter" aria-label="检索工艺资料" placeholder="检索工艺资料">
      <p v-for="doc in getDocuments(project,runtime.filter)" :key="doc.number"><b>{{ doc.title }}</b> · {{ doc.text }}</p>
      <p v-if="!getDocuments(project,runtime.filter).length">没有匹配的资料</p>
    </template>
    <details :open="!project.debuggingBom"><summary>调试日志</summary>
      <p v-for="(row,i) in session.logs" :key="i">{{ row.time }} · {{ row.message }}</p>
    </details>
  </ElDialog>
</template>
<style scoped>
iframe { width:100%; height:min(53dvh,490px); border:1px solid var(--line); border-radius:8px }
p { margin:8px 0; }
.options { display:flex; align-items:center; flex-wrap:wrap; gap:12px; margin:12px 0; }
select, input { padding:0 8px; min-width:0; height:32px; border:1px solid var(--line); background:white; border-radius:6px; }
table { border-collapse:collapse; width:100%; text-align:left; white-space:nowrap; }
td,th { padding:11px; border-bottom:1px solid var(--line); }
.dense td { padding:6px 11px; }
details { margin-top:15px; line-height:2; }
summary { cursor:pointer; }
</style>

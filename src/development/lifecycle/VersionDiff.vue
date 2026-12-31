<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, CircleAlert, CircleCheck } from 'lucide-vue-next'
import { useBuilder } from '../smart/store'
import type { Resource, Version } from '../smart/objects'
import { changes, dependencies, snapshots } from './versions'
import { rate, revision, status } from './quality'

const props=defineProps<{item:Resource; version?:Version; base?:Version}>()
const b=useBuilder()
const diff=computed(()=>changes(props.item,b.find,props.version,props.base??null))
const deps=computed(()=>{
  if(props.version)return props.version.dependencies||[]
  return dependencies(props.item,b.find)
})
const evaluation=computed(()=>{
  const task=b.quality.tasks.find(t=>t.object===props.item.id&&t.version==='草稿')
  if(!task)return '未评测'
  if(task.revision!==revision(b.w.objects,props.item))return '需复评'
  const pct=rate(task.rows)
  return status(task)+(pct===undefined?'':' · '+pct+'%')
})
</script>

<template>
  <div class="lc-form version-diff">
    <div v-if="!version" class="lc-row">
      <strong>最近草稿评测</strong>{{ evaluation }}
      <RouterLink v-if="b.directory.edit" class="lc-link lc-end" :to="{path:'/evaluation',query:{object:item.id}}">前往评测</RouterLink>
    </div>
    <div class="lc-row">
      <strong>版本对比</strong><span class="lc-note">{{ base?.tag||'初始配置' }}</span><ArrowRight :size="14"/>{{ version?.tag||'当前草稿' }}
      <span class="lc-end lc-note">{{ diff.length }} 项变更</span>
    </div>
    <details v-for="(row,i) in diff" :key="row.name" class="lc-box" :open="i===0&&!!base">
      <summary>{{ row.name }}</summary>
      <div :class="{'lc-grid':base}">
        <div v-if="base"><span class="lc-note">{{ base.tag }}</span><pre>{{ row.before }}</pre></div>
        <div><span class="lc-note">{{ version?.tag||'当前草稿' }}</span><pre>{{ row.after }}</pre></div>
      </div>
    </details>
    <p v-if="!diff.length" class="lc-note">配置内容一致。</p>
    <template v-if="deps.length">
      <strong>关联版本</strong>
      <div v-for="dep in deps" :key="dep.id" class="lc-row">
        <component :is="!dep.tag?CircleAlert:CircleCheck" :size="15" :color="!dep.tag?'#c87825':'#19926d'"/>
        {{ dep.name }}<span class="lc-note">{{ dep.tag||'将创建首个版本' }}</span>
        <span v-if="base?.dependencies?.find(d=>d.id===dep.id&&d.tag!==dep.tag)" class="lc-note">原版本 {{ base.dependencies.find(d=>d.id===dep.id)?.tag }}</span>
        <span v-if="!version&&dep.tag&&b.find(dep.id)&&snapshots(b.find(dep.id)!)[0]?.content!==JSON.stringify(b.find(dep.id)?.config)" class="lc-note">锁定最新版本，不含草稿修改</span>
      </div>

    </template>
  </div>
</template>
<style scoped>
.version-diff { font-size:14px; line-height:1.65; overflow-wrap:anywhere }
summary { cursor:pointer; font-weight:600 }
summary+div { margin-top:8px }
</style>

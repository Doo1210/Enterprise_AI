<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton, ElDialog, ElSwitch } from 'element-plus'
import { useListPaging } from '@/business/useListPaging'
import ListPagination from '@/business/components/ListPagination.vue'
import { syncExperience } from './experience'
import ChannelFields from './ChannelFields.vue'
import ChannelAccess from './ChannelAccess.vue'
import { available, channelFor, describe, enterprise, targetIssue, title } from './channels'
import { usePublications } from './publication'
import { objectLink } from './quality'
import ObjectIcon from '../smart/ObjectIcon.vue'
import { useBuilder } from '../smart/store'
import type { Resource } from '../smart/objects'
import type { Channel, Run } from './quality'

const props=defineProps<{items:Resource[];filter:string;query:string;method:string}>()
const b=useBuilder(),pub=usePublications()
const allowed=computed(()=>b.directory.publish)
const rows=computed(()=>{
  const results:{item:Resource;ch:Channel;pending?:string;state:string}[]=[]
  for(const item of props.items){
    const request=pub.pending(item.id)
    for(const type of available(item)){
      if(props.method&&type!==props.method)continue
      const saved=channelFor(b.quality.channels,item,type)
      const target=request?.targets?.find(t=>t.type===type)
      if(!saved&&!target)continue
      const pending=target&&request?.tag
      const ch=saved||{...target!,object:item.id,draft:false,enabled:false}
      const state=pending?'待审批':ch.enabled?'已启用':'已停用'
      if(props.filter&&props.filter!==state)continue
      if(![item.config.name,type,ch.tag,pending].join(' ').toLowerCase().includes(props.query.trim().toLowerCase()))continue
      results.push({item,ch,pending,state})
    }
  }
  return results
})
const paging=useListPaging({directory:()=>b.directory.current.id+'/channels',rows:true,
  total:()=>rows.value.length,filters:()=>[props.query,props.filter,props.method,...props.items.map(o=>o.id)]})
const dialog=ref('')
const visible=computed({get:()=>!!dialog.value,set:v=>{if(!v)dialog.value=''}})
const channel=ref<Channel>()
const editing=ref<Channel>()
const testInput=ref(''),joint=ref(true),testResult=ref<Run>()
function hasPublishedVersion(ch:Channel){
  return !ch.draft&&!!ch.tag&&b.find(ch.object)?.versions.some(v=>v.tag===ch.tag)
}
function testChannel(ch:Channel){
  channel.value=ch
  testInput.value=''
  joint.value=true
  testResult.value=undefined
  dialog.value='测试渠道'
}
function runTest(ch:Channel){
  const app=b.find(ch.object)
  if(!app||!ch.enabled||!b.directory.edit||!hasPublishedVersion(ch))return
  testResult.value=b.recordDebug(app,joint.value,testInput.value.trim(),true,[],ch.tag)
  if(testResult.value)testResult.value.channel=ch.type
}
function configure(ch:Channel){
  editing.value=ch
  channel.value={...ch}
  dialog.value='鉴权管理'
}
function saveChannel(){
  const ch=channel.value
  if(!ch||!editing.value||!allowed.value||targetIssue(ch)||pub.blocked(ch.object,[ch]))return
  Object.assign(editing.value,ch)
  b.directory.log('发布',dialog.value,b.find(ch.object)!.config.name,ch.type)
  dialog.value=''
}
function toggle(ch:Channel){
  if(!allowed.value||pub.blocked(ch.object,[ch])||!hasPublishedVersion(ch))return
  ch.enabled=!ch.enabled
  if(ch.type==='体验链接')syncExperience(b.find(ch.object)!,ch)
  b.directory.log('发布',ch.enabled?'启用渠道':'停用渠道',b.find(ch.object)!.config.name,ch.type)
}
</script>
<template>
  <div :ref="paging.bind" class="page-body list-scroll">
    <table v-if="rows.length" aria-label="发布渠道">
      <thead><tr><th>应用名称</th><th>发布方式</th><th>生效版本</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>
        <tr v-for="{item,ch,pending,state} in paging.slice(rows)" :key="item.id+ch.type">
          <td><RouterLink class="lc-object" :to="objectLink(item)"><ObjectIcon :kind="item.kind"/><span class="lc-name">{{item.config.name}}</span></RouterLink></td>
          <td><strong>{{title(ch.type)}}</strong><small class="lc-note">{{describe(ch)}}</small></td>
          <td>{{ch.enabled&&hasPublishedVersion(ch)?ch.tag:'—'}}<small v-if="pending" class="lc-note">{{pending}} 待审批</small><small v-else-if="!ch.enabled&&ch.tag">停用前 {{ch.tag}}</small></td>
          <td>
            <span v-if="ch.type===enterprise||pending" class="lc-state" :class="pending?'lc-warn':ch.enabled?'lc-good':''">{{pending?'已提交':ch.enabled?'已生效':state}}</span>
            <template v-else><ElSwitch :disabled="!allowed||pub.blocked(ch.object,[ch])||!hasPublishedVersion(ch)" :model-value="ch.enabled" :aria-label="item.config.name+' '+ch.type+'渠道状态'" @change="toggle(ch)"/> {{state}}</template>
          </td>
          <td><div class="lc-actions">
            <ChannelAccess v-if="pending||ch.enabled&&hasPublishedVersion(ch)" :id="item.id" :target="ch" :pending="!!pending"/>
            <button v-if="allowed&&ch.type==='API 调用'&&!pending&&!pub.blocked(item.id,[ch])" class="lc-link" @click="configure(ch)">鉴权管理</button>
            <button v-if="ch.enabled&&b.directory.edit&&hasPublishedVersion(ch)" class="lc-link" @click="testChannel(ch)">测试渠道</button>
          </div></td>
        </tr>
      </tbody>
    </table>
    <div v-else class="lc-empty">{{query||filter||method?'没有符合条件的渠道':'暂无发布渠道，发布应用后可在这里查看和配置渠道。'}}</div>
  </div>
  <ListPagination :paging="paging"/>
  <ElDialog v-model="visible" :title="dialog" width="684px" class="lc-dialog" align-center destroy-on-close :close-on-click-modal="false">
    <div v-if="channel&&dialog==='测试渠道'" class="lc-form">
      <b>{{ b.find(channel.object)?.config.name }} · {{ channel.type }} · {{ channel.tag }}</b>
      <label class="lc-field">调试方式<select v-model="joint" @change="testResult=undefined"><option :value="true">联合调试 · 包含已启用的引用</option><option :value="false">单独调试</option></select></label>
      <label class="lc-field">测试输入<textarea rows="4" maxlength="1000" v-model="testInput" @input="testResult=undefined" placeholder="留空仅检查配置。"/></label>
      <p class="lc-note">根据配置和示例数据模拟执行，不调用模型或外部接口。</p>
      <template v-if="testResult">
        <div class="lc-box"><b>模拟输出 · {{ testResult.version }}</b><pre>{{ testResult.output }}</pre></div>
        <h3>执行过程 · {{ testResult.trace.length }} 个对象</h3>
        <div v-for="step in testResult.trace" :key="step.id"><b>{{ step.name }}</b><p :class="step.error?'lc-error':'lc-note'">{{ step.error||step.detail }}</p></div>
      </template>
    </div>
    <div v-else-if="channel" class="lc-form">
      <b>{{b.find(channel.object)?.config.name}} · {{title(channel.type)}} · {{channel.tag||'未上线'}}</b>
      <ChannelFields :target="channel"/>
      <span class="lc-error" v-if="targetIssue(channel)">{{targetIssue(channel)}}</span>
      <span class="lc-note">仅修改本地模拟配置，版本保持不变。</span>
    </div>
    <template #footer>
      <ElButton @click="visible=false">{{ dialog==='测试渠道'?'关闭':'取消' }}</ElButton>
      <ElButton v-if="channel&&dialog==='测试渠道'" type="primary" :disabled="!channel.enabled||!b.directory.edit" @click="runTest(channel)">运行测试</ElButton>
      <ElButton v-else-if="channel" type="primary" :disabled="!!targetIssue(channel)||!allowed" @click="saveChannel">保存渠道</ElButton>
    </template>
  </ElDialog>
</template>
<style scoped>
@container (max-width:720px) {
  .lc-actions { flex-wrap:wrap; gap:12px }
}
</style>

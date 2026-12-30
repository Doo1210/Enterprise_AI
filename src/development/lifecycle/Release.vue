<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton, ElDialog, ElMessage, ElMessageBox, ElSwitch } from 'element-plus'
import { Plus, Send, ArrowRight, CircleCheck, CircleAlert } from 'lucide-vue-next'
import { useBuilder } from '../smart/store'
import { check, kinds, types, type Resource, type Version } from '../smart/objects'
import { dateLabel } from '../spaces/store'
import ObjectIcon from '../smart/ObjectIcon.vue'
import { objectLink, rate, revision, status, type Channel, type Run } from './quality'
import { changes, download } from './versions'
import Center from './Center.vue'

const b=useBuilder()
const tabs=['待发布','发布历史','发布渠道']
const tab=ref(tabs[0]),query=ref(''),filter=ref('')
const allowed=computed(()=>b.directory.publish)
const objects=computed(()=>b.w.objects)
const apps=computed(()=>objects.value.filter(o=>o.kind==='agents'||o.kind==='apps'))
const matches=(o:Resource,...extra:string[])=>(!filter.value||kinds[o.kind].title===filter.value)&&
  [o.config.name,...extra].join(' ').toLowerCase().includes(query.value.trim().toLowerCase())
const pending=computed(()=>objects.value.filter(o=>o.versions[0]?.content!==JSON.stringify(o.config)&&matches(o)))
const history=computed(()=>objects.value.flatMap(o=>o.versions.filter(v=>matches(o,v.tag,v.note||'',v.author||'')).map(v=>({o,v})))
  .sort((a,b)=>(b.v.at||0)-(a.v.at||0)))
const channels=computed(()=>b.quality.channels.flatMap(ch=>{
  const o=b.find(ch.object)
  return o&&matches(o,ch.type)?[{o,ch}]:[]
}))
const meta=computed(()=>[
  {total:pending.value.length,columns:['应用或资源','线上版本','待发布变更','最近评测','操作'],placeholder:'搜索应用或资源',empty:'暂无待发布变更，保存应用或资源的修改后可在这里查看。'},
  {total:history.value.length,columns:['应用或资源','发布版本','发布说明','发布人','发布时间','操作'],placeholder:'搜索名称、版本或发布说明',empty:'暂无发布历史'},
  {total:channels.value.length,columns:['应用名称','渠道','生效环境','状态','操作'],placeholder:'搜索应用或渠道',empty:'暂无渠道，添加渠道后可选择调试草稿或线上版本。'},
][tabs.indexOf(tab.value)])
const filters=computed(()=>['全部类型',...types.filter(k=>tab.value!==tabs[2]||k==='agents'||k==='apps').map(k=>kinds[k].title)])
const latest=(o:Resource)=>b.quality.tasks.find(t=>t.object===o.id&&t.version==='草稿')
function result(o:Resource){
  const t=latest(o)
  if(!t)return '未评测'
  if(t.revision!==revision(objects.value,o))return '需复评'
  const pct=rate(t.rows)
  return status(t)+(pct===undefined?'':' · '+pct+'%')
}
const evaluations=computed(()=>new Map(pending.value.map(o=>[o.id,result(o)])))
const version=ref<Version>(),object=ref(''),note=ref(''),dialog=ref('')
const visible=computed({get:()=>!!dialog.value,set:v=>{if(!v)dialog.value=''}})
const selected=computed(()=>b.find(object.value))
const previous=computed(()=>{
  const o=selected.value
  if(o)return o.versions[version.value?o.versions.indexOf(version.value)+1:0]
})
const diff=computed(()=>selected.value?changes(selected.value,b.find,version.value):[])
const deps=computed(()=>{
  const o=selected.value
  if(!o)return []
  const snapshot=version.value
  if(snapshot?.dependencies)return snapshot.dependencies
  const c= snapshot ? JSON.parse(snapshot.content) as Resource['config'] : o.config
  return c.refs.filter(id=>!c.disabled.includes(id)).map(id=>{
    const dep=b.find(id)
    return {id,name:dep?.config.name||id,tag:(snapshot?dep?.versions.at(-1):dep?.versions[0])?.tag||'未发布'}
  })
})
function open(o?:Resource,v?:Version,preview=false){
  object.value=o?.id||pending.value[0]?.id||objects.value[0]?.id||''
  version.value=v
  note.value=''
  dialog.value=v?'版本详情':allowed.value&&!preview?'发布版本':'查看变更'
}
function switchTo(next:string){
  dialog.value=filter.value=query.value=''
  tab.value=next
}
function publish(){
  if(selected.value&&allowed.value&&b.publish(selected.value,note.value))switchTo('发布历史')
}
async function restore(o:Resource,v:Version){
  if(!allowed.value)return
  const ok=await ElMessageBox.confirm('将「'+o.config.name+'」的当前草稿替换为 '+v.tag+'，包括尚未保存的修改。线上版本保持不变。','还原到草稿',
    {confirmButtonText:'确认还原',cancelButtonText:'取消',type:'warning'}).catch(()=>false)
  if(!ok||!allowed.value||!objects.value.includes(o))return
  const old=o.config
  o.config=JSON.parse(v.content)
  if(!b.save(o)){o.config=old;return}
  b.directory.log('开发','还原到草稿',o.config.name,v.tag)
  switchTo('待发布')
}
const channel=ref<Channel>()
const editing=ref<Channel>()
const testInput=ref(''),joint=ref(true),testResult=ref<Run>()
function testChannel(ch:Channel){
  channel.value=ch
  testInput.value=''
  joint.value=true
  testResult.value=undefined
  dialog.value='测试渠道'
}
function runTest(ch:Channel){
  const app=b.find(ch.object)
  if(!app||!ch.enabled||!valid(ch)||!b.directory.edit)return
  testResult.value=b.recordDebug(app,joint.value,testInput.value.trim(),!ch.draft)
}
function configure(ch?:Channel){
  editing.value=ch
  channel.value=ch?{...ch}:{object:apps.value[0]?.id||'',type:'应用平台',draft:false,enabled:true}
  dialog.value=ch?'配置渠道':'添加渠道'
}
function valid(ch:Channel){return !!b.find(ch.object)&&(ch.draft||!!b.find(ch.object)?.versions.length)}
function saveChannel(){
  const ch=channel.value
  if(!ch||!allowed.value||!valid(ch))return
  if(b.quality.channels.some(c=>c!==editing.value&&c.type===ch.type&&c.object===ch.object))return ElMessage.warning('此应用已添加该渠道')
  if(editing.value)Object.assign(editing.value,ch)
  else b.quality.channels.unshift(ch)
  b.directory.log('发布',dialog.value,b.find(ch.object)!.config.name,ch.type+' · '+(ch.draft?'仅用于调试':'线上版本'))
  switchTo('发布渠道')
}
function toggle(ch:Channel){
  if(!allowed.value)return
  ch.enabled=!ch.enabled
  b.directory.log('发布',ch.enabled?'启用渠道':'停用渠道',b.find(ch.object)!.config.name,ch.type)
}
</script>

<template>
  <Center title="版本与发布" :tabs="tabs" v-model:tab="tab" v-model:query="query" v-model:filter="filter" :filters="filters" v-bind="meta">
    <template #actions>
      <span v-if="!allowed" class="lc-note">当前角色没有发布权限</span>
      <ElButton v-else-if="tab==='发布渠道'" type="primary" :icon="Plus" @click="configure()">添加渠道</ElButton>
      <ElButton v-else type="primary" :icon="Send" @click="open()">发布版本</ElButton>
    </template>
    <template #empty><RouterLink class="lc-link" v-if="tab==='待发布'||!objects.length" to="/applications">前往应用开发</RouterLink></template>
    <template #default="{slice}">
      <template v-if="tab==='待发布'">
        <tr v-for="o in slice(pending)" :key="o.id">
          <td><RouterLink class="lc-object" :to="objectLink(o)"><ObjectIcon :kind="o.kind"/><div><span class="lc-name">{{ o.config.name||'未命名' }}</span><small>{{ kinds[o.kind].title }}</small></div></RouterLink></td>
          <td>{{ o.versions[0]?.tag||'未发布' }}</td>
          <td><span class="lc-state lc-warn">{{ o.versions.length?changes(o,b.find).length+' 项修改':'首次发布' }}</span>
            <small class="lc-clip">{{ b.dirty(o)?'未保存 · ':'' }}{{ o.versions.length?changes(o,b.find).map(d=>d.name).join('、'):'新增'+kinds[o.kind].title }}</small></td>
          <td><RouterLink :to="{path:'/evaluation',query:{object:o.id}}" class="lc-object"><span class="lc-state" :class="latest(o)?evaluations.get(o.id)?.startsWith('已达标')?'lc-good':'lc-warn':''">{{ evaluations.get(o.id) }}</span></RouterLink></td>
          <td><div class="lc-actions"><button class="lc-link" @click="open(o,undefined,true)">查看变更</button><button v-if="allowed" class="lc-link" @click="open(o)">发布</button></div></td>
        </tr>
      </template>
      <template v-else-if="tab==='发布历史'">
        <tr v-for="{o,v} in slice(history)" :key="o.id+v.tag">
          <td><RouterLink class="lc-object" :to="objectLink(o)"><ObjectIcon :kind="o.kind"/><span class="lc-name">{{ o.config.name }}</span></RouterLink></td>
          <td>{{ v.tag }} <small v-if="o.versions[0]===v" class="lc-state lc-good">当前线上</small></td>
          <td><span class="lc-clip" :title="v.note">{{ v.note||'—' }}</span></td>
          <td>{{ v.author||b.directory.creator(b.directory.current) }}</td><td>{{ v.at?dateLabel(v.at,true):v.time }}</td>
          <td><div class="lc-actions">
            <button class="lc-link" @click="open(o,v)">详情</button>
            <button class="lc-link" v-if="allowed" @click="restore(o,v)">还原到草稿</button>
            <button class="lc-link" @click="download(o,v)">导出</button>
          </div></td>
        </tr>
      </template>
      <template v-else>
        <tr v-for="{o,ch} in slice(channels)" :key="o.id+ch.type">
          <td><RouterLink class="lc-object" :to="objectLink(o)"><ObjectIcon :kind="o.kind"/><span class="lc-name">{{ o.config.name }}</span></RouterLink></td>
          <td>{{ ch.type }}</td><td>{{ ch.draft?'仅用于调试 · 草稿':'线上 '+o.versions[0]?.tag }}</td>
          <td><ElSwitch :disabled="!allowed" :model-value="ch.enabled" :aria-label="o.config.name+'渠道状态'" @change="toggle(ch)"/> {{ ch.enabled?'已启用':'已停用' }}</td>
          <td><div class="lc-actions"><button class="lc-link" v-if="allowed" @click="configure(ch)">配置</button>
            <button v-if="ch.enabled&&b.directory.edit" class="lc-link" @click="testChannel(ch)">测试渠道</button></div></td>
        </tr>
      </template>
    </template>
  </Center>
  <ElDialog v-model="visible" :title="dialog" width="684px" class="lc-dialog" align-center destroy-on-close :close-on-click-modal="false">
    <div v-if="channel&&dialog==='测试渠道'" class="lc-form">
      <b>{{ b.find(channel.object)?.config.name }} · {{ channel.type }} · {{ channel.draft?'草稿':'线上版本' }}</b>
      <label class="lc-field">调试方式<select v-model="joint" @change="testResult=undefined"><option :value="true">联合调试 · 包含已启用的引用</option><option :value="false">单独调试</option></select></label>
      <label class="lc-field">测试输入<textarea rows="4" maxlength="1000" v-model="testInput" @input="testResult=undefined" placeholder="留空仅检查配置。"/></label>
      <p class="lc-note">根据配置和示例数据模拟执行，不调用模型或外部接口。</p>
      <template v-if="testResult">
        <div class="lc-box"><b>模拟输出 · {{ testResult.version }}</b><pre>{{ testResult.output }}</pre></div>
        <h3>执行过程 · {{ testResult.trace.length }} 个对象</h3>
        <div v-for="step in testResult.trace" :key="step.id"><b>{{ step.name }}</b><p :class="step.error?'lc-error':'lc-note'">{{ step.error||step.detail }}</p></div>
      </template>
    </div>
    <div v-else-if="channel&&dialog.includes('渠道')" class="lc-form">
      <template v-if="apps.length">
        <label class="lc-field">选择应用<select v-model="channel.object"><option v-for="o in apps" :key="o.id" :value="o.id">{{ o.config.name }}</option></select></label>
        <div class="lc-grid">
          <label class="lc-field">渠道<select v-model="channel.type"><option>应用平台</option><option>体验链接</option><option>API</option></select></label>
          <label class="lc-field">生效环境<select v-model="channel.draft"><option :value="false">线上版本</option><option :value="true">仅用于调试</option></select></label>
        </div>
        <p v-if="!valid(channel)" class="lc-error">该应用尚未发布，请选择「仅用于调试」。</p>
        <p class="lc-note">渠道仅在本地模拟。测试时读取{{ channel.draft?'当前草稿':'最新线上版本' }}，不会对外开放或更改应用平台授权。</p>
      </template>
      <RouterLink v-else class="lc-link" to="/applications">暂无应用，前往应用开发</RouterLink>
    </div>
    <div v-else-if="selected" class="lc-form">
      <div v-if="version" class="lc-box"><b>{{ selected.config.name }} · {{ version.tag }}</b>
        <span>{{ version.note||'—' }}</span><span class="lc-note">{{ version.author||b.directory.creator(b.directory.current) }} · {{ version.time }}</span>
      </div>
      <b v-else-if="dialog==='查看变更'">{{ selected.config.name }}</b>
      <label v-else class="lc-field">应用或资源
        <select v-model="object" @change="note=''"><option v-for="o in objects" :key="o.id" :value="o.id">{{ o.config.name }} · {{ kinds[o.kind].title }}</option></select>
      </label>
      <div class="lc-row">
        <h3>版本对比</h3><span class="lc-note">{{ previous?.tag||'首次发布' }}</span><ArrowRight :size="14"/>{{ version?.tag||'当前草稿' }}
        <span class="lc-end lc-note">{{ diff.length }} 项变更</span>
      </div>
      <div class="lc-form diff-list">
        <details v-for="(row,i) in diff" :key="object+row.name" class="lc-box" :open="i===0&&!!previous">
          <summary>{{ row.name }}</summary>
          <div :class="{'lc-grid':previous}" style="margin-top:8px">
            <div v-if="previous"><span class="lc-note">{{ previous.tag }}</span><pre>{{ row.before }}</pre></div>
            <div><span class="lc-note">{{ version?.tag||'当前草稿' }}</span><pre>{{ row.after }}</pre></div>
          </div>
        </details>
        <p class="lc-note" v-if="!diff.length">与上一版本的配置一致。</p>
      </div>
      <div v-if="deps.length" class="lc-form">
        <h3>关联版本</h3>
        <div v-for="dep in deps" :key="dep.id" class="lc-row">
          <component :is="dep.tag==='未发布'?CircleAlert:CircleCheck" :size="15" :color="dep.tag==='未发布'?'#c87825':'#19926d'"/>
          {{ dep.name }}<span class="lc-note">{{ dep.tag }}</span>
          <span class="lc-note" v-if="!version&&b.find(dep.id)&&dep.tag!=='未发布'&&b.find(dep.id)?.versions[0]?.content!==JSON.stringify(b.find(dep.id)?.config)">沿用线上版，不含草稿修改</span>
        </div>
      </div>
      <template v-if="!version">
        <p class="lc-error" v-if="deps.some(d=>d.tag==='未发布')">存在未发布的依赖，线上联合调试可能失败。</p>
        <div class="lc-row"><h3>最近草稿评测</h3>{{ result(selected) }}
          <RouterLink class="lc-link lc-end" :to="{path:'/evaluation',query:{object:selected.id}}">前往评测</RouterLink>
        </div>
        <p v-if="check(selected)" class="lc-error">{{ check(selected) }}</p>
        <template v-if="allowed&&dialog==='发布版本'">
          <label class="lc-field">发布说明<textarea v-model="note" maxlength="200" rows="2" placeholder="简述本次变更（选填）"/></label>
          <p class="lc-note">将保存当前草稿并在本空间模拟发布 v1.0.{{ selected.versions.length }}，关联对象不会一同发布。</p>
        </template>
      </template>
    </div>
    <RouterLink v-else class="lc-link" to="/applications">暂无可发布内容，前往应用开发</RouterLink>
    <template #footer>
      <ElButton @click="visible=false">{{ version||!allowed?'关闭':'取消' }}</ElButton>
      <ElButton v-if="channel&&dialog==='测试渠道'" type="primary" :disabled="!valid(channel)||!channel.enabled||!b.directory.edit" @click="runTest(channel)">运行测试</ElButton>
      <ElButton v-else-if="channel&&dialog.includes('渠道')" type="primary" :disabled="!valid(channel)" @click="saveChannel">保存渠道</ElButton>
      <ElButton v-else-if="selected&&version" type="primary" @click="download(selected,version)">导出版本</ElButton>
      <ElButton v-else-if="selected&&allowed&&dialog==='查看变更'" type="primary" @click="dialog='发布版本'">发布版本</ElButton>
      <ElButton v-else-if="selected&&allowed" type="primary" :disabled="!!check(selected)" @click="publish">确认发布</ElButton>
    </template>
  </ElDialog>
</template>

<style scoped>
.diff-list { gap:7px; max-height:32vh; overflow:auto }
.diff-list details { display:block; padding-block:10px }
</style>

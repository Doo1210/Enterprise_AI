<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CircleCheck } from 'lucide-vue-next'
import { ElButton, ElDialog, ElMessage } from 'element-plus'
import type { Resource, Version } from '../smart/objects'
import { useBuilder } from '../smart/store'
import { dateLabel } from '../spaces/store'
import { download, nextTag, releaseHistory, snapshots, tagIssue } from './versions'
import { status } from './quality'
import { isApp, publishable } from './publication'
import VersionDiff from './VersionDiff.vue'
import OfflinePackage from './OfflinePackage.vue'
import ReleaseWizard from './ReleaseWizard.vue'
import './center.css'

const props=defineProps<{item:Resource}>()
const b=useBuilder()
const route=useRoute(),router=useRouter()
const created=ref<Version>()
const offline=ref<InstanceType<typeof OfflinePackage>>()
const wizard=ref<InstanceType<typeof ReleaseWizard>>()
const mode=ref<'创建版本'|'版本详情'|'版本对比'>('版本详情')
const visible=ref(false),version=ref<Version>(),baseTag=ref(''),note=ref(''),tag=ref('')
const versions=computed(()=>snapshots(props.item))
const base=computed(()=>versions.value.find(v=>v.tag===baseTag.value))
const plan=computed(()=>b.versionPlan(props.item))
const issue=computed(()=>{
  const o=props.item
  if(mode.value!=='创建版本')return ''
  return tagIssue(o,tag.value)||plan.value.error
})
const task=computed(()=>b.quality.tasks.find(t=>t.object===props.item.id&&t.version===version.value?.tag))
const history=computed(()=>releaseHistory(props.item).filter(r=>r.tag===version.value?.tag))
function open(action:typeof mode.value|'发布版本',v?:Version){
  created.value=undefined
  if(action==='发布版本'){
    if(versions.value.length)return wizard.value?.open(props.item,v)
    if(isApp(props.item))return ElMessage.info('请先在应用开发中创建版本')
    ElMessage.info('请先创建版本，再发起发布')
    action='创建版本'
  }
  mode.value=action
  version.value=v
  baseTag.value=(v?versions.value.find(x=>x===props.item.versions[0]&&x!==v)||versions.value[versions.value.indexOf(v)+1]:versions.value[0])?.tag||''
  note.value=''
  tag.value=nextTag(props.item)
  visible.value=true
}
function create(){
  if(issue.value||!b.createVersion(props.item,note.value,tag.value))return
  if(isApp(props.item))created.value=versions.value.find(v=>v.tag===tag.value)
  else visible.value=false
}
function continuePublish(){
  if(!created.value||!b.directory.publish)return
  visible.value=false
  router.push({path:'/release',query:{object:props.item.id,publish:created.value.tag}})
}
function exportPackage(v:Version){offline.value?.open(v)}
defineExpose({open,exportPackage})
</script>
<template>
  <OfflinePackage v-if="isApp(item)" ref="offline" :item="item"/>
  <ReleaseWizard v-if="publishable(item)&&(!isApp(item)||route.path==='/release')" ref="wizard"/>
  <ElDialog v-model="visible" :title="created?'版本创建成功':mode" :width="created?'440px':'680px'" class="lc-dialog" append-to-body align-center destroy-on-close :close-on-click-modal="false">
    <div v-if="created" class="success" role="status">
      <CircleCheck :size="30" color="#19ad80"/>
      <div>
        <strong>{{item.config.name}} · {{created.tag}}</strong>
        <p class="lc-note">{{b.directory.publish?'版本已保存，线上内容保持不变。点击「继续发布」选择发布方式。':'已保存版本，可由有发布权限的成员在「发布管理」中发布。'}}</p>
      </div>
    </div>
    <div v-else class="lc-form">
      <div class="lc-box">
        <b>{{ item.config.name }} · {{ version?.tag||(mode==='创建版本'?tag:'当前草稿') }}</b>
        <template v-if="version">
          <span>{{ version.note||'暂无版本说明' }}</span>
          <span class="lc-note">{{ version.author||b.directory.creator(b.directory.current) }} · {{ version.time }} · {{ task?status(task):'未评测' }}</span>
        </template>
        <span v-else-if="mode==='创建版本'">保存当前草稿并锁定依赖版本。创建后可前往「发布管理」发布，后续修改需另建版本。</span>
      </div>
      <template v-if="mode==='创建版本'">
        <span v-if="plan.needed.length" class="lc-note">将同时为以下依赖创建首个版本，仅使用已保存的内容，不会单独发布。<br/>{{ plan.needed.map(x=>x.config.name).join('、') }}</span>
        <label class="lc-field">版本号<input v-model.trim="tag" maxlength="22" placeholder="v1.0.0"/></label>
        <label class="lc-field">版本说明<textarea v-model="note" rows="2" maxlength="200" placeholder="简要说明本次变更（选填）"/></label>
      </template>
      <template v-else-if="mode==='版本详情'&&version">
        <details class="lc-box"><summary>查看只读快照</summary><pre>{{ JSON.stringify(JSON.parse(version.content),null,2) }}</pre></details>
        <details v-if="history.length" class="lc-box"><summary>发布记录（{{ history.length }}）</summary>
          <span v-for="r in history" :key="r.at">{{ r.action }} · {{ r.error||'成功' }} · {{ r.actor||b.directory.creator(b.directory.current) }} · {{ dateLabel(r.at,true) }}</span>
        </details>
      </template>
      <label v-else-if="versions.length" class="lc-field">对比基准
        <select v-model="baseTag"><option value="">空白配置</option><option v-for="v in versions.filter(v=>v.tag!==version?.tag)" :key="v.tag">{{ v.tag }}</option></select>
      </label>
      <span v-if="issue" class="lc-error">{{ issue }}</span>
      <VersionDiff :item="item" :version="version" :base="base"/>
    </div>
    <template #footer>
      <template v-if="created">
        <ElButton @click="visible=false">完成</ElButton>
        <ElButton @click="exportPackage(created)">导出离线包</ElButton>
        <ElButton v-if="b.directory.publish" type="primary" @click="continuePublish">继续发布</ElButton>
      </template>
      <template v-else>
        <ElButton @click="visible=false">{{ mode==='创建版本'?'取消':'关闭' }}</ElButton>
        <ElButton v-if="version" @click="download(item,version,b.w.objects)">导出版本</ElButton>
        <ElButton v-if="version&&isApp(item)" type="primary" @click="exportPackage(version)">导出离线包</ElButton>
        <ElButton v-if="mode==='创建版本'" type="primary" :disabled="!!issue" @click="create">确认创建</ElButton>
      </template>
    </template>
  </ElDialog>
</template>
<style scoped>
.success { display:flex; align-items:flex-start; gap:12px; padding:6px 0 10px }
.success svg { flex:none }
.success strong { font-size:15px; color:#202735 }
.success p { margin:6px 0 0; line-height:1.65 }
</style>

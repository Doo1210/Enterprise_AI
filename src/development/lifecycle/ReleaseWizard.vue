<script setup lang="ts">
import { useReleaseHistory } from './useReleaseHistory'
import { computed, ref } from 'vue'
import { ElButton, ElDialog, ElMessage, ElOption, ElSelect } from 'element-plus'
import { CircleAlert, CircleCheck } from 'lucide-vue-next'
import { assistantIconOptions } from '@/business/assistantIcons'
import { kinds, type Resource, type Version, type ReleaseSettings } from '../smart/objects'
import { useBuilder } from '../smart/store'
import ObjectIcon from '../smart/ObjectIcon.vue'
import VersionDiff from './VersionDiff.vue'
import PublishMethods from './PublishMethods.vue'
import ChannelAccess from './ChannelAccess.vue'
import { available, enterprise, prepare, title, targetIssue, type Method, type Target } from './channels'
import { changes, hasVersion, snapshots } from './versions'
import { objectLink, status } from './quality'
import { currentRelease, defaults, inspect, isApp, publishable, scopeText, usePublications, wasLive, type Action, type Submission } from './publication'

const showHistory=useReleaseHistory()
const b=useBuilder(),pub=usePublications()
const emit=defineEmits<{done:[result:Submission]}>()
const visible=ref(false),step=ref(0),id=ref(''),tag=ref(''),note=ref('')
const mode=ref<Action>(),fixed=ref(false),existing=ref<Submission>()
const form=ref<ReleaseSettings>()
const steps=['选择版本','发布检查','发布设置','确认信息']
const choices=ref<Resource[]>()
const items=computed(()=>b.w.objects.filter(o=>publishable(o)&&hasVersion(o)&&(!choices.value||choices.value.includes(o))))
const item=computed(()=>items.value.find(x=>x.id===id.value))
const locked=computed(()=>mode.value==='修改范围'||mode.value==='下架')
const versions=computed(()=>{
  const o=item.value
  if(!o)return []
  if(locked.value)return o.versions.slice(0,1)
  return snapshots(o).filter(v=>mode.value!=='回滚发布'||(wasLive(o,v)&&v.tag!==o.versions[0]?.tag))
})
const version=computed(()=>versions.value.find(x=>x.tag===tag.value))
const action=computed<Action>(()=>{
  const o=item.value,v=version.value
  if(!o||!v)return '首次发布'
  if(!o.versions.length)return currentRelease(o)?'重新发布':'首次发布'
  if(locked.value)return mode.value!
  if(v.tag===o.versions[0]?.tag)return '重新发布'
  return wasLive(o,v)?'回滚发布':'发布'
})
const checks=computed(()=>item.value&&version.value&&action.value!=='下架'?inspect(b.w.objects,item.value,version.value,b.grantIssue):[])
const task=computed(()=>b.quality.tasks.find(t=>t.object===id.value&&t.version===tag.value))
const people=computed(()=>[...b.directory.people.values()].filter(u=>u.status!=='disabled'))
const recipients=computed(()=>form.value?.scope==='指定部门'?[...new Set(people.value.map(u=>u.department).filter(Boolean))]:people.value.map(u=>u.name+'（'+u.loginName+'）'))
const result=ref<Submission>()
const targets=ref<Target[]>([])
const selected=ref<Method[]>([])
const chosen=computed(()=>targets.value.filter(t=>selected.value.includes(t.type)))
const appMode=computed(()=>item.value&&isApp(item.value)&&!locked.value)
const details=ref(false)
const bases=computed(()=>[...new Set(chosen.value.map(t=>t.previous).filter(Boolean))])
const compareTag=ref('')
const base=computed(()=>{
  const tag=bases.value.includes(compareTag.value)?compareTag.value:bases.value[0]
  return item.value?.versions.find(v=>v.tag===tag)||item.value?.versions[0]
})
const summary=computed(()=>{
  const o=item.value,v=version.value
  if(!o||!v)return ''
  const diff=changes(o,b.find,v,base.value??null)
  const deps=v.dependencies||[]
  const names=diff.slice(0,3).map(x=>x.name).join('、')
  const text=diff.length?names+(diff.length>3?'等':'')+'（'+diff.length+' 项）':'配置无变化'
  return [text,deps.length?'锁定 '+deps.length+' 个依赖版本':''].filter(Boolean).join('　·　')
})
function waiting(t:Target){
  return result.value?.status==='待审批'||t.type===enterprise
}
function records(){
  visible.value=false
  showHistory(id.value)
}
const confirmEnterprise=computed(()=>action.value==='下架'&&b.quality.channels.some(c=>c.type===enterprise&&c.object===id.value&&c.enabled))
const invalid=computed(()=>{
  const f=form.value
  if(!item.value||!version.value||!f)return '请先创建版本'
  if(appMode.value){
    if(targets.value.every(t=>pub.blocked(id.value,[t])))return '已有待审批的申请，请先处理或撤回。'
    if(!chosen.value.length)return '请选择发布方式'
    if(pub.blocked(id.value,chosen.value))return '所选渠道有待审批的申请，请先处理或撤回。'
    const issue=checks.value.find(t=>t.error)
    if(issue)return issue.name+' · '+issue.error
    return chosen.value.map(targetIssue).find(Boolean)||''
  }
  if(pub.pending(id.value))return '该对象已有待审批的申请，请先处理或撤回。'
  if(step.value>=1&&checks.value.some(x=>x.error))return '检查未通过，请修复后再发布。'
  if(step.value>=2&&action.value!=='下架'){
    if(!f.name.trim())return '请输入展示名称'
    if(f.scope.startsWith('指定')&&!f.recipients.length)return '请选择发布范围'
    if(f.recipients.some(s=>!recipients.value.includes(s)))return '请重新选择有效的部门或成员'
    if(action.value==='修改范围'&&scopeText(f)===scopeText(currentRelease(item.value)?.settings||defaults(item.value,version.value)))return '请修改发布范围'
  }
  return ''
})
function settings(){
  const o=item.value,v=version.value
  if(!o||!v){form.value=undefined;return}
  if(appMode.value){
    form.value=defaults(o,v)
    compareTag.value=''
    details.value=false
    targets.value=available(o).map(type=>prepare(b.quality.channels,o,type))
    const first=!b.quality.channels.some(c=>c.object===o.id&&!c.draft)
    selected.value=first&&!pub.blocked(o.id,[targets.value[0]])?['体验链接']:[]
    note.value=(v.note||'').slice(0,200)
    return
  }
  const prev=currentRelease(o)?.settings
  const initial=defaults(o,v)
  form.value=prev?{...prev,recipients:[...prev.recipients]}:initial
  note.value=locked.value?'':v.note||''
}
function choose(v?:Version){
  tag.value=(v||versions.value[0])?.tag||''
  settings()
}
function open(o?:Resource,v?:Version,operation?:Action,request?:Submission,options?:Resource[]){
  if(!b.directory.publish)return
  choices.value=options
  step.value=0
  result.value=undefined
  mode.value=operation
  fixed.value=!!o
  existing.value=request
  id.value=(o||items.value.find(x=>isApp(x)&&x.candidates?.length)||items.value.find(isApp)||items.value[0])?.id||''
  choose(v)
  if(!version.value)return ElMessage.warning('没有可用的发布版本，请先创建版本。')
  if(request&&request.tag===tag.value){
    form.value={...request.settings,recipients:[...request.settings.recipients]}
    note.value=request.note
    if(request.targets){
      selected.value=request.targets.map(t=>t.type)
      targets.value=targets.value.map(t=>{
        const saved=request.targets?.find(x=>x.type===t.type)
        return saved&&t.type!=='体验链接'?{...saved,previous:t.previous}:t
      })
    }
  }
  visible.value=true
}
function submit(draft=false){
  if(!form.value||!version.value||!b.directory.publish||(!draft&&invalid.value))return
  const submitted=pub.submit({targets:appMode.value?chosen.value:undefined,object:id.value,tag:tag.value,settings:form.value,note:note.value.trim(),action:action.value},b.w.objects,b.quality,draft,existing.value)
  if(!submitted)return ElMessage.warning('发布状态发生变化，请重新打开弹窗')
  b.persist()
  if(appMode.value&&!draft){
    result.value=submitted
    return
  }
  visible.value=false
  if(submitted.error)ElMessage.error(submitted.error)
  else ElMessage.success(draft?'已暂存发布设置，可在发布记录中继续编辑':submitted.status==='待审批'?'已提交审批':submitted.action+'成功')
  emit('done',submitted)
}
defineExpose({open})
</script>

<template>
  <ElDialog v-model="visible" :title="result?'发布结果':appMode?'发布应用':mode||'发起发布'" :width="appMode?'760px':'660px'" class="lc-dialog" append-to-body align-center destroy-on-close :close-on-click-modal="false">
    <div v-if="appMode&&item" class="lc-form app-release">
      <template v-if="result">
        <div class="outcome">
          <component :is="result.error?CircleAlert:CircleCheck" :color="result.error?'#c33e35':'#19ad80'" :size="36"/>
          <b>{{result.error?'发布失败':result.status==='待审批'?'已提交审批':chosen.some(waiting)?'已发布，企业版本待审批':'发布完成'}}</b>
          <span class="lc-note">{{form?.name}} · {{tag}}</span>
        </div>
        <div v-for="t in chosen" :key="t.type" class="lc-row outcome-row">
          <b>{{title(t.type)}}</b>
          <span v-if="waiting(t)" class="lc-state lc-warn">已提交，待审批</span>
          <span v-else-if="result.error" class="lc-state lc-bad">失败</span>
          <span v-else class="lc-state lc-good">已生效</span>
          <ChannelAccess v-if="waiting(t)||!result.error" result :id="id" :target="t" :pending="waiting(t)" @navigate="visible=false"/>
        </div>
        <span v-if="result.error" class="lc-error">{{result.error}}</span>
        <span class="lc-note">{{selected.includes('体验链接')?'体验链接公开访问，无需登录。':'当前为本地模拟。'}}</span>
      </template>
      <template v-else>
        <div class="lc-row identity">
          <ObjectIcon :kind="item.kind" :size="19"/>
          <strong v-if="fixed">{{form?.name||item.config.name}}</strong>
          <label v-else class="lc-field pick"><select aria-label="发布对象" v-model="id" @change="choose()">
            <option v-for="o in items" :key="o.id" :value="o.id">{{o.config.name}} · {{kinds[o.kind].title}}</option>
          </select></label>
          <label v-if="versions.length" class="lc-field lc-end version-choice">发布版本<select aria-label="发布版本" v-model="tag" @change="settings">
            <option v-for="v in versions" :key="v.tag" :value="v.tag">{{v.tag}}</option>
          </select></label>
        </div>
        <template v-if="version">
          <div>
            <div class="lc-row"><h3>待发布内容</h3><button class="lc-link lc-end" @click="details=!details">{{details?'收起详情':'查看变更详情'}}</button></div>
            <div class="summary lc-note">{{summary}}</div>
            <div v-if="b.dirty(item)||item.saved!==version.content" class="version-note">
              本次仅发布 {{version.tag}}，不含当前草稿修改。要发布草稿中的改动，请先在应用开发中创建新版本。
            </div>
            <div v-if="details" class="lc-form details">
              <div class="lc-row"><b>版本评测</b>{{task?status(task):'未评测'}}<span class="lc-end lc-note">{{checks.length}} 个对象已检查</span></div>
              <label v-if="bases.length>1" class="lc-field">对比基准<select :value="base?.tag" @change="compareTag=($event.target as HTMLSelectElement).value"><option v-for="opt in bases" :key="opt">{{opt}}</option></select></label>
              <VersionDiff :item="item" :version="version" :base="base"/>
            </div>
          </div>
          <label class="lc-field description"><h3>发布说明</h3><textarea aria-label="发布说明" rows="3" maxlength="200" v-model="note" placeholder="请填写本次发布说明（选填）"/><small>{{note.length}}/200</small></label>
          <PublishMethods v-model="selected" :key="id+tag" :item="item" :targets="targets" :tag="tag"/>
        </template>
        <RouterLink v-else class="lc-link" :to="objectLink(item)" @click="visible=false">前往应用开发</RouterLink>
        <span v-if="version&&invalid&&invalid!=='请选择发布方式'" class="lc-error">{{invalid}}</span>
      </template>
    </div>
    <div v-else class="lc-form">
      <ol class="steps"><li v-for="(s,i) in steps" :key="s" :class="{active:i<=step}"><span>{{ i+1 }}</span>{{ s }}</li></ol>
      <template v-if="step===0">
        <label class="lc-field">发布对象
          <select v-model="id" :disabled="fixed" @change="choose()"><option v-for="o in items" :key="o.id" :value="o.id">{{ o.config.name }} · {{ kinds[o.kind].title }}</option></select>
        </label>
        <label v-if="versions.length" class="lc-field">发布版本
          <select v-model="tag" :disabled="locked" @change="settings"><option v-for="v in versions" :key="v.tag" :value="v.tag">{{ v.tag }} {{ v.tag===item?.versions[0]?.tag?'（线上版本）':'' }} · {{ v.note||v.time }}</option></select>
        </label>
        <RouterLink v-else-if="item" class="lc-link" :to="{...objectLink(item),query:{object:id,section:'versions'}}" @click="visible=false">前往版本管理</RouterLink>
        <div v-if="item&&version" class="lc-box">
          <b>{{ action }} · {{ version.tag }}</b>
          <span>{{ version.note||'暂无版本说明' }}</span>
          <span class="lc-note">{{ version.author||b.directory.creator(b.directory.current) }} · {{ version.time }}</span>
        </div>
        <span class="lc-note">仅使用已创建的版本。草稿中的修改不会随本次发布生效。</span>
      </template>
      <template v-else-if="step===1">
        <b>{{ item?.config.name }} · {{ tag }}</b>
        <div v-if="action==='下架'" class="lc-box">下架后线上渠道将无法使用该对象，版本和草稿仍保留。</div>
        <template v-else>
          <div class="lc-box">
            <div v-for="t in checks" :key="t.id" class="lc-row">
              <component :is="t.error?CircleAlert:CircleCheck" :size="16" :color="t.error?'#bb3e35':'#17976c'"/>
              {{ t.name }} · {{ t.detail.split(' · ').slice(0,2).join(' · ') }}
              <span class="lc-end" :class="t.error?'lc-error':'lc-note'">{{ t.error||'检查通过' }}</span>
            </div>
          </div>
          <span class="lc-note">已检查配置、锁定的依赖版本与企业资源授权。内部依赖无需单独发布。</span>
          <div class="lc-row"><b>版本评测</b>{{ task?status(task):'尚未评测' }}
            <span v-if="!task||status(task)==='未达标'" class="lc-note">建议评测达标后再发布，可继续。</span>
          </div>
        </template>
      </template>
      <template v-else-if="form&&item">
        <template v-if="step===2">
          <template v-if="!locked">
            <div class="lc-grid">
              <label class="lc-field">展示名称<input v-model.trim="form.name" maxlength="60"/></label>
              <label class="lc-field">分类<select v-model="form.category"><option v-for="x in ['通用','研发设计','生产制造','采购供应','办公协作','其他']" :key="x">{{ x }}</option></select></label>
            </div>
            <div class="lc-row">图标<button v-if="item.kind!=='agents'" class="icon" aria-label="默认图标" :aria-pressed="!form.icon" @click="form.icon=''"><component :is="kinds[item.kind].icon" :size="18"/></button><button v-for="x in assistantIconOptions" :key="x.id" :title="x.label" :aria-label="x.label" :aria-pressed="form.icon===x.id" class="icon" @click="form.icon=x.id"><component :is="x.icon" :size="18"/></button></div>
            <label class="lc-field">简介<textarea v-model="form.description" rows="2" maxlength="300"/></label>
          </template>
          <label v-if="action!=='下架'" class="lc-field">发布范围
            <select v-model="form.scope" @change="form.recipients=[]"><option v-for="s in isApp(item)?['全企业','指定部门','指定成员']:['企业共享']" :key="s">{{ s }}</option></select>
          </label>
          <ElSelect v-if="action!=='下架'&&form.scope.startsWith('指定')" v-model="form.recipients" multiple filterable :placeholder="'请选择'+form.scope.slice(2)">
            <ElOption v-for="s in recipients" :key="s" :value="s"/>
          </ElSelect>
          <label class="lc-field">{{ action==='下架'?'下架原因':'发布说明' }}<textarea v-model="note" rows="2" maxlength="300" placeholder="补充本次变更的说明"/></label>
        </template>
        <div v-else class="lc-box">
          <b>{{ form.name }} · {{ action }}</b>
          <span>线上版本　{{ item.versions[0]?.tag||'未上线' }} → {{ action==='下架'?'下架':tag }}</span>
          <span v-if="action!=='下架'">发布范围　{{ scopeText(form) }}</span>
          <span v-else-if="isApp(item)">影响范围　全部线上渠道</span>
          <span>发布说明　{{ note||'—' }}</span>
          <span>生效方式　{{ pub.approval||confirmEnterprise?'管理员审批通过后生效':'确认后立即生效' }}</span>
        </div>
        <span class="lc-note">{{ confirmEnterprise?'企业版本下架后，员工将无法打开该应用。':'当前空间模拟发布，不改变应用平台的实际使用权限。' }}</span>
      </template>
      <span v-if="invalid" class="lc-error">{{ invalid }}</span>
    </div>
    <template #footer>
      <div v-if="result" class="lc-row">
        <ElButton class="lc-end" @click="records">查看发布记录</ElButton>
        <ElButton v-if="result.error" @click="selected=result.targets?.map(t=>t.type)||[];result=undefined">重试</ElButton>
        <ElButton type="primary" @click="visible=false">完成</ElButton>
      </div>
      <div v-else-if="appMode" class="lc-row publish-footer">
        <span class="lc-note">已选择 {{version?selected.length:0}} 种发布方式</span>
        <ElButton class="lc-end" v-if="version" text :disabled="!selected.length" @click="submit(true)">暂存发布设置</ElButton>
        <ElButton :class="{'lc-end':!version}" @click="visible=false">取消</ElButton>
        <ElButton type="primary" :disabled="!!invalid" @click="submit()">{{pub.approval?'提交审批':selected.length===1&&selected[0]===enterprise?'提交至企业':action==='回滚发布'?'确认回滚':'确认发布'}}</ElButton>
      </div>
      <div v-else class="lc-row">
        <ElButton v-if="version&&!pub.pending(id)" text @click="submit(true)">暂存发布设置</ElButton>
        <span class="lc-end"/>
        <ElButton @click="step?step--:visible=false">{{ step?'上一步':'取消' }}</ElButton>
        <ElButton v-if="step<3" type="primary" :disabled="!!invalid" @click="step++">下一步</ElButton>
        <ElButton v-else type="primary" :disabled="!!invalid" @click="submit()">{{ pub.approval||confirmEnterprise?'提交审批':action==='下架'?'确认下架':action==='修改范围'?'确认修改':action==='回滚发布'?'确认回滚':'确认发布' }}</ElButton>
      </div>
    </template>
  </ElDialog>
</template>
<style scoped>
.app-release { gap:20px; grid-template-columns:minmax(0,1fr) }
.identity { padding:12px 14px; background:#f6f8fc; border-radius:8px; gap:10px }
.identity strong { font-size:15px; color:#1c2536 }
.identity select { min-height:32px; padding:5px 10px }
.pick { flex:1; min-width:120px }
.version-choice { display:flex; flex-direction:row; align-items:center; white-space:nowrap }
.version-note { margin-top:6px; font-size:13px; color:#915300 }
.summary { margin-top:6px }
.details { margin-top:14px; font-size:13px }
.description { position:relative; gap:9px }
.app-release .lc-field.description textarea:not(.el-input__inner) { padding:10px 12px 24px; resize:none; font-weight:400 }
.description small { position:absolute; bottom:5px; right:12px; font-size:12px; color:#8290a5 }
.outcome { display:grid; justify-items:center; gap:6px; padding:6px 0 }
.outcome b { font-size:18px }
.outcome-row { border-bottom:1px solid #e7ebf1; padding-bottom:16px }
.outcome-row b { min-width:160px; font-weight:500 }

@media(max-width:475px) {
  .publish-footer .lc-note { display:none }
  .publish-footer { gap:5px }
  .publish-footer :deep(.el-button) { padding-inline:9px }
  .app-release { gap:15px }
  .outcome-row b { min-width:0 }
}
.steps { display:flex; gap:8px; margin:0 0 6px; padding:0; list-style:none }
.steps li { display:flex; gap:6px; flex:1; align-items:center; color:#727e90; font-size:13px }
.steps span,.icon { display:grid; place-items:center; border-radius:50%; background:#f3f5f9; width:23px; height:23px; flex:none }
.steps .active { color:var(--el-color-primary) }
.active span,.icon[aria-pressed=true] { background:var(--el-color-primary); color:white }
.icon { width:32px; height:32px; border-radius:8px }
.icon:hover { outline:1px solid var(--el-color-primary) }
@media(max-width:520px){ .steps li { flex-direction:column; font-size:12px } }
</style>

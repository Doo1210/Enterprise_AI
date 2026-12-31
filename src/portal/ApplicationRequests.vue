<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {useRoute,useRouter} from 'vue-router'
import {ElDialog,ElDrawer,ElInput,ElButton,ElEmpty,ElTag,ElMessage,ElMessageBox} from 'element-plus'
import {Clock3,Bot,PanelsTopLeft} from 'lucide-vue-next'
import {portalId,useApplicationAccess} from '@/business/stores/applicationAccess'
import {requestLabels,type UseRequest} from '@/business/applicationPolicy'
import {usePlatformStore} from '@/business/stores/platform'
import {usePortal} from './store'
import {useWorkbenchVersions} from './workbenchVersions'
const emit=defineEmits<{install:[id:string]}>()
const route=useRoute(), router=useRouter()
const p=usePlatformStore(),access=useApplicationAccess(),portal=usePortal(),versions=useWorkbenchVersions()
const showing=ref(false),selected=ref(''),purpose=ref(''),highlight=ref(''),filter=ref('')
const app=computed(()=>access.apps.get(selected.value))
const last=computed(()=>access.latest(selected.value))
const records=computed(()=>access.mine.filter(r=>!filter.value||filter.value===r.status)
  .sort((a,b)=>Number(b.id===highlight.value)-Number(a.id===highlight.value)))
const time=(value:string)=>new Date(value).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})
function history(id=''){
  filter.value=''
  highlight.value=id
  showing.value=true
}
watch(()=>route.query.requests,id=>{if(typeof id==='string')history(id)},{immediate:true})
watch(()=>p.currentUser.id,()=>{showing.value=false;selected.value='';purpose.value=''})
function close(){
  showing.value=false
  if(route.query.requests)router.replace({query:{...route.query,requests:undefined}})
}
function open(id:string){
  const prev=access.latest(id)
  if(prev?.status==='pending')return history(prev.id)
  purpose.value=prev?.purpose||''
  selected.value=id
}
function submit(){
  const error=access.submit(selected.value,purpose.value)
  if(error)return ElMessage.warning(error)
  if(showing.value)history(access.latest(selected.value)?.id)
  selected.value=''
  ElMessage.success('申请已提交，可在「我的申请」查看进度')
}
async function withdraw(r:UseRequest){
  if(await ElMessageBox.confirm('撤回对「'+r.name+'」的使用申请？','撤回申请',{confirmButtonText:'确认撤回',cancelButtonText:'取消'}).catch(()=>false)){
    access.withdraw(r.id)
    ElMessage.success('已撤回申请')
  }
}
function action(r:UseRequest){
  if(access.latest(r.appId)?.id!==r.id)return ''
  if(r.status==='pending')return '撤回申请'
  if(access.eligible(r.appId))return '重新申请'
  const id=portalId(r.appId,r.kind)
  if(r.kind==='智能体')return portal.allAgents.some(a=>a.id===id)?'立即对话':''
  return portal.allBoards.some(b=>b.id===id)?versions.isInstalled(id)?'立即使用':'立即安装':''
}
function run(r:UseRequest){
  if(r.status==='pending')return withdraw(r)
  if(access.eligible(r.appId))return open(r.appId)
  const id=portalId(r.appId,r.kind)
  if(r.kind==='智能体')return router.push(portal.newConversation(id))
  if(versions.isInstalled(id))return router.push(portal.boardPath(id))
  close()
  emit('install',id)
}
defineExpose({open,history})
</script>
<template>
  <ElDrawer title="我的申请" :model-value="showing" append-to-body size="min(480px,100vw)" @update:model-value="value=>{if(!value)close()}">
    <div class="records">
      <nav aria-label="申请状态">
        <button v-for="(name,key) in {'':'全部',...requestLabels}" :key="key" :aria-pressed="filter===key" @click="filter=key">{{ name }}</button>
      </nav>
      <ElEmpty v-if="!records.length" description="暂无申请记录" :image-size="80"/>
      <article v-for="r in records" :key="r.id" :class="{highlight:r.id===highlight}">
        <header><strong>{{ r.name }}</strong>
          <ElTag size="small" :type="r.status==='pending'?'warning':r.status==='approved'?'success':r.status==='rejected'?'danger':'info'">{{ requestLabels[r.status] }}</ElTag>
        </header>
        <small>{{ r.kind }} · {{ time(r.submittedAt) }} 提交</small>
        <p>申请用途　{{ r.purpose }}</p>
        <p v-if="r.note">{{ r.status==='rejected'?'未通过原因':'处理说明' }}　{{ r.note }}</p>
        <footer><small v-if="r.reviewedAt">{{ r.reviewer }} · {{ time(r.reviewedAt) }}</small>
          <ElButton v-if="action(r)" size="small" :type="r.status==='pending'?'default':'primary'" plain @click="run(r)">{{ action(r) }}</ElButton>
          <small v-else-if="r.status==='approved'&&access.latest(r.appId)?.id===r.id">当前不可用</small>
        </footer>
      </article>
    </div>
  </ElDrawer>
  <ElDialog v-if="app" :model-value="true" :title="last?.status==='rejected'?'重新申请':'申请使用'" append-to-body align-center width="min(460px,94vw)" @close="selected=''">
    <div class="request-form">
      <header><component :is="app.type==='工作台'?PanelsTopLeft:Bot" :size="20"/><strong>{{ app.name }}</strong> {{ app.type==='工作台'?'工作台':'智能体' }}</header>
      <p>申请人　{{ p.currentUser.name }} · {{ p.currentUser.department }}</p>
      <p v-if="last?.status==='rejected'" class="reason">未通过原因　{{ last.note }}</p>
      <label for="use-purpose">申请用途 <i>*</i></label>
      <ElInput id="use-purpose" v-model="purpose" type="textarea" aria-label="申请用途" :rows="4" maxlength="300" show-word-limit placeholder="请说明要使用该应用完成的工作"/>
      <small><Clock3 :size="14"/>审批通过后{{ app.type==='工作台'?'可安装或使用工作台':'即可发起对话' }}，可在「我的申请」查看进度。</small>
    </div>
    <template #footer><ElButton @click="selected=''">取消</ElButton><ElButton type="primary" :disabled="!purpose.trim()" @click="submit">提交申请</ElButton></template>
  </ElDialog>
</template>
<style scoped>
.records,.request-form{display:grid;gap:14px;color:#2b3342;font-size:14px;overflow-wrap:anywhere}
.records nav,.records header,.records footer,.request-form header,.request-form small{display:flex;align-items:center;gap:8px}
.records nav{flex-wrap:wrap;gap:4px}
.records nav button{font-size:13px;color:#616977;padding:6px 9px;border-radius:8px}
.records nav [aria-pressed=true]{color:var(--el-color-primary);background:var(--el-color-primary-light-9)}
.records article{border:1px solid #e2e6ed;border-radius:12px;padding:16px;display:grid;gap:10px;min-width:0}
.records .highlight{border-color:#91aafa}
.records header{justify-content:space-between}
.records strong,.request-form strong{font-size:16px}
.records footer{flex-wrap:wrap}
.records footer button{margin-left:auto}
.records small,.request-form small{color:#687386;font-size:13px}
.records p,.request-form p{line-height:1.6;margin:0}
.request-form{max-height:64dvh;overflow:auto}
.request-form header,.reason{padding:14px;background:#f4f7fc;border-radius:10px}
.request-form header svg{color:var(--el-color-primary)}
.request-form label i,.reason{color:#b94a2f}
</style>

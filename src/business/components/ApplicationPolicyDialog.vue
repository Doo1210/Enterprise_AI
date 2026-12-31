<script setup lang="ts">
import {computed,reactive,ref} from 'vue'
import {ElButton,ElDialog,ElRadio,ElRadioGroup,ElSelect,ElOptionGroup,ElOption,ElMessage,ElMessageBox} from 'element-plus'
import {usePlatformStore} from '../stores/platform'
import {useApplicationAccess} from '../stores/applicationAccess'
const props=defineProps<{id:string}>()
const emit=defineEmits<{close:[]}>()
const p=usePlatformStore(),access=useApplicationAccess()
const app=computed(()=>access.apps.get(props.id)!)
const draft=reactive(access.draft(app.value))
const original=JSON.stringify(p.applicationAccess.rules[props.id])
const approved=[...draft.approved]
const summary=computed(()=>{
  const decisions=access.users.map(u=>p.applicationDecision(props.id,u.id,draft))
  const lost=app.value.memberIds.filter(id=>p.applicationDecision(props.id,id,draft)!=='use')
  return {direct:decisions.filter(d=>d==='use').length,apply:decisions.filter(d=>d==='request').length,lost}
})
const saving=ref(false)
async function save(){
  if(saving.value)return
  if(!draft.everyone&&!draft.scope.length)return ElMessage.warning('请指定开放范围')
  saving.value=true
  try{
    if(summary.value.lost.length){
      const names=p.users.filter(u=>summary.value.lost.includes(u.id)).slice(0,4).map(u=>u.name)
      const confirmed=await ElMessageBox.confirm(names.join('、')+' 等 '+summary.value.lost.length+' 人将失去当前使用权限，相关入口将从侧栏移除。','确认调整使用权限',{confirmButtonText:'确认保存',cancelButtonText:'取消',type:'warning'}).catch(()=>false)
      if(!confirmed)return
    }
    if(original!==JSON.stringify(p.applicationAccess.rules[props.id]))return ElMessage.warning('授权已变化，请重新打开后配置')
    const error=access.save(props.id,draft)
    if(error)return ElMessage.warning(error)
    ElMessage.success('使用方式已保存')
    emit('close')
  }finally{saving.value=false}
}
</script>
<template>
  <el-dialog :model-value="true" title="管理授权" width="min(560px,94vw)" append-to-body align-center :close-on-click-modal="false" @close="emit('close')">
    <div class="rule-form">
      <header><strong>{{ app.name }}</strong> · {{ app.type==='工作台'?'工作台':'智能体' }}</header>
      <section><b>使用方式</b>
        <div class="choices">
          <button v-for="mode in (['直接使用','申请使用'] as const)" :key="mode" :aria-pressed="draft.mode===mode" @click="draft.mode=mode">{{ mode }}</button>
        </div>
      </section>
      <section><b>开放范围</b>
        <el-radio-group v-model="draft.everyone" aria-label="开放范围"><el-radio :value="true">全体成员</el-radio><el-radio :value="false">指定范围</el-radio></el-radio-group>
        <el-select v-if="!draft.everyone" v-model="draft.scope" aria-label="指定开放范围" multiple filterable collapse-tags collapse-tags-tooltip :max-collapse-tags="4" placeholder="选择部门、用户分组或成员">
          <el-option-group v-for="group in access.labels" :key="group.label" :label="group.label">
            <el-option v-for="opt in group.options" :key="opt.key" :value="opt.key" :label="opt.name"/>
          </el-option-group>
        </el-select>
      </section>
      <template v-if="draft.mode==='申请使用'">
        <section><b>审批人</b>
          <el-select v-model="draft.reviewer" aria-label="审批人" placeholder="任一有审批权限的管理员">
            <el-option value="" label="任一有审批权限的管理员"/>
            <el-option v-for="u in access.reviewers" :key="u.id" :value="u.id" :label="u.name"/>
          </el-select>
        </section>
        <section><b>免审批范围（可选）</b>
          <el-select v-model="draft.exempt" aria-label="免审批范围" multiple filterable collapse-tags :max-collapse-tags="4" placeholder="选择部门、用户分组或成员">
            <el-option-group v-for="group in access.labels" :key="group.label" :label="group.label">
              <el-option v-for="opt in group.options" :key="opt.key" :value="opt.key" :label="opt.name"/>
            </el-option-group>
          </el-select>
          <small>仅开放范围内生效。已单独授权或审批通过的成员可直接使用。</small>
        </section>
        <section v-if="approved.length"><b>审批通过的成员</b>
          <el-select v-model="draft.approved" multiple aria-label="审批通过的成员" placeholder="保存后收回已移除成员的审批授权">
            <el-option v-for="id in approved" :key="id" :label="p.users.find(u=>u.id===id)?.name||id" :value="id"/>
          </el-select>
        </section>
      </template>
      <footer>直接使用 {{ summary.direct }} 人　需申请 {{ summary.apply }} 人
        <span v-if="summary.lost.length">　将收回 {{ summary.lost.length }} 人的使用权限</span>
        <small v-if="access.hidden.has(id)">此应用未在应用探索展示，开启展示后成员才可申请。</small>
      </footer>
    </div>
    <template #footer><el-button @click="emit('close')">取消</el-button><el-button type="primary" :loading="saving" @click="save">保存使用方式</el-button></template>
  </el-dialog>
</template>
<style scoped>
.rule-form{display:grid;gap:18px;max-height:65dvh;overflow:auto;padding:2px 5px;color:#283142}
.rule-form header,.rule-form footer{padding:12px 14px;background:#f5f7fb;border-radius:10px}
.rule-form section{display:grid;gap:7px;min-width:0}
.rule-form b{font-weight:600}
.choices{display:flex;gap:12px}
.choices button{flex:1;border:1px solid #dce0e7;padding:11px;border-radius:9px}
.choices [aria-pressed=true]{color:var(--el-color-primary);border-color:currentColor;background:var(--el-color-primary-light-9)}
.rule-form small{display:block;color:#626d80;font-size:12px;line-height:1.6}
.rule-form footer span{color:#ad5312}
</style>

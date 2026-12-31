<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton, ElInput, ElMessage, ElMessageBox } from 'element-plus'
import { Search } from 'lucide-vue-next'
import { useSpaces } from './store'
import { useOrganizationAdminStore } from '@/business/stores/organizationAdmin'
const props=defineProps<{itemId:string}>()
const emit=defineEmits<{close:[]}>()
const d=useSpaces()
const org=useOrganizationAdminStore()
const item=computed(()=>d.enterpriseItems.get(props.itemId))
const teams=computed(()=>d.catalog.filter(s=>!s.personal))
const existing=()=>teams.value.filter(s=>s.grants?.includes(props.itemId)).map(s=>s.id)
const initial=existing()
const picked=ref([...initial])
const query=ref('')
const matches=computed(()=>teams.value.filter(s=>(s.name+' '+d.creator(s)).toLowerCase().includes(query.value.trim().toLowerCase())))
const enabled=computed(()=>teams.value.filter(s=>!s.disabled).map(s=>s.id))
const checked=computed(()=>enabled.value.filter(id=>picked.value.includes(id)).length)
function toggleAll(){
  picked.value=checked.value===enabled.value.length?picked.value.filter(id=>!enabled.value.includes(id)):[...new Set([...picked.value,...enabled.value])]
}
const removed=computed(()=>teams.value.filter(s=>initial.includes(s.id)&&!picked.value.includes(s.id)))
const dirty=computed(()=>!!removed.value.length||picked.value.some(id=>!initial.includes(id)))
defineExpose({dirty})
async function save(){
  if(!org.isAdmin||!dirty.value||!item.value)return
  if(removed.value.length){
    const impacts=removed.value.map(s=>[s.name,...d.references(s,props.itemId)].join(' · '))
    if(!await ElMessageBox.confirm('将撤回以下空间的开发授权，相关引用将无法调试和发布新版本。已上线应用保持不变。 '+impacts.join('，'),'撤回开发授权',{confirmButtonText:'确认撤回',cancelButtonText:'返回'}).catch(()=>false))return
  }
  if(JSON.stringify(initial)!==JSON.stringify(existing()))return ElMessage.warning('授权发生变化，请重新打开后核对。')
  for(const s of teams.value)d.grant(s,props.itemId,picked.value.includes(s.id))
  ElMessage.success('已更新开发授权')
  emit('close')
}
</script>
<template>
  <section v-if="org.isAdmin&&item" class="grant-spaces">
    <p>仅允许在团队空间内引用和调试，应用平台的使用权限保持不变。</p>
    <ElInput v-model="query" :prefix-icon="Search" placeholder="搜索开发空间或所有者" clearable/>
    <label class="all"><input type="checkbox" :disabled="!enabled.length||!item.available" :checked="!!enabled.length&&checked===enabled.length" :indeterminate="checked>0&&checked<enabled.length" @change="toggleAll"/>全部当前可用团队空间</label>
    <div class="teams">
      <label v-for="s in matches" :key="s.id"><input type="checkbox" v-model="picked" :value="s.id" :disabled="(!item.available||!!s.disabled)&&!initial.includes(s.id)"/>
        <span>{{ s.name }}</span><small>{{ s.disabled?'已停用 · ':'' }}{{ d.creator(s) }} · {{ s.members.length }} 人</small></label>
      <p v-if="!matches.length">没有匹配的团队空间</p>
    </div>
    <footer><span>已选 {{ picked.length }} 个空间</span><ElButton @click="emit('close')">取消</ElButton><ElButton type="primary" :disabled="!dirty" @click="save">保存授权</ElButton></footer>
  </section>
</template>
<style scoped>
.grant-spaces{display:flex;flex-direction:column;min-height:0;gap:10px;color:var(--text);font-size:14px}
p,small,footer span{color:var(--muted);font-size:13px;margin:0}
label,footer{display:flex;align-items:center;gap:10px}
label{padding:11px 9px;cursor:pointer;border-radius:6px}
label:hover,.all{background:var(--surface-muted,#f7f8fa)}
small{margin-left:auto;white-space:nowrap}
.teams{min-height:105px;max-height:min(300px,35vh);overflow:auto}
footer{border-top:1px solid var(--line);padding:14px 0;gap:0}
footer span{margin-right:auto}
input{accent-color:var(--accent);flex:none}
</style>

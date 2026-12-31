<script setup lang="ts">
import { usePlatformStore } from '@/business/stores/platform'
import EnterprisePreview from '../lifecycle/EnterprisePreview.vue'
import { computed,ref } from 'vue'
import { ElButton,ElDialog,ElMessage,ElMessageBox } from 'element-plus'
import { Plus,Search } from 'lucide-vue-next'
import { useListPaging } from '@/business/useListPaging'
import ListPagination from '@/business/components/ListPagination.vue'
import PageHeader from './SpaceHeader.vue'
import { grantedItems,memberItems,type EnterpriseItem } from './grants'
import { dateLabel,useSpaces,type Space } from './store'

const props=defineProps<{managed?:Space}>()
const d=useSpaces()
const space=props.managed??d.current
const platform=usePlatformStore()
const previewId=ref('')
const applications=computed(()=>new Map([...platform.organizationAssistants,...platform.workbenches].map(a=>[a.id,a])))
const preview=computed(()=>!props.managed&&d.edit&&rows.value.some(i=>i.id===previewId.value&&i.available)?applications.value.get(previewId.value)?.studio?.view:undefined)
const revocable=computed(()=>!!props.managed&&!space.personal&&platform.currentUser.role==='admin')
const editable=computed(()=>props.managed&&d.canManageTeam(space))
const rows=computed(()=>props.managed?grantedItems(space,d.enterpriseItems):memberItems(space,d.enterpriseItems,platform,d.me))
const paging=useListPaging({directory:space.id+'/grants',rows:true,total:()=>rows.value.length,filters:()=>[]})
const picker=ref(false)
const picked=ref<string[]>([])
const type=ref('')
const search=ref('')
const choices=computed(()=>[...d.enterpriseItems.values()].filter(item=>item.available&&!space.grants?.includes(item.id)))
const matches=computed(()=>choices.value.filter(item=>(!type.value||type.value===item.type)&&item.name.toLowerCase().includes(search.value.trim().toLowerCase())))
function save(){
  if(!editable.value)return
  for(const item of choices.value)if(picked.value.includes(item.id))d.grant(space,item.id,true)
  picker.value=false
  ElMessage.success('已更新开发授权')
}
async function revoke(item:EnterpriseItem){
  const refs=d.references(space,item.id)
  if(await ElMessageBox.confirm((refs.length?'受影响的应用与资源有 '+refs.join('、')+'。':'')+'取消后，依赖「'+item.name+'」的内容无法调试或发布新版本。已上线应用的使用授权保持不变。','取消授权',{confirmButtonText:'确认取消授权',cancelButtonText:'返回'}).catch(()=>false))
    d.grant(space,item.id,false)
}
</script>
<template>
  <PageHeader :managed="managed" title="开发授权">
    <template v-if="editable" #actions>
      <ElButton type="primary" :icon="Plus" @click="picker=true;picked=[];type=search=''">授权应用与资源</ElButton>
    </template>
  </PageHeader>
  <div :ref="paging.bind" class="page-body list-scroll catalog">
    <p class="note">{{ space.personal?'个人空间不参与团队资源授权。':managed?'仅向本团队开放企业应用和资源的开发与调试权限，不改变应用平台的使用权限。':'可在智能体基本信息或工作台的 Agent 配置中引用已授权内容。' }}</p>
    <table v-if="rows.length" class="summary-table" aria-label="已授权应用与资源">
      <thead><tr><th>应用与资源</th><th>类型</th><th>授权时间</th><th>状态</th><th v-if="revocable||d.edit&&!managed">操作</th></tr></thead>
      <tbody><tr v-for="item in paging.slice(rows)" :key="item.id">
        <td class="full">{{ item.name }}</td><td>{{ item.type }} {{ item.version||'' }}</td><td>{{ space.grantedAt?.[item.id]?dateLabel(space.grantedAt[item.id],true):'—' }}</td><td>{{ space.disabled?'空间已停用':item.available?'可用':item.reason||'不可用' }}</td>
        <td v-if="revocable"><button class="text-action" @click="revoke(item)">取消授权</button></td>
        <td v-else-if="d.edit&&!managed"><button v-if="item.available&&applications.get(item.id)?.studio" class="text-action" @click="previewId=item.id">{{ item.type==='工作台'?'预览工作台':'测试智能体' }}</button></td>
      </tr></tbody>
    </table>
    <div v-else class="empty">尚未授权应用或资源</div>
  </div>
  <ElDialog v-if="preview" :model-value="true" :title="preview.name+' · '+preview.tag" width="min(940px,94vw)" append-to-body align-center @close="previewId=''">
    <div style="height:min(590px,69vh);display:flex;flex-direction:column"><EnterprisePreview :view="preview"/></div>
  </ElDialog>
  <ListPagination :paging="paging"/>
  <ElDialog v-model="picker" append-to-body align-center class="spaces-dialog" width="min(500px,94vw)" title="授权应用与资源">
    <div class="space-ui">
      <p class="sp-note">为「{{ space.name }}」选择可用的应用与资源。成员无法查看连接凭据。</p>
      <div class="sp-flex sp-controls"><label class="sp-search"><Search :size="15"/><input v-model="search" placeholder="搜索应用与资源"/></label>
        <select v-model="type" aria-label="资源类型"><option value="">全部类型</option><option v-for="k in new Set(choices.map(item=>item.type))" :key="k">{{ k }}</option></select>
      </div>
      <div class="sp-list">
        <label v-for="item in matches" :key="item.id" class="sp-item"><input v-model="picked" type="checkbox" :value="item.id"/><span class="sp-grow">{{ item.name }}</span><small>{{ item.type }}</small></label>
        <p v-if="!matches.length" class="sp-empty">没有符合条件的可授权资源</p>
      </div>
      <div class="sp-actions"><span class="sp-note">已选 {{ picked.length }} 项</span><button class="sp-button sp-end" @click="picker=false">取消</button><button class="sp-button primary" :disabled="!picked.length" @click="save">确认授权</button></div>
    </div>
  </ElDialog>
</template>
<style scoped src="../smart/catalog.css"></style>
<style scoped src="./management.css"></style>

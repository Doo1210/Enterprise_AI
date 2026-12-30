<script setup lang="ts">
import { computed,ref } from 'vue'
import { ElButton,ElDialog,ElMessage,ElMessageBox } from 'element-plus'
import { Plus,Search } from 'lucide-vue-next'
import { useListPaging } from '@/business/useListPaging'
import ListPagination from '@/business/components/ListPagination.vue'
import PageHeader from './SpaceHeader.vue'
import { grantedItems,type EnterpriseItem } from './grants'
import { useSpaces,type Space } from './store'

const props=defineProps<{managed?:Space}>()
const d=useSpaces()
const space=props.managed??d.current
const editable=computed(()=>props.managed&&d.canManageTeam(space))
const rows=computed(()=>grantedItems(space,d.enterpriseItems))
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
  ElMessage.success('已更新空间资源授权')
}
async function revoke(item:EnterpriseItem){
  if(await ElMessageBox.confirm('取消后，本空间引用「'+item.name+'」的智能体将无法使用它调试。已上线应用的使用授权保持不变。','取消授权',{confirmButtonText:'确认取消授权',cancelButtonText:'返回'}).catch(()=>false))
    d.grant(space,item.id,false)
}
</script>
<template>
  <PageHeader :managed="managed" title="资源授权">
    <template v-if="editable" #actions>
      <ElButton type="primary" :icon="Plus" @click="picker=true;picked=[];type=search=''">授权资源</ElButton>
    </template>
  </PageHeader>
  <div :ref="paging.bind" class="page-body list-scroll catalog">
    <p class="note">{{ space.personal?'个人空间不参与团队资源授权。':managed?'仅向本团队开放企业资源的开发与调试权限，不改变应用平台的使用权限。':'企业管理员授权后，可在智能体基本信息中引用以下资源进行模拟调试。' }}</p>
    <table v-if="rows.length" class="summary-table" aria-label="已授权企业资源">
      <thead><tr><th>企业资源</th><th>类型</th><th>状态</th><th v-if="editable">操作</th></tr></thead>
      <tbody><tr v-for="item in paging.slice(rows)" :key="item.id">
        <td class="full">{{ item.name }}</td><td>{{ item.type }}</td><td>{{ space.disabled?'空间已停用':item.available?'可用':'不可用' }}</td>
        <td v-if="editable"><button class="text-action" @click="revoke(item)">取消授权</button></td>
      </tr></tbody>
    </table>
    <div v-else class="empty">尚未授权企业资源</div>
  </div>
  <ListPagination :paging="paging"/>
  <ElDialog v-model="picker" append-to-body align-center class="spaces-dialog" width="min(500px,94vw)" title="授权资源">
    <div class="space-ui">
      <p class="sp-note">为「{{ space.name }}」选择可用的企业资源。成员无法查看连接凭据。</p>
      <div class="sp-flex sp-controls"><label class="sp-search"><Search :size="15"/><input v-model="search" placeholder="搜索企业资源"/></label>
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

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElSelect, ElOption } from 'element-plus'
import { useOrganizationAdminStore } from '@/business/stores/organizationAdmin'
import { useSpaces } from './store'
const picked=defineModel<string[]>({required:true})
const props=defineProps<{exclude:string[]}>()
const d=useSpaces()
const org=useOrganizationAdminStore()
const groups=computed(()=>org.userGroups.filter(g=>g.enabled))
const notice=ref('')
function addGroup(id:string){
  const group=groups.value.find(g=>g.id===id)
  if(!group)return
  const eligible=new Set(d.eligible.map(u=>u.id))
  const existing=new Set([...props.exclude,...picked.value])
  const skipped=group.memberIds.filter(id=>!eligible.has(id)||existing.has(id))
  const added=group.memberIds.filter(id=>!skipped.includes(id))
  picked.value=[...picked.value,...added]
  notice.value=group.name+' · 已添加 '+added.length+' 人'+(skipped.length?'，已选、已加入或无开发权限，跳过 '+skipped.map(d.nameOf).join('、'):'')
}
</script>
<template>
  <div v-if="groups.length" class="group-picker">
    <ElSelect model-value="" filterable aria-label="按用户分组添加" placeholder="按用户分组批量选择" @change="addGroup">
      <ElOption v-for="g in groups" :key="g.id" :value="g.id" :label="g.name+' · '+g.memberIds.length+' 人'"/>
    </ElSelect>
    <p class="sp-note" v-if="notice" role="status">{{ notice }}</p>
  </div>
</template>
<style scoped>.group-picker{display:grid;gap:5px}.sp-note{max-height:66px;overflow:auto}</style>

<script setup lang="ts">
import { computed,ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useSpaces } from './store'
const props=defineProps<{type:string}>()
const d=useSpaces()
const open=ref(false)
const items=computed(()=>[...d.enterpriseItems.values()].filter(item=>item.type===props.type&&item.available))
const teams=computed(()=>d.catalog.filter(s=>!s.personal&&!s.disabled))
const selected=ref('')
const picked=ref<string[]>([])
function load(){
  picked.value=teams.value.filter(s=>s.grants?.includes(selected.value)).map(s=>s.id)
}
function save(){
  const item=d.enterpriseItems.get(selected.value)
  if(!item?.available)return
  for(const s of teams.value)d.grant(s,item.id,picked.value.includes(s.id))
  ElMessage.success('已更新开发授权')
  open.value=false
}
</script>
<template>
  <el-button v-if="items.length" @click="open=true;selected='';picked=[]">开发授权</el-button>
  <el-dialog v-model="open" title="开发授权" append-to-body align-center width="min(470px,94vw)" class="spaces-dialog">
    <div class="space-ui">
      <el-select v-model="selected" filterable :placeholder="'选择企业'+type" aria-label="选择企业资源" @change="load">
        <el-option v-for="item in items" :key="item.id" :label="item.name" :value="item.id"/>
      </el-select>
      <template v-if="selected">
        <label class="sp-item"><input type="checkbox" :checked="!!teams.length&&picked.length===teams.length" :indeterminate="picked.length>0&&picked.length<teams.length" @change="picked=picked.length===teams.length?[]:teams.map(t=>t.id)"/>全部当前可用团队空间</label>
        <div class="sp-list"><label v-for="s in teams" :key="s.id" class="sp-item"><input v-model="picked" type="checkbox" :value="s.id"/>{{ s.name }}</label></div>
        <p class="sp-note">取消勾选将收回对应空间的开发与调试权限，不影响已上线应用。</p>
      </template>
      <div class="sp-actions"><button class="sp-button" @click="open=false">取消</button><button class="sp-button primary" :disabled="!selected" @click="save">保存授权</button></div>
    </div>
  </el-dialog>
</template>

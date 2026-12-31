<script setup lang="ts">
import { computed,ref } from 'vue'
import { useSpaces } from './store'
import { useOrganizationAdminStore } from '@/business/stores/organizationAdmin'
import SpaceGrantEditor from './SpaceGrantEditor.vue'
const props=defineProps<{type:string}>()
const d=useSpaces()
const org=useOrganizationAdminStore()
const open=ref(false)
const items=computed(()=>[...d.enterpriseItems.values()].filter(item=>item.type===props.type&&item.available))
const selected=ref('')
</script>
<template>
  <el-button v-if="org.isAdmin&&items.length" @click="open=true;selected=''">开发授权</el-button>
  <el-dialog v-model="open" title="开发授权" append-to-body align-center width="min(530px,94vw)" class="spaces-dialog" destroy-on-close>
    <div class="space-ui">
      <el-select v-model="selected" filterable :placeholder="'选择企业'+type" aria-label="选择企业资源">
        <el-option v-for="item in items" :key="item.id" :label="item.name" :value="item.id"/>
      </el-select>
      <SpaceGrantEditor v-if="selected" :key="selected" :item-id="selected" @close="open=false"/>
    </div>
  </el-dialog>
</template>

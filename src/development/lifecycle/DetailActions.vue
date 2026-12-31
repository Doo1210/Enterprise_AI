<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElButton } from 'element-plus'
import { FlaskConical, Plus } from 'lucide-vue-next'
import type { Resource } from '../smart/objects'
import { useBuilder } from '../smart/store'
import VersionDialog from './VersionDialog.vue'

defineProps<{item:Resource}>()
const b=useBuilder(),router=useRouter()
const dialog=ref<InstanceType<typeof VersionDialog>>()
</script>

<template>
  <template v-if="b.directory.edit">
    <ElButton :icon="FlaskConical" @click="router.push({path:'/evaluation',query:{object:item.id}})">评测</ElButton>
    <ElButton type="primary" :icon="Plus" @click="dialog?.open('创建版本')">创建版本</ElButton>
    <VersionDialog ref="dialog" :item="item"/>
  </template>
</template>

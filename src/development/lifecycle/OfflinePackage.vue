<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import { ElButton, ElDialog, ElMessage } from 'element-plus'
import { Download, FileArchive } from 'lucide-vue-next'
import { downloadProjectFile } from '../pluginProjects'
import { kinds, type Resource, type Version } from '../smart/objects'
import { useBuilder } from '../smart/store'
import { prepareDelivery } from './offline'

const props=defineProps<{item:Resource}>()
const b=useBuilder()
const visible=ref(false)
const delivery=shallowRef<ReturnType<typeof prepareDelivery>>()
function open(v:Version){
  try{
    delivery.value=prepareDelivery(props.item,v,b.w.objects)
    visible.value=true
  }catch(error){
    ElMessage.error(error instanceof Error?error.message:'无法读取版本内容。')
  }
}
function download(){
  const pkg=delivery.value
  if(!pkg||!b.w.objects.includes(props.item))return
  try{
    downloadProjectFile(pkg.build())
    visible.value=false
    b.directory.log('开发','导出离线包',pkg.release.name,pkg.release.version)
    ElMessage.success('已开始下载离线包')
  }catch{
    ElMessage.error('离线包生成失败，请检查版本内容后重试。')
  }
}
defineExpose({open})
</script>
<template>
  <ElDialog v-model="visible" title="导出离线包" width="510px" class="lc-dialog" append-to-body
    align-center destroy-on-close @closed="delivery=undefined">
    <div v-if="delivery" class="lc-form">
      <div class="lc-box package">
        <FileArchive :size="25"/>
        <div><b>{{delivery.filename}}</b><div class="lc-note">{{kinds[item.kind].title}} · {{delivery.release.version}}</div></div>
      </div>
      <div>
        <h3>交付内容</h3>
        <p>应用配置、{{item.kind==='apps'?'工作台源码、':''}}版本清单、离线演示页和交付说明。</p>
        <details v-if="delivery.release.dependencies.length">
          <summary>包含 {{delivery.release.dependencies.length}} 个锁定的依赖版本</summary>
          <div v-for="dep in delivery.release.dependencies" :key="dep.key" class="lc-row lc-note">
            {{kinds[dep.kind].title}} · {{dep.name}}<span class="lc-end">{{dep.key.split('@').at(-1)}}</span>
          </div>
        </details>
      </div>
      <div class="lc-note">解压后打开 example/index.html 可断网预览。正式运行需另行配置模型和外部服务。包内可能含提示词、源码及知识内容，请核对交付范围。</div>
    </div>
    <template #footer>
      <ElButton @click="visible=false">取消</ElButton>
      <ElButton type="primary" :icon="Download" @click="download">下载 ZIP</ElButton>
    </template>
  </ElDialog>
</template>
<style scoped>
.package { display:flex; align-items:center; gap:12px }
.package svg { flex:none; color:var(--el-color-primary) }
p { margin:5px 0 }
summary { cursor:pointer; color:var(--el-color-primary); font-size:13px }
details .lc-row { margin-top:4px }
</style>

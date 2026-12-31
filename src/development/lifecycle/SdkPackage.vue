<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton, ElDialog, ElMessage } from 'element-plus'
import type { Resource, Version } from '../smart/objects'
import { useBuilder } from '../smart/store'
import { sdk, channelFor } from './channels'
import { releaseHistory, snapshots } from './versions'
import { usage, webSdk } from './sdk'

const props=defineProps<{item:Resource;result?:boolean}>()
const b=useBuilder()
const dialog=ref('')
const active=computed(()=>{
  const ch=channelFor(b.quality.channels,props.item,sdk)
  return ch?.enabled&&!ch.draft?ch.tag:undefined
})
const packages=computed(()=>{
  const logs=releaseHistory(props.item).filter(r=>!r.error&&r.action!=='下架'&&r.channels.includes(sdk))
  return snapshots(props.item).flatMap(version=>{
    const release=logs.find(r=>r.tag===version.tag)
    if(!release&&version.tag!==active.value)return []
    return [{version,note:release?.note||version.note||''}]
  })
})
const current=computed(()=>packages.value.find(pkg=>pkg.version.tag===active.value))
function download(pkg:{version:Version;note:string}){
  if(!active.value||!packages.value.includes(pkg))return
  try{
    const file=webSdk(props.item,pkg.version,pkg.note)
    const link=document.createElement('a')
    link.href=URL.createObjectURL(file)
    link.download=file.name
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }catch{ElMessage.error('SDK 打包失败，请检查发布版本。')}
}
</script>
<template>
  <template v-if="current">
    <button class="lc-link" @click="download(current)">下载 SDK 包</button>
    <button class="lc-link" @click="dialog='接入文档'">接入文档</button>
    <button v-if="!result" class="lc-link" @click="dialog='历史版本'">历史版本</button>
    <ElDialog :model-value="!!dialog" :title="'Web SDK · '+dialog" class="lc-dialog" width="570px" append-to-body align-center destroy-on-close @close="dialog=''">
      <div class="lc-form">
        <strong>{{item.config.name}} · {{active}}</strong>
        <template v-if="dialog==='历史版本'">
          <div v-for="pkg in packages" :key="pkg.version.tag" class="lc-box">
            <div class="lc-row">
              <b>{{pkg.version.tag}}</b>
              <span v-if="pkg.version.tag===active" class="lc-state lc-good">当前生效</span>
              <button class="lc-link lc-end" @click="download(pkg)">下载 SDK 包</button>
            </div>
            <span class="lc-note">{{pkg.note||'暂无发布说明'}}</span>
          </div>
        </template>
        <template v-else>
          <span>解压 ZIP 后，用浏览器打开 example/index.html 运行本地示例。将 dist 目录中的文件复制到业务系统，按以下方式加载。</span>
          <div class="lc-box"><pre>{{usage(item.kind==='agents')}}</pre></div>
          <span>{{item.kind==='agents'?'接入方实现 sendMessage 函数，并在初始化时选择嵌入式或悬浮窗口。':'将 workbenchUrl 替换为支持嵌入的工作台 HTTPS 地址。'}}</span>
          <span class="lc-note">完整说明见 README.md。示例使用模拟数据，服务地址和鉴权由接入方配置。</span>
        </template>
      </div>
      <template #footer>
        <ElButton @click="dialog=''">关闭</ElButton>
        <ElButton v-if="dialog==='接入文档'" type="primary" @click="download(current)">下载 SDK 包</ElButton>
      </template>
    </ElDialog>
  </template>
</template>

<script setup lang="ts">
import { useReleaseHistory } from './useReleaseHistory'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElButton, ElDialog, ElMessage } from 'element-plus'
import { QrcodeSvg } from 'qrcode.vue'
import { useBuilder } from '../smart/store'
import { experienceQuery } from './experience'
import SdkPackage from './SdkPackage.vue'
import { channelFor, describe, enterprise, sdk, type Target } from './channels'
const showHistory=useReleaseHistory()
const emit=defineEmits<{navigate:[]}>()
const props=defineProps<{id:string;target:Target;pending?:boolean;result?:boolean}>()
const b=useBuilder(),router=useRouter()
const info=ref('')
const item=computed(()=>b.find(props.id))
const url=computed(()=>{
  if(!item.value||props.target.type!=='体验链接')return ''
  const ch=channelFor(b.quality.channels,item.value,'体验链接')
  const query=ch&&experienceQuery(item.value,ch)
  return query?new URL(router.resolve({path:'/experience',query}).href,location.href).href:''
})
const snippet=computed(()=>{
  const t=props.target
  return `POST https://api.example.com/v1/agents/${encodeURIComponent(props.id)}/chat
${t.auth==='OAuth 2.0'?'Authorization: Bearer <access_token>':'X-API-Key: <api_key>'}
Content-Type: application/json

{"message":"你好"}`
})
async function copy(value:string){
  try{await navigator.clipboard.writeText(value);ElMessage.success('已复制')}
  catch{info.value='手动复制';ElMessage.info('请选中内容复制')}
}
function go(tab:'channels'|'records'){
  emit('navigate')
  if(tab==='records')showHistory(props.id)
  else router.push({path:'/release',query:{object:props.id,tab}})
}
</script>
<template>
  <div class="lc-actions" :class="{'lc-end':result}">
    <SdkPackage v-if="item&&target.type===sdk&&(!pending||!result)" :item="item" :result="result"/>
    <button v-if="pending||target.type===enterprise" class="lc-link" @click="go('records')">查看记录</button>
    <span v-else-if="target.type==='体验链接'&&!url" class="lc-note">重新发布后生成公开链接</span>
    <template v-else-if="target.type==='体验链接'">
      <button class="lc-link" @click="copy(url)">复制链接</button>
      <a class="lc-link" :href="url">打开体验</a>
      <button class="lc-link" @click="info='体验二维码'">二维码</button>
    </template>
    <template v-else-if="target.type==='API 调用'">
      <button class="lc-link" @click="info='接口文档'">接口文档</button>
      <button v-if="result" class="lc-link" @click="go('channels')">鉴权管理</button>
    </template>
  </div>
  <ElDialog :model-value="!!info" :title="info" class="lc-dialog" width="530px" append-to-body align-center @close="info=''">
    <div v-if="item" class="lc-form">
      <strong>{{item.config.name}} · {{describe(target)}}</strong>
      <template v-if="target.type==='体验链接'">
        <QrcodeSvg v-if="url.length<=2300" :value="url" :size="176" style="justify-self:center"/>
        <span v-else>链接超过二维码容量，请复制链接分享。</span>
        <div class="lc-box" style="max-height:112px;overflow:auto">{{url}}</div>
        <span class="lc-note">任何获得链接的人都可以直接体验，无需登录。</span>
      </template>
      <template v-else>
        <span>应用 ID　{{id}}</span>
        <span v-if="target.auth">在服务端使用 {{target.auth}} 鉴权，向下方接口发送消息。请勿在网页中保存密钥。</span>
        <div class="lc-box"><pre>{{snippet}}</pre></div>
        <span class="lc-note">仅为接入示例，原型未提供线上服务或真实凭证。</span>
      </template>
    </div>
    <template #footer><ElButton @click="info=''">关闭</ElButton><ElButton type="primary" @click="copy(target.type==='体验链接'?url:snippet)">复制</ElButton></template>
  </ElDialog>
</template>

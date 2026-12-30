<script setup lang="ts">
import { computed } from 'vue'
import { CheckCircle2, CloudOff, FileSearch, FolderOpen, LockKeyhole, PauseCircle } from 'lucide-vue-next'
import { usePortalDemo } from './demo'
const demo=usePortalDemo()
const state=computed(()=>{
  const title=demo.page.title
  const flow=demo.flow
  switch(demo.scene){
    case 'review':return {icon:FileSearch,heading:flow[3],text:flow[4],action:flow[6]}
    case 'complete':return {icon:CheckCircle2,heading:flow[5],text:flow[7],action:'返回'+title}
    case 'denied':return {icon:LockKeyhole,heading:'访问权限已收回',text:'当前账号无法继续访问'+title+'，请联系管理员。',action:'模拟恢复权限'}
    case 'offline':return {icon:PauseCircle,heading:demo.selection[1],text:'暂时无法使用'+title+'，请稍后重试。',action:'重新尝试'}
    case 'disabled':return {icon:PauseCircle,heading:'资源已停用',text:'该资源暂不可用，已配置的使用偏好仍会保留。',action:'模拟恢复使用'}
    case 'empty':return {icon:FolderOpen,heading:demo.selection[1],text:'有可用内容后会显示在这里。',action:'刷新列表'}
    default:return {icon:CloudOff,heading:title+'加载失败',text:'暂时无法获取数据，请检查网络连接后重试。',action:'重新加载'}
  }
})
</script>
<template>
  <section class="demo-status" :class="{review:demo.inWorkbench}" aria-live="polite">
    <h1>{{ demo.page.title }}</h1>
    <div role="status">
      <component :is="state.icon" :size="40" :stroke-width="1.4"/>
      <h2>{{ state.heading }}</h2>
      <strong v-if="demo.scene==='review'||demo.scene==='complete'">{{ demo.flow[2] }}</strong>
      <p>{{ state.text }}</p>
      <button v-if="demo.scene==='review'" @click="demo.choose()">取消</button>
      <button @click="demo.choose(demo.scene==='review'?'complete':'')">{{ state.action }}</button>
    </div>
  </section>
</template>
<style scoped>
.demo-status{padding:24px clamp(16px,2vw,36px);height:100%;color:var(--rail-ink);overflow:auto}
h1{font-size:20px;font-weight:600}
div{text-align:center;margin:clamp(30px,18vh,200px) auto 60px;max-width:410px;line-height:1.7}
h2{font-size:18px;margin:14px 0 6px;font-weight:600}
strong{display:block;margin-bottom:6px;font-weight:500}
p,svg{color:var(--rail-muted)}
button{margin-top:18px;padding:7px 16px;border:1px solid var(--rail-line);border-radius:8px;color:var(--rail-accent)}
button:hover{background:var(--rail-selected)}
.review{width:min(420px,100%);height:auto;max-height:100%;padding:24px;background:white;border-radius:16px;box-shadow:0 14px 52px #1f293736}
.review h1{font-size:14px;color:var(--rail-muted)}
.review div{margin:22px auto 4px}
.review button+button{margin-left:10px;color:white;background:var(--rail-accent);border-color:transparent}
.review svg{color:var(--rail-accent)}
</style>

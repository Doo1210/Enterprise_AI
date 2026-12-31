<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElTooltip } from 'element-plus'
import { Building2, ChevronDown, CircleHelp, CodeXml, Link2, Plug } from 'lucide-vue-next'
import { useBuilder } from '../smart/store'
import type { Resource } from '../smart/objects'
import { channelFor, enterprise, publicAccess, sdk, title, type Target, type Method } from './channels'
import { usePublications } from './publication'
import ChannelFields from './ChannelFields.vue'
const props=defineProps<{item:Resource;targets:Target[];tag:string}>()
const selected=defineModel<Method[]>({required:true})
const b=useBuilder(),pub=usePublications()
const expanded=ref(false)
const icons={'体验链接':Link2,[sdk]:CodeXml,[enterprise]:Building2,'API 调用':Plug}
const tips={'体验链接':'通过浏览器打开独立的对话或工作台页面。',[sdk]:'发布后可下载 ZIP 包，包含 Web SDK、示例项目、接入文档及版本说明。',[enterprise]:'由管理员确认版本、上架并分配使用权限。','API 调用':'外部业务系统通过接口调用智能体。'}
const pending=computed(()=>pub.pending(props.item.id))
function toggleApi(){
  if(!selected.value.includes('API 调用'))selected.value.push('API 调用')
  expanded.value=!expanded.value
}
function live(t:Target){
  const ch=channelFor(b.quality.channels,props.item,t.type)
  if(pending.value?.targets?.some(x=>x.type===t.type))return pending.value.tag+' 待审批'
  return ch?.enabled?ch.tag:ch?.tag?'已停用':''
}
</script>
<template>
  <section>
    <h3>发布方式</h3>
    <div class="notice">{{pub.approval?'审批通过后更新勾选的渠道。':'仅更新勾选的渠道，其他渠道保持原版本。'}}<span v-if="selected.includes(enterprise)"> 企业版本由管理员确认后生效。</span></div>
    <div class="method" v-for="t in targets" :key="t.type">
      <div class="lc-row">
        <label class="choice"><input type="checkbox" v-model="selected" :value="t.type" :disabled="pub.blocked(item.id,[t])" @change="t.type==='API 调用'&&(expanded=false)"/>
          <component :is="icons[t.type]" :size="16"/>{{title(t.type)}}
        </label>
        <ElTooltip :content="tips[t.type]" placement="top"><CircleHelp class="help" :size="14" tabindex="0" :aria-label="tips[t.type]"/></ElTooltip>
        <span v-if="live(t)" class="lc-note">{{ live(t) }}<template v-if="selected.includes(t.type)&&t.previous&&t.previous!==tag"> → {{tag}}</template></span>
        <span v-if="t.type==='体验链接'" class="lc-note lc-end">{{publicAccess}}</span>
        <span v-else-if="t.type===sdk" class="lc-note lc-end">Web SDK · ZIP</span>
        <button v-else-if="t.type==='API 调用'" class="lc-row lc-link lc-end" :aria-expanded="expanded" :disabled="pub.blocked(item.id,[t])" @click="toggleApi">
          {{expanded?'收起':'配置'}}<ChevronDown :size="14"/>
        </button>
      </div>
      <div v-if="t.type==='API 调用'&&selected.includes(t.type)&&expanded" class="lc-box">
        <ChannelFields :target="t"/>
      </div>
    </div>
  </section>
</template>
<style scoped>
.notice { font-size:13px; line-height:20px; margin:10px 0 4px; padding:9px 13px; border-radius:6px; color:#426493; background:#f0f6ff }
.method { border-bottom:1px solid #e9edf3; padding:10px 0 }
.method>.lc-row { min-height:34px }
.choice { display:inline-flex; align-items:center; cursor:pointer; gap:9px; font-weight:500; font-size:14px }
.choice svg { color:#60718e }
.choice input { margin:0 3px 0 0; width:16px; height:16px; accent-color:var(--el-color-primary); cursor:pointer }
.choice:has(:disabled),.method button:disabled { opacity:.55; cursor:default }
.help { color:#8c99ae }
.method button { gap:4px }
.method button[aria-expanded=true] svg { transform:rotate(180deg) }
.method .lc-box { margin:8px 0 4px }
</style>

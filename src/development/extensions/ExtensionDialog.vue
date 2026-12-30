<script setup lang="ts">
import { computed,ref,shallowRef } from 'vue'
import { ElButton,ElDialog,ElInput,ElMessage } from 'element-plus'
import { Upload } from 'lucide-vue-next'
import { readSourceZip,suggestedProjectName } from '@/business/pluginProjects'
import { copyWorkspaceFile,workspaceFile } from '@/business/projectTransfer'
import type { TransferItem } from '@/business/workspaceTransfer'
import WorkspaceTransferTree from '@/business/components/WorkspaceTransferTree.vue'
import FilterTabs from '@/business/components/FilterTabs.vue'
import { useBuilder } from '../smart/store'
import type { Resource } from '../smart/objects'
import { version } from '../resources/details'
import { useDevelopmentStore } from '../stores/development'
import { content,extensionKey,extensionTemplate,fromSource,renameFiles } from './source'

const {item,items,action}=defineProps<{action:string;item?:Resource;items:Resource[]}>()
const emit=defineEmits<{close:[];open:[o:Resource]}>()
const b=useBuilder()
const visible=ref(true)
const clone=action==='克隆仓库'
const importing=action==='导入源码'
const info=action==='扩展信息'
const deleting=action==='删除扩展'
const rename=action==='重命名'
const choices=()=>items.map(o=>o.config)
const name=ref(item?suggestedProjectName(item.config.name,rename?[]:choices()):'')
const description=ref(item?.config.description||'')
const url=ref('')
const branch=ref('main')
const error=ref('')
const picker=ref<HTMLInputElement>()
const archive=shallowRef<File>()
const data=shallowRef<Awaited<ReturnType<typeof readSourceZip>>>()
const reading=ref(false)
const tabs=[{label:'本机上传',value:'local'},{label:'工作空间',value:'workspace'}] as const
const mode=ref<'local'|'workspace'>('local')
const files=ref<TransferItem[]>([])
const duplicate=computed(()=>items.some(o=>(!rename||o!==item)&&o.config.name===name.value.trim()))
const canSubmit=computed(()=>deleting?!!item&&!b.consumers(item.id).length:!!name.value.trim()&&!duplicate.value&&
  (!clone||!!url.value.trim())&&(!importing||!!data.value&&!reading.value))
const primary=deleting?'确认删除':rename?'保存更改':clone?'克隆并打开':importing?'导入并打开':item?'复制并打开':'创建并打开'
async function read(file?:File){
  archive.value=file
  data.value=undefined
  error.value=name.value=description.value=''
  if(picker.value)picker.value.value=''
  reading.value=!!file
  if(!file)return
  try{
    if(!/\.zip$/i.test(file.name))throw Error('请选择 ZIP 格式的源码包。')
    const zip=await readSourceZip(file)
    if(file!==archive.value)return
    if(zip.info.type!=='session')throw Error('仅支持会话扩展，请检查 manifest.json 中的 type 是否为 session。')
    data.value=zip
    name.value=suggestedProjectName(zip.info.name,choices())
    description.value=zip.info.description
  }catch(e){
    if(file===archive.value)error.value=(e as Error).message||'无法读取源码包。'
  }finally{if(file===archive.value)reading.value=false}
}
function choose(selection:TransferItem[]){
  files.value=selection.slice(-1)
  try{void read(files.value.length?copyWorkspaceFile(files.value[0]):undefined)}
  catch(e){void read();error.value=(e as Error).message}
}
function confirm(){
  if(!canSubmit.value||!b.directory.edit)return
  const title=name.value.trim()
  const desc=description.value.trim()
  try{
    if(deleting&&item){
      if(!b.deleteExtension(item))throw Error('请先解除此扩展的引用。')
      const studio=useDevelopmentStore().current
      studio.projects=studio.projects.filter(p=>p.id!==extensionKey(item))
      ElMessage.success('已删除扩展')
    }else if(rename&&item){
      const saved=JSON.parse(item.saved)
      for(const c of [saved,item.config]){
        renameFiles(c.files,title,desc,c.extension.bundle)
        Object.assign(c,{name:title,description:desc})
      }
      b.saveExtension(item,saved)
      ElMessage.success('已更新扩展信息')
    }else{
      if(clone){
        if(!/^(?:(?:https|ssh):\/\/(?:git@)?[\w.-]+(?::\d+)?\/|git@[\w.-]+:)[^\s?#]+$/i.test(url.value.trim()))throw Error('请填写有效的 HTTPS 或 SSH 仓库地址。')
        if(/\s|\.\.|[~^:?*\[\\]/.test(branch.value.trim()))throw Error('请检查分支名称。')
      }
      if(importing&&mode.value==='workspace'&&!workspaceFile(files.value[0]))throw Error('源码文件已不可用，请重新选择。')
      const bundle=data.value&&!items.some(o=>o.config.extension?.bundle===data.value?.info.bundle)
        ?data.value.info.bundle:'session-'+crypto.randomUUID()
      const source=data.value??(item?content(item.config):undefined)
      const initial=source?fromSource(source,title,desc,bundle)
        :extensionTemplate(title,desc,bundle,clone?{url:url.value.trim(),branch:branch.value.trim()||'main'}:undefined)
      const o=b.create('plugins',title,false,{...initial,description:desc})
      emit('open',o)
    }
    visible.value=false
  }catch(e){error.value=(e as Error).message}
}
</script>
<template>
  <ElDialog v-model="visible" width="min(510px,94vw)" align-center :title="action" class="extension-dialog" :close-on-click-modal="false" @closed="emit('close')">
    <dl v-if="info&&item" class="details">
      <dt>扩展名称</dt><dd>{{ item.config.name }}</dd>
      <dt>扩展描述</dt><dd>{{ item.config.description||'暂无描述' }}</dd>
      <dt>扩展标识</dt><dd>{{ item.config.extension?.bundle }}</dd>
      <dt>所属空间</dt><dd>{{ b.directory.current.name }}</dd>
      <dt>挂载位置</dt><dd>应用平台 / 智能助理 · 会话侧栏</dd>
      <dt>入口文件</dt><dd>{{ item.config.extension?.entry||'未配置' }}</dd>
      <dt>当前版本</dt><dd>{{ version(item) }}</dd>
      <template v-if="item.config.extension?.repository"><dt>来源仓库</dt><dd>{{ item.config.extension.repository.url }} · {{ item.config.extension.repository.branch }}</dd></template>
    </dl>
    <template v-else-if="deleting&&item">
      <p v-if="b.consumers(item.id).length">请先解除以下引用再删除。{{ b.consumers(item.id).map(o=>o.config.name).join('、') }}</p>
      <p v-else>确认删除「{{ item.config.name }}」？当前空间中的源码、草稿和版本记录将一并删除，无法撤销。</p>
    </template>
    <form v-else @submit.prevent="confirm" @input="error=''">
      <template v-if="importing">
        <FilterTabs v-model="mode" :options="tabs" label="源码来源" @update:model-value="choose([])"/>
        <template v-if="mode==='local'">
          <input hidden type="file" accept=".zip" ref="picker" aria-label="选择源码 ZIP 文件" @change="read(($event.target as HTMLInputElement).files?.[0])"/>
          <button class="drop" type="button" @click="picker?.click()" @dragover.prevent @drop.prevent="read($event.dataTransfer?.files[0])">
            <Upload :size="22"/>{{ archive?.name||'拖放源码 ZIP 或点击选择文件' }}
          </button>
        </template>
        <WorkspaceTransferTree v-else source :moving="false" :items="files" @update:items="choose"/>
        <p v-if="reading">正在检查源码包…</p>
        <p v-else-if="data">已识别 {{ Object.keys(data.source).length }} 个文件。{{ items.some(o=>o.config.extension?.bundle===data?.info.bundle)?'已有相同扩展标识，将生成新标识。':'' }}</p>
        <p v-else>源码包须含 manifest.json 和会话扩展入口，最大 2 MB。</p>
      </template>
      <template v-if="clone">
        <label>仓库地址<ElInput v-model="url" aria-label="仓库地址" placeholder="HTTPS 或 SSH 仓库地址"/></label>
        <label>分支<ElInput v-model="branch" aria-label="分支" placeholder="main"/></label>
        <p>本地模拟克隆，记录仓库和分支并生成会话扩展模板。不会连接远程仓库。</p>
      </template>
      <template v-if="!importing||data">
        <label>扩展名称<ElInput v-model="name" aria-label="扩展名称" maxlength="24" show-word-limit placeholder="例如，会议纪要助手"/></label>
        <p v-if="duplicate" class="error" role="alert">当前空间已有同名扩展</p>
        <label>扩展描述<ElInput v-model="description" aria-label="扩展描述" type="textarea" :rows="3" maxlength="400" placeholder="描述扩展在会话中的用途（选填）"/></label>
      </template>
    </form>
    <p class="error" v-if="error" role="alert">{{ error }}</p>
    <template #footer>
      <ElButton @click="visible=false">{{ info?'关闭':'取消' }}</ElButton>
      <ElButton v-if="!info" :type="deleting?'danger':'primary'" :disabled="!canSubmit" @click="confirm">{{ primary }}</ElButton>
    </template>
  </ElDialog>
</template>
<style scoped>
form,.details { display:grid; gap:16px; grid-template-columns:minmax(0,1fr) }
label { display:grid; gap:7px; color:var(--text) }
p,dt { color:var(--muted); line-height:1.65; overflow-wrap:anywhere }
.details { grid-template-columns:80px minmax(0,1fr) }
dd { margin:0; overflow-wrap:anywhere }
.drop { display:grid; justify-items:center; gap:10px; border:1px dashed var(--line-strong); background:var(--surface-subtle); color:var(--accent); padding:24px; border-radius:10px; overflow-wrap:anywhere }
.error { color:var(--el-color-danger); margin-top:8px }
</style>

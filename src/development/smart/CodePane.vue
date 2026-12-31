<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch, onMounted, onUnmounted } from 'vue'
import { ElMessage, ElMessageBox, ElDropdown, ElDropdownMenu, ElDropdownItem } from 'element-plus'
import { Save, Files, Search, GitBranch, Bug, X, ChevronRight, ChevronDown, FilePlus2, Folder, FolderOpen, Ellipsis, Pencil, Trash2, Sparkles, FileCode2, Play, StepForward, Square, FileDiff } from 'lucide-vue-next'
import { codingTree, codingFileName, codingSearch, codingDiff } from '../stores/codingWorkbench'
import CodingEditor from '../components/CodingEditor.vue'
import StudioDivider from '../components/StudioDivider.vue'
import '../components/coding-editor.css'
import type { Resource,Config } from './objects'
import { useAppDebug } from '../debug/store'
import { useBuilder } from './store'
import { entry, sources, writeSource } from './source'
const props=defineProps<{item:Resource;standalone?:boolean;workbench?:boolean}>()
const emit=defineEmits<{quote:[text:string,path:string,offset?:number]}>()
const b=useBuilder()
const debug=useAppDebug()
const item=props.item
const id=item.id
const main=entry(item.kind,item.config)
const files=computed(()=>sources(item))
const saved=computed(()=>sources({kind:item.kind,config:JSON.parse(item.saved) as Config}))
const changed=computed(()=>[...new Set([...Object.keys(files.value),...Object.keys(saved.value)])].filter(p=>files.value[p]!==saved.value[p]))
const state=props.standalone
  ? reactive<Pick<typeof b.s,'paths'|'fileTabs'|'breaks'>>({paths:{},fileTabs:{},breaks:{}})
  : b.s
if(props.workbench) state.fileTabs[id] ??= [main,'src/main.ts','src/style.css'].filter(path=>path in files.value)
const active=computed({get:()=>state.paths[id]??main,set:(value:string)=>state.paths[id]=value})
const tabs=computed({get:()=>state.fileTabs[id]??[main],set:(value:string[])=>state.fileTabs[id]=value})
state.breaks[id]??={}
const breaks=state.breaks[id]
const text=computed({get:()=>files.value[active.value]??'',set:(value:string)=>writeSource(item,active.value,value)})
const tree=computed(()=>codingTree(Object.keys(files.value),closed.value,[]))
const closed=ref(new Set<string>())
const query=ref('')
const search=computed(()=>codingSearch(files.value,query.value))
const tools={文件:Files,搜索:Search,源代码管理:GitBranch,运行和调试:Bug}
type Tool=keyof typeof tools
const mode=ref<Tool>('文件')
const localVisible=ref(true)
const visible=computed({
  get:()=>props.workbench ? b.s.appFiles : localVisible.value,
  set:(value:boolean)=>{ if(props.workbench) b.s.appFiles=value; else localVisible.value=value },
})
const wide=ref(true)
const root=ref<HTMLElement>()
const localWidth=ref(194)
const available=ref(700)
const preferredWidth=ref(240)
const width=computed(()=>props.workbench
  ? Math.min(b.w.appFileWidth || preferredWidth.value, wide.value?available.value-275:available.value-34)
  : localWidth.value)
function resizeFiles(delta:number|null) {
  if(props.workbench) b.w.appFileWidth=delta===null ? 0 : Math.min(480,Math.max(174,width.value-delta))
  else localWidth.value=delta===null?194:Math.min(280,Math.max(166,width.value+delta))
}
const editor=ref<InstanceType<typeof CodingEditor>>()
const strip=ref<HTMLElement>()
const diff=ref('')
const paused=ref<{path:string;line:number}>()
const observer=new ResizeObserver(([e])=>{
  if(!e.contentRect.width) return
  const next=e.contentRect.width>=550
  available.value=e.contentRect.width
  preferredWidth.value=Math.max(190, Math.min(280,window.innerWidth*.18))
  if(wide.value!==next && !props.workbench) visible.value=next
  wide.value=next
})
onMounted(()=>observer.observe(root.value!))
onUnmounted(()=>observer.disconnect())
function open(path:string,line=0,column=0,length=0) {
  if(!Object.hasOwn(files.value,path)) return
  if(!tabs.value.includes(path)) tabs.value=[...tabs.value,path]
  diff.value=''
  active.value=path
  if(!wide.value) visible.value=false
  if(line) nextTick(()=>editor.value?.reveal(line,column,length))
}
watch(()=>Object.keys(files.value),paths=>{
  tabs.value=tabs.value.filter(p=>paths.includes(p))
  if(active.value&&!paths.includes(active.value)) active.value=main
  if(active.value&&!tabs.value.includes(active.value)) tabs.value=[...tabs.value,active.value]
},{immediate:true})
watch(active,()=>nextTick(()=>strip.value?.querySelector('.selected')?.scrollIntoView({block:'nearest',inline:'nearest'})),{immediate:true})
function close(path:string) {
  tabs.value=tabs.value.filter(p=>p!==path)
  if(active.value===path) active.value=tabs.value.at(-1)||''
}
function toggle(path:string) {
  if(closed.value.has(path)) closed.value.delete(path)
  else closed.value.add(path)
}
function quote(){
  const selected=editor.value?.selectedReference()
  if(!selected) return ElMessage.info('请先在编辑器中选中一段代码')
  emit('quote',selected.text,selected.path,selected.offset)
}
async function changeFile(path='',action='rename'){
  if(action==='remove') {
    const confirmed=await ElMessageBox.confirm('删除 '+path+'？','删除文件',{type:'warning'}).catch(()=>false)
    if(!confirmed) return
  } else {
    const result=await ElMessageBox.prompt('可输入目录路径，例如 src/utils.ts',path?'重命名文件':'新建文件',{
      inputValue:path,
      inputValidator:value=>{
        const name=value?.trim()
        if(!name || name.split('/').some(p=>!p||['.','..','__proto__','constructor','prototype'].includes(p))) return '请输入有效路径'
        if(Object.keys(files.value).some(p=>p===name||p.startsWith(name+'/')||name.startsWith(p+'/')))return '路径已存在'
        return true
      }
    }).catch(()=>undefined)
    if(!result) return
    const name=result.value.trim()
    writeSource(item,name,path?files.value[path]:'')
    if(path&&breaks[path]) breaks[name]=breaks[path]
    closed.value.clear()
    open(name)
  }
  if(path) {
    delete item.config.files[path]
    delete breaks[path]
    close(path)
    if(diff.value===path) diff.value=''
    if(paused.value?.path===path) paused.value=undefined
  }
}
function breakpoint(line:number) {
  const path=active.value
  const list=breaks[path]||[]
  breaks[path]=list.includes(line)?list.filter(n=>n!==line):[...list,line].sort((a,b)=>a-b)
}
const points=computed(()=>Object.entries(breaks).flatMap(([path,list])=>list.filter(line=>line<=(files.value[path]?.split('\n').length||0)).map(line=>({path,line}))))
function pause(path:string,line:number) {
  paused.value={path,line}
  open(path,line)
  b.s.logs.push('模拟断点 · '+path+' 第 '+line+' 行')
}
function stop(){
  paused.value=undefined
  b.s.logs.push('模拟调试已结束')
}
function step(){
  const p=paused.value
  if(!p)return
  if(p.line<files.value[p.path].split('\n').length) pause(p.path,p.line+1)
  else stop()
}
function run(){
  if(props.standalone)return
  if(item.kind==='apps'&&(paused.value||!points.value.length)){paused.value=undefined;return debug.launch(item)}
  if(paused.value) return stop()
  b.debug(item)
  const first=points.value[0]
  if(first) pause(first.path,first.line)
}
defineExpose({run})
</script>
<template>
  <div class="code-pane" ref="root" :class="{compact:!wide,workbench}">
    <aside v-if="visible" :aria-label="workbench?'应用文件':'文件面板'" :style="{width:width+'px'}">
      <nav class="row toolstrip">
        <button v-for="(icon,key) in tools" :key="key" class="icon" :title="key" :aria-label="key" :aria-pressed="mode===key" @click="mode=key"><component :is="icon" :size="16"/></button>
        <button class="icon end" title="收起文件面板" @click="visible=false"><X :size="15"/></button>
      </nav>
      <div class="content">
        <header class="row"><strong class="clip">{{ workbench && mode==='文件'?item.config.name:mode }}</strong>
          <button v-if="mode==='文件'" class="icon end" aria-label="新建文件" title="新建文件" @click="changeFile()"><FilePlus2 :size="15"/></button>
          <small v-if="mode==='源代码管理'" class="end">{{ changed.length }}</small>
        </header>
        <template v-if="mode==='文件'">
          <div v-for="f in tree" :key="f.path" class="row file" :class="{selected:active===f.path&&!diff}">
            <button class="row" :style="{paddingLeft:8+f.depth*13+'px'}" :title="f.path" @click="f.folder?toggle(f.path):open(f.path)">
              <template v-if="f.folder">
                <component :is="closed.has(f.path)?ChevronRight:ChevronDown" :size="12"/><component :is="closed.has(f.path)?Folder:FolderOpen" :size="15" color="#e8a535"/>
              </template>
              <FileCode2 v-else :size="14" :color="f.path.endsWith('.vue')?'#0e9c78':'#4585da'"/>
              <span class="clip">{{ f.name }}</span><i v-if="changed.includes(f.path)"/>
            </button>
            <ElDropdown v-if="!f.folder&&f.path!==main" trigger="click" @command="(action:string)=>changeFile(f.path,action)">
              <button class="icon" :aria-label="f.path+'更多操作'"><Ellipsis :size="14"/></button>
              <template #dropdown><ElDropdownMenu>
                <ElDropdownItem command="rename" :icon="Pencil">重命名</ElDropdownItem>
                <ElDropdownItem command="remove" :icon="Trash2">删除文件</ElDropdownItem>
              </ElDropdownMenu></template>
            </ElDropdown>
          </div>
        </template>
        <template v-else-if="mode==='搜索'">
          <input v-model="query" aria-label="搜索文件内容" placeholder="搜索文件或内容"/>
          <button v-for="hit in search" :key="hit.path+hit.line" class="hit" @click="open(hit.path,hit.line,hit.column,query.trim().length)">
            {{ hit.path }} {{ hit.line||'' }}<small class="clip">{{ hit.preview }}</small>
          </button>
          <p v-if="query&&!search.length" class="muted">无匹配结果</p>
        </template>
        <template v-else-if="mode==='源代码管理'">
          <small>相对上次保存</small>
          <button v-for="p in changed" :key="p" class="hit row" @click="diff=p;if(!wide) visible=false"><FileDiff :size="14"/>{{ p }}</button>
          <p v-if="!changed.length" class="muted">暂无修改</p>
        </template>
        <template v-else>
          <button v-if="!standalone" class="minor" @click="run"><Play :size="14"/>{{ paused?'继续运行':'运行并调试' }}</button>
          <p class="hint">点击行号或按 F9 切换断点</p>
          <button v-for="p in points" :key="p.path+p.line" class="hit" @click="open(p.path,p.line)">{{ p.path }} · {{ p.line }}</button>
        </template>
      </div>
    </aside>
    <StudioDivider v-if="wide&&visible" label="调整文件树宽度" @resize="resizeFiles"/>
    <section class="source">
      <header class="row file-bar">
        <button v-if="!visible&&!workbench" class="icon" title="展开文件面板" @click="visible=true"><Files :size="16"/></button>
        <div class="row file-tabs" ref="strip" @wheel="e=>{if(strip)strip.scrollLeft+=e.deltaY}">
          <div v-for="path in tabs" :key="path" class="row" :class="{selected:active===path&&!diff}">
            <button :title="path" @click="open(path)">{{ codingFileName(path) }}</button>
            <button class="icon" :aria-label="'关闭 '+path" title="关闭并保留草稿" @click="close(path)"><i v-if="changed.includes(path)"/><X v-else :size="12"/></button>
          </div>
        </div>
        <template v-if="workbench">
          <button class="icon" aria-label="保存" title="保存工作台" @click="b.save(item)"><Save :size="15"/></button>
          <slot name="controls"/>
        </template>
        <button v-else-if="!standalone" class="icon" title="运行并调试" @click="run"><Play :size="14" color="#15946e"/></button>
      </header>
      <div v-if="paused" class="row paused">已暂停 · 第 {{ paused.line }} 行
        <button class="icon end" title="单步执行" @click="step"><StepForward :size="14"/></button>
        <button class="icon" title="继续运行" @click="run"><Play :size="14"/></button>
        <button class="icon" title="停止调试" @click="stop"><Square :size="13"/></button>
      </div>
      <template v-if="diff">
        <div class="row crumb">代码差异 · {{ diff }}<button class="icon end" title="关闭差异" @click="diff=''"><X :size="14"/></button></div>
        <div class="diff-lines"><pre v-for="(line,i) in codingDiff(saved[diff]||'',files[diff]||'')" :key="i" :class="line.kind">{{ line.kind==='added'?'+':line.kind==='removed'?'−':' ' }} {{ line.text }}</pre></div>
      </template>
      <template v-else-if="active">
        <div class="row crumb">
          <span v-if="workbench && b.s.tabs.length===1" class="clip project-name" :title="item.config.name">{{ item.config.name }}</span>
          <span class="clip">{{ active.split('/').join('  /  ') }}</span>
          <button v-if="!standalone" class="row end" title="引用选中代码" @click="quote"><Sparkles :size="13"/>引用选区</button>
        </div>
        <CodingEditor :key="active" ref="editor" v-model="text" :path="active" :breakpoints="breaks[active]||[]" :paused-line="paused?.path===active?paused.line:undefined"
          @breakpoint="breakpoint" @reference="quote" @save="!standalone && b.save(item)"/>
      </template>
      <button v-else class="muted" @click="visible=true;mode='文件'">从文件树中打开文件</button>
      <slot/>
    </section>
  </div>
</template>
<style scoped>
.code-pane { display:flex; position:relative; flex:1; min-height:0; min-width:0; font-size:12px; --coding-mono:'SFMono-Regular',Menlo,Consolas,monospace; --coding-code-bg:#fff; --coding-code:#27344a }
aside,.source { display:flex; flex-direction:column; min-width:0; min-height:0 }
aside { background:#fafbfd; flex:none }
.code-pane.compact aside { position:absolute; inset:0 auto 0 0; z-index:4; box-shadow:4px 0 14px #182c491a }
.workbench { flex-direction:row-reverse }
.workbench.compact aside { inset:0 0 0 auto; box-shadow:-4px 0 14px #182c491a }
.workbench .source { overflow:hidden }
.workbench .file-bar { gap:2px!important; height:44px; background:white; padding-inline:6px }
.workbench .file-tabs { gap:3px!important; align-items:center }
.workbench .file-tabs>div { border:none; height:30px; border-radius:8px; padding-inline:7px 3px; font-size:12px }
.workbench .file-tabs>div.selected { background:#f3f4f6; color:var(--ink); box-shadow:none }
.workbench .toolstrip { height:44px }
.workbench .file-bar :deep(.icon) { flex:none }
.workbench .toolstrip { padding-inline:4px }
.workbench .crumb { height:33px }
.workbench .diff-lines { flex:1 }
.source { flex:1 }
.toolstrip,.file-bar { height:38px; flex:none; gap:2px!important; padding:0 4px; border-bottom:1px solid var(--line) }
.toolstrip button[aria-pressed=true] { background:#eaf0ff; color:var(--blue) }
.content { flex:1; overflow:auto; padding:0 7px 10px }
.content header { height:37px; padding-left:7px }
.content input { width:100%; padding:8px; border:1px solid var(--line); background:white; border-radius:6px; margin-bottom:8px }
.file,.file>button,.file-tabs,.file-tabs>div { gap:5px!important }
.file>button { height:30px; flex:1; padding-right:3px }
.file .icon,.file-tabs .icon { width:20px; height:20px }
.file,.hit { border-radius:6px }
.file:hover,.hit:hover { background:#edf1f7 }
.file.selected { color:var(--blue); background:var(--soft) }
.hit { display:block; text-align:left; width:100%; padding:8px; overflow-wrap:anywhere }
.hit small { display:block; margin-top:5px }
i { border-radius:50%; height:5px; width:5px; flex:none; background:#d78b17 }
.file-bar { background:#fafbfd; padding-left:0 }
.file-tabs { flex:1; overflow:auto; height:100%; gap:0!important }
.file-tabs>div { height:100%; padding:0 6px 0 12px; border-right:1px solid var(--line); color:#58657a; flex:none }
.file-tabs>div.selected { box-shadow:inset 0 2px var(--blue); background:white; color:var(--ink) }
.file-tabs button:first-child { height:100%; white-space:nowrap }
.crumb,.paused { height:34px; color:#66758c; border-bottom:1px solid var(--line); padding:0 12px; flex:none }
.project-name { max-width:35%; padding-right:8px; border-right:1px solid var(--line) }
.crumb button { white-space:nowrap; flex:none }
.crumb button:hover { color:var(--blue) }
.paused { background:#fff6df }
.diff-lines { overflow:auto }
.diff-lines pre { margin:0; padding:2px 12px; line-height:1.6; min-width:max-content }
.added { background:#e6f8ea }
.removed { background:#fff1f1 }
.code-pane :deep(.coding-editor textarea) { caret-color:var(--ink) }
.code-pane :deep(.coding-line-numbers) { color:#97a1b2; background:#fff }
.code-pane :deep(.coding-line-numbers span.current),.code-pane :deep(.coding-code-line.current) { color:#526078; background:#f4f7fc }
.code-pane :deep(.coding-code-line .keyword) {color:#9140ac}
.code-pane :deep(.coding-code-line .call) {color:#1753ba}
.code-pane :deep(.coding-code-line .string) {color:#147051}
.code-pane :deep(.coding-code-line .number) {color:#b34c31}
.code-pane :deep(.coding-code-line .comment) {color:#738197}
</style>

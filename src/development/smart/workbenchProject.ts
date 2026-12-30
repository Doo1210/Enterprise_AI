import {watch} from 'vue'
import {useShell} from '@/store'
import type {useDevelopmentStore} from '../stores/development'
import {useBuilder} from './store'
import {sources} from './source'
import type {Resource,Config} from './objects'

// 工作台与智能开发共用 Vue 源码。首次进入时补齐开发编辑器的清单、调试配置和示例文件。
export function bindWorkbench(item:Resource,store:ReturnType<typeof useDevelopmentStore>){
  const builder=useBuilder()
  const snapshot:Config=JSON.parse(item.saved)
  const saved=sources({kind:'apps',config:snapshot})
  const project=store.workbenchProject(item.id,snapshot.name,snapshot.description,saved,item.sample)
  const draft=sources(item)
  function merge(files:Record<string,string>,next:Record<string,string>){
    if('manifest.json' in next){
      for(const path of Object.keys(files))if(!(path in next))delete files[path]
    }
    Object.assign(files,next)
  }
  merge(project.saved,saved)
  merge(project.source,draft)
  project.tabs=project.tabs.filter(path=>path in project.source)
  if(!project.tabs.includes(project.active))project.active=project.tabs[0] ?? ''
  watch(()=>[item.config.name,item.config.description],()=>{
    project.name=item.config.name
    project.description=item.config.description
  },{immediate:true})

  function updateDraft(){
    const {'src/App.vue':code='',...files}=project.source
    item.config.code=code
    item.config.files=files
  }
  watch(()=>project.source,updateDraft,{deep:true})
  watch(()=>project.saved,()=>{
    updateDraft()
    builder.saveWorkbenchFiles(item,project.saved)
  },{deep:true})
  // 面板内的保存也会提交代码草稿。
  watch(()=>item.saved,()=>{
    const config:Config=JSON.parse(item.saved)
    merge(project.saved,sources({kind:'apps',config}))
  })
  return project
}

// 进入或切换应用时收起平台侧栏，退出时恢复，编辑期间仍可手动展开。
export function useApplicationSidebar(current:()=>Resource|undefined){
  const shell=useShell()
  watch(current,(item,_,cleanup)=>{
    if(!item)return
    const previous=shell.compact
    shell.compact=true
    shell.mobileOpen=false
    cleanup(()=>{shell.compact=previous})
  },{immediate:true})
}

import { watch } from 'vue'
import type { useDevelopmentStore } from '../stores/development'
import type { Config,Resource } from '../smart/objects'
import { useBuilder } from '../smart/store'
import { content,extensionKey,fileConfig,restoreBuild,saveBuild } from './source'

// 编辑器会话留在当前账号，源码、附件与构建快照则跟随空间中的扩展。
export function bindExtension(item:Resource,store:ReturnType<typeof useDevelopmentStore>){
  const b=useBuilder()
  const c=item.config
  const meta=c.extension!
  const draft=content(c)
  const saved:Config=JSON.parse(item.saved)
  const project=store.extensionProject(extensionKey(item),{
    type:'session',bundle:meta.bundle,name:c.name,description:c.description,bom:false,
  },{...draft,repository:meta.repository},meta.entry)
  project.name=c.name
  project.description=c.description
  for(const path in project.source)if(!Object.hasOwn(draft.source,path))delete project.source[path]
  Object.assign(project.source,draft.source)
  project.saved=content(saved).source
  project.binaries=draft.binaries
  project.folders=draft.folders
  project.releases=(item.builds||[]).map(restoreBuild)
  project.tabs=project.tabs.filter(path=>Object.hasOwn(project.source,path))
  if(!project.tabs.includes(project.active))project.active=project.tabs[0]??''
  function sync(config:Config,source:typeof project.source){
    const manifestChanged=config.files['manifest.json']!==source['manifest.json']
    Object.assign(config,fileConfig({...project,source},meta))
    if(!manifestChanged)return
    try {
      const manifest=JSON.parse(source['manifest.json'])
      if(typeof manifest.name==='string'&&manifest.name.trim())config.name=manifest.name.trim()
      if(typeof manifest.description==='string')config.description=manifest.description
    }catch { /* 编辑中的清单允许暂时不完整 */ }
  }
  watch(()=>[project.source,project.folders,project.binaries],()=>{
    sync(c,project.source)
    project.name=c.name
    project.description=c.description
  },{deep:true})
  watch(()=>[project.saved,project.folders,project.binaries],()=>{
    sync(saved,project.saved)
    b.saveExtension(item,saved)
  },{deep:true})
  watch(()=>project.releases,()=>b.saveExtension(item,saved,project.releases.map(saveBuild)),{deep:true})
  return project
}

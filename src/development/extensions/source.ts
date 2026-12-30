import type { Config,Resource } from '../smart/objects'
import { inspectFiles,type ProjectFiles,type SourceLocation } from '../pluginProjects'
import type { StudioRelease } from '../studioReleases'

export type Repository={url:string;branch:string}
export type ExtensionFiles={
  bundle:string;entry:string;folders:string[];binaries:Record<string,string>;repository?:Repository
}
type Content=Required<Pick<SourceLocation,'folders'|'source'|'binaries'>>
export type Build=Omit<StudioRelease,'snapshot'>&{snapshot:Omit<StudioRelease['snapshot'],'binaries'>&{binaries:Record<string,string>}}

function encode(binaries:Content['binaries']){
  return Object.fromEntries(Object.entries(binaries).map(([path,bytes])=>{
    let data=''
    for(let i=0;i<bytes.length;i+=8192)data+=String.fromCharCode(...bytes.subarray(i,i+8192))
    return [path,btoa(data)]
  }))
}
function decode(binaries:ExtensionFiles['binaries']){
  return Object.fromEntries(Object.entries(binaries).map(([path,data])=>[path,Uint8Array.from(atob(data),c=>c.charCodeAt(0))]))
}
export function saveBuild(release:StudioRelease):Build {
  return {...release,snapshot:{...release.snapshot,binaries:encode(release.snapshot.binaries)}}
}
export function restoreBuild(build:Build):StudioRelease {
  return {...build,snapshot:{...build.snapshot,binaries:decode(build.snapshot.binaries)}}
}
const format=(value:unknown)=>JSON.stringify(value,null,2)
export function extensionTemplate(name:string,description:string,bundle:string,repository?:Repository){
  const cad=bundle==='cad-annotation'
  const entry='src/index.ts'
  const version=cad||bundle==='session-tasks'?'1.0.0':'0.1.0'
  const extension:ExtensionFiles={bundle,entry,folders:[],binaries:{},repository}
  const code=cad?"export function annotate(note: string) {\n  return { kind: 'annotation', note }\n}":
    "export function run(message: string) {\n  return { content: message.trim() }\n}"
  return {extension,code,files:{
    'manifest.json':format({id:bundle,name,type:'session',description,version,entry,preview:cad?'drawing':'notes'}),
    'package.json':format({name:bundle,version,private:true,type:'module'}),
    'src/display.json':format({title:name.slice(0,24),summary:false,compact:false,allowExport:false,compareLabel:cad?'添加批注':'添加记录'}),
    'README.md':'# '+name+'\n\n'+description+'\n\n编辑 src/display.json 修改侧栏标题和操作按钮，点击「运行并调试」查看效果。',
  }}
}

export function content(c:Config):Content {
  const meta=c.extension!
  const source={...c.files}
  if(meta.entry)source[meta.entry]=c.code
  const binaries=decode(meta.binaries)
  for(const path in binaries)source[path]=''
  return {source,binaries,folders:[...meta.folders]}
}

export function fileConfig(data:Content,meta:ExtensionFiles){
  const {source,binaries,folders}=data
  let entry=meta.entry
  try { entry=JSON.parse(source['manifest.json']).entry||'src/index.ts' } catch { /* 允许保存未完成的清单 */ }
  if(typeof entry!=='string'||entry==='manifest.json'||!Object.hasOwn(source,entry)||Object.hasOwn(binaries,entry))entry=''
  const files=Object.fromEntries(Object.entries(source).filter(([path])=>path!==entry&&!Object.hasOwn(binaries,path)))
  return {code:source[entry]??'',files,extension:{...meta,entry,folders:[...folders],binaries:encode(binaries)}}
}

export function renameFiles(source:ProjectFiles,name:string,description:string,bundle:string){
  const manifest=JSON.parse(source['manifest.json'])
  if(manifest.id==='cad-annotation')manifest.preview='drawing'
  for(const [path,key,old,next] of [['src/display.json','title',manifest.name,name],['package.json','name',manifest.id,bundle]]){
    if(!source[path])continue
    try {
      const file=JSON.parse(source[path])
      if(file[key]===old)source[path]=format({...file,[key]:next})
    } catch { /* 不覆盖尚未修复的文件 */ }
  }
  source['manifest.json']=format({...manifest,name,description,id:bundle})
}

export function fromSource(data:Content,name:string,description:string,bundle:string){
  const info=inspectFiles(data.source)
  if(info.type!=='session')throw Error('请选择 manifest.json 中 type 为 session 的会话扩展源码包。')
  const source={...data.source}
  renameFiles(source,name,description,bundle)
  const config=fileConfig({...data,source},{entry:'src/index.ts',bundle,folders:[],binaries:{}})
  if(!config.extension.entry)throw Error('请选择有效的文本文件作为会话扩展入口。')
  return {name,description,...config}
}
export function extensionKey(o:Resource){return 'extension-'+o.id}

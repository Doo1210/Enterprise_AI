import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate'
import { ElMessage } from 'element-plus'
import type { Config, Resource, Version } from '../smart/objects'
import type { Channel } from './channels'

// Public content is an explicit projection of one released version. Do not serialize
// the workspace, agent instructions, drafts, files or connector settings into URLs.
export type Experience={
  name:string; description:string; tag:string; kind:'apps'|'agents'
  sample?:'bom'; template?:string; css?:string; examples:string[]
}
export function project(o:Resource,v:Version):Experience{
  const c:Config=JSON.parse(v.content)
  const examples=(v.dependencies||[]).map(d=>d.id).filter(id=>['orders','stock','check'].includes(id))
  const view:Experience={name:c.name,description:c.description,tag:v.tag,kind:o.kind==='apps'?'apps':'agents',examples}
  if(o.sample==='bom-compare')view.sample='bom'
  else if(o.kind==='apps'){
    const html=document.createElement('template')
    html.innerHTML=c.code.match(/<template>([\s\S]*?)<\/template>/)?.[1]||''
    html.content.querySelectorAll('script,style,meta,link,iframe,object,embed,template').forEach(el=>el.remove())
    for(const el of html.content.querySelectorAll('*')){
      for(const a of [...el.attributes])if(!['class','id','title','style','colspan','rowspan','type','placeholder'].includes(a.name))el.removeAttribute(a.name)
    }
    view.template=html.innerHTML.replace(/<!--[\s\S]*?-->/g,'')
    view.css=((c.files['src/style.css']||'')+'\n'+(c.code.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1]||''))
      .replace(/\/\*[\s\S]*?\*\//g,'').replace(/@import[^;]*;/g,'')
  }
  return view
}
const path=(id:string)=>'/__experience/'+id
const key=(id:string)=>'enterpriseai.experience.'+id
const writes=new Map<string,Promise<void>>()
export function syncExperience(o:Resource,ch:Channel){
  if(ch.type!=='体验链接'||ch.draft)return
  const version=ch.enabled&&o.versions.find(v=>v.tag===ch.tag)
  const data=version?JSON.stringify(project(o,version)):''
  const id=ch.linkId??=crypto.randomUUID()
  if(!import.meta.env.DEV){
    try{localStorage.setItem(key(id),data)}catch{/* A static snapshot can still be opened. */}
    return
  }
  const owner=ch.linkOwner??=crypto.randomUUID()
  const job=(writes.get(id)||Promise.resolve()).then(async()=>{
    const response=await fetch(path(id),{method:'PUT',headers:{'X-Experience-Owner':owner},body:data,keepalive:data.length<16000})
    if(!response.ok)throw new Error()
  }).catch(()=>{ElMessage.error('体验链接同步失败，请检查预览服务后重试。')})
  writes.set(id,job)
  void job.then(()=>{if(writes.get(id)===job)writes.delete(id)})
}
export function experienceQuery(o:Resource,ch:Channel){
  const id=ch.linkId
  const version=o.versions.find(v=>v.tag===ch.tag)
  if(!id||!version||!ch.enabled||ch.draft)return
  if(import.meta.env.DEV)return {id}
  // GitHub Pages has no shared server. Carry the public view in the URL fragment.
  const bytes=deflateSync(strToU8(JSON.stringify(project(o,version))))
  let binary=''
  for(const byte of bytes)binary+=String.fromCharCode(byte)
  return {id,view:btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')}
}
export async function readExperience(id:string,view:string):Promise<Experience|undefined>{
  if(!/^[a-f0-9-]{36}$/.test(id))return
  let data:Experience
  if(import.meta.env.DEV){
    await writes.get(id)
    const response=await fetch(path(id),{cache:'no-store',credentials:'omit'})
    if(!response.ok)return
    data=await response.json()
  }else{
    let local:string|null=null
    try{local=localStorage.getItem(key(id))}catch{/* Private browsing. */}
    if(local==='')return
    if(local)data=JSON.parse(local)
    else{
      if(!view||view.length>262144)return
      const bytes=Uint8Array.from(atob(view.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
      data=JSON.parse(strFromU8(inflateSync(bytes,{out:new Uint8Array(524288)})))
    }
  }
  if(!data||!['apps','agents'].includes(data.kind)||typeof data.name!=='string'||typeof data.description!=='string'||
    typeof data.tag!=='string'||!Array.isArray(data.examples)||typeof (data.template??'')!=='string'||typeof (data.css??'')!=='string')return
  return data
}

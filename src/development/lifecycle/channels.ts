import type { Resource } from '../smart/objects'

export const enterprise='企业管理后台'
export const sdk='SDK 发布'
export const methods=['体验链接',sdk,enterprise,'API 调用'] as const
export type Method=typeof methods[number]
export const publicAccess='所有人可访问，无需登录'
export type Target={
  type:Method; previous?:string
  auth?:'API Key'|'OAuth 2.0'; limit?:number; ips?:string
}
export type Channel=Target & {linkId?:string;linkOwner?:string;object:string;tag?:string;draft:boolean;enabled:boolean}
export function available(o:Resource){
  return methods.filter(m=>o.kind==='agents'||m!=='API 调用')
}
export function initial(type:Method):Target{
  if(type==='API 调用')return {type,auth:'API Key',limit:60,ips:''}
  return {type}
}
export function title(type:Method){
  return type==='体验链接'?'体验链接（Web URL）':type
}
export function describe(t:Target){
  if(t.type==='体验链接')return publicAccess
  if(t.type===sdk)return 'Web SDK · ZIP'
  return t.auth?t.auth+' · '+t.limit+' 次/分钟':'由企业管理员管理使用范围'
}
export function targetIssue(t:Target){
  if(t.type==='API 调用'){
    if(!Number.isInteger(t.limit)||!t.limit||t.limit<1||t.limit>100000)return '调用频率应为 1 至 100000 的整数'
    if(t.ips?.trim()&&t.ips.trim().split(/[\s,，]+/).some(ip=>!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)||ip.split('.').some(n=>Number(n)>255)))return '请输入有效的 IPv4 地址'
  }
  return ''
}
export const channelFor=(channels:Channel[],o:Resource,type:Method)=>channels.find(c=>c.object===o.id&&c.type===type&&!c.draft)
export function prepare(channels:Channel[],o:Resource,type:Method):Target{
  const ch=channelFor(channels,o,type)
  if(!ch)return initial(type)
  const {object,tag,draft,enabled,...settings}=ch
  return type==='体验链接'?{type,previous:tag}:{...initial(type),...settings,previous:tag}
}
export function activeTags(channels:Channel[],o:Resource){
  const live=channels.filter(c=>c.object===o.id&&!c.draft)
  return live.length?[...new Set(live.flatMap(c=>c.enabled&&c.tag?[c.tag]:[]))]:o.versions.slice(0,1).map(v=>v.tag)
}
// 兼容已保存的 SDK 渠道、申请草稿及发布记录。
export function migrateSdk(targets?:Target[]){
  for(const t of targets||[]){
    if(String(t.type)!=='SDK 接入')continue
    t.type=sdk
    Reflect.deleteProperty(t,'display')
    Reflect.deleteProperty(t,'domains')
  }
}
// 旧版渠道跟随最新发布，首次读取时固定其当前版本。
export function migrateChannels(channels:Channel[],objects:Resource[]){
  migrateSdk(channels)
  for(const o of objects)for(const r of o.releases||[]){
    migrateSdk(r.targets)
    if(r.channels.includes('SDK 接入'))r.channels=r.channels.map(type=>type==='SDK 接入'?sdk:type)
  }
  for(const ch of channels){
    const alias:Record<string,Method>={'API':'API 调用','应用平台':enterprise}
    ch.type=alias[ch.type]||ch.type
    if(ch.type==='体验链接'){
      Reflect.deleteProperty(ch,'scope')
      Reflect.deleteProperty(ch,'members')
    }
    const o=objects.find(o=>o.id===ch.object)
    if(!ch.tag&&!ch.draft)ch.tag=o?.versions[0]?.tag
    for(const [k,v] of Object.entries(initial(ch.type)))if(!(k in ch))Object.assign(ch,{[k]:v})
  }
}

export function liveLabel(channels:Channel[],o:Resource){
  const tags=activeTags(channels,o)
  return tags.length>1?tags.length+' 个线上版本':tags.length?'线上 '+tags[0]:''
}

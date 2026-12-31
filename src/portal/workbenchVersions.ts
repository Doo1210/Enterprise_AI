import { ref,watch } from 'vue'
import {usePlatformStore} from '@/business/stores/platform'
import { defineStore } from 'pinia'

// Portal installation is per demo member, independent of administrator plugin deployment.
const storageKey = (member:string) => 'enterpriseai.portal.'+member+'.workbenchVersions'
// The portal bundle contains the latest published code. Only existing installs
// follow a new release. An absent ID must still go through installation.
const published: Record<string,string> = {
  'workbench/purchase':'1.2.0',
  'workbench/design':'1.1.0',
}
const bundled = ['workbench/purchase','workbench/design','workbench/bidding','workbench/projects','work/workbenches/workbench-design']
function latest(id:string) { return published[id] ?? '1.0.0' }

export const fullPages: Record<string,string> = {
  bidding:'workbench-tender', projects:'workbench-project',
}
export function boardKey(path:string) {
  const alias = Object.keys(fullPages).find(key => 'work/workbenches/'+fullPages[key] === path)
  return alias ? 'workbench/'+alias : path
}

function save(member:string,versions:Record<string,string>) {
  try {
    localStorage.setItem(storageKey(member),JSON.stringify(versions))
    return true
  } catch { return false }
}

function load(member:string):Record<string,string>{
  const initial=Object.fromEntries(bundled.map(id=>[id,latest(id)]))
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey(member)) ?? 'null')
    if(saved && typeof saved==='object' && !Array.isArray(saved)){
      let changed=false
      for(const [id,version] of Object.entries(saved)){
        const release=latest(id)
        if(typeof version==='string' && version && version.localeCompare(release,'en',{numeric:true})<0){
          saved[id]=release
          changed=true
        }
      }
      if(changed)save(member,saved)
      return saved
    }
    // Keep shortcuts from before the installation feature usable.
    if(member!=='lin')return initial
    const nav=JSON.parse(localStorage.getItem('enterpriseai.portal.sidebar.工作台') ?? 'null')
    if(Array.isArray(nav?.ids) && Number.isInteger(nav.limit)){
      for(const id of nav.ids.slice(0,nav.limit)){
        if(typeof id==='string' && id.startsWith('work/workbenches/'))initial[boardKey(id)]=latest(boardKey(id))
      }
    }
  } catch { /* Browser storage may be unavailable. */ }
  return initial
}
export const useWorkbenchVersions=defineStore('workbenchVersions',()=>{
  const platform=usePlatformStore()
  const installed=ref(load(platform.currentUser.id))
  watch(()=>platform.currentUser.id,id=>installed.value=load(id),{flush:'sync'})
  function isInstalled(id:string) {
    return !!installed.value[id]
  }
  function install(id:string) {
    if(isInstalled(id))return true
    const next={...installed.value,[id]:latest(id)}
    if(!save(platform.currentUser.id,next))return false
    installed.value=next
    return true
  }
  return {isInstalled,install}
})

import { type Space, objectsKey, readDemo } from './store'
import { type Resource, seedObjects } from '../smart/objects'

// 后台只消费保存后的目录摘要，不实例化开发会话或切换当前空间。
export function spaceInventory(space:Space){
  const items=readDemo<Resource[]>(objectsKey(space.id))??(space.demo?seedObjects():[])
  const apps=items.filter(item=>item.kind==='agents'||item.kind==='apps').length
  return {apps,resources:items.length-apps,items:space.personal?[]:items.map(({id,kind,config,versions,candidates})=>({
    id,kind,name:config.name,version:versions[0]?.tag,count:versions.length+(candidates?.length??0),
  }))}
}

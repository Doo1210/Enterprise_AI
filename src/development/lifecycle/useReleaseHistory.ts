import { useRoute, useRouter } from 'vue-router'

// 弹窗保留列表筛选、渠道或版本详情的上下文，也支持从通知直接打开。
export function useReleaseHistory(){
  const route=useRoute(),router=useRouter()
  return (history:string, pending=false)=>{
    if(route.path==='/release'){
      return router.replace({query:{...route.query,history,pending:pending?'1':undefined}})
    }
    return router.push({path:'/release',query:{history}})
  }
}

import type { WorkspaceDirectory } from '@/business/workspaceDirectory'
import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { usePlatformStore } from '@/business/stores/platform'
import { exampleResponse } from '../lifecycle/exampleResponse'
import { snapshots } from '../lifecycle/versions'
import { uid, type Resource, type Version } from '../smart/objects'
import { useBuilder } from '../smart/store'
import { objectLink, revision, simulate, type Trace } from '../lifecycle/quality'
import { readDemo, writeDemo } from '../spaces/store'
import { defaultDisplay, files as bomFiles, newBomSession, runComparison, type LogTab, type PreviewSession } from '@/business/stores/bomPreview'
import { displayPath, readDisplay, useDevelopmentStore } from '../stores/development'
import { boardContext, comparisonStep, execution, resolveResources, type Execution } from './trace'
import { stopRuntime } from '../studioRuntime'

type Round={execution?:Execution;agentId?:string;model?:string;context?:string;at?:string;input:string;output:string;agent:string;trace:Trace[];files:string[]}
export type ChatRecord={id:string;turns:Round[];input:string;model?:string;directory?:WorkspaceDirectory}
export type Instance={
  operations?:Execution[]; history?:ChatRecord[]; currentChat?:string; model?:string; directory?:WorkspaceDirectory
  id:string; scope:string; object:string; back:string; thread?:string; section?:string
  app:Resource; objects:Resource[]; version:string; session:PreviewSession
  agent:string; chat:boolean; input:string; files:string[]; turns:Round[]
  position?:{left:number;top:number}; issue:string; generation:number
}
export const pathFor=(run:Instance)=>'/debug/'+run.id
export const isBom=(run:Instance)=>run.app.sample==='bom-compare'
export function log(run:Instance,tab:LogTab,message:string,source:string,detail:Record<string,unknown>={}){
  run.session.logs.push({time:new Date().toTimeString().slice(0,8),tab,message,source,detail})
  if(run.session.logs.length>200)run.session.logs.shift()
}
const key='enterpriseai.studio.debug.v1'
export const useAppDebug=defineStore('app-debug',()=>{
  const b=useBuilder()
  const platform=usePlatformStore()
  const router=useRouter()
  const scope=computed(()=>JSON.stringify([b.directory.me,b.directory.current.id]))
  const all=ref(readDemo<Instance[]>(key)??[])
  // 浏览器会话内的测试数据独立保存，不写入空间共享对象或正式会话。
  watch(all,value=>writeDemo(key,value),{deep:true})
  const runs=computed(()=>b.directory.edit?all.value.filter(r=>r.scope===scope.value&&b.find(r.object)):[])
  const find=(id:string)=>runs.value.find(r=>r.object===id)
  const active=computed(()=>runs.value.find(r=>r.id===router.currentRoute.value.params.instance))
  function versionObjects(root:Resource,version:Version){
    const result=new Map<string,Resource>()
    function collect(o:Resource,v:Version){
      if(result.has(o.id))return
      const item:Resource={...o,versions:[v],config:JSON.parse(v.content)}
      result.set(o.id,item)
      for(const id of item.config.refs){
        if(item.config.disabled.includes(id))continue
        const dep=b.find(id)
        const tag=v.dependencies?.find(d=>d.id===id)?.tag
        const saved=tag&&dep?snapshots(dep).find(x=>x.tag===tag):dep?.versions[0]
        if(dep&&saved)collect(dep,saved)
      }
    }
    collect(root,version)
    return [...result.values()]
  }
  function status(r:Instance):'调试中'|'待重新加载'|'运行异常'{
    if(r.issue||r.session.error)return '运行异常'
    if(r.session.version!=='草稿')return '调试中'
    const o=b.find(r.object)
    return o&&revision(b.w.objects,o)!==r.version?'待重新加载':'调试中'
  }
  function reload(r:Instance,tag=r.session.version){
    const o=b.find(r.object)
    if(!o||!b.directory.edit||r.scope!==scope.value)return false
    const snapshot=tag==='草稿'?undefined:snapshots(o).find(v=>v.tag===tag)
    if(tag!=='草稿'&&!snapshot){ElMessage.warning('此版本已不可用，请切换到草稿');return false}
    const pool=snapshot?versionObjects(o,snapshot):b.w.objects
    const source=pool.find(x=>x.id===o.id)!
    const result=snapshot?simulate(pool,source,'',true,true,[],b.grantIssue):b.recordDebug(o,true)
    if(!result)return false
    const error=result.trace.find(t=>t.error)
    const display=source.config.files[displayPath]
    r.issue=error?error.name+' · '+error.error:o.kind==='apps'&&!source.config.code.trim()?'工作台入口不能为空':
      display&&!readDisplay(display)?'请检查工作台显示配置':''
    if(r.issue){
      log(r,'异常',r.issue,'配置检查',{引用:result.trace})
      r.session.tab='异常'
      ElMessage.warning(r.issue)
      return false
    }
    // 仅冻结本轮用到的草稿，避免编辑中的变动影响正在进行的测试。
    const ids=new Set(result.trace.map(t=>t.id))
    const previousAgent=r.objects.find(x=>x.kind==='agents')?.id
    r.objects=pool.filter(x=>ids.has(x.id)).map(x=>({
      id:x.id,kind:x.kind,config:JSON.parse(JSON.stringify(x.config)),sample:x.sample,saved:'',versions:snapshot?x.versions:[],
    }))
    r.app=r.objects.find(x=>x.id===o.id)!
    r.version=revision(pool,source)
    if(!r.generation||tag!==r.session.version||r.agent===previousAgent||!b.find(r.agent)||source.config.disabled.includes(r.agent)){
      r.agent=r.objects.find(x=>x.kind==='agents')?.id??''
    }
    r.session.display={...defaultDisplay,...readDisplay(display)}
    r.session.plugin=source.config.name
    const changedVersion=r.session.version!==tag
    r.session.version=tag
    r.session.debugging=true
    r.generation++
    log(r,'控制台',source.config.name+(r.generation===1?' 已启动':' 已重新加载'),tag,{引用:result.trace})
    if(r.generation>1&&!changedVersion)ElMessage.success({message:'已加载'+(snapshot?tag:'最新草稿')+'，保留本次测试数据',duration:1200,grouping:true})
    return true
  }
  function open(r:Instance,full=false){
    if(!runs.value.includes(r))return
    void router.push({path:pathFor(r),query:{full:full?'1':undefined}})
  }
  function newRun(o:Resource){
    const run:Instance={
      id:uid(),object:o.id,scope:scope.value,back:'',app:o,objects:[],version:'',session:newBomSession(),
      agent:'',input:'',chat:o.kind==='agents'||window.innerWidth>=1080,files:[],turns:[],issue:'',generation:0,
    }
    run.session.panel='collapsed'
    run.session.result=null
    return run
  }
  function launch(o:Resource,section?:string,tag='草稿'){
    if(!b.directory.edit||!['agents','apps'].includes(o.kind))return
    const route=router.currentRoute.value
    const existing=find(o.id)
    const run=existing??newRun(o)
    if(!reload(run,tag))return
    run.thread=route.path==='/smart'&&!route.query.app?b.s.id:undefined
    run.back=route.path==='/applications'&&!route.query.object
      ?router.resolve({path:'/applications',query:{...route.query,object:o.id}}).fullPath:route.fullPath
    run.section=section
    if(!existing)all.value.push(run)
    void router.push(pathFor(run))
  }
  function back(r:Instance){
    if(r.thread){
      const t=b.w.sessions.find(s=>s.id===r.thread)
      if(t){b.activate(t);b.open(r.object)}
      else if(b.find(r.object))b.start(b.find(r.object)!)
    }
    const to=r.back.startsWith('/smart')||r.back.startsWith('/applications')?r.back:objectLink(r.app)
    if(window.history.state?.back===to)router.back()
    else void router.replace(to)
  }
  function stop(r:Instance){
    if(active.value===r)back(r)
    if(r.app.kind==='apps'){
      const project=useDevelopmentStore().current.projects.find(p=>p.id===(r.app.sample||'workbench-'+r.object))
      if(project)stopRuntime(project)
    }
    all.value=all.value.filter(x=>x.id!==r.id)
    ElMessage.success('已停止调试')
  }
  function newWindow(r:Instance){
    // 同源窗口在打开时复制 sessionStorage，测试过程随后独立。
    const win=window.open('about:blank','_blank')
    if(!win)return ElMessage.warning('浏览器已阻止打开新窗口')
    win.opener=null
    win.location.replace(router.resolve(pathFor(r)).href)
  }
  function recordComparison(r:Instance,duration:number){
    const item=execution(r.session.version,'BOM 对比')
    item.variables={工作台:r.app.config.name,...boardContext(r.session)}
    item.steps.push(comparisonStep(r.session))
    item.output=item.steps[0].output
    item.duration=duration
    const operations=(r.operations??=[])
    operations.push(item)
    if(operations.length>50)operations.shift()
  }
  function send(r:Instance,input:string,files:string[]=[]){
    if(!b.directory.edit||!runs.value.includes(r)||(!input.trim()&&!files.length))return
    const started=performance.now()
    const app=r.app
    const board=app.kind==='apps'
    const deniedGrant=b.grantIssue(app.config.enterpriseRefs)
    if(deniedGrant)return ElMessage.warning(deniedGrant)
    const shared=board&&app.config.enterpriseRefs?.includes(r.agent)
      ?platform.organizationAssistants.find(a=>a.id===r.agent):undefined
    const agent=board?(r.objects.find(o=>o.id===r.agent)??b.find(r.agent)):app
    const text=input.trim()||'查看附件'
    const previous=r.turns.at(-1)
    const request=agent?.config.memory&&previous?.output==='请补充订单号。'&&/^\d+$/.test(text)?'查询订单 PO-'+text:text
    const tools=r.objects.filter(o=>o.kind==='tools'&&app.config.refs.includes(o.id))
    const pool=agent&&!r.objects.includes(agent)?[...r.objects,...b.w.objects]:r.objects
    const frozen=r.session.version!=='草稿'&&pool===r.objects
    const {trace,output,invoked}=simulate(pool,agent??app,request,true,frozen,board?tools:[],b.grantIssue)
    const model=(!board&&r.model)||agent?.config.model||'本地模拟'
    const name=shared?.name??agent?.config.name??'工作台助手'
    const context=isBom(r)?[r.session.base,r.session.target].map(i=>bomFiles[i].name).join(' → '):board?app.config.context:''
    const item=execution(r.session.version,text)
    item.agent=name
    item.prompt=agent?.config.prompt
    item.memory=!agent?.config.memory?'未开启':request!==text&&previous
      ?'已引用上一轮消息\n'+previous.input+'\n'+previous.output:'本轮未引用历史消息'
    item.variables={模型:model}
    if(agent)item.variables['温度']=String(agent.config.temperature)
    if(board)Object.assign(item.variables,{工作台:app.config.name,上下文:app.config.context},isBom(r)?boardContext(r.session):{})
    if(files.length)item.variables['附件']=files.join('、')
    const {steps}=item
    const faults=trace.filter(t=>t.error)
    const denied=/无权|未授权/.test(request)
    r.issue=faults[0]?.error??''
    let answer=output
    if(faults.length){
      for(const fault of faults)steps.push({kind:'配置检查',name:fault.name,input:request,output:fault.error,failed:true})
    }else if(denied){
      steps.push({kind:'权限检查',name:'资源访问',input:request,output,failed:true})
    }else if(!/取消/.test(request)){
      if(isBom(r)&&/对比|差异|新增|删除|修改|数量/.test(text)){
        const s=r.session
        if(!s.result||/重新/.test(text)){
          runComparison(s,false)
          steps.push(comparisonStep(s))
        }
        if(s.error)answer=s.error
        else{
          s.filter=(['新增','修改','删除'] as const).find(k=>text.includes(k))??'全部'
          s.query=''
          const rows=s.result?.filter(t=>s.filter==='全部'||t.type===s.filter)??[]
          answer='已对比两份清单，'+(s.filter==='全部'?'共发现':s.filter)+' '+rows.length+' 项差异。\n'+rows.map(t=>t.name+' · '+t.type+' · '+(t.from||'—')+' → '+(t.to||'—')).join('\n')
          steps.push({kind:'工作台操作',name:'筛选差异',input:s.filter,output:answer})
        }
      }else if(board&&/上下文|当前页面/.test(text)){
        answer=app.config.name+' · '+(context||'未配置上下文')
        steps.push({kind:'工作台操作',name:'读取上下文',input:text,output:answer})
      }else if(shared){
        answer=exampleResponse(request,id=>!!shared.studio?.view.examples.includes(id))?.text||shared.description
        steps.push({kind:'模型调用',name:shared.name,input:request,output:answer})
      }else if(/模型/.test(request))answer=model
      else if(invoked){
        const matched=pool.find(o=>o.id===invoked)!
        const param=invoked==='orders'?request.match(/PO-\d+/i)?.[0]:invoked==='stock'?'A-102':request
        steps.push({kind:matched.kind==='tools'?'工具调用':'技能调用',name:matched.config.name,input:param||request,output})
      }else if(output===(agent??app).config.description){
        const resources=trace.map(t=>pool.find(o=>o.id===t.id)).filter((o):o is Resource=>!!o)
        answer=resolveResources(resources,request,steps)||output
      }
    }
    if(files.length)answer='本地模拟仅记录附件名称，未解析文件内容。\n'+answer
    if(!steps.some(s=>s.failed))steps.push({kind:'模型调用',name:model,input:request,output:answer})
    item.output=answer
    item.duration=performance.now()-started
    for(const step of steps){
      if(step.failed)log(r,'异常',step.output,step.name,{输入:step.input})
      else if(step.kind!=='模型调用')log(r,'工具调用',step.name,step.kind,{输入:step.input,输出:step.output})
    }
    log(r,'控制台',name+' · 第 '+(r.turns.length+1)+' 轮对话',model,{输入:text,输出:answer,版本:item.version})
    r.turns.push({execution:item,agentId:r.agent,model,context,at:item.at,input:text,output:answer,agent:name,trace,files:[...files]})
    r.input=''
    r.files=[]
  }
  return {runs,active,find,status,launch,reload,open,back,stop,newWindow,send,recordComparison}
})

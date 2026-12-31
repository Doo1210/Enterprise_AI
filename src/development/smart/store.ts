import { migrateChannels } from '../lifecycle/channels'
import { isApp, usePublications } from '../lifecycle/publication'
import { extensionTemplate,renameFiles,type Build } from '../extensions/source'
import { computed, reactive, watch } from 'vue'
import { defineStore } from 'pinia'
import { ElMessage } from 'element-plus'
import { usePlatformStore } from '@/business/stores/platform'
import { memberItems } from '../spaces/grants'
import { useSpaces, objectsKey, qualityKey, dateLabel, readDemo, writeDemo } from '../spaces/store'
import { initialQuality, simulate, type Quality, type Run } from '../lifecycle/quality'
import { nextTag, tagIssue, dependencies, snapshots } from '../lifecycle/versions'
import { entry, sources, writeSource } from './source'
import { referenceOnly, kinds, makePlan, models, seedObjects, check, resource, uid, type Kind, type Mode, type Plan, type Patch, type Resource, type Version, type Turn } from './objects'

type Layout = 'agent'|'editor'
type Panel = 'directory'|'chat'|'edit'|'list'
type Dock = '调试'|'问题'|'输出'|'终端'
function session(title='', ids:string[]=[], age=0) {
  return {
    id:uid(), title, ids, updated:Date.now()-age*60000, archived:false, turns:[] as Turn[],
    tabs:ids.slice(0,2), tab:ids[0] || '', draft:'', mentions:[] as string[], files:[] as File[],
    model:models[0], mode:'Agent' as Mode, intent:undefined as Kind|undefined,
    plan:undefined as Plan|undefined, patch:undefined as Patch|undefined,
    appFiles:false, appDock:'终端' as Dock|'', dock:'' as Dock|'', logs:[] as string[], terminal:[] as string[], output:[] as string[],
    editOpen:!!ids.length, chatOpen:true, selection:'', directory:false, maximized:false,
    view:{} as Record<string,string>, paths:{} as Record<string,string>, fileTabs:{} as Record<string,string[]>,
    breaks:{} as Record<string,Record<string,number[]>>, selectionId:'', selectionPath:'', selectionOffset:undefined as number|undefined,
  }
}
export type Session = ReturnType<typeof session>
function workspace(spaceId:string,demo:boolean) {
  const objects=readDemo<Resource[]>(objectsKey(spaceId)) ?? (demo?seedObjects():[])
  for(const item of objects){
    if(item.kind!=='plugins'||item.config.extension)continue
    // 旧版扩展只有一份入口文本，迁移时保留已有源码与版本差异。
    const bundle=item.sample||'session-'+item.id
    function migrate(text:string){
      const c=JSON.parse(text)
      const initial=extensionTemplate(c.name,c.description,bundle)
      c.files={...initial.files,...c.files}
      c.extension=initial.extension
      return JSON.stringify(c)
    }
    item.saved=migrate(item.saved)
    item.config=JSON.parse(item.saved)
    for(const version of item.versions)version.content=migrate(version.content)
  }
  const blank = session()
  const sessions = [blank]
  if(demo) for(const [name,ids,age] of [
    ['采购管理工作台',['buyer','orders','erp','policy'],12],
    ['优化采购审批流程',['approval','orders'],93],
    ['图纸审查智能体',['drawing','check','spec'],214],
    ['库存查询工具',['stock','erp'],1460],
    ['合同条款提取技能',['contract'],1650],
    ['生产进度工作台',['factory','stock'],3090],
    ['工艺卡送审',['review','check'],5800],
  ] as const) {
    const remaining=ids.filter(id=>objects.some(o=>o.id===id))
    if(remaining[0]!==ids[0])continue
    const s = session(name,remaining,age)
    s.tabs=s.tabs.filter(id=>!referenceOnly(objects.find(o=>o.id===id)!.kind))
    if(ids[0]==='buyer') {
      const request = '构建采购管理工作台，支持订单查询、供应商评估和采购审批。'
      s.plan=makePlan(request,objects,[])
      s.ids=[]
      s.tabs=['plan']
      s.tab='plan'
      s.turns.push({user:request,answer:'已拆解开发需求，建议复用工作空间的订单查询、ERP 连接器和采购制度。请确认开发方案。',plan:s.plan})
    } else {
      s.turns.push({user:'检查'+name+'的配置和引用关系。',answer:'已检查当前配置，关联对象均可用。可以继续修改配置，或运行调试查看结果。',objects:[...s.ids]})
    }
    s.archived=ids[0]==='review'
    sessions.push(s)
  }
  return {objects,sessions,active:blank.id, layout:'agent' as Layout, listOpen:false, editorDirectoryOpen:true, panel:'chat' as Panel,
    listWidth:200, chatWidth:0, appChatWidth:0, appFileWidth:0, dockHeight:168, enter:true, scope:'当前会话', pinned:false, directoryWidth:248, archive:false}
}

export const useBuilder = defineStore('object-builder',()=>{
  const directory=useSpaces()
  const platform=usePlatformStore()
  const grants=computed(()=>memberItems(directory.current,directory.enterpriseItems,platform,directory.me))
  function grantIssue(ids?:string[]){
    return ids?.some(id=>!grants.value.some(item=>item.id===id&&item.available))?'企业资源不可用，请移除引用或联系管理员重新授权':''
  }
  const spaces = reactive<Record<string,ReturnType<typeof workspace>>>({})
  const scope=computed(()=>JSON.stringify([directory.current.id,directory.me]))
  watch(scope,key=>{ spaces[key] ??= workspace(directory.current.id,directory.current.demo) },{immediate:true,flush:'sync'})
  const w = computed(()=>spaces[scope.value])
  // 只共享保存的版本，个人会话、附件和未保存的输入留在当前页面。
  function persist(){
    writeDemo(objectsKey(directory.current.id),w.value.objects.map(({lastOpened,...o})=>({...o,config:JSON.parse(o.saved)})))
  }
  const records=reactive<Record<string,Quality>>({})
  watch(scope,()=>{
    const space=directory.current
    records[space.id] ??= readDemo<Quality>(qualityKey(space.id)) ??
      initialQuality(space.demo,w.value.objects,directory.creator(space))
    migrateChannels(records[space.id].channels,w.value.objects)
  },{immediate:true,flush:'sync'})
  const quality=computed(()=>records[directory.current.id])
  watch(quality,value=>writeDemo(qualityKey(directory.current.id),value),{deep:true,immediate:true})
  const s = computed(()=>w.value.sessions.find(t=>t.id===w.value.active)!)
  const find = (id:string)=>w.value.objects.find(o=>o.id===id)
  const active = computed(()=>find(s.value.tab))
  const agentWorkbench = computed(()=>w.value.layout==='agent' && directory.edit && active.value?.kind==='apps' ? active.value : undefined)
  const currentDock = computed({
    get:()=>agentWorkbench.value ? s.value.appDock : s.value.dock,
    set:(value:Dock|'')=>{ if(agentWorkbench.value) s.value.appDock=value; else s.value.dock=value },
  })
  const linked = computed(()=>s.value.ids.map(find).filter((o):o is Resource=>!!o))
  const target = computed(()=>active.value || (s.value.tab==='diff' && s.value.patch ? find(s.value.patch.id) : linked.value.find(o=>!referenceOnly(o.kind))))
  const dirty = (o:Resource)=>o.saved!==JSON.stringify(o.config)
  const consumers = (id:string)=>w.value.objects.filter(o=>o.config.refs.includes(id))
  function activate(t:Session) {
    w.value.active=t.id
    w.value.archive=false
    w.value.panel=t.editOpen?'edit':'chat'
    if(!t.editOpen) t.chatOpen=true
  }
  function fresh() {
    let blank=w.value.sessions.find(t=>!t.title && !t.draft && !t.files.length && !t.mentions.length && !t.ids.length)
    if(!blank) { blank=session(); w.value.sessions.unshift(blank) }
    blank.editOpen=false
    blank.dock=''
    blank.directory=false
    blank.maximized=false
    activate(blank)
    w.value.layout='agent'
    w.value.panel='chat'
  }
  function remove(t:Session, archive:boolean) {
    if(archive) t.archived=!t.archived
    else w.value.sessions.splice(w.value.sessions.indexOf(t),1)
    if(w.value.active===t.id) fresh()
    if(!t.archived && archive) activate(t)
  }
  function create(kind:Kind,name:string,openTab=true,initial?:Partial<Resource['config']>) {
    if(!directory.edit) throw new Error('当前空间仅可查看')
    const o=resource(kind,name)
    if(initial){
      Object.assign(o.config,initial)
      o.saved=JSON.stringify(o.config)
    }
    w.value.objects.unshift(o)
    persist()
    directory.log('开发','新建'+kinds[kind].title,name)
    if(openTab) open(o.id)
    return o
  }
  function open(id:string) {
    const t=s.value, o=find(id)
    if(o && referenceOnly(o.kind)) {
      window.location.hash='/'+o.kind+'?object='+encodeURIComponent(o.id)
      return
    }
    t.directory=false
    if(o) {
      if (!t.turns.length && !t.title && o.kind!=='apps') t.turns.push({user:'',answer:'已打开「'+o.config.name+'」。'+o.config.description+'\n希望我帮你调整什么？',objects:[o.id]})
      if(!t.ids.includes(id)) t.ids.push(id)
      t.title ||= o.config.name
    }
    if(!t.tabs.includes(id)) t.tabs.push(id)
    t.tab=id
    t.editOpen=true
    w.value.panel='edit'
  }
  function close(id:string) {
    const t=s.value
    t.tabs=t.tabs.filter(k=>k!==id)
    if(t.tab===id) t.tab=t.tabs.at(-1)||''
    if(!t.tab) { t.maximized=false; t.editOpen=false; t.chatOpen=true; w.value.panel='chat' }
  }
  function start(o:Resource) {
    fresh()
    open(o.id)
    const t=s.value
    t.ids=[...new Set([o.id,...o.config.refs])]
  }
  function setLayout(mode:Layout) {
    s.value.maximized=false
    s.value.directory=false
    w.value.layout=mode
    if(mode==='editor') {
      w.value.editorDirectoryOpen=true
      s.value.chatOpen=true
      s.value.editOpen=true
      w.value.panel=s.value.tab?'edit':'directory'
    } else {
      s.value.chatOpen=true
      s.value.editOpen=!!s.value.tab
      w.value.panel='chat'
    }
  }
  function save(o:Resource, mode:'normal'|'publish'|'silent'='normal') {
    if(!directory.edit||!w.value.objects.includes(o)) return false
    const issue=check(o)||(mode==='publish'?grantIssue(o.config.enterpriseRefs):'')
    if(issue) { ElMessage.warning(issue); return false }
    if(o.config.extension){
      if(o.config.name.length>24||w.value.objects.some(x=>x!==o&&x.kind==='plugins'&&x.config.name===o.config.name)){
        ElMessage.warning('扩展名称不能重复或超过 24 个字符')
        return false
      }
      renameFiles(o.config.files,o.config.name,o.config.description,o.config.extension.bundle)
    }
    o.saved=JSON.stringify(o.config)
    if(mode!=='publish') {
      persist()
      directory.log('开发','保存'+kinds[o.kind].title,o.config.name)
    }
    if(mode==='normal') ElMessage.success('已保存「'+o.config.name+'」')
    return true
  }
  // 单文件保存不提交其他文件和工作台设置的未保存修改。
  function saveWorkbenchFiles(o:Resource,files:Record<string,string>){
    if(!directory.edit || !w.value.objects.includes(o) || o.kind!=='apps')return
    const saved=JSON.parse(o.saved)
    const { 'src/App.vue':code='', ...rest }=files
    saved.code=code
    saved.files=rest
    const snapshot=JSON.stringify(saved)
    if(o.saved===snapshot)return
    o.saved=snapshot
    persist()
    directory.log('开发','保存工作台文件',o.config.name)
  }
  function saveExtension(o:Resource,saved:Resource['config'],builds?:Build[]){
    if(!directory.edit||o.kind!=='plugins'||!w.value.objects.includes(o))return
    const snapshot=JSON.stringify(saved)
    if(o.saved===snapshot&&!builds)return
    o.saved=snapshot
    if(builds)o.builds=builds
    persist()
    directory.log('开发',builds?'更新扩展版本':'保存会话扩展',saved.name,builds?.[0]?.snapshot.tag)
  }
  function deleteExtension(o:Resource){
    if(!directory.edit||o.kind!=='plugins'||!w.value.objects.includes(o)||consumers(o.id).length)return false
    return removeObject(o)
  }
  function applicationDeleteIssue(o:Resource){
    if(!directory.edit||!isApp(o)||!w.value.objects.includes(o))return '当前应用不可编辑。'
    const refs=w.value.objects.filter(item=>item!==o&&(
      item.config.refs.includes(o.id)||JSON.parse(item.saved).refs.includes(o.id)||
      snapshots(item).some(v=>v.dependencies?.some(dep=>dep.id===o.id))
    ))
    if(refs.length)return '「'+o.config.name+'」仍被以下对象或其版本引用，无法删除。'+refs.map(x=>x.config.name).join('、')
    if(usePublications().pending(o.id))return '该应用有待审批的发布申请，请先在「发布管理」中撤回申请或等待审批完成。'
    if(quality.value.channels.some(ch=>ch.object===o.id&&ch.enabled&&!ch.draft))
      return '该应用仍有启用的发布渠道，请先在「发布管理」中下架应用或停用渠道。'
    if(o.versions.length&&!directory.publish)return '请联系有发布权限的成员先下架该应用。'
    return ''
  }
  function deleteApplication(o:Resource){
    const issue=applicationDeleteIssue(o)
    if(issue){ElMessage.warning(issue);return false}
    quality.value.channels=quality.value.channels.filter(c=>c.object!==o.id)
    for(const set of quality.value.datasets)if(set.object===o.id)set.object=undefined
    return removeObject(o)
  }
  function removeObject(o:Resource){
    w.value.objects=w.value.objects.filter(x=>x!==o)
    for(const session of w.value.sessions){
      session.ids=session.ids.filter(id=>id!==o.id)
      session.tabs=session.tabs.filter(id=>id!==o.id)
      session.mentions=session.mentions.filter(id=>id!==o.id)
      for(const turn of session.turns){
        if(turn.objects)turn.objects=turn.objects.filter(id=>id!==o.id)
        if(turn.patch?.id===o.id)turn.patch=undefined
      }
      if(session.patch?.id===o.id){
        session.patch=undefined
        session.tabs=session.tabs.filter(id=>id!=='diff')
        if(session.tab==='diff')session.tab=session.tabs[0]||''
      }
      if(session.tab===o.id)session.tab=session.tabs[0]||''
      if(!session.tab)session.editOpen=false
    }
    persist()
    directory.log('开发','删除'+kinds[o.kind].title,o.config.name)
    return true
  }
  function rename(o:Resource,name:string) {
    if(!directory.edit||!w.value.objects.includes(o)) return
    const snapshot=JSON.parse(o.saved)
    const previous=snapshot.name
    if(o.kind==='plugins'){
      try{
        for(const c of [snapshot,o.config])renameFiles(c.files,name,c.description,c.extension.bundle)
      }catch{ElMessage.warning('请先修复扩展清单');return}
    }
    snapshot.name=o.config.name=name
    o.saved=JSON.stringify(snapshot)
    persist()
    directory.log('开发','重命名'+kinds[o.kind].title,name,'原名称为「'+previous+'」')
  }
  // 首次创建时按依赖顺序保存没有版本的内部资源，只使用它们已保存的配置。
  function versionPlan(o:Resource){
    const needed:Resource[]=[]
    const visiting=new Set<string>()
    let error=''
    function visit(item:Resource){
      if(visiting.has(item.id)){error='存在循环引用，请检查「'+item.config.name+'」';return}
      visiting.add(item.id)
      const config=item===o?item.config:JSON.parse(item.saved)
      const issue=check({...item,config})||grantIssue(config.enterpriseRefs)
      if(issue){error=config.name+' · '+issue;return}
      for(const id of config.refs){
        if(config.disabled.includes(id))continue
        const dep=find(id)
        if(!dep){error='找不到引用的资源，请检查「'+config.name+'」';return}
        if(!snapshots(dep).length&&!needed.includes(dep))visit(dep)
        if(error)return
      }
      visiting.delete(item.id)
      if(item!==o)needed.push(item)
    }
    visit(o)
    return {needed,error}
  }
  function createVersion(o:Resource,note:string,tag=nextTag(o)){
    if(!directory.edit||!w.value.objects.includes(o))return false
    const plan=versionPlan(o)
    const error=tagIssue(o,tag)||plan.error
    if(error){ElMessage.warning(error);return false}
    if(!save(o,'publish'))return false
    const at=Date.now()
    for(const item of [...plan.needed,o]){
      const config=JSON.parse(item.saved)
      const v:Version={tag:item===o?tag:nextTag(item),content:item.saved,time:dateLabel(at,true),at,
        author:directory.nameOf(directory.me),note:item===o?note.trim():'随「'+o.config.name+'」'+tag+' 创建',
        dependencies:dependencies({...item,config},find)}
      item.candidates??=[]
      item.candidates.unshift(v)
      directory.log('开发','创建版本',config.name,v.tag)
    }
    persist()
    if(!isApp(o))ElMessage.success('已创建 '+tag)
    return true
  }
  function confirm(plan:Plan) {
    if(!directory.edit||plan.created.length||!plan.rows.length) return
    const t=s.value
    const names=new Set<string>()
    for(const row of plan.rows) {
      if(referenceOnly(row.kind) && !find(row.reuse)) return ElMessage.warning('请从资源中心选择已有资源')
      const name=row.name.trim()
      const key=row.reuse || row.kind+':'+name
      if((!name && !row.reuse) || names.has(key) || (!row.reuse && w.value.objects.some(o=>o.kind===row.kind && o.config.name===name))) {
        ElMessage.warning('请填写不重复的名称，或选择复用已有对象')
        return
      }
      names.add(key)
    }
    const items=plan.rows.map(row=>find(row.reuse)||resource(row.kind,row.name.trim(),undefined,[],plan.request))
    for(const [i,o] of items.entries()) {
      if(plan.rows[i].reuse) continue
      const accepts:Partial<Record<Kind,Kind[]>>={apps:['agents','tools'],agents:['skills','flows','knowledge','tools','connectors'],tools:['connectors'],flows:['tools']}
      o.config.refs=items.filter(other=>other!==o && (accepts[o.kind]?.includes(other.kind) || (i===0 && items.length<=2))).map(other=>other.id)
      o.saved=JSON.stringify(o.config)
      w.value.objects.unshift(o)
    }
    persist()
    for(const [i,item] of items.entries()) if(!plan.rows[i].reuse) directory.log('开发','新建'+kinds[item.kind].title,item.config.name,'智能开发')
    plan.created=items.map(o=>o.id)
    t.ids=[...new Set([...plan.created,...t.ids])]
    t.turns.push({user:'确认并开始开发',answer:'已将方案中的对象关联到本次会话。可在关系图中打开节点，编辑各自的配置并联合调试。',objects:plan.created})
    open(items[0].id)
    open('graph')
  }
  function dock(tab:Dock) {
    currentDock.value=tab
    s.value.editOpen=true
    w.value.panel='edit'
  }
  function recordDebug(o:Resource,joint=false,input='',online=false,extra:Resource[]=[],tag?:string):Run|undefined {
    if(!directory.edit||!w.value.objects.includes(o)||(online&&!o.versions.length)) return
    const selected=tag?o.versions.find(v=>v.tag===tag):o.versions[0]
    if(online&&!selected)return
    const result=simulate(w.value.objects,online&&selected?{...o,versions:[selected]}:o,input,joint,online,extra,grantIssue)
    const run={id:uid(),object:o.id,name:o.config.name,actor:directory.nameOf(directory.me),at:Date.now(),
      joint,input,version:online&&selected?selected.tag:'草稿',...result}
    quality.value.runs.unshift(run)
    directory.meter(o.config.name,o.config.model,0,true)
    directory.log('开发',joint?'联合调试':'调试',o.config.name)
    return run
  }
  function debug(o=target.value,joint=false) {
    if(!o||!directory.edit) return
    const run=recordDebug(o,joint,'',false,linked.value)
    if(!run)return
    const t=s.value
    const issues=run.trace.filter(step=>step.error)
    t.logs.push('› '+(joint?'联合调试':'单独调试')+' · '+new Date().toLocaleTimeString('zh-CN'),
      ...run.trace.map(step=>(step.error?'× ':'✓ ')+step.name+' · '+(step.error||'配置检查通过')),
      issues.length?'发现 '+issues.length+' 个问题':'模拟完成，共检查 '+run.trace.length+' 个对象')
    for(const step of run.trace){
      const item=find(step.id)
      t.output.push(step.name+' → '+(step.error||(item?.kind==='flows'?item.config.steps.join(' → '):item?.config.description)))
    }
    dock('调试')
  }
  function send() {
    const t=s.value
    const text=t.draft.trim() || (t.files.length?'根据附件创建开发方案':'')
    if(!text) return
    const ids=[...t.mentions]
    const request:Turn={user:text,answer:'',mode:directory.edit?t.mode:'Ask',model:t.model,context:[...ids.map(id=>'@'+find(id)?.config.name),...t.files.map(f=>f.name),t.selection].filter(Boolean)}
    const selected=(t.selection && find(t.selectionId)) || find(ids[0]) || target.value
    directory.meter(selected?.config.name||'智能开发',t.model,Math.ceil(text.length*1.5)+128)
    const quoted=t.selection
    const quotedPath=quoted?t.selectionPath:''
    const offset=t.selectionOffset
    t.ids=[...new Set([...t.ids,...ids])]
    const adjusting=t.tab==='plan' && t.plan && !t.plan.created.length && !t.intent && !ids.length
    const isNew=adjusting || !selected || t.intent || /^(请|帮我|请帮我)?(创建|新建|开发|搭建|构建|做一个)/.test(text)
    t.updated=Date.now()
    t.title ||= text.slice(0,18)
    t.draft=''; t.mentions=[]; t.files=[]; t.selection=''; t.selectionId=''; t.selectionPath=''; t.selectionOffset=undefined
    const external=/^(?:请|帮我|我想|请帮我)?(?:创建|新建|开发|配置|添加|接入|导入|搭建|构建|做一个)[^，。\n]{0,20}?(知识库?|连接器|MCP|模型)/i.exec(text)
    const resourceKind=external && !/智能体|助手|工作台|技能|工具|工作流/.test(text) ?
      ({'知识':'knowledge','知识库':'knowledge','连接器':'connectors',MCP:'mcp','模型':'models'} as Record<string,string>)[external[1].toUpperCase()] : ''
    if(!directory.edit||t.mode==='Ask') {
      request.objects=ids
      request.answer=selected ? selected.config.name+' · '+kinds[selected.kind].title+'\n'+selected.config.description+'\n关联对象：'+(selected.config.refs.map(id=>find(id)?.config.name).join('、') || '暂无') : '可以用 @ 引用工作空间对象，查看其配置、用途和关联关系。'
    } else if(t.mode==='Debug') {
      if(selected) { open(selected.id); debug(selected,true); request.answer='已完成本地配置检查。'+t.logs.at(-1)+'，详情见调试面板。' }
      else request.answer='请先用 @ 选择要检查的对象。'
    } else if(resourceKind || (selected && referenceOnly(selected.kind) && !isNew)) {
      request.destination=resourceKind || selected!.kind
      request.answer='请在资源中心完成配置，之后可在智能体中选择并引用已有资源。'
    } else if(selected && !isNew && t.mode!=='Plan') {
      const coding=['apps','tools','plugins'].includes(selected.kind)
      const field = !quoted && /改名|名称|重命名/.test(text)?'name':selected.kind==='agents'?'prompt':(selected.kind==='skills'||coding)?'code':'description'
      const path=coding && field==='code' ? (quotedPath || t.paths[selected.id] || entry(selected.kind,selected.config)) : undefined
      const before=path?sources(selected)[path]:selected.config[field]
      const replacement=text.match(/(?:改为|改成|替换为|替换成)\s*([\s\S]+)/)?.[1]
      let after=before+'\n'+text
      if(field==='name') after=text.split(/改为|改成|命名为|叫做/).at(-1)!.trim().replace(/[「」“”。]/g,'')
      else if(path) {
        const snippet=text.match(/```\w*\n([\s\S]*?)```/)?.[1]
        const start=offset??before?.indexOf(quoted)
        if(before===undefined || (quoted && before.slice(start,start+quoted.length)!==quoted)) {
          request.answer='引用的代码已经变化，请重新选择。'
        } else if(quoted && (snippet!==undefined || replacement)) {
          after=before.slice(0,start)+(snippet??replacement)+before.slice(start+quoted.length)
        } else if(snippet!==undefined) after=snippet
        else request.answer='当前为本地模拟。请在文件中选中要修改的代码，点击「引用选区」，然后输入「替换为」和新内容，或发送完整代码块。'
        if(request.answer) {
          t.turns.push(request)
          return
        }
      } else if(quoted && replacement && before.includes(quoted)) {
        after=before.replace(quoted,()=>replacement)
      }
      t.patch={id:selected.id,path,field,before,after,status:'待确认'}
      request.patch=t.patch
      request.answer='为「'+selected.config.name+'」准备了一处修改，请核对后应用。'
      open('diff')
    } else {
      const plan=makePlan(text,w.value.objects,ids,t.intent)
      if(adjusting && t.plan && !/^(新建|创建|构建|开发|重新)/.test(text)){
        plan.request=t.plan.request+'\n'+text
        plan.rows=t.plan.rows.map(row=>({...row}))
        const match=Object.values(kinds).find(k=>text.includes(k.title))
        if(/移除|取消|去掉|不要/.test(text)) {
          plan.rows=plan.rows.filter((row,i)=>!i || !(text.includes(row.name)||kinds[row.kind]===match))
        } else if(/添加|增加|新增|加上/.test(text)){
          const item=plan.rows.find(row=>text.includes(row.name))
          const addition=makePlan(text.replace(/^.*?(添加|增加|新增|加上)/,''),w.value.objects,[]).rows[0]
          if(!item && addition) plan.rows.push(addition)
        } else if(/改名|改为|改成/.test(text)){
          plan.rows[0].name=text.split(/改为|改成|改名为/).at(-1)!.trim()
          plan.rows[0].reuse=''
        }
      }
      if(!plan.rows.length) {
        request.destination=text.includes('连接器')?'connectors':'knowledge'
        request.answer='当前空间还没有此类资源。请先前往资源中心配置。'
        t.intent=undefined
        t.turns.push(request)
        return
      }
      t.plan=plan
      request.plan=plan
      const reused=plan.rows.filter(r=>r.reuse).length
      request.answer='已整理开发方案，建议新建 '+(plan.rows.length-reused)+' 个对象，复用 '+reused+' 个已有对象。确认前可调整名称和引用。'
      open('plan')
    }
    t.intent=undefined
    t.turns.push(request)
  }
  function resolve(p:Patch, action:Patch['status']) {
    if(!directory.edit)return
    const o=find(p.id)
    if(!o) return
    if(action!=='已忽略') {
      const undo=action==='已撤销'
      if((p.path?sources(o)[p.path]:o.config[p.field]) !== (undo?p.after:p.before)) return ElMessage.warning('内容已经变化，请重新生成建议')
      if(p.path) {
        writeSource(o,p.path,undo?p.before:p.after)
        s.value.paths[o.id]=p.path
        s.value.view[o.id]='代码'
      } else o.config[p.field]=undo?p.before:p.after
      if(p.field==='prompt') s.value.view[o.id]='人格'
    }
    p.status=action
    open(o.id)
  }
  return {directory,grants,grantIssue,quality,w,s,active,agentWorkbench,currentDock,linked,target,find,dirty,consumers,create,activate,fresh,remove,open,close,start,setLayout,save,saveWorkbenchFiles,saveExtension,deleteExtension,applicationDeleteIssue,deleteApplication,rename,versionPlan,createVersion,persist,confirm,dock,debug,recordDebug,send,resolve}
})

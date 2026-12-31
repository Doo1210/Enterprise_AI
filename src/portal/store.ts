import { computed, reactive, ref } from 'vue'
import { useResourceLibrary } from './resourceLibrary'
import { defineStore } from 'pinia'
import { ElMessage } from 'element-plus'
import { usePlatformStore } from '@/business/stores/platform'
import type { WorkspaceDirectory } from '@/business/workspaceDirectory'
import { boardKey, useWorkbenchVersions } from './workbenchVersions'
import { createNavList, type NavEntry } from './sidebar'
import { agents, boards, boardRank, workAgent, isBuiltinAgent, type Agent, needsAuth, type Board } from './catalog'

export interface Turn {
  prompt:string; reply:string; agent:string; used:string[]; context:string
  action?:{id:string; label:string; state:'待确认'|'已取消'|'已执行'}
}
function conversation(agent:string) {
  return {agent, draft:'', attachments:[] as string[], turns:[] as Turn[], selected:''}
}
export type Chat=ReturnType<typeof conversation>
export function cancelPending(chat:Chat) {
  for(const turn of chat.turns) {
    if(turn.action?.state==='待确认')turn.action.state='已取消'
  }
}
export type Capability={id:string;name:string;source:string;desc:string;reason:string}
export function boardSession(board:Board){
  return {
    current:0, records:board.rows.map(([id,name,owner,note])=>({id,name,owner,note,done:false})), chat:conversation(board.agent),
  }
}
export type BoardSession=ReturnType<typeof boardSession>
export const usePortal = defineStore('portal',()=>{
  const library=useResourceLibrary()
  const {resources}=library
  const agentFilter=ref('')
  const directoryFilter=ref<WorkspaceDirectory>()
  const defaultId='general'
  const sessions=reactive(Object.fromEntries(boards.map(board=>[board.id,boardSession(board)])))
  const platform = usePlatformStore()
  const permitted=(id:string)=>(platform.applicationDecision(id)??'use')==='use'
  const businessAgents=ref<(Agent & {origin:string})[]>([])
  const allAgents=computed(() => [
    ...agents.filter(a=>permitted(workAgent(a.id))).map(a=>({...a,origin:isBuiltinAgent(a.id)?'平台内置':'企业发布'})),
    ...businessAgents.value,
  ])
  const memberId = computed(() => platform.currentUser.id)
  const defaultNavLimit = 5
  const menuAgents=computed(()=>allAgents.value.filter(a=>{
    const id=workAgent(a.id)
    const latest=platform.applicationAccess.requests.find(r=>r.appId===id&&r.memberId===memberId.value)
    return latest?.status!=='approved'||latest.opened||!platform.applicationAccess.rules[id]?.approved.includes(memberId.value)
  }))
  const agentNav = createNavList('智能体', menuAgents, defaultNavLimit, memberId, defaultId)
  function findAgent(id:string) { return allAgents.value.find(a=>a.id===id) ?? agents[0] }

  const businessBoards=ref<(NavEntry & {desc:string;color:string;assistant?:string})[]>([])
  // Keep existing shortcut IDs when a full business page replaces a sample page.
  const versions=useWorkbenchVersions()
  const allBoards=computed(()=>{
    const native=boards.filter(board=>permitted('workbench/'+board.id)).map(board=>{
      const id='workbench/'+board.id
      return { id, name:board.name, icon:board.icon, color:board.color, desc:board.desc, origin:board.origin,
        path:id, assistant:findAgent(board.agent).name }
    })
    const business=businessBoards.value.map(board=>{
      const path='work/workbenches/'+board.id
      const id=boardKey(path)
      return { ...board, id, path, origin:'企业发布', name:id===path ? board.name : board.name.replace(/工作台$/, '') }
    })
    // Preserve the original sidebar order and installation keys for existing users.
    return [...native,...business].sort((a,b)=>boardRank(a.id)-boardRank(b.id))
  })
  const installedBoards=computed(()=>allBoards.value.filter(board=>versions.isInstalled(board.id)))
  const boardNav = createNavList('工作台', installedBoards, defaultNavLimit, memberId)
  function installWorkbench(id:string) {
    const board=allBoards.value.find(item=>item.id===id)
    if(!board)return false
    if(!versions.install(id)){
      ElMessage.error('无法保存安装记录，请检查浏览器存储设置后重试。')
      return false
    }
    ElMessage.success('已安装「'+board.name+'」')
    return true
  }
  function boardPath(id:string) { return '/'+(allBoards.value.find(b=>b.id===id)?.path ?? id) }
  const files=ref<{id:string;spaceId?:string;name:string;area:string;desc:string}[]>([])
  function newConversation(agent = defaultId) {
    const dir = directoryFilter.value
    return { path: '/work/chat', query: {
      assistant: agent && agent !== defaultId ? workAgent(agent) : undefined,
      view: dir ? 'directory' : undefined, folder: dir?.folderId, space: dir?.spaceId,
    } }
  }
  function current(board:Board,state=sessions[board.id]) {
    return state.records[state.current]
  }
  function available(chat:Chat,board?:Board,state?:BoardSession):Capability[] {
    const agent=findAgent(chat.agent)
    const list:Capability[]=[]
    for(const r of resources.value) {
      const builtin=agent.builtins.includes(r.id)
      if(!builtin && (!r.owned || !r.enabled)) continue
      let reason=''
      if(!builtin) {
        if((board && r.scope==='仅智能助理') || (!board && r.scope==='仅工作台')) reason='不在生效范围'
        else if(agent.id==='audit' && (needsAuth(r)||r.personal))reason='合规审查限制'
        else if(needsAuth(r)&&!r.authorized)reason='待授权'
      }
      list.push({id:r.id,name:r.name,desc:r.type,source:builtin?'Agent 自带':'资源中心',reason})
    }
    if(board) {
      const row=current(board,state)
      list.push({id:'read',name:board.read,desc:row.id,source:'当前工作台',reason:''},
        {id:'write',name:board.write,desc:row.id,source:'当前工作台',reason:row.done?'已处理':''})
    }
    chat.attachments.forEach(name=>list.push({id:'file:'+name,name,source:'本次会话',desc:'文件',reason:''}))
    return list
  }
  function finish(board:Board,id:string,confirmed?:Turn,state=sessions[board.id]) {
    const row=current(board,state)
    if(row.id!==id)return ElMessage.warning('当前记录已切换，请返回原记录后确认。')
    if(row.done)return ElMessage.info('此记录已处理')
    row.done=true
    for(const turn of state.chat.turns){
      if(turn.action?.id===id && turn.action.state==='待确认'){
        turn.action.state=turn===confirmed?'已执行':'已取消'
      }
    }
    ElMessage.success('工作台状态已更新')
  }
  function send(chat:Chat,board?:Board,state?:BoardSession) {
    const prompt=chat.draft.trim()
    const options=available(chat,board,state).filter(x=>!x.reason)
    const selected=options.find(x=>x.id===chat.selected)
    if(!prompt&&!chat.attachments.length&&!selected)return
    const turn:Turn={prompt:prompt||selected?.name||'总结附件',reply:'',agent:chat.agent,used:[],context:''}
    const use=(id:string)=>{
      const option=options.find(o=>o.id===id)
      if(option&&!turn.used.includes(option.name))turn.used.push(option.name)
      return !!option
    }
    if(selected)use(selected.id)
    const row=board && current(board,state)
    if(row && board) {
      turn.context=board.name+' · '+row.id+' '+row.name
      use('read')
    }
    const keywords:Record<string,RegExp>={excel:/表格|excel|数据分析/i,calc:/毫米|换算/,wecom:/企业微信/,calendar:/日程|会议/,browser:/浏览器|网页/,policy:/采购制度/,summary:/摘要|总结/,contract:/合同/,erp:/ERP/i}
    const matched=selected || options.find(o=>keywords[o.id]?.test(prompt) || prompt.includes(o.name))
    if(matched)use(matched.id)
    if(row&&board&&(selected?.id==='write'||(!selected&&prompt.includes(board.write)&&!/(不要|取消|如何|怎么|能否)/.test(prompt)))) {
      if(row.done)turn.reply='此项已处理，无需重复操作。'
      else if(chat.turns.some(t=>t.action?.id===row.id&&t.action.state==='待确认'))turn.reply='已有相同的待确认操作，请先确认或取消上方的请求。'
      else {
        turn.action={id:row.id,label:board.write,state:'待确认'}
        turn.reply='确认对「'+row.name+'」执行“'+board.write+'”吗？请核对当前记录。'
      }
    } else if(matched?.id==='calc') {
      const number=prompt.match(/[\d.]+/)?.[0]
      turn.reply=number&&Number.isFinite(Number(number))?number+' 毫米 = '+Number(number)/1000+' 米。':'请输入需要换算的毫米数。'
    } else if(matched?.id==='calendar')turn.reply='示例日程：10:00 设计评审，15:00 采购进度同步。'
    else if(matched?.id==='wecom')turn.reply='可以帮你准备企业微信消息草稿。当前为模拟授权，消息不会实际发送。'
    else if(matched?.id==='policy')turn.reply='采购申请需附供应商报价、交付日期和验收标准，提交前请核对材料。'
    else if(row&&board) turn.reply=row.name+' · '+(row.done?board.done:board.initial)+'\n负责人：'+row.owner+'\n'+row.note+(row.done?'':'\n可以在下方选择「'+board.write+'」，确认后更新当前记录。')
    else if(chat.attachments.length) turn.reply=chat.attachments.map(name=>{
      use('file:'+name)
      return name+' · '+(files.value.find(f=>f.name===name)?.desc||'本地附件仅展示文件名，未读取正文。')
    }).join('\n')
    else if(matched) turn.reply='已选择「'+matched.name+'」。'+(resources.value.find(r=>r.id===matched.id)?.desc||'')+'\n请补充要处理的内容或引用工作空间文件。'
    else turn.reply=findAgent(chat.agent).name+'已收到你的问题。'+findAgent(chat.agent).desc+'可以在「可用资源」中指定本次使用的能力。'
    chat.turns.push(turn)
    chat.draft='';chat.selected=''
  }
  return {agentNav,boardNav,agentFilter,directoryFilter,...library,defaultId,sessions,files,businessAgents,allAgents,findAgent,businessBoards,allBoards,boardPath,installWorkbench,
    newConversation,current,available,finish,send}
})

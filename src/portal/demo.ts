import { computed, reactive, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { useRoute } from 'vue-router'
import { useShell } from '@/store'
import { usePlatformStore } from '@/business/stores/platform'
import { usePortal } from './store'
import { workAgent } from './catalog'

type Scene = [id:string, label:string, hint:string]
type Page = { key:string; title:string; scenes:Scene[] }
const failure:Scene=['error','加载失败','显示失败原因，可重新加载']
const unavailable:Scene=['denied','访问权限已收回','查看权限变化后的提示和返回入口']
const empty=(noun:string):Scene=>['empty','暂无'+noun,'查看首次进入时的空状态']
type Flow = [title:string, noun:string, record:string, issue:string, reason:string, result:string, action:string, outcome:string]
const boardFlows:Record<string,Flow> = {
  design:['工程设计','图纸','ET-052 · 电气图纸 V2','图纸待复核','端子 X2 缺少线号标注，需核对接线表。','复核完成','补充线号并确认','已补充端子 X2 线号，接线表与图纸一致。'],
  'workbench-design':['ET 设计工作台','导入图纸','ET-052.dxf','图纸转换失败','检测到未解析的外部参照，请合并图层后重试。','转换完成','合并图层并重试','外部参照已解析，图纸可预览。'],
  'workbench-project':['项目管理','项目','交付里程碑 · 样机联调','进度阻塞','控制模块尚未到货，联调任务预计延期 2 天。','阻塞已解除','确认到货，解除阻塞','控制模块已到货，样机联调可以按计划进行。'],
  'workbench-tender':['招投标','招标机会','智能工厂改造项目 · 资格初筛','商机待复核','招标文件要求近三年同类项目业绩，尚缺一份验收材料。','复核通过','补齐材料并通过复核','三份验收材料齐全，商机已纳入交付报告。'],
  'workbench-ao':['工艺编制','工艺指令','AO-021 · 装配工序','工序待审核','紧固步骤未填写扭矩范围，需补充检验要求。','审核通过','补充扭矩并通过审核','检验要求已补充，指令通过审核。'],
  'workbench-cost':['工程造价','工程量清单','安装工程 · 电缆敷设','单价异常','清单单价超出参考区间，请核对材料规格和计价单位。','造价已复核','修正计价单位','已按米计价，综合单价回到参考区间。'],
  'workbench-trade':['外贸','装箱单','装柜计划 · 40HQ','存在余货','有 12 箱超出当前柜的可用容积，需要重新分配。','配载完成','调配至下一柜','剩余 12 箱已移至下一柜，装箱单已更新。'],
  'workbench-eid':['辅助设计','电气布置图','二层甲板 · 配电校核','配电校核异常','照明回路有 2 个元件尚未绑定配电箱。','校核通过','绑定配电箱并重检','全部元件已绑定，未发现新的配电异常。'],
  'workbench-coding':['AI Coding','项目文件','src/main.ts · 修改建议','改动待审阅','智能体建议为数据导入补充空值校验和错误提示。','改动已应用','接受修改建议','导入前会检查空值并提示所在行。'],
  'workbench-design-studio':['设计工作台','画布','移动端首页 · 预览','预览失败','首页交互指向已移除的画布，请重新关联目标。','预览已就绪','重新关联并预览','首页交互已关联至新的详情画布。'],
}

const legacyFlows:Record<string,Flow>={
  'employee-contact':['员工会话','交办记录','周报整理 · 交办单','等待补充','任务还缺少统计范围，需要确认所涉及的部门。','已补充','补充为本部门','已将统计范围设为本部门，AI 员工继续整理。'],
  'employee-task':['任务详情','交办任务','客户交付清单','待验收','AI 员工已生成清单，等待交办人验收。','验收完成','确认验收','交付清单已确认，任务完成。'],
  'employee-tasks':['员工任务','交办任务','客户交付清单','任务被退回','缺少交付日期和签收人。','已重新交办','补齐并重新交办','交付信息已补充，等待执行。'],
  'employee-autonomous-tasks':['自主任务','自主任务','合同巡检','执行异常','知识库暂不可用，本次巡检未完成。','巡检完成','重试巡检','已恢复连接并完成巡检。'],
  'scenario-task':['场景任务','场景任务','图纸评审 · 清单复核','等待复核','评审清单已生成，等待负责人确认。','复核完成','确认清单','清单已确认，任务可回写。'],
  'asset-connector-detail':['连接器详情','连接器','连接器授权','连接已过期','当前连接需要重新授权。','连接已恢复','模拟授权','已恢复连接，可以继续使用。'],
  'asset-connectors':['连接器','连接器','企业邮箱','连接失败','服务暂时没有响应。','连接成功','重试连接','邮箱连接测试通过。'],
  'personal-assistant-configuration':['助理配置','可用资源','配置检查','引用资源已停用','助理引用的知识库已停用，请移除后重试。','检查通过','模拟移除引用','无效的知识库引用已移除。'],
  'asset-detail':['资源详情','资源','资源使用申请','等待审批','申请已提交，正在等待负责人审批。','审批通过','模拟审批通过','使用申请已通过，未变更账号权限。'],
}

// 场景只在当前标签页内存中生效。用业务对象区分详情，搜索和分页不改变场景。
export const usePortalDemo=defineStore('portal-demo',()=>{
  const shell=useShell()
  const route=useRoute()
  const choices=reactive(new Map<string,string>())
  const hidden=ref(false)
  const flow=computed(()=>route.name==='portal-design'?boardFlows.design:
    route.name==='workbench'?boardFlows[String(route.params.id)]:legacyFlows[String(route.name)])
  const page=computed<Page>(()=>{
    const {path,query:q,name}=route
    function at(title:string,scenes:Scene[],key=path):Page{
      return {title,key,scenes:[['','默认展示','使用当前账号的原型数据'],...scenes]}
    }
    if(shell.platform!=='portal')return at('',[])
    if(path==='/apps')return at('应用探索',[
      ['builtin','无企业专属','隐藏整个分区，平台内置上移'],
      ['single','仅 1 个企业应用','查看卡片未满一行时的布局'],
      ['many','大量企业应用','超过三行后可展开和收起'],
      ['miss','搜索无结果','清空筛选即可返回列表'],failure])
    if(path==='/resources'){
      const key=[path,q.view,q.view==='mine'?'':q.type||'技能',q.detail].join('/')
      if(q.detail)return at('资源详情',[['disabled','资源已停用','已停用的资源暂不可使用'],unavailable,failure],key)
      const mine=q.view==='mine'
      const auth=mine||['MCP','MCP 服务','连接器'].includes(String(q.type))
      const scenes:Scene[]=[empty(mine?'个人资源':'可用资源')]
      if(!mine)scenes.push(['fresh','尚未添加','查看尚未添加的企业资源'])
      if(auth)scenes.push(['expired','授权已过期','重新授权后恢复使用'])
      scenes.push(['disabled','资源已停用','查看停用提示和恢复入口'],failure)
      return at(mine?'我的资源':'资源中心',scenes,key)
    }
    if(name==='workspace'){
      const shared=q.scope==='shared', list=shared&&!q.space
      return at(list?'共享空间':shared?'共享目录':'我的云盘',list?[empty('共享空间'),failure]:[
        ['empty','空文件夹','当前目录中没有文件或子目录'],
        ['readonly','仅可查看','保留预览和下载，限制写入操作'],
        ['full','存储空间已满','上传受限，仍可浏览已有文件'],failure],
        ['files',q.scope,q.space,q.folder,q.section].join('/'))
    }
    if(name==='notifications')return at('通知中心',[
      ['unread','全部未读','可逐条标记或一键全部已读'],['read','全部已读','保留通知，清除未读标记'],empty('通知'),failure])
    if(path.startsWith('/work/chat')){
      const agent=usePortal().allAgents.find(a=>a.id===q.agent||workAgent(a.id)===q.assistant)
      const title=agent?.name||(route.params.id?'历史会话':'智能助理')
      return at(title,[
        ['first','首次使用','无历史会话，从第一条消息开始'],
        ['writing','生成中','可停止生成或查看完整回复'],
        ['confirm','等待确认','核对会议信息，再确认或取消'],
        ['failed','回复失败','保留问题，可重新生成'],
        ['offline','智能体已停用','暂时无法继续发送消息'],unavailable],path+'/'+(agent?.id||''))
    }
    if(name==='personal-automations'||name==='personal-automation-detail'){
      const scenes:Scene[]=name==='personal-automations'?[empty('自动化任务')]:[['noruns','暂无运行记录','任务尚未执行过']]
      scenes.push(['paused','已暂停','任务暂停后可恢复执行'],['running','执行中','查看本次运行进度'],
        ['failed','执行失败','查看失败原因并重试'],['success','执行成功','查看运行时间和任务指令'])
      return at(name==='personal-automations'?'自动化任务':'任务详情',scenes)
    }
    if(name==='portal-purchase')return at('采购管理',[empty('采购单'),
      ['pending','待提交','核对采购单并手动提交'],['confirm','等待确认','由采购智能体发起审批请求'],
      ['done','审批中','已提交的采购单不可重复提交'],failure])
    if(flow.value){
      const [title,noun,,issue,desc,done]=flow.value
      const scenes:Scene[]=[empty(noun),['review',issue,desc],['complete',done,'查看处理结果'],failure]
      if(name==='portal-design')scenes.unshift(['confirm','智能体请求复核','在图纸列表中确认或取消提交'])
      return at(title,scenes)
    }
    const titles:Record<string,string>={
      'personal-assistants':'我的助理','personal-assistant-configuration':'助理配置',
      'asset-resources':'资源目录','asset-connectors':'连接器','asset-connector-detail':'连接器详情',
      'asset-extensions':'扩展','asset-detail':'资源详情','asset-knowledge-extension':'知识扩展',
      'resource-management':'资源管理','employee-directory':'AI 员工','employee-task-overview':'任务概览',
      'employee-tasks':'员工任务','employee-task':'任务详情','scenario-task':'场景任务',
      'employee-management':'员工管理','employee-autonomous-tasks':'自主任务','employee-contact':'员工会话',
      workbench:'工作台',help:'帮助文档',login:'登录',access:'平台访问',
    }
    const title=titles[String(name)]||shell.links.find(l=>l.path===path)?.title||'当前页面'
    if(name==='employee-directory')return at(title,[empty('AI 员工'),['single','仅 1 位员工','只展示一位当前账号可见的 AI 员工'],failure])
    if(name==='employee-task-overview')return at(title,[empty('员工任务'),['action','待我处理','仅显示需要本人处理的任务'],failure])
    if(name==='login')return at(title,[['captcha','验证码已过期','验证码已过期，请输入新验证码。'],['locked','账号已停用','账号已停用，请联系企业管理员。'],['offline','服务暂不可用','查看登录服务中断提示']])
    if(name==='help')return at(title,[empty('帮助内容'),failure])
    return at(title,[...(route.params.id?[]:[empty(String(q.type||title))]),unavailable,failure],path+'/'+(q.type||q.tab||''))
  })
  const scene=computed(()=>choices.get(page.value.key)||'')
  const selection=computed(()=>page.value.scenes.find(s=>s[0]===scene.value)??page.value.scenes[0])
  function choose(id=''){
    if(!page.value.scenes.some(s=>s[0]===id))return
    if(id)choices.set(page.value.key,id)
    else choices.delete(page.value.key)
  }
  function reset(){choices.clear()}
  const platform=usePlatformStore()
  watch(()=>platform.currentUser.id,()=>{reset();hidden.value=false},{flush:'sync'})
  watch(()=>route.name==='login',()=>{reset();hidden.value=false})
  const statusOnly=computed(()=>{
    const id=scene.value
    if(!id)return false
    if(id==='disabled')return !!route.query.detail
    if(['error','denied','offline','review','complete'].includes(id))return true
    return id==='empty'&&!['/resources','/notifications'].includes(route.path)&&
      !['workspace','personal-automations','employee-directory','employee-task-overview'].includes(String(route.name))
  })
  const inWorkbench=computed(()=>scene.value==='review'||scene.value==='complete')
  return {inWorkbench,statusOnly,page,scene,selection,choose,reset,hidden,flow}
})

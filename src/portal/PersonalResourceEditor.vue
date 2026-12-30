<script setup lang="ts">
import {computed,nextTick,ref,watch} from 'vue'
import {ElButton,ElMessage} from 'element-plus'
import {FileText,FolderOpen,MessageSquareText,Play,Plus,ShieldCheck,Upload} from 'lucide-vue-next'
import PageHeader from '@/business/components/PageHeader.vue'
import SkillDetail from '@/business/components/asset-details/SkillDetail.vue'
import McpServiceDialog from '@/business/components/McpServiceDialog.vue'
import {useOrganizationAdminStore} from '@/business/stores/organizationAdmin'
import {usePlatformStore} from '@/business/stores/platform'
import {themeVars} from '@/business/themeColors'
import {readSkillPackage,type ImportedSkill} from '@/business/skillPackage'
import {definitionIssue,operations,inputTypes,runTool,type ToolDefinition,type FlowDefinition,type ConnectorDefinition} from '@/business/personalDefinition'
import type {KnowledgeDocument} from '@/business/assetDetailContent'
import {resource,scopes,type ResourceType,type Resource} from './catalog'
import {centerTab} from './resourceCenter'
import {usePortal} from './store'
import ResourceWorkflow from './ResourceWorkflow.vue'

const props=defineProps<{type:ResourceType;item?:Resource;demo:boolean}>()
const emit=defineEmits<{pick:[];saved:[r:Resource]}>()
const platform=usePlatformStore()
const admin=useOrganizationAdminStore()
const portal=usePortal()
const theme=computed(()=>themeVars(admin.appearance.theme))
const creating=!props.item
const draft=ref<Resource>(props.item?JSON.parse(JSON.stringify(props.item)):{
  ...resource(crypto.randomUUID(),props.type,'','',true,true),personal:true,editable:true,
})
const title=creating&&props.type==='MCP 服务'?'新建 MCP 服务':creating?'新建'+props.type:props.item!.name
const parents=[
  {label:'资源中心',to:{path:'/resources',query:{type:centerTab(props.type).label}}},
  {label:'我的资源',to:{path:'/resources',query:{view:'mine',type:centerTab(props.type).label}}},
]
const id=props.item?.id.replace(/^directory:/,'')
const original=platform.visibleResources.find(r=>r.id===id)
const imported=ref<ImportedSkill>()
const archive=ref<HTMLInputElement>()
const reading=ref(false)
async function importZip(){
  const file=archive.value?.files?.[0]
  if(!file)return
  reading.value=true
  try{
    const skill=await readSkillPackage(file)
    imported.value=skill
    Object.assign(draft.value,{name:skill.name,desc:skill.description,config:skill.skillInstructions})
  }catch(e){ElMessage.error((e as Error).message)}
  finally{reading.value=false;if(archive.value)archive.value.value=''}
}
const def=draft.value.definition
const tool=ref<ToolDefinition>(def?.kind==='工具'?def:{
  kind:'工具',input:'input',inputType:'string',required:true,operation:'echo',output:'result',
})
const trial=ref('')
const result=ref('')
watch([trial,tool],()=>result.value='',{deep:true})
function testTool(){
  const issue=definitionIssue(tool.value)
  if(issue)return ElMessage.warning(issue)
  try{result.value=tool.value.output+' = '+runTool(tool.value,trial.value)}
  catch(e){ElMessage.warning((e as Error).message)}
}
const flow=ref<FlowDefinition>(def?.kind==='工作流'?def:{
  kind:'工作流',input:'delayDays',tool:'计算延期天数',operator:'≥',threshold:3,yes:'转人工复核',no:'正常交付',
})
const blankDocument=():KnowledgeDocument=>({title:'',meta:'',text:'',paragraphs:[]})
const docs=ref(def?.kind==='知识库'?def.documents:[blankDocument()])
const documentList=ref<HTMLElement>()
function jump(index:number,focus=false){
  const el=documentList.value?.querySelectorAll<HTMLElement>('.pr-document')[index]
  el?.scrollIntoView({block:'nearest'})
  if(focus)el?.querySelector('input')?.focus()
}
async function addDocument(){
  docs.value.push(blankDocument())
  await nextTick()
  jump(docs.value.length-1,true)
}
const apps=[
  {name:'企业微信',accounts:['办公机器人 · bot_01','项目机器人 · bot_02'],desc:'查询通讯录，起草并确认发送消息。',example:'查找项目组王林，起草一条交付提醒，发送前让我确认。'},
  {name:'钉钉',accounts:['总部组织','项目组织'],desc:'查询组织成员与个人待办。',example:'列出本周我需要处理的待办。'},
  {name:'飞书',accounts:['飞书办公助手','飞书项目助手'],desc:'查找云文档与日程安排。',example:'查找上周更新的交付文档。'},
  {name:'项目系统',accounts:['本人凭据'],desc:'用本人凭据查询项目任务和进度。',example:'查看我负责的项目任务。'},
]
const connector=ref<ConnectorDefinition>(def?.kind==='连接器'?def:{
  kind:'连接器',app:apps[0].name,account:apps[0].accounts[0],connected:false,
})
const app=computed(()=>apps.find(a=>a.name===connector.value.app) ?? apps[0])
const credential=ref('')
const linked=ref(connector.value.connected)
function changeApp(){
  Object.assign(connector.value,{account:app.value.accounts[0],connected:false})
  draft.value.name=app.value.name
  linked.value=false
  credential.value=''
}
if(props.type==='连接器'&&creating)changeApp()
function connect(){
  if(connector.value.connected){connector.value.connected=false;linked.value=false;return}
  if(connector.value.app==='飞书'&&!linked.value){linked.value=true;return}
  if(connector.value.app==='项目系统'&&!credential.value.trim())return ElMessage.warning('请填写虚构凭据')
  credential.value=''
  connector.value.connected=true
}
const mcp=ref<InstanceType<typeof McpServiceDialog>>()
function save(){
  const r=draft.value
  const service=mcp.value?.personalDraft()
  if(props.type==='MCP 服务'){
    if(!service)return
    r.name=service.name
    r.desc=service.description||'个人 MCP 服务'
    r.config=service.endpoint
  }
  r.name=r.name.trim()
  r.desc=r.desc.trim()
  if(!r.name)return ElMessage.warning('请填写资源名称')
  if(props.type==='技能'){
    if(!r.desc||!r.config.trim())return ElMessage.warning('请填写技能描述和 SKILL.md 中的技能指令')
  }else if(props.type==='工具')r.definition=tool.value
  else if(props.type==='知识库')r.definition={kind:'知识库',documents:docs.value}
  else if(props.type==='工作流'){
    if(flow.value.toolId){
      const selected=portal.owned.find(item=>item.id===flow.value.toolId&&item.enabled&&item.definition?.kind==='工具')
      if(!selected)return ElMessage.warning('所选工具已不可用，请重新选择')
      flow.value.tool=selected.name
    }
    r.definition=flow.value
  }
  else if(props.type==='连接器'){r.desc=app.value.desc;r.definition=connector.value}
  const issue=r.definition&&definitionIssue(r.definition)
  if(issue)return ElMessage.warning(issue)
  if(!props.demo&&!portal.savePersonal(r,{skill:imported.value,mcp:service}))return
  emit('saved',r)
}
</script>
<template>
 <div class="business-root personal-editor" :style="theme">
  <section class="page-surface page-with-control-inset">
    <PageHeader :title="title" :parent="parents">
      <template #actions>
        <label class="pr-check"><input type="checkbox" v-model="draft.enabled"/>{{creating?'在智能助理中启用':'启用资源'}}</label>
        <ElButton v-if="creating" @click="emit('pick')">重选类型</ElButton>
        <ElButton v-else @click="$router.push(parents[1].to)">取消</ElButton>
        <ElButton type="primary" :loading="reading" @click="save">{{creating?'确认添加':'保存配置'}}</ElButton>
      </template>
    </PageHeader>
    <div class="page-body pr-body">
      <label v-if="!creating" class="pr-scope">生效范围<select v-model="draft.scope"><option v-for="scope in scopes" :key="scope">{{scope}}</option></select></label>
      <template v-if="type==='技能'">
        <div class="pr-skill-fields">
          <label class="pr-field">技能名称<input required v-model="draft.name" maxlength="60" placeholder="输入技能名称"/></label>
          <label class="pr-field">技能标识<output>{{imported?.skillSlug || original?.skillSlug || '保存时自动生成'}}</output></label>
          <label class="pr-field">技能描述<textarea required v-model="draft.desc" rows="1" maxlength="1024" placeholder="说明技能的用途和适用场景"/></label>
        </div>
        <div class="pr-upload" v-if="creating">
          <input ref="archive" hidden type="file" accept=".zip" @change="importZip"/>
          <button class="theme-link" @click="archive?.click()"><Upload :size="15"/>导入技能包</button>
          <small>ZIP 内需包含 SKILL.md，限 1 MB</small>
        </div>
        <SkillDetail :key="imported?.skillSlug" :skill="imported || original || {}" editing start-in-editor v-model:instructions="draft.config"/>
      </template>
      <div v-if="type==='工具'" class="pr-cols">
        <div class="pr-stack">
          <h3>基本信息</h3>
          <label class="pr-field">工具名称<input v-model="draft.name" required maxlength="60" placeholder="输入工具名称"/></label>
          <label class="pr-field">工具说明<textarea v-model="draft.desc" rows="2" maxlength="400" placeholder="描述工具的用途、输入要求和返回值"/></label>
          <section class="pr-panel pr-stack">
            <div class="pr-line"><h3>输入参数</h3><label class="pr-check"><input type="checkbox" v-model="tool.required"/>必填</label></div>
            <div class="pr-pair">
              <label class="pr-field">输入字段<input required v-model.trim="tool.input"/></label>
              <label class="pr-field">输入类型<select v-model="tool.inputType"><option v-for="(label,key) in inputTypes" :key="key" :value="key">{{label}}</option></select></label>
            </div>
            <label class="pr-field">处理方式<select v-model="tool.operation"><option v-for="(label,key) in operations" :key="key" :value="key">{{label}}</option></select></label>
            <div class="pr-pair">
              <label class="pr-field">输出字段<input required v-model.trim="tool.output"/></label>
              <label class="pr-field">输出类型<output>{{inputTypes[tool.operation==='echo'?tool.inputType:'number']}}</output></label>
            </div>
          </section>
        </div>
        <section class="pr-stack">
          <h3><Play :size="16"/>工具试运行</h3>
          <div class="pr-line"><label class="pr-field">测试输入<input v-model="trial" @keyup.enter="testTool"/></label><ElButton :icon="Play" @click="testTool">试运行</ElButton></div>
          <small>输入预览</small><pre>{{JSON.stringify({[tool.input]:trial},null,2)}}</pre>
          <output v-if="result">{{result}}</output>
        </section>
      </div>
      <div v-if="type==='知识库'" class="pr-cols pr-knowledge">
        <section class="pr-stack">
          <h3>知识库信息</h3>
          <label class="pr-field">知识库名称<input required v-model="draft.name" maxlength="60" placeholder="输入知识库名称"/></label>
          <label class="pr-field">用途说明<textarea v-model="draft.desc" rows="3" maxlength="400" placeholder="介绍资料内容和适用范围"/></label>
          <h3><FolderOpen :size="17"/>资料目录</h3>
          <button v-for="(doc,i) in docs" :key="i" class="pr-doc-link" @click="jump(i)"><FileText :size="16"/>{{doc.title||'资料 '+(i+1)}}</button>
        </section>
        <div class="pr-stack" ref="documentList">
          <div class="pr-line"><h3>资料 <small>（{{docs.length}}）</small></h3><ElButton :icon="Plus" @click="addDocument">添加资料</ElButton></div>
          <section v-for="(doc,i) in docs" :key="i" class="pr-panel pr-document pr-stack">
            <div class="pr-line"><b>资料 {{i+1}}</b><button class="pr-danger" @click="docs.splice(i,1)">移除资料</button></div>
            <div class="pr-pair">
              <label class="pr-field">标题<input v-model="doc.title" required/></label>
              <label class="pr-field">分类与版本<input v-model="doc.meta" placeholder="如 交付规范 · v1.0"/></label>
            </div>
            <label class="pr-field">正文<textarea v-model="doc.text" rows="7" required/></label>
            <div v-for="(part,j) in doc.paragraphs" :key="j" class="pr-stack">
              <div class="pr-line"><b>章节 {{j+1}}</b><button class="pr-danger" @click="doc.paragraphs?.splice(j,1)">移除章节</button></div>
              <label class="pr-field">章节标题<input v-model="part.heading" required/></label>
              <label class="pr-field">章节正文<textarea v-model="part.body" rows="3" required/></label>
            </div>
            <button class="theme-link" @click="(doc.paragraphs??=[]).push({heading:'',body:''})"><Plus :size="15"/>添加章节</button>
          </section>
        </div>
      </div>
      <template v-if="type==='工作流'">
        <div class="pr-pair">
          <label class="pr-field">工作流名称<input v-model="draft.name" required maxlength="60" placeholder="输入工作流名称"/></label>
          <label class="pr-field">工作流说明<input v-model="draft.desc" maxlength="400" placeholder="描述运行条件和预期结果"/></label>
        </div>
        <ResourceWorkflow v-model="flow"/>
      </template>
      <McpServiceDialog v-if="type==='MCP 服务'" ref="mcp" inline scope="personal"
        :service="id&&!demo?{id,name:draft.name,tools:[]}:undefined"/>
      <div v-if="type==='连接器'" class="pr-cols">
        <section class="pr-stack">
          <h3>应用信息</h3>
          <div class="pr-pair">
            <label class="pr-field">选择应用<select v-model="connector.app" @change="changeApp"><option v-for="a in apps" :key="a.name">{{a.name}}</option></select></label>
            <label class="pr-field">连接器名称<input v-model="draft.name" required maxlength="60"/></label>
          </div>
          <div class="pr-info"><b>{{app.name}} · {{connector.connected?'已连接':'未连接'}}</b><p>{{app.desc}}</p></div>
        </section>
        <div class="pr-stack">
          <section class="pr-panel pr-stack">
            <h3>{{app.name==='企业微信'?'机器人授权':app.name==='项目系统'?'本人凭据':'本人账号'}}</h3>
            <p v-if="connector.connected">{{connector.account}} · 已模拟授权</p>
            <label v-else-if="app.name==='项目系统'" class="pr-field">本人凭据<input v-model="credential" type="password" autocomplete="off" placeholder="仅使用虚构令牌"/></label>
            <label v-else class="pr-field">{{app.name==='企业微信'?'选择机器人':app.name==='飞书'?'关联应用':'选择组织'}}
              <select v-model="connector.account" @change="linked=false"><option v-for="acc in app.accounts" :key="acc">{{acc}}</option></select>
            </label>
            <div class="pr-line"><ElButton :icon="ShieldCheck" @click="connect">{{connector.connected?'断开连接':app.name==='项目系统'?'绑定本人凭据':app.name==='飞书'&&!linked?'关联应用':'模拟授权'}}</ElButton><small>仅用于本人，不访问真实账号。</small></div>
          </section>
          <section class="pr-panel pr-stack"><h3>对话示例</h3><div class="pr-info"><MessageSquareText :size="16"/> {{app.example}}</div></section>
        </div>
      </div>
    </div>
  </section>
 </div>
</template>
<style src="./personalResource.css"></style>

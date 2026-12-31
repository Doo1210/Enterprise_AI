import { zipSync, strToU8 } from 'fflate'
import { installScrollbars } from '@/scrollbars'
import scrollbars from '@/scrollbars.css?raw'
import script from './enterprise-ai.js?raw'
import css from './enterprise-ai.css?raw'
import { workbenchPreview } from '../../smart/source'
import type { Resource, Version } from '../../smart/objects'
import { newBomSession } from '@/business/stores/bomPreview'
import { project, type Experience } from '../experience'
import { exampleResponse } from '../exampleResponse'

export function usage(agent:boolean){
  return `<link rel="stylesheet" href="./enterprise-ai.css">
<div id="app" style="height: 640px"></div>
<script src="./enterprise-ai.js"></script>
<script src="./config.js"></script>
<script>
  const widget = EnterpriseAI.mount({
    container: '#app',
    app: EnterpriseApp,
    ${agent?"request: sendMessage,\n    mode: 'embedded'":"workbenchUrl: 'https://example.com/workbench'"}
  })
</script>`
}

function workbenchExample(view:Experience){
  if(view.sample==='bom'){
    const rows=newBomSession().result||[]
    const table=document.createElement('table')
    for(const cells of [['物料编码','名称','变更','字段','原值','新值'],...rows.map(r=>[r.code,r.name,r.type,r.field,r.from,r.to])]){
      const tr=table.insertRow()
      for(const text of cells)tr.insertCell().textContent=text||'—'
    }
    return workbenchPreview('<h2>物料清单差异</h2>'+table.outerHTML,
      'body{padding:20px;font:14px system-ui;color:#253552}table{border-collapse:collapse;width:100%}td{padding:12px;border-bottom:1px solid #e2e7f1}tr:first-child{background:#f2f6ff}')
  }
  if(view.template)return workbenchPreview('<template>'+view.template+'</template>',view.css)
  const summary=document.createElement('p')
  summary.textContent=view.description
  return workbenchPreview(summary.outerHTML)
}

export function previewFiles(o:Resource,v:Version,title:string){
  const view=project(o,v)
  const agent=view.kind==='agents'
  const config={appId:o.id,name:view.name,description:view.description,kind:view.kind,version:v.tag}
  const example=agent
    ? `const examples = ${JSON.stringify(view.examples)}
const respond = ${exampleResponse.toString()}
const request = async ({message}) => respond(message, id => examples.includes(id))?.text || EnterpriseApp.description || '已收到消息。'
EnterpriseAI.mount({container:'#app',app:EnterpriseApp,request})`
    : `const preview = ${JSON.stringify(workbenchExample(view))}
EnterpriseAI.mount({container:'#app',app:EnterpriseApp,preview})`
  return {
    'dist/enterprise-ai.js':script,
    'dist/enterprise-ai.css':css,
    'dist/config.js':'window.EnterpriseApp = Object.freeze('+JSON.stringify(config,null,2)+')\n',
    'example/index.html':`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<link rel="stylesheet" href="../dist/enterprise-ai.css">
<style>${scrollbars}
body { margin:0; background:#f5f7fc; font:14px system-ui; color:#64738c }
main { max-width:${agent?780:1120}px; margin:auto; padding:0 16px }
#app { height:calc(100dvh - 88px); min-height:300px }
</style></head>
<body><main><p>EnterpriseAI　/　${title} · 本地演示</p><div id="app"></div></main>
<script src="../dist/enterprise-ai.js"></script>
<script src="../dist/config.js"></script>
<script src="./demo.js"></script></body></html>`,
    'example/demo.js':'('+installScrollbars.toString()+')(document)\n'+example,
  }
}

export function webSdk(o:Resource,v:Version,note:string){
  const agent=o.kind==='agents'
  const readme=`# EnterpriseAI Web SDK

解压后打开 example/index.html，使用浏览器本地验证${agent?'对话组件':'工作台容器'}。示例使用模拟数据。
将 dist 目录中的三个文件放进业务系统，参照下面的 HTML 初始化组件。

\`\`\`html
${usage(agent)}
\`\`\`

${agent?'在初始化前实现 sendMessage({appId,version,message})，通过业务系统服务端处理请求并返回回复文本。mode 可选 embedded 或 floating。':'请将 workbenchUrl 替换为允许嵌入的 HTTPS 工作台地址。页面使用独立的 iframe 容器。'}
调用 widget.destroy() 卸载组件。应用版本见 config.js，发布说明见 release.json。
本包用于原型演示，线上服务和身份验证由接入方配置。请勿将服务密钥写入浏览器代码。
`
  const entries={
    ...previewFiles(o,v,'Web SDK 示例'),
    'release.json':JSON.stringify({appId:o.id,version:v.tag,type:'Web SDK',note},null,2),
    'README.md':readme,
  }
  const files=Object.fromEntries(Object.entries(entries).map(([path,text])=>[path,strToU8(text)]))
  const bytes=zipSync(files,{mtime:new Date(v.at||Date.UTC(2000,0,1))})
  const name=String(JSON.parse(v.content).name).replace(/[\\/:*?"<>|]/g,'-')+'-web-sdk-'+v.tag+'.zip'
  return new File([new Uint8Array(bytes)],name,{type:'application/zip'})
}

import { strToU8, zipSync } from 'fflate'
import { includeInPackage, validProjectPath } from '../pluginProjects'
import { kinds, type Resource, type Version } from '../smart/objects'
import { sources } from '../smart/source'
import { previewFiles } from './sdk'
import { snapshots, versionBundle } from './versions'

export function prepareDelivery(item:Resource,version:Version,objects:Resource[]){
  if(!objects.includes(item)||!snapshots(item).includes(version))throw Error('当前空间找不到此版本，请刷新后重试。')
  const bundle=versionBundle(item,version,objects,true)
  const resources=Object.entries(bundle.resources)
  const configs=[bundle,...Object.values(bundle.resources)]
  const models=new Set<string>(),enterprise=new Set<string>(),mcp=new Set<string>()
  for(const {config,kind} of configs){
    if(kind==='agents'&&config.model)models.add(config.model)
    for(const id of config.enterpriseRefs||[])enterprise.add(id)
    for(const id of config.mcp||[])mcp.add(id)
    // 处理快照的副本，防止项目本地环境文件进入源码目录或配置清单。
    for(const path of Object.keys(config.files||{})){
      if(!validProjectPath(path))throw Error('「'+config.name+'」包含无效的文件路径，请检查后重新创建版本。')
      if(!includeInPackage(path))delete config.files[path]
    }
  }
  const release={
    format:'enterpriseai-application/v1',appId:item.id,name:bundle.name,kind:item.kind,version:version.tag,
    createdAt:version.time,note:version.note||'',entry:'bundle.json',preview:'example/index.html',
    dependencies:resources.map(([key,dep])=>({key,name:dep.config.name,kind:dep.kind})),
    external:{models:[...models],enterpriseResources:[...enterprise],mcp:[...mcp]},
  }
  const filename=(bundle.name+'-'+version.tag+'-offline.zip').replace(/[\\/:*?"<>|\x00-\x1f]/g,'-')
  function build(){
    const files:Record<string,string>={
      ...previewFiles(item,version,'离线交付包'),
      'bundle.json':JSON.stringify(bundle,null,2),
      'release.json':JSON.stringify(release,null,2),
      'README.txt':[
        'EnterpriseAI · '+kinds[item.kind].title+'离线交付包',
        bundle.name+' '+version.tag,'',
        '1. 解压整个 ZIP，保留目录结构。使用浏览器打开 example/index.html 即可断网预览。',
        '2. 核对 release.json 中的应用标识、交付版本、锁定依赖和外部资源清单。',
        '3. bundle.json 的 config 是应用配置，resources 按资源标识和版本号保存依赖快照。',
        item.kind==='apps'?'4. source 目录保存工作台项目文件，入口为 src/App.vue。':'4. 智能体的指令、模型标识与引用关系保存在 config 中。',
        '',
        '离线预览使用模拟数据，不执行交付的业务代码。正式运行需要配置对应的模型、服务、凭据和授权。',
        '包内可能包含源代码、提示词及知识内容，请仅向获授权的接收方交付。',
      ].join('\r\n'),
    }
    if(item.kind==='apps'){
      for(const [path,text] of Object.entries(sources(bundle)))files['source/'+path]=text
    }
    const bytes=zipSync(Object.fromEntries(Object.entries(files).map(([key,text])=>[key,strToU8(text)])),
      {mtime:new Date(version.at||Date.UTC(2000,0,1))})
    return new File([new Uint8Array(bytes)],filename,{type:'application/zip'})
  }
  return {release,filename,build}
}

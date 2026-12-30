import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
try {
  const {seedObjects,check}=await server.ssrLoadModule('/src/development/smart/objects.ts')
  const {extensionTemplate,content,fromSource,fileConfig,saveBuild,restoreBuild,renameFiles}=await server.ssrLoadModule('/src/development/extensions/source.ts')
  const objects=seedObjects().filter(o=>o.kind==='plugins')
  const cad=objects.find(o=>o.id==='cad')
  const notes=objects.find(o=>o.id==='tasks-panel')
  for(const o of [cad,notes]){
    assert.equal(check(o),'')
    assert.equal('v'+JSON.parse(o.config.files['manifest.json']).version,o.versions[0].tag)
  }
  const data=content(cad.config)
  data.folders.push('assets')
  data.binaries['assets/image.bin']=new Uint8Array([0,1,128,255])
  data.source['assets/image.bin']=''
  const copy=fromSource(data,'批注副本','复核尺寸','session-copy')
  assert.equal(JSON.parse(copy.files['manifest.json']).preview,'drawing')
  assert.equal(JSON.parse(copy.files['package.json']).name,'session-copy')
  assert.equal(JSON.parse(copy.files['src/display.json']).title,'批注副本')
  assert.equal(JSON.parse(data.source['manifest.json']).id,'cad-annotation')
  assert.deepEqual(content(JSON.parse(JSON.stringify(copy))).binaries,data.binaries)
  assert.deepEqual(content(copy).folders,['assets'])
  const release={snapshot:{...data,tag:'v1.0.0'},status:'未提交'}
  const saved=JSON.stringify(saveBuild(release))
  assert.deepEqual(restoreBuild(JSON.parse(saved)),release)
  data.binaries['assets/image.bin'][0]=42
  assert.equal(restoreBuild(JSON.parse(saved)).snapshot.binaries['assets/image.bin'][0],0)
  const manifest=JSON.parse(data.source['manifest.json'])
  data.source['manifest.json']=JSON.stringify({...manifest,type:'tool'})
  assert.throws(()=>fromSource(data,'错误类型','','test'),/会话扩展/)
  data.source['manifest.json']=JSON.stringify({...manifest,entry:'assets/image.bin'})
  assert.throws(()=>fromSource(data,'无效入口','','test'),/文本文件/)
  const template=extensionTemplate('记录','','session-one',{url:'https://git.example.com/demo.git',branch:'dev'})
  const draft=content(template)
  draft.source['main.js']='export function run() {}'
  draft.source['manifest.json']=JSON.stringify({...JSON.parse(draft.source['manifest.json']),entry:'main.js'})
  const changed=fileConfig(draft,template.extension)
  assert.equal(changed.code,draft.source['main.js'])
  assert.equal(changed.files['src/index.ts'],template.code)
  assert.equal(changed.extension.repository.branch,'dev')
  assert.deepEqual(content(changed),draft)
  renameFiles(changed.files,'新名称','新描述','session-one')
  assert.equal(JSON.parse(changed.files['manifest.json']).description,'新描述')
  delete draft.source['main.js']
  Object.assign(notes.config,fileConfig(draft,template.extension))
  assert.match(check(notes),/入口文件/)
  console.log('扩展开发模板、源码副本、附件、入口校验和版本快照通过')
} finally { await server.close() }

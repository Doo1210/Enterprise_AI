import assert from 'node:assert/strict'
import { strToU8, zipSync } from 'fflate'
import { createServer } from 'vite'

const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
try {
  const { seedObjects, check, skillFiles }=await server.ssrLoadModule('/src/development/smart/objects.ts')
  const { documents, field, sections, version, skillConfig }=await server.ssrLoadModule('/src/development/resources/details.ts')
  const { changes }=await server.ssrLoadModule('/src/development/lifecycle/versions.ts')
  const { readSkillPackage }=await server.ssrLoadModule('/src/business/skillPackage.ts')
  const objects=seedObjects()
  const find=id=>objects.find(o=>o.id===id)
  const consumers=id=>objects.filter(o=>o.config.refs.includes(id))
  const detail=id=>sections(find(id),consumers(id),find)
  const policy=find('policy')
  assert.equal(field(policy,[]),'3 份文档')
  assert.equal(version(policy),'v1.0.0')
  documents(policy)[0].text='审批说明变更'
  assert.equal(detail('policy')[0].entries[0].text,'审批说明变更')
  assert.equal(version(policy),'未保存')
  policy.saved=JSON.stringify(policy.config)
  assert.equal(version(policy),'草稿')
  assert.match(changes(policy,find)[0].after,/审批说明变更/)
  assert.deepEqual(documents({config:{name:'旧资料',prompt:'参考内容'}}),[{title:'旧资料',text:'参考内容',meta:'参考资料'}])

  assert.deepEqual(detail('approval')[0].steps,find('approval').config.steps)
  assert.deepEqual(detail('approval')[1].rows[0],['订单查询','工具','已启用'])
  assert.match(detail('orders').at(-1).code,/GET \/api\/orders/)
  assert.equal(detail('erp').at(-1).entries.length,2)
  assert.equal(check(find('erp')),'')
  find('erp').config.url='invalid'
  assert.match(check(find('erp')), /连接器地址/)

  const bytes=zipSync({
    'demo/SKILL.md':strToU8('---\nname: demo\ndescription: 审查采购单\n---\n检查采购单编号'),
    'demo/docs/rules.md':strToU8('核对供应商'),
    'demo/icon.bin':new Uint8Array([0,1,2]),
  })
  const skill=skillConfig(await readSkillPackage(new File([bytes],'demo.zip')))
  assert.equal(skill.code,'检查采购单编号')
  const restored=skillFiles(JSON.parse(JSON.stringify(skill)))
  assert.equal(restored.skillMetadata.name,'demo')
  assert.equal(restored.skillFiles.find(f=>f.name==='docs/rules.md').content,'核对供应商')
  assert.deepEqual(restored.skillFiles.find(f=>f.name==='icon.bin'),{name:'icon.bin',content:'AAEC',encoding:'base64'})
  console.log('资源中心文档与版本、工作流、工具、连接器及技能包回归通过')
} finally {
  await server.close()
}

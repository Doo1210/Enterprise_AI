import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
try {
  const { seedObjects }=await server.ssrLoadModule('/src/development/smart/objects.ts')
  const { initialQuality, evaluate, rate, status, simulate, revision }=await server.ssrLoadModule('/src/development/lifecycle/quality.ts')
  const { changes, snapshots, nextTag, tagIssue, dependencies, versionBundle }=await server.ssrLoadModule('/src/development/lifecycle/versions.ts')
  const objects=seedObjects()
  const find=id=>objects.find(o=>o.id===id)
  const q=initialQuality(true,objects,'测试成员')
  const empty=initialQuality(false,[],'测试成员')
  assert.deepEqual([empty.datasets,empty.tasks,empty.channels,empty.runs],[[],[],[],[]])
  const buyer=find('buyer'), order=find('orders')
  const task=q.tasks.find(t=>t.object===buyer.id)
  assert.equal(status(task),'未达标')
  assert.equal(rate(task.rows),75)
  assert.equal(rate(task.rows,true),25)
  task.rows.at(-1).manual=true
  assert.equal(status(task),'已达标')
  const dataset=q.datasets.find(s=>s.id===task.setId)
  dataset.samples[0].input='新的输入'
  assert.equal(task.rows[0].input,'查看订单 PO-1024')
  const manual=evaluate(objects,buyer,dataset,q.judges.at(-1),'仅采集','测试成员','线上版本',80)
  assert.equal(rate(manual.rows),undefined)
  assert.equal(manual.version,'v1.0.0')
  assert.equal(task.revision,revision(objects,buyer))
  order.config.description='新的查询规则'
  assert.notEqual(task.revision,revision(objects,buyer))
  assert.deepEqual(changes(buyer,find).map(c=>c.name),['关联对象'])
  buyer.config.disabled.push(order.id)
  assert.doesNotMatch(simulate(objects,buyer,'订单 PO-123',true).output,/华东精工/)
  buyer.config.disabled=[]
  order.config.refs.push(buyer.id)
  assert.equal(simulate(objects,buyer,'',true).trace.length,4)
  order.config.params='invalid'
  assert.match(simulate(objects,buyer,'',true).output,/JSON/)
  assert.equal(simulate(objects,buyer,'',false).trace.length,1)
  const agent=find('drawing')
  const online=agent.versions[0]
  agent.versions.unshift({tag:'v1.0.1',content:agent.saved,dependencies:[{id:'check',tag:'v1.0.0'}]})
  agent.config=JSON.parse(online.content)
  assert.doesNotMatch(simulate(objects,agent,'检查尺寸',true).output,/需复核/)
  assert.match(simulate(objects,agent,'检查尺寸',true,true).output,/需复核/)
  assert.equal(changes(agent,find).length,2)
  const skill=find('check')
  skill.candidates=[{tag:'v2.3.0',content:skill.saved,at:Date.now()}]
  assert.equal(nextTag(skill),'v2.3.1')
  assert.equal(tagIssue(skill,'v2.3.0'),'该版本号已存在')
  assert(tagIssue(skill,'invalid'))
  assert.equal(snapshots(skill)[0].tag,'v2.3.0')
  const test={...agent,config:JSON.parse(agent.saved)}
  test.versions=[{tag:'v2.0.0',content:agent.saved,dependencies:dependencies(test,find)}]
  assert.equal(test.versions[0].dependencies.find(x=>x.id==='check').tag,'v2.3.0')
  skill.candidates.unshift({tag:'v2.3.1',content:skill.saved,at:Date.now()+1})
  const trace=simulate(objects,test,'检查尺寸',true,true).trace
  assert.match(trace.find(x=>x.id==='check').detail,/v2.3.0/)
  assert.equal(trace.find(x=>x.id==='check').error,'')
  const bundle=versionBundle(test,test.versions[0],objects,true)
  assert(bundle.resources['check@v2.3.0'])
  assert(!bundle.resources['check@v2.3.1'])
  assert.throws(()=>versionBundle(test,test.versions[0],objects.filter(o=>o.id!=='check'),true),/缺少依赖/)
  assert.throws(()=>versionBundle(test,{...test.versions[0],dependencies:[]},objects,true),/未锁定版本/)
  console.log('开发空间评测、结果标注、版本对比和依赖检查通过')
} finally {
  await server.close()
}

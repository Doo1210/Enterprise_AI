import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
try {
  const {roles,roleAccess,rolePermissions}=await server.ssrLoadModule('/src/development/spaces/permissions.ts')
  const {aggregate,daysInPeriod,csv}=await server.ssrLoadModule('/src/development/spaces/reports.ts')
  const permissions=roles.map(role=>roleAccess(role,false))
  assert.deepEqual(permissions.map(r=>r.edit),[true,true,true,false])
  assert.deepEqual(permissions.map(r=>r.manage),[true,true,false,false])
  assert.deepEqual(permissions.map(r=>r.publish),[true,true,false,false])
  assert.deepEqual(roles.map(r=>roleAccess(r,true).publish),[true,true,true,false])
  assert.equal(rolePermissions(false).filter(a=>a.key==='owner').length,1)
  assert.equal(rolePermissions(true).some(a=>a.team),false)

  const now=new Date(2026,0,2,10).getTime()
  const days=daysInPeriod(3,now)
  assert.deepEqual(days,['2025-12-31','2026-01-01','2026-01-02'])
  const entry={at:now,label:'应用一',model:'模型一',calls:3,tests:1,tokens:20}
  const rows=[entry,{...entry,model:'模型二',calls:6},{...entry,label:'应用二',at:now-86400000*2},{...entry,at:now-86400000*3}]
  const report=aggregate(rows,days,'model','calls')
  assert.deepEqual(report.totals,{calls:12,tests:3,tokens:60})
  assert.deepEqual(report.daily.map(r=>r.calls),[3,0,9])
  assert.deepEqual(report.detail.map(r=>r.tokens),[40,20])
  assert.deepEqual(aggregate(rows,days,'label','tokens').detail.map(r=>r.calls),[9,3])
  assert.deepEqual(aggregate(rows,days,'date','tokens').detail.map(r=>r.name),['2026-01-02','2025-12-31'])
  assert.equal(aggregate([],days,'date','tokens').detail.length,0)
  assert.equal(csv([['=A1','含"引号',23]]),'\uFEFF"\'=A1","含""引号","23"')
  console.log('空间角色和发布权限、用量日期边界、三种汇总及 CSV 导出测试通过')
} finally {
  await server.close()
}

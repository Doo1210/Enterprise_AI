import assert from 'node:assert/strict'
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE_PATH})
const page = await browser.newPage({viewport:{width:1366,height:850}})
const errors = []
page.on('console',msg=>{if(msg.type()==='error'||/Failed to resolve|Unhandled error|Invalid vnode/.test(msg.text()))errors.push(msg.text().slice(0,210))})
page.on('pageerror',e=>errors.push(e.message))
page.setDefaultTimeout(8000)
const base=(process.env.BASE_URL||'http://127.0.0.1:5196/')+'admin/'
const nav=page.locator('#sidebar .nav-scroll')
const tabs=page.locator('main .admin-page-tabs')
const shot=async name=>{if(process.env.QA_DIR)await page.screenshot({path:process.env.QA_DIR+'/section-'+name+'.png',animations:'disabled'})}
const link=(area,name)=>area.getByRole('link',{name,exact:true})
const menu=['管理概览','审批中心','应用管理','资源管理','插件管理','资源包管理','组织架构','用户分组','角色与权限','开发空间','运行记录','用量与费用','审计日志','平台设置']
const categories={
  '应用管理':['全部','智能体','工作台'],'资源管理':['模型','技能','工具','知识','工作流','MCP','连接器'],
  '组织架构':['用户管理','部门管理'],
  '运行记录':['智能体','工作台','任务执行'],'平台设置':['外观设置','连接与通知','平台扩展'],
}
try{
  await page.goto(base)
  await nav.locator('a').first().waitFor()
  assert.deepEqual(await nav.locator('a').evaluateAll(a=>a.map(x=>x.ariaLabel)),menu)
  for(const name of menu){
    await link(nav,name).click()
    await page.getByRole('heading',{name,exact:true}).first().waitFor()
    if(name==='插件管理'||name==='资源包管理'){
      const plugin=name==='插件管理'
      assert.equal(new URL(page.url()).hash.split('?')[0],plugin?'#/admin/plugins':'#/admin/business-assets')
      assert.equal(await nav.locator('.selected').getAttribute('aria-label'),name)
      assert.equal(await tabs.count(),0)
      const action=plugin?'导入插件':'导入资产'
      await page.locator('main').getByRole('button',{name:action,exact:true}).click()
      const dialog=page.locator('.el-dialog:visible')
      await dialog.getByText(action,{exact:true}).first().waitFor()
      await page.keyboard.press('Escape')
      await dialog.waitFor({state:'hidden'})
    }
    console.log(name, await tabs.locator('a').allInnerTexts())
    await shot(name)
    for (const label of categories[name]||[]){
      await link(tabs,label).click()
      await tabs.locator('[aria-current="page"]').filter({hasText:label}).first().waitFor()
      assert.equal(await nav.locator('.selected').getAttribute('aria-label'),name)
      if (label==='工作台'|| label==='工具') await shot(label+'-'+name)
    }
  }
  await link(nav,'应用管理').click()
  await page.locator('table .app-name').first().click()
  await page.locator('.el-drawer:visible').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.el-drawer:visible').waitFor({state:'hidden'})
  await page.locator('table').getByText('管理授权',{exact:true}).first().click()
  await page.locator('.el-dialog:visible').first().waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.el-dialog:visible').first().waitFor({state:'hidden'})
  await page.goto(base+'#/admin/extensions?tab=workbench')
  await page.waitForURL('**/admin/workbenches')
  assert.equal(await nav.locator('.selected').getAttribute('aria-label'),'应用管理')
  const applications=base+'#/admin/applications'
  const explore=new URL('/portal/#/apps?type=工作台&q=ET',base).href
  const et=page.locator('main article[aria-label="ET 设计工作台"]')
  await page.goto(explore)
  await et.waitFor()
  await page.goto(applications)
  const toggle=page.locator('tr').filter({hasText:'ET 设计工作台'}).locator('.el-switch')
  await toggle.click()
  await page.goto(explore)
  await page.getByRole('heading',{name:'应用探索'}).waitFor()
  await page.locator('main article[aria-label="ET 设计工作台"]').waitFor({state:'detached'})
  await page.goto(applications)
  await toggle.click()
  await page.goto(explore)
  await et.waitFor()
  await page.setViewportSize({width:390,height:844})
  await page.goto(base+'#/admin/models')
  await link(tabs,'连接器').click()
  await page.getByText('连接配置',{exact:true}).first().waitFor()
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await shot('mobile')
  assert.deepEqual(errors,[])
} catch(e){console.error(page.url(),errors,(await page.locator('body').innerText()).slice(0,380));await shot('failure');throw e}finally{await browser.close()}

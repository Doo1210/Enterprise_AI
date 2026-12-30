import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({executablePath: process.env.BROWSER_EXECUTABLE_PATH})
const page = await browser.newPage({viewport:{width:1440,height:900}})
const errors = []
page.on('pageerror', e => {errors.push(e.message); console.error(e)})
page.on('console', msg => {if(['warning','error'].includes(msg.type()))console.log(msg.text().slice(0,280))})
page.setDefaultTimeout(4000)
const button = name => page.getByRole('button',{name,exact:true})
const link = name => page.getByRole('link',{name,exact:true}).first()
const shot = async (name) => {
  if(process.env.QA_DIR) await page.screenshot({path: process.env.QA_DIR + '/' + name + '.png', animations:'disabled'})
}
const base=process.env.BASE_URL || 'http://127.0.0.1:5196/'
page.setDefaultTimeout(10000)
const bad=[]
page.on('console',msg=>{if(msg.type()==='error'||/Failed to resolve|uncaught error|Unhandled error/.test(msg.text()))bad.push(msg.text().slice(0,180))})
const cases={
  portal:['work/chat','work/assistants','work/workspace','work/workspace?scope=shared','work/automations','employees','employees/overview','employees/tasks','employees/manage',
    ...['模型','技能','MCP','知识','工具','可调用服务'].map(t=>'work/resources?type='+t),'work/resources/connectors','work/resources/extensions',
    'workbench/design','workbench/purchase',
    ...['design','tender','project','eid','coding','ao','trade','design-studio','cost'].map(id=>'work/workbenches/workbench-'+id)],
  studio:['models','library','evaluation','release','work/development/bom-compare','work/development-2'],
  admin:['overview','people','admin/departments','admin/groups','roles','spaces','resources','admin/skills','admin/tools','admin/connectors','admin/mcp','admin/knowledge','admin/agent-directory/ontology','admin/agent-directory/workflow','admin/business-assets','apps','admin/extensions','admin/employees','plugins','approval','monitor','admin/workbench-runs','admin/runs','usage','audit','settings','admin/connections']
}
try {
  for(const [platform,list] of Object.entries(cases)){
    for(const path of list){
      // These directories appear only after their demo packages have been installed.
      if(path.startsWith('admin/agent-directory/')){
        const slug=path.split('/').pop()
        await page.goto(base+'admin/#/admin/plugins/plugin-sample-'+slug)
        await button('重试安装').click()
        await button('确认重试安装').click()
        await page.getByText('重试安装成功',{exact:true}).waitFor()
        await link('资源管理').click()
        await link(slug==='ontology'?'本体':'工作流').waitFor()
        if (slug === 'workflow') {
          await page.goto(base+'admin/#/admin/workflows')
          await page.waitForURL(base+'admin/#/'+path)
          await page.locator('main .admin-page-tabs [aria-current="page"]').filter({hasText:'工作流'}).waitFor()
        }
      }
      const url=base+platform+'/#/'+path
      const directBoard = platform==='portal' && path.startsWith('work/workbenches/')
      if (directBoard) await page.goto('about:blank')
      await page.goto(url,{waitUntil:'domcontentloaded'})
      if(directBoard){
        await page.locator('main .shell-main').or(button('确认安装')).first().waitFor()
        if(await button('确认安装').isVisible()){
          await button('确认安装').click()
          await page.locator('.el-dialog:visible').waitFor({state:'hidden'})
          await page.waitForURL(url)
        }
      }
      const selector=platform==='studio'&&['evaluation','release'].includes(path)?'main .lc-center':'main .shell-main'
      await page.waitForFunction(({target,selector})=>decodeURI(location.hash)==='#/'+target && !!document.querySelector(selector)?.innerText.trim(),{target:path,selector},{timeout:9000}).catch(()=>bad.push('Missing '+url+' -> '+page.url()))
      await page.waitForTimeout(100)
      const body=page.locator(selector)
      if (platform==='portal' && (path.startsWith('work/workbenches/') || path.startsWith('workbench/'))) {
        assert.equal(await page.locator('main .module-links').count(),0,path)
        assert.equal(await body.evaluate(el=>el.getBoundingClientRect().top),0,path)
      }
      const data=await body.evaluate(el=>[el.innerText.trim().slice(0,28).replaceAll('\n',' '),el.clientHeight,el.scrollWidth-el.clientWidth,el.querySelectorAll('h1').length]).catch(()=>[])
      if (data[0]?.includes('未向当前账号开放'))bad.push('Unavailable: '+path)
      if(!data[0]||data[1]<250)bad.push('Empty: '+url)
      assert.equal(await page.locator('.shell > .banner').count(),0)
      assert.equal(await page.locator('#sidebar').count(),1)
      const id='m-'+platform+'-'+path.replaceAll('/','_').replace('?','-')
      await shot(id)
      if(path==='work/chat'){
        await page.locator('.panel-body .history-nav').waitFor()
        assert.equal(await page.locator('.panel-body .sidebar-section-toggle').count(),0)
        await button('用户菜单').click()
        await page.locator('#account-menu').getByRole('button',{name:'设置',exact:true}).click()
        await page.locator('.personal-settings .settings-layout').waitFor()
        await page.keyboard.press('Escape')
        await page.locator('.el-dialog:visible').waitFor({state:'hidden'})
      }
    }
  }
  assert.deepEqual([...bad,...errors],[])
  console.log(Object.values(cases).flat().length,'migrated routes checked')
} catch(error) {
  console.log(page.url(),bad,errors)
  await shot('m-error')
  throw error
} finally {await browser.close()}

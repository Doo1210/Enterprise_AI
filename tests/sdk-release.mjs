import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { unzipSync, strFromU8 } from 'fflate'

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE_PATH})
const page=await browser.newPage({viewport:{width:1440,height:900}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.setDefaultTimeout(8000)
const base=(process.env.BASE_URL||'http://127.0.0.1:5196/')+'studio/#/'
const dialog=page.locator('.el-dialog:visible').last()
const button=(name,scope=page)=>scope.getByRole('button',{name,exact:true})
const row=name=>page.getByRole('row').filter({hasText:name})
const paths=['README.md','release.json','dist/config.js','dist/enterprise-ai.js','dist/enterprise-ai.css','example/index.html','example/demo.js']
const shot=async name=>{if(process.env.QA_DIR)await page.screenshot({path:process.env.QA_DIR+'/'+name+'.png',animations:'disabled'})}

async function download(scope,id,version){
  const [file]=await Promise.all([page.waitForEvent('download'),button('下载 SDK 包',scope).click()])
  assert(file.suggestedFilename().endsWith('-web-sdk-'+version+'.zip'))
  const entries=unzipSync(await readFile(await file.path()))
  assert.deepEqual(Object.keys(entries).sort(),[...paths].sort())
  const release=JSON.parse(strFromU8(entries['release.json']))
  assert.equal(release.appId,id)
  assert.equal(release.version,version)
  assert.doesNotMatch(strFromU8(entries['dist/config.js']),/"(prompt|files|enterpriseRefs|linkOwner)"/)
  return entries
}
async function example(entries,id){
  const folder=await mkdtemp(join(tmpdir(),'enterprise-sdk-'))
  for(const name of paths){
    const file=join(folder,name)
    await mkdir(dirname(file),{recursive:true})
    await writeFile(file,entries[name])
  }
  const demo=await browser.newPage()
  demo.on('pageerror',e=>errors.push(e.message))
  demo.setDefaultTimeout(6000)
  await demo.goto(pathToFileURL(join(folder,'example/index.html')).href)
  await demo.getByText('v1.0.0',{exact:true}).waitFor()
  if(id==='drawing'){
    await demo.getByLabel('输入消息').fill('你好')
    await button('发送',demo).click()
    await demo.getByText('你好').waitFor()
    await demo.getByRole('log').locator('p').nth(2).waitFor()
  }else{
    await demo.frameLocator('iframe').getByText(id==='bom'?'物料清单差异':'业务概览').waitFor()
  }
  if(process.env.QA_DIR)await demo.screenshot({path:process.env.QA_DIR+'/'+id+'.png'})
  await demo.close()
}
async function publish(name){
  await button('发布',row(name)).click()
  await dialog.getByRole('checkbox',{name:/体验链接/}).uncheck()
  await dialog.getByRole('checkbox',{name:'SDK 发布'}).check()
  await dialog.getByText('Web SDK · ZIP').waitFor()
  assert.equal(await dialog.getByLabel(/允许域名|展示方式/).count(),0)
  await shot('sdk-publish')
  await button('确认发布',dialog).click()
  await button('下载 SDK 包',dialog).waitFor()
  await shot('sdk-result')
}
try {
  await page.goto(base+'release')
  for(const [id,name] of [['drawing','图纸审查智能体'],['factory','生产进度工作台'],['bom','BOM 对比']]){
    await publish(name)
    const entries=await download(dialog,id,'v1.0.0')
    await button('接入文档',dialog).click()
    await dialog.getByText(/解压 ZIP/).waitFor()
    await button('关闭',dialog).click()
    await button('完成').click()
    await example(entries,id)
  }
  await page.goto(base+'applications?object=drawing')
  await button('创建版本').click()
  await button('确认创建',dialog).click()
  await dialog.getByRole('button',{name:'完成',exact:true}).click()
  await page.goto(base+'applications?object=drawing&section=versions')
  await page.waitForURL('**/release?object=drawing&section=versions')
  await button('发起发布',row('v1.0.1')).click()
  await dialog.getByRole('checkbox',{name:'SDK 发布'}).check()
  await button('确认发布',dialog).click()
  await button('完成',dialog).click()
  await page.goto(base+'release?tab=channels')
  const agent=row('图纸审查智能体')
  await agent.getByText('SDK 发布').waitFor()
  await shot('sdk-channels')
  await download(agent,'drawing','v1.0.1')
  await button('历史版本',agent).click()
  await download(dialog.locator('.lc-box').filter({hasText:'v1.0.0'}),'drawing','v1.0.0')
  await button('关闭',dialog).click()
  await agent.locator('.el-switch').click()
  await agent.getByText('已停用').waitFor()
  assert.equal(await button('下载 SDK 包',agent).count(),0)
  assert.deepEqual(errors,[])
  console.log('Web SDK 发布、ZIP 解压、智能体与工作台示例、历史版本和停用验证通过')
} catch(e){
  console.log(page.url(),errors)
  await shot('failure')
  throw e
} finally{await browser.close()}

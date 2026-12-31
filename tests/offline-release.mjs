import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { unzipSync, strFromU8 } from 'fflate'

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE_PATH})
const page=await browser.newPage({viewport:{width:1440,height:900}})
page.setDefaultTimeout(8500)
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
const base=(process.env.BASE_URL||'http://127.0.0.1:5196/')+'studio/#/'
const button=(name,scope=page)=>scope.getByRole('button',{name,exact:true})
const row=tag=>page.getByRole('row').filter({hasText:tag})
const dialog=page.getByRole('dialog',{name:'导出离线包',exact:true})
const shot=async name=>{if(process.env.QA_DIR)await page.screenshot({path:process.env.QA_DIR+'/'+name+'.png',animations:'disabled'})}
async function exportZip(scope,id,tag){
  await button('导出离线包',scope).click()
  await dialog.locator('summary').click()
  await shot(id+'-'+tag)
  const [file]=await Promise.all([page.waitForEvent('download'),button('下载 ZIP',dialog).click()])
  await dialog.waitFor({state:'hidden'})
  assert(file.suggestedFilename().endsWith('-'+tag+'-offline.zip'))
  const entries=unzipSync(await readFile(await file.path()))
  const release=JSON.parse(strFromU8(entries['release.json']))
  const data=JSON.parse(strFromU8(entries[release.entry]))
  assert.equal(release.appId,id)
  assert.equal(release.version,tag)
  assert.equal(data.version,tag)
  assert.deepEqual(release.dependencies.map(x=>x.key),Object.keys(data.resources))
  assert(entries['README.txt'])
  assert.doesNotMatch(strFromU8(entries[release.entry]),/linkOwner|后续草稿/)
  return {data,entries}
}
async function offline(entries,tag,agent){
  const folder=await mkdtemp(join(tmpdir(),'enterprise-offline-'))
  for(const [path,bytes] of Object.entries(entries)){
    assert(!path.includes('..')&&!path.startsWith('/'))
    const file=join(folder,path)
    await mkdir(dirname(file),{recursive:true})
    await writeFile(file,bytes)
  }
  const demo=await browser.newPage({offline:true})
  demo.setDefaultTimeout(5000)
  demo.on('pageerror',e=>errors.push(e.message))
  demo.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await demo.goto(pathToFileURL(join(folder,'example/index.html')).href)
  await demo.getByText(tag,{exact:true}).waitFor()
  if(agent){
    await demo.getByLabel('输入消息').fill('检查关键尺寸')
    await button('发送',demo).click()
    await demo.getByRole('log').locator('p').nth(2).waitFor()
  }else{
    await demo.frameLocator('iframe').getByText('业务概览').waitFor()
  }
  await demo.close()
}
try{
  await page.goto(base+'applications?object=drawing')
  await page.getByLabel('描述',{exact:true}).fill('交付版智能体')
  await button('创建版本').click()
  await button('确认创建').click()
  const success=page.locator('.el-dialog:visible').last()
  await button('导出离线包',success).waitFor()
  const initial=await exportZip(success,'drawing','v1.0.1')
  assert.equal(initial.data.config.description,'交付版智能体')
  assert.deepEqual(Object.keys(initial.data.resources).sort(),['check@v1.0.0','spec@v1.0.0'])
  await offline(initial.entries,'v1.0.1',true)
  await button('完成').click()
  await page.getByLabel('描述',{exact:true}).fill('后续草稿')
  await page.goto(base+'release?object=drawing&section=versions')
  await row('v1.0.1').getByText('待发布').waitFor()
  await shot('versions')
  const reexport=await exportZip(row('v1.0.1'),'drawing','v1.0.1')
  assert.deepEqual(initial.data,reexport.data)
  await row('v1.0.1').getByText('待发布').waitFor()
  await button('详情',row('v1.0.0')).click()
  const old=await exportZip(page.getByRole('dialog',{name:'版本详情',exact:true}),'drawing','v1.0.0')
  assert.deepEqual(Object.keys(old.data.resources),['spec@v1.0.0'])
  await page.keyboard.press('Escape')
  await page.goto(base+'release?object=factory&section=versions')
  await page.setViewportSize({width:390,height:844})
  const board=await exportZip(row('v1.0.0'),'factory','v1.0.0')
  assert.deepEqual(Object.keys(board.data.resources).sort(),['drawing@v1.0.0','spec@v1.0.0'])
  assert.equal(strFromU8(board.entries['source/src/App.vue']),board.data.config.code)
  assert(board.entries['source/src/main.ts'])
  await offline(board.entries,'v1.0.0',false)
  assert.deepEqual(errors,[])
  console.log('离线交付包、版本隔离、递归依赖、工作台源码及断网预览通过')
}catch(e){
  console.log(page.url(),errors)
  await shot('failure')
  throw e
}finally{await browser.close()}

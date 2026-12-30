import type { Config, Resource } from './objects'

export function entry(kind:string,config?:Config) {
  if(config?.extension?.entry)return config.extension.entry
  return kind==='apps' ? 'src/App.vue' : 'src/index.ts'
}

// 编辑器和资源详情共享同一份入口文件。附属文件随配置一起保存和发布。
export function sources(o:Pick<Resource,'kind'|'config'>) {
  return {...o.config.files, [entry(o.kind,o.config)]:o.config.code}
}
export function writeSource(o:Resource,path:string,value:string) {
  if(path===entry(o.kind,o.config)) o.config.code=value
  else o.config.files[path]=value
}
export function initialSource(kind:string,name:string):Pick<Config,'code'|'files'> {
  if(kind==='apps') {
    const title=name.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    return {
      code:`<template>
  <section class="workbench">
    <header>业务概览</header>
    <h2>${title}</h2>
    <div class="metrics">
      <article>全部任务<b>24</b></article>
      <article>处理中<b>8</b></article>
      <article>已完成<b>16</b></article>
    </div>
    <h3>近期任务</h3>
    <p>核对业务资料 · 处理中</p>
    <p>确认审批结果 · 已完成</p>
  </section>
</template>

<style>
@import './style.css';
</style>`,
      files:{
        'src/main.ts':"import { createApp } from 'vue'\nimport App from './App.vue'\n\ncreateApp(App).mount('#app')",
        'src/style.css':`body { margin: 0; font: 14px system-ui; color: #26364d; background: #f5f7fc; }
.workbench { padding: 6%; }
header { color: #3968ed; }
h2 { margin: 6px 0 22px; }
.metrics { display: flex; gap: 10px; flex-wrap: wrap; }
article, p { background: white; padding: 16px; border-radius: 10px; }
article { flex: 1; min-width: 65px; color: #62738a; }
b { display: block; margin-top: 8px; font-size: 24px; color: #3460eb; }
h3 { margin-top: 28px; }`,
        'index.html':'<div id="app"></div>\n<script type="module" src="/src/main.ts"></script>',
        'package.json':JSON.stringify({private:true,dependencies:{vue:'^3.5.0'}},null,2),
      }
    }
  }
  if(kind==='tools') return {
    code:`import type { Input, Output } from './types'

export function run(input: Input): Output {
  if (!input.id) {
    throw new Error('缺少 id')
  }

  return {
    id: input.id,
    status: 'success',
  }
}`,
    files:{'src/types.ts':"export interface Input {\n  id: string\n}\n\nexport interface Output {\n  id: string\n  status: string\n}",'package.json':'{\n  "private": true,\n  "type": "module"\n}'}
  }
  return {code:'export function run(input: string) {\n  return { result: input }\n}',files:{}}
}

export function workbenchPreview(code:string,css?:string){
  const template=code.match(/<template>([\s\S]*?)<\/template>/)?.[1]??code
  const styles=code.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1]||''
  return `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><style>${css||''}\n${styles.replace(/@import[^;]*;/g,'')}</style>${template}`
}

import { createApp, watchEffect } from 'vue'
import { defaultSquareLogo } from './business/organizationAppearance'
import { platformName, platformLogos } from './business/platformName'
import { createPinia } from 'pinia'
import { createRouter, createWebHashHistory } from 'vue-router'
import 'element-plus/dist/index.css'
import '@fontsource-variable/host-grotesk'
import '@fontsource-variable/instrument-sans'
import App from './App.vue'
import View from './components/View.vue'
import { useShell } from './store'
import { useDemoSession } from './business/demoSession'
import { usePlatformStore } from './business/stores/platform'
import { useApplicationAccess } from './business/stores/applicationAccess'
import { boardKey, fullPages, useWorkbenchVersions } from './portal/workbenchVersions'
import { agentById, workAgent, resourceTypes } from './portal/catalog'
import { useSpaces } from './development/spaces/store'
import { entryKey, studioAppTypes, type Entry } from './navigation'
import './styles.css'
import { installScrollbars } from './scrollbars'

export function mountPlatform(entry: Entry) {
  watchEffect(() => { document.title = platformName.value })
  const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')!
  watchEffect(() => { favicon.href = platformLogos.value.squareLogo || defaultSquareLogo })
  installScrollbars(document)
  const pinia = createPinia()
  const app = createApp(App, { loadBusiness }).provide(entryKey, entry).use(pinia)
  const session = useDemoSession(pinia)
  const shell = app.runWithContext(() => useShell())
  const router = createRouter({
    history: createWebHashHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: entry.id === 'portal' ? () => import('./portal/Entry.vue') : View }],
  })
  router.addRoute({ path: '/notifications', name: 'notifications', component: () => import('./components/NotificationCenter.vue') })
  router.addRoute({ path: '/help', name: 'help', component: () => import('./components/HelpPage.vue') })
  if (entry.id === 'portal') {
    for (const [alias, id] of Object.entries(fullPages)) {
      router.addRoute({ path: '/workbench/' + alias, redirect: '/work/workbenches/' + id })
    }
    router.addRoute({ path: '/tasks', redirect: '/work/automations' })
    // Bookmarks from the previous conversation UI open the same record in the shared editor.
    router.addRoute({ path: '/assistant', redirect: to => {
      const { agent, ...query } = to.query
      if (typeof agent === 'string') query.assistant = workAgent(agentById(agent).id)
      return { path: '/work/chat', query }
    } })
    router.addRoute({ path: '/chat/:id', redirect: to => ({ path: '/work/chat/' + encodeURIComponent(String(to.params.id)), query: to.query }) })
  }
  if (entry.id === 'studio') {
    for (const page of ['settings','members','usage','logs']) {
      router.addRoute({path:'/space/'+page,component:()=>import('./development/spaces/SpacePage.vue')})
    }
    router.addRoute({ path:'/experience',name:'studio-experience',component:()=>import('./development/lifecycle/Experience.vue') })
    router.addRoute({ path:'/debug/:instance',name:'studio-debug',meta:{requiresDevelopment:true},component:()=>import('./development/debug/DebugPage.vue') })
    router.addRoute({ path: '/smart', component: () => import('./development/smart/Entry.vue') })
    router.addRoute({ path: '/evaluation', meta: { requiresDevelopment: true }, component: () => import('./development/lifecycle/Evaluation.vue') })
    router.addRoute({ path: '/release', component: () => import('./development/lifecycle/Release.vue') })
    for (const type of studioAppTypes) {
      router.addRoute({ path: '/' + type, redirect: to => ({ path: '/applications', query: { ...to.query, type } }) })
    }
    router.addRoute({ path: '/applications', component: () => import('./development/smart/Library.vue') })
    router.addRoute({ path: '/plugins', name: 'studio-plugins', component: () => import('./development/extensions/Extensions.vue') })
  }
  // Register the larger business modules only on first use.
  let businessReady: Promise<void> | undefined
  function loadBusiness(): Promise<void> {
    return businessReady ??= import('./business/install').then(m => m.install(app, router, pinia, entry.id))
  }
  // Consume once, before lazy business routes can restore the previous page.
  let portalReload = entry.id === 'portal' &&
    (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload'
  router.beforeEach(async to => {
    const enterHome = portalReload && to.path !== '/login'
    portalReload = false
    if (to.name === 'studio-experience') return
    if (session.signedOut && router.currentRoute.value.name !== 'login' && to.path !== '/login') return { path: '/login', replace: true }
    if (to.name === 'help') return
    if (entry.id === 'portal' && (to.path === '/' || enterHome)) {
      await shell.enterPortal()
      return shell.home
    }
    if (!shell.allowed && to.path !== '/login' && to.path !== '/access') return { path: '/access', replace: true }
    if (to.name === 'notifications' || to.name === 'studio-plugins') return
    if (to.name === 'studio-debug') { await loadBusiness(); return }
    if (String(to.name).startsWith('admin-') && !shell.available.some(item => item.id === 'admin')) {
      return { path: shell.home, replace: true }
    }
    if (entry.id === 'studio' && to.path === '/smart' && typeof to.query.space === 'string') {
      const { space, ...query } = to.query
      useSpaces(pinia).select(space)
      return { path: to.path, query, replace: true }
    }
    // 兼容原「应用开发」的扩展分类及从「全部」打开的无分类详情链接。
    if (entry.id === 'studio' && to.path === '/applications') {
      const { type, ...query } = to.query
      if (type === 'plugins') return { path: '/plugins', query, replace: true }
      // 旧的应用管理书签仍定位到原应用，已移除的运行页签回到编辑器。
      if (query.section === 'versions') return { path: '/release', query: { object: query.object, section: 'versions' }, replace: true }
      if (query.section === 'channels') {
        const tab = 'channels'
        return { path: '/release', query: { object: query.object, tab }, replace: true }
      }
      if (query.section === 'runs') return { path: to.path, query: { type, object: query.object, q: query.q }, replace: true }
      if (!type && typeof query.object === 'string') {
        const { useBuilder } = await import('./development/smart/store')
        if (useBuilder(pinia).find(query.object)?.kind === 'plugins') return { path: '/plugins', query, replace: true }
      }
    }
    if(entry.id==='portal' && (to.path.startsWith('/workbench/')||to.path.startsWith('/work/'))){
      const store=usePlatformStore(pinia)
      const chat=to.path.match(/^\/work\/chat\/([^/]+)/)?.[1]
      const id=to.path.startsWith('/workbench/')?to.path.slice(1):
        to.name==='workbench'&&to.params.id?String(to.params.id):
        chat?store.conversations.find(c=>c.id===chat&&c.userId===store.currentUser.id)?.assistantId:
        to.path==='/work/chat'&&typeof to.query.assistant==='string'?to.query.assistant:undefined
      if(id){
        const decision=store.applicationDecision(id)
        if(decision&&decision!=='use'){
          const access=useApplicationAccess(pinia)
          return {path:'/apps',query:access.eligible(id)?{q:access.apps.get(id)?.name}:{denied:'1'}}
        }
      }
    }
    if (entry.id==='portal' && (to.path.startsWith('/workbench/') || (to.name==='workbench' && to.params.id))) {
      const key=boardKey(to.name==='workbench'?'work/workbenches/'+to.params.id:to.path.slice(1))
      if(!useWorkbenchVersions(pinia).isInstalled(key)) {
        return { path:'/apps',query:{type:'工作台',install:key} }
      }
    }
    if (to.meta.business) return
    const native = shell.links.some(link => link.path === to.path)
    const portalPage = entry.id === 'portal' && (to.path === '/files' || (native && to.path.startsWith('/workbench/')))
    const migrated = entry.id === 'admin' || to.path === '/login' || to.path === '/access' || portalPage || /^\/(work|employees|admin)(\/|$)/.test(to.path) ||
      (entry.id === 'studio' && ['/models','/mcp','/library','/skills','/tools','/flows','/connectors','/knowledge'].includes(to.path))
    if (migrated) {
      await loadBusiness()
      if (router.resolve(to.fullPath).meta.business) return to.fullPath
      // 从根入口打开参考原型的 #/admin/members 时，入口分流会先去掉 /admin。
      if (entry.id === 'admin' && to.path !== '/') {
        const original = router.resolve('/admin' + to.fullPath)
        if (original.meta.business && original.name !== 'admin-legacy') return original.fullPath
      }
      return shell.home
    }
    if (entry.id === 'portal' && to.path === '/agents') return {path:'/apps',query:{type:'智能体'}}
    if (entry.id === 'portal' && ['/resources','/apps'].includes(to.path) && to.query.type === '会话扩展') {
      return { path:'/resources', query:to.query.view==='mine' ? {view:'mine'} : {}, replace:true }
    }
    if (entry.id === 'portal' && to.path === '/resources' && to.query.view === 'added') {
      return { path:to.path, query:{...to.query,view:'mine',type:to.query.type || '技能'}, replace:true }
    }
    if (entry.id === 'portal' && to.path === '/apps') {
      const type = to.query.type
      if (resourceTypes.some(t => t === type)) return {path:'/resources',query:to.query}
    }
    if (!native) return shell.home
  })
  router.afterEach((to, _, failure) => {
    if (failure) return
    if (to.name === 'studio-experience') return
    if(entry.id==='portal' && to.path==='/work/chat' && typeof to.query.assistant==='string'){
      const platform=usePlatformStore(pinia)
      const request=platform.applicationAccess.requests.find(r=>r.memberId===platform.currentUser.id&&r.appId===to.query.assistant)
      if(request?.status==='approved')request.opened=true
    }
    session.signedOut = to.name === 'login'
    const link = shell.links.find(item => item.path === to.path)
    shell.mobileOpen = false
    if (!link || entry.id === 'admin') return
    shell.folded.delete(link.group)
  })
  app.use(router)
  void router.isReady().then(() => app.mount('#app'))
}

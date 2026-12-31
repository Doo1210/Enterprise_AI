/* EnterpriseAI Web SDK · 交互原型 */
window.EnterpriseAI = Object.freeze({
  mount({ container, app, request, workbenchUrl, preview, mode = 'embedded' }) {
    const host = typeof container === 'string' ? document.querySelector(container) : container
    if (!host || !app?.appId || !app.version) throw Error('请提供挂载容器和应用配置')
    const root = document.createElement('section')
    root.className = 'eai-widget' + (mode === 'floating' ? ' eai-floating' : '')
    const add = (parent, tag, text = '') => {
      const node = document.createElement(tag)
      node.textContent = text
      parent.append(node)
      return node
    }
    const header = add(root, 'header', app.name)
    add(header, 'small', app.version)
    if (app.kind === 'apps') {
      const frame = add(root, 'iframe')
      frame.title = app.name
      frame.referrerPolicy = 'no-referrer'
      frame.sandbox = ''
      if (workbenchUrl) {
        const url = new URL(workbenchUrl)
        if (url.protocol !== 'https:') throw Error('工作台地址需要使用 HTTPS')
        frame.sandbox = 'allow-scripts allow-forms'
        frame.src = url.href
      } else if (preview) frame.srcdoc = preview
      else throw Error('请配置工作台地址')
    } else {
      if (typeof request !== 'function') throw Error('请提供消息处理函数')
      const feed = add(root, 'div')
      feed.setAttribute('role', 'log')
      add(feed, 'p', app.description || '有什么可以帮忙？')
      const form = add(root, 'form')
      const input = add(form, 'input')
      input.placeholder = '输入消息'
      input.setAttribute('aria-label', '输入消息')
      const submit = add(form, 'button', '发送')
      form.onsubmit = async event => {
        event.preventDefault()
        const message = input.value.trim()
        if (!message || submit.disabled) return
        add(feed, 'p', message).className = 'eai-user'
        input.value = ''
        submit.disabled = true
        const reply = add(feed, 'p', '正在回复…')
        feed.scrollTop = feed.scrollHeight
        try {
          reply.textContent = await request({ appId: app.appId, version: app.version, message })
        } catch {
          reply.textContent = '请求失败，请稍后重试。'
        } finally {
          submit.disabled = false
          feed.scrollTop = feed.scrollHeight
        }
      }
    }
    host.append(root)
    return { destroy: () => root.remove() }
  }
})

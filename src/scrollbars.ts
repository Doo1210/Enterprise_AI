import './scrollbars.css'

// 捕获不冒泡的滚动事件，同时覆盖页面、横向列表和挂载到 body 的浮层。
export function installScrollbars(doc: Document) {
  const timers = new WeakMap<Element, number>()
  doc.addEventListener('scroll', event => {
    const el = event.target === doc ? doc.scrollingElement : event.target
    if (!el || !('classList' in el)) return
    const target = el as Element
    const previous = timers.get(target)
    if (previous === undefined) target.classList.add('is-list-scrolling')
    else window.clearTimeout(previous)
    timers.set(target, window.setTimeout(() => {
      target.classList.remove('is-list-scrolling')
      timers.delete(target)
    }, 550))
  }, { capture: true, passive: true })
}

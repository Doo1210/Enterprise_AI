<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { Check, Clapperboard, EyeOff, GripVertical, RotateCcw, X } from 'lucide-vue-next'
import { ElMessage } from 'element-plus'
import { useRoute } from 'vue-router'
import { usePortalDemo } from './demo'
const demo=usePortalDemo()
const trigger=ref<HTMLButtonElement>()
const menu=ref<HTMLElement>()
const open=ref(false)
const shortcut='Alt + Shift + D'
const shortcutLabel=navigator.platform.includes('Mac')?'⌥ ⇧ D':shortcut
const route=useRoute()
const pos={x:1,y:1}
let positioned=false
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value))
const edge=16
const label=computed(()=>demo.scene?'演示 · '+demo.selection[1]:'演示')
let drag:{id:number;x:number;y:number;left:number;top:number}|undefined
let moved=false
function place(left?:number,top?:number) {
  const b=trigger.value
  if(!b||demo.hidden)return
  const w=document.documentElement.clientWidth,h=window.innerHeight
  const dx=Math.max(1,w-b.offsetWidth-2*edge),dy=Math.max(1,h-b.offsetHeight-2*edge)
  if(left!==undefined&&top!==undefined){
    positioned=true
    pos.x=clamp((left-edge)/dx,0,1)
    pos.y=clamp((top-edge)/dy,0,1)
  }
  const aboveComposer=!positioned && (route.path.startsWith('/work/chat') || route.path.startsWith('/workbench/'))
  const x=Math.round(edge+dx*pos.x),y=Math.max(edge,Math.round(edge+dy*pos.y)-(aboveComposer?108:0))
  b.style.left=x+'px'
  b.style.top=y+'px'
  const panel=menu.value
  if(!panel||!open.value)return
  const pw=panel.offsetWidth,ph=panel.offsetHeight
  let px=pos.x>.5?x+b.offsetWidth-pw:x,py=y-ph-10
  if(py<10){
    if(y+b.offsetHeight+ph+20<=h)py=y+b.offsetHeight+10
    else if(x>pw+20)px=x-pw-10
    else if(x+b.offsetWidth+pw+20<w)px=x+b.offsetWidth+10
    else {
      // 窄屏中央放不下面板时，暂时把按钮移到面板外侧。
      b.style.top=(pos.y>.5?h-b.offsetHeight-edge:edge)+'px'
      py=pos.y>.5?h-ph-b.offsetHeight-edge-10:edge+b.offsetHeight+10
    }
  }
  panel.style.left=clamp(px,10,w-pw-10)+'px'
  panel.style.top=clamp(py,10,h-ph-10)+'px'
}
function down(e:PointerEvent){
  if(!e.isPrimary||e.button!==0)return
  const b=trigger.value!
  moved=false
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:b.offsetLeft,top:b.offsetTop}
  b.setPointerCapture(e.pointerId)
}
function move(e:PointerEvent){
  if(!drag||drag.id!==e.pointerId)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!moved&&Math.hypot(dx,dy)<5)return
  moved=true
  open.value=false
  place(drag.left+dx,drag.top+dy)
}
function toggle(e:MouseEvent){
  if(moved&&e.detail)return
  open.value=!open.value
  if(open.value)nextTick(()=>menu.value?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({preventScroll:true}))
}
function close(){
  open.value=false
  trigger.value?.focus({preventScroll:true})
}
function select(id:string){
  demo.choose(id)
  close()
}
function hide(){
  open.value=false
  demo.hidden=true
  ElMessage.info('已隐藏演示按钮，按 '+shortcutLabel+' 恢复')
}
function keyboard(e:KeyboardEvent){
  if(e.code==='KeyD'&&e.altKey&&e.shiftKey&&!e.repeat){
    e.preventDefault()
    if(!demo.hidden)hide()
    else {demo.hidden=false;nextTick(()=>trigger.value?.focus())}
  }else if(open.value&&e.key==='Escape'){
    e.stopPropagation()
    close()
  }else if(e.target===trigger.value&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault()
    open.value=false
    const b=trigger.value!
    place(b.offsetLeft+(e.key==='ArrowLeft'?-20:e.key==='ArrowRight'?20:0),
      b.offsetTop+(e.key==='ArrowUp'?-20:e.key==='ArrowDown'?20:0))
  }
}
function outside(e:Event){
  if(open.value&&!menu.value?.contains(e.target as Node)&&!trigger.value?.contains(e.target as Node))open.value=false
}
const observer=new ResizeObserver(()=>place())
const resize=()=>place()
watch(()=>demo.page.key,()=>{open.value=false})
watch([open,label,()=>demo.hidden,()=>route.path],resize,{flush:'post'})
onMounted(()=>{
  place()
  observer.observe(trigger.value!)
  observer.observe(menu.value!)
  window.addEventListener('keydown',keyboard,true)
  window.addEventListener('resize',resize)
  document.addEventListener('pointerdown',outside,true)
  document.addEventListener('focusin',outside,true)
})
onUnmounted(()=>{
  observer.disconnect()
  window.removeEventListener('keydown',keyboard,true)
  window.removeEventListener('resize',resize)
  document.removeEventListener('pointerdown',outside,true)
  document.removeEventListener('focusin',outside,true)
})
</script>
<template>
  <button v-show="!demo.hidden" class="demo-launch" :class="{live:demo.scene}" ref="trigger"
    aria-label="原型演示" :aria-description="demo.selection[1]+'，可拖动或用方向键移动'" aria-controls="demo-scenes"
    :aria-expanded="open" aria-haspopup="dialog" aria-keyshortcuts="Alt+Shift+D" :title="'原型演示 · 拖动可移动 · '+shortcutLabel+' 隐藏或显示'"
    @click="toggle" @pointerdown="down" @pointermove="move" @lostpointercapture="drag=undefined">
    <GripVertical :size="14"/><Clapperboard :size="17"/>{{ label }}
  </button>
  <section v-show="open" ref="menu" id="demo-scenes" role="dialog" aria-label="原型演示">
    <header><strong>原型演示</strong><span>{{ demo.page.title }}</span><button aria-label="收起演示面板" @click="close"><X :size="16"/></button></header>
    <div class="choices">
      <button v-for="[id,name,hint] in demo.page.scenes" :key="id" :aria-label="name" :aria-pressed="demo.scene===id" @click="select(id)">
        <span>{{ name }}<small>{{ hint }}</small></span><Check v-if="demo.scene===id" :size="17"/>
      </button>
    </div>
    <footer>
      <button @click="select('')"><RotateCcw :size="14"/>恢复本页默认</button>
      <button @click="demo.reset();close()">恢复全部默认</button>
      <button class="hide" aria-label="隐藏演示按钮" @click="hide"><EyeOff :size="14"/>隐藏演示按钮<kbd>{{ shortcutLabel }}</kbd></button>
    </footer>
  </section>
</template>
<style scoped>
.demo-launch,#demo-scenes{position:fixed;z-index:980;font:14px/1.45 'PingFang SC','Microsoft YaHei',sans-serif;box-shadow:0 5px 20px #17254226}
.demo-launch{display:flex;align-items:center;gap:7px;height:40px;padding:0 15px 0 8px;border-radius:22px;background:#243353;color:white;font-size:13px;font-weight:500;cursor:grab;touch-action:none;user-select:none;white-space:nowrap;max-width:calc(100vw - 32px)}
.demo-launch.live{background:#315ac6}
.demo-launch svg:first-child{opacity:.65;margin-right:-3px}
.demo-launch:active{cursor:grabbing}
.demo-launch:hover{box-shadow:0 6px 20px #17254245}
#demo-scenes{z-index:981;display:flex;flex-direction:column;background:white;color:var(--rail-ink);border:1px solid var(--rail-line);border-radius:16px;width:min(290px,100vw - 24px);max-height:calc(100dvh - 84px);box-shadow:0 12px 44px #17254224,0 2px 6px #1725420a}
header,footer,button{display:flex;align-items:center;gap:8px}
header{padding:10px 13px 8px 18px;font-size:15px;flex:none}
header span,small,kbd{font-family:inherit;color:var(--rail-muted);font-size:12px;font-weight:400}
header span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
header strong{flex:none;font-weight:600}
header button{margin-left:auto;padding:7px}
.choices{padding:0 8px;overflow:auto;min-height:0}
#demo-scenes button{border-radius:9px;text-align:left}
#demo-scenes button:hover{background:var(--rail-hover)}
.choices button{padding:9px 10px;width:100%;justify-content:space-between}
.choices button[aria-pressed=true]{background:#edf3ff!important;color:#2454c5;font-weight:500}
small{display:block;margin-top:2px;line-height:1.55}
footer{padding:7px 11px 9px;margin-top:7px;flex-wrap:wrap;justify-content:space-between;gap:0;border-top:1px solid var(--rail-line);font-size:12px;color:var(--rail-accent)}
footer button{padding:7px;gap:5px}
.hide{width:100%;color:var(--rail-text)}
kbd{margin-left:auto;font-family:inherit}
@media(pointer:coarse){button{min-height:44px}}
@media(max-height:360px){#demo-scenes{overflow:auto}.choices{flex:none}}
</style>

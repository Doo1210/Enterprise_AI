<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { ChevronRight } from 'lucide-vue-next'
import { kinds, check, type Resource } from './objects'
import ObjectIcon from './ObjectIcon.vue'
import { useBuilder } from './store'

const b=useBuilder()
const box=ref<HTMLElement>()
const width=ref(480)
const highlight=ref('')
const observer=new ResizeObserver(([entry])=>{if(entry.contentRect.width)width.value=entry.contentRect.width})
onMounted(()=>observer.observe(box.value!))
onUnmounted(()=>observer.disconnect())
const graph=computed(()=>{
  const objects=new Map<string, Resource>()
  function visit(o:Resource) {
    if(objects.has(o.id)) return
    objects.set(o.id,o)
    o.config.refs.forEach(id=>{const child=b.find(id); if(child)visit(child)})
  }
  b.linked.forEach(visit)
  // A shared dependency belongs below all its parents, with a single card per object.
  const depths=new Map<string,number>()
  const remaining=new Set(objects.keys())
  while(remaining.size) {
    const before=remaining.size
    for(const id of remaining) {
      const parents=b.consumers(id).filter(o=>objects.has(o.id))
      if(parents.some(p=>remaining.has(p.id)))continue
      depths.set(id,Math.max(0,...parents.map(p=>depths.get(p.id)!+1)))
      remaining.delete(id)
    }
    if(remaining.size===before) {
      const first=remaining.values().next().value!
      depths.set(first,0)
      remaining.delete(first)
    }
  }
  const canvas=Math.max(300,width.value)
  const columns=Math.max(2,Math.min(4,Math.floor((canvas-24)/157)))
  const gap=12
  const card=Math.min(176,Math.floor((canvas-38-(columns-1)*gap)/columns))
  const nodes:{item:Resource;x:number;y:number;reuse:boolean}[]=[]
  let y=22
  for(let d=0;d<=Math.max(0,...depths.values());d++) {
    const layer=[...objects.values()].filter(o=>depths.get(o.id)===d)
    for(let start=0;start<layer.length;start+=columns) {
      const row=layer.slice(start,start+columns)
      row.forEach((item,n)=>{
        const index=b.s.plan?.created.indexOf(item.id)??-1
        nodes.push({item,y,x:(canvas-row.length*(card+gap)+gap)/2+n*(card+gap),
          reuse:index<0 || !!b.s.plan?.rows[index].reuse})
      })
      y+=100
    }
  }
  const edges=nodes.flatMap(from=>from.item.config.refs.flatMap(id=>{
    const to=nodes.find(n=>n.item.id===id)
    if(!to)return []
    const x1=from.x+card/2,x2=to.x+card/2,y1=from.y+58,y2=to.y
    const side=from.item.kind==='apps'?canvas-10:10
    const mid=(y1+y2)/2
    const path=y2-y1===42
      ? 'M'+x1+' '+y1+' C'+x1+' '+mid+' '+x2+' '+mid+' '+x2+' '+(y2-5)
      : 'M'+x1+' '+y1+' V'+(y1+14)+' H'+side+' V'+(y2-14)+' H'+x2+' V'+(y2-5)
    return [{path,from:from.item.id,to:id}]
  }))
  return {nodes,edges,card,canvas,height:y-19}
})
function label(item:Resource,reuse:boolean) {
  if(check(item))return '异常'
  if(b.dirty(item))return '修改'
  return reuse?'复用':'新建'
}
</script>
<template>
  <div ref="box" class="graph">
    <div :style="{width:graph.canvas+'px',height:graph.height+'px'}" class="plane">
      <svg :width="graph.canvas" :height="graph.height" aria-hidden="true">
        <defs>
          <marker id="dependency-arrow" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto"><path d="M0 0 5 3 0 6Z" fill="#96aad2"/></marker>
        </defs>
        <path v-for="edge in graph.edges" :key="edge.from+edge.to" :d="edge.path" stroke-linejoin="round"
          marker-end="url(#dependency-arrow)" fill="none" stroke-width="1.5" :stroke="!highlight?'#adbee0':[edge.from,edge.to].includes(highlight)?'#3967f8':'#e2e8f5'"/>
      </svg>
      <button v-for="n in graph.nodes" :key="n.item.id" class="row node"
        :title="n.item.config.name+' · '+n.item.config.description"
        :style="{left:n.x+'px',top:n.y+'px',width:graph.card+'px'}"
        @mouseenter="highlight=n.item.id" @mouseleave="highlight=''" @focus="highlight=n.item.id" @blur="highlight=''" @click="b.open(n.item.id)">
        <ObjectIcon :kind="n.item.kind"/>
        <span class="meta">
          <small>{{ kinds[n.item.kind].title }} <em :data-label="label(n.item,n.reuse)">{{ label(n.item,n.reuse) }}</em></small>
          <strong class="clip">{{ n.item.config.name }}</strong>
        </span><ChevronRight :size="13" class="end"/>
      </button>
    </div>
  </div>
</template>
<style scoped>
.graph { background:radial-gradient(#d9e2f3 .9px,transparent 1px) #f8faff; background-size:16px 16px; border:1px solid var(--line); border-radius:12px; overflow:auto; container-type:inline-size }
.plane { position:relative }
.node { position:absolute; text-align:left; height:58px; padding:7px 9px; background:white; border:1px solid #d3def3; border-radius:10px; box-shadow:0 2px 5px #21499509; gap:6px!important }
.node:hover,.node:focus-visible { border-color:var(--blue); box-shadow:0 3px 12px #275ed622 }
.node .end { color:#91a0b9 }
.meta { min-width:0 }
.meta small { display:flex; align-items:center; gap:6px; font-size:11px }
em { font-size:10px; padding:1px 4px; color:#305cd1; background:#ecf2ff; font-style:normal; border-radius:4px }
em[data-label=复用] { color:#148261; background:#e2f7f0 }
em[data-label=异常] { color:#ad3845; background:#ffeaed }
em[data-label=修改] { color:#a36614; background:#fff2dc }
strong { display:block; font-size:13px; font-weight:560; margin-top:2px }
@container(max-width:495px){.node .end{display:none}.node{padding:5px}.node i{width:23px}strong{font-size:12px}}
</style>

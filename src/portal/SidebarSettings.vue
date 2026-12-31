<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { ElDialog, ElTooltip } from 'element-plus'
import { ChevronDown, ChevronUp, GripVertical, LockKeyhole, Minus, Plus, X } from 'lucide-vue-next'
import type { NavList } from './sidebar'

const props = defineProps<{list:NavList}>()
defineEmits<{ close: [] }>()
const open = ref(true)
const rows = shallowRef([...props.list.entries])
const removedIds = new Set(props.list.removed.map(item => item.id))
const configuredLimit = ref(props.list.configuredLimit)
const limit = computed({
  get: () => Math.min(configuredLimit.value, rows.value.length),
  set: (value: number) => { configuredLimit.value = value },
})
const first = computed(() => props.list.fixedId ? 1 : 0)
const dragging = ref(-1)
const target = ref(-1)
function move(from:number, to:number) {
  if (from < first.value || to < first.value || from === to || to >= rows.value.length) return
  const next = [...rows.value]
  next.splice(to, 0, ...next.splice(from, 1))
  rows.value = next
}
function remove(index: number) {
  if (index < first.value) return
  const item = rows.value[index]
  rows.value = rows.value.filter(row => row.id !== item.id)
  removedIds.add(item.id)
}
function save() {
  props.list.save(rows.value.map(item => item.id), configuredLimit.value, [...removedIds])
  open.value = false
}
function dragStart(event:DragEvent, index:number) {
  dragging.value = index
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', rows.value[index]!.id)
  }
}
function dragEnd() { dragging.value = target.value = -1 }
</script>

<template>
  <ElDialog v-model="open" :title="list.title+'设置'" width="min(400px, 94vw)" align-center append-to-body
    class="nav-settings" @closed="$emit('close')">
    <div class="nav-limit">
      固定显示数量
      <div class="stepper">
        <button aria-label="减少固定显示数量" :disabled="limit<=first" @click="limit--"><Minus :size="14"/></button>
        <output aria-label="固定显示数量">{{ limit }}</output>
        <button aria-label="增加固定显示数量" :disabled="limit>=rows.length" @click="limit++"><Plus :size="14"/></button>
      </div>
    </div>
    <div class="order-hint">拖动或使用上下按钮调整顺序，超出固定显示数量的{{ list.title }}将收纳至「更多」。</div>
    <div class="order-list">
      <template v-for="(item,index) in rows" :key="item.id">
        <div v-if="index===0 || index===limit" class="order-caption">{{ index<limit ? '固定显示' : '更多' }}</div>
        <div class="order-row" :class="{moving:dragging===index, above:target===index && dragging>index, below:target===index && dragging<index}"
          :draggable="index>=first" @dragstart="dragStart($event,index)" @dragend="dragEnd"
          @dragover.prevent="target=dragging>=0 && index>=first ? index : -1"
          @drop.prevent="move(dragging,index); dragEnd()">
          <GripVertical v-if="index>=first" class="grip" :size="15"/><span v-else class="grip"></span>
          <component :is="item.icon" :size="16"/><span class="entry-name">{{ item.name }}</span>
          <span v-if="index<first" class="fixed"><LockKeyhole :size="12"/>固定首位</span>
          <template v-else>
            <ElTooltip placement="top" :show-after="300" :enterable="false"
              :content="index > first ? '上移' : first ? '智能助理固定首位，无法再上移' : '已在首位，无法上移'">
              <span class="move-action">
                <button :aria-label="'上移'+item.name" :disabled="index<=first" @click="move(index,index-1)"><ChevronUp :size="15"/></button>
              </span>
            </ElTooltip>
            <ElTooltip placement="top" :show-after="300" :enterable="false"
              :content="index === rows.length - 1 ? '已在末位，无法下移' : '下移'">
              <span class="move-action">
                <button :aria-label="'下移'+item.name" :disabled="index===rows.length-1" @click="move(index,index+1)"><ChevronDown :size="15"/></button>
              </span>
            </ElTooltip>
            <ElTooltip placement="top" :show-after="300" :enterable="false" content="从侧栏移除。在「应用探索」中再次打开时，菜单会自动恢复。">
              <button class="remove" :aria-label="'移除'+item.name" @click="remove(index)"><X :size="15"/></button>
            </ElTooltip>
          </template>
        </div>
      </template>
      <div v-if="!rows.length" class="order-hint">侧栏暂无{{ list.title }}</div>
    </div>
    <template #footer>
      <div class="nav-actions">
        <button @click="open=false">取消</button>
        <button class="save" @click="save">保存</button>
      </div>
    </template>
  </ElDialog>
</template>

<style scoped>
.nav-limit,.stepper,.order-row,.fixed,.nav-actions { display:flex;align-items:center }
.nav-limit { justify-content:space-between;color:var(--ink);font-weight:500 }
.stepper { border:1px solid #dce1eb;border-radius:8px;padding:2px }
.stepper output { min-width:35px;text-align:center;font-variant-numeric:tabular-nums }
.order-row button,.stepper button { display:grid;place-items:center;width:26px;height:26px;border-radius:5px;color:#5a6678 }
button:disabled { color:#cdd3de;cursor:default }
button:enabled:hover { background:#edf1f7;color:var(--blue) }
.order-hint,.order-caption,.fixed { font-size:12px;color:#788396 }
.order-hint { margin:5px 0 12px }
.order-list { max-height:min(570px, 100dvh - 255px);overflow:auto;overscroll-behavior:contain;}
.order-caption { padding:6px 0;font-weight:500 }
.order-caption:not(:first-child) { margin-top:7px;padding-top:12px;border-top:1px solid var(--line) }
.order-row { height:38px;padding:0 5px;color:#56647a;border-radius:7px }
.order-row[draggable=true] { cursor:grab }
.order-row[draggable=true]:hover { background:#f6f8fb }
.grip { width:15px;margin-right:8px;color:#a6afbd }
.entry-name { flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin:0 9px;color:#283347 }
.fixed { gap:5px;margin-right:5px }
.order-row button,.move-action { flex:none }
.move-action { cursor:default }
.move-action button:disabled { pointer-events:none }
.order-row .remove:hover { color:#bd3434;background:#fff1f1 }
.moving { opacity:.4 }
.above { box-shadow:inset 0 2px var(--blue) }
.below { box-shadow:inset 0 -2px var(--blue) }
.nav-actions { justify-content:flex-end;gap:8px }
.nav-actions button { border:1px solid #dfe4ed;border-radius:7px;padding:6px 15px;font-size:13px;color:#39455b }
.nav-actions .save { color:white;background:var(--blue);border-color:var(--blue) }
.nav-actions .save:hover { background:#264ed4;color:white }
</style>

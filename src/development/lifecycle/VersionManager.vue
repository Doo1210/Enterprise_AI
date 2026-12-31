<script setup lang="ts">
import { useReleaseHistory } from './useReleaseHistory'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElButton, ElDropdown, ElDropdownMenu, ElDropdownItem, ElMessageBox, ElInput } from 'element-plus'
import { ChevronDown, Plus, Search } from 'lucide-vue-next'
import PageHeader from '@/business/components/PageHeader.vue'
import ListPagination from '@/business/components/ListPagination.vue'
import type { DetailBreadcrumbParent } from '@/business/components/DetailBreadcrumbs.vue'
import { useListPaging } from '@/business/useListPaging'
import { themeVars } from '@/business/themeColors'
import { useShell } from '@/store'
import { useAppDebug } from '../debug/store'
import { useBuilder } from '../smart/store'
import { type Resource, type Version } from '../smart/objects'
import { dateLabel } from '../spaces/store'
import { objectLink, status, revision } from './quality'
import { download, snapshots } from './versions'
import { isApp, publishable, usePublications, wasLive } from './publication'
import { activeTags } from './channels'
import DetailNav from './DetailNav.vue'
import VersionDialog from './VersionDialog.vue'
import '@/business/styles.css'
import './center.css'

const showHistory=useReleaseHistory()
const props=defineProps<{item:Resource;parent:DetailBreadcrumbParent}>()
const route=useRoute()
const debug=useAppDebug(),pub=usePublications(),b=useBuilder(),shell=useShell(),router=useRouter()
const dialog=ref<InstanceType<typeof VersionDialog>>()
const query=ref(''),filter=ref('')
const owner=computed(()=>b.directory.creator(b.directory.current))
const pending=computed(()=>pub.pending(props.item.id))
function state(v:Version){
  if(activeTags(b.quality.channels,props.item).includes(v.tag))return '线上版本'
  if(pending.value?.tag===v.tag)return '审批中'
  return wasLive(props.item,v)?'历史版本':'待发布'
}
const rows=computed(()=>{
  const o=props.item
  return snapshots(o).filter(v=>(!filter.value||state(v)===filter.value)&&[v.tag,v.note,v.author||owner.value].join(' ').toLowerCase().includes(query.value.trim().toLowerCase()))
})
const paging=useListPaging({directory:()=>b.directory.current.id+'/versions/'+props.item.id,rows:true,
  total:()=>rows.value.length,filters:()=>[query.value,filter.value]})
function assessment(v?:Version){
  const task=b.quality.tasks.find(t=>t.object===props.item.id&&t.version===(v?.tag||'草稿'))
  if(!task)return '未评测'
  if(!v&&task.revision!==revision(b.w.objects,props.item))return '需复评'
  return status(task)
}
function evaluate(v?:Version){
  router.push({path:'/evaluation',query:{object:props.item.id,start:'1',version:v?.tag}})
}
async function restore(v:Version){
  const o=props.item
  const ok=await ElMessageBox.confirm('用 '+v.tag+' 替换「'+o.config.name+'」当前草稿，包括尚未保存的修改。线上版本保持不变。','恢复到草稿',
    {confirmButtonText:'确认恢复',cancelButtonText:'取消',type:'warning'}).catch(()=>false)
  if(!ok||!b.directory.edit||!b.w.objects.includes(o)||!snapshots(o).includes(v))return
  const old=o.config
  o.config=JSON.parse(v.content)
  if(!b.save(o)){o.config=old;return}
  b.directory.log('开发','恢复到草稿',o.config.name,v.tag)
}
</script>
<template>
  <div class="business-root lc-center" :style="themeVars(shell.logos.theme)">
    <section class="page-surface page-with-control-inset list-page">
      <PageHeader :title="isApp(item)?item.config.name+' · 版本管理':item.config.name" :parent="parent">
        <template #actions>
          <ElButton v-if="publishable(item)" @click="showHistory(item.id)">发布记录</ElButton>
          <ElButton v-if="!isApp(item)&&b.directory.edit" type="primary" :icon="Plus" @click="dialog?.open('创建版本')">创建版本</ElButton>
        </template>
        <DetailNav v-if="!isApp(item)"/>
        <div class="page-toolbar page-tab-toolbar">
          <div class="page-toolbar-filters">
            <select v-model="filter" class="filter-field" aria-label="版本状态"><option value="">全部状态</option><option v-for="s in ['线上版本','待发布','审批中','历史版本']" :key="s">{{ s }}</option></select>
            <ElInput v-model="query" placeholder="搜索版本号、说明或创建人" :prefix-icon="Search" clearable/>
          </div>
          <span class="lc-count">{{ rows.length }} 个版本</span>
        </div>
      </PageHeader>
      <div :ref="paging.bind" class="page-body list-scroll">
        <table aria-label="版本列表">
          <thead><tr><th v-for="col in ['版本号','版本说明','状态','评测结果','创建人','创建时间','操作']" :key="col">{{ col }}</th></tr></thead>
          <tbody>
            <tr v-if="!isApp(item)&&!query&&!filter">
              <td><b class="lc-name">当前草稿</b></td><td>可编辑内容</td>
              <td><span class="lc-state">{{ b.dirty(item)?'未保存':'已保存' }}</span></td>
              <td>{{ assessment() }}</td><td>—</td><td>—</td>
              <td><div class="lc-actions">
                <RouterLink class="lc-link" :to="{...objectLink(item),query:{...route.query,section:undefined}}">{{ b.directory.edit?'继续开发':'查看' }}</RouterLink>
                <button v-if="snapshots(item).length" class="lc-link" @click="dialog?.open('版本对比')">对比</button>
                <button v-if="b.directory.edit" class="lc-link" @click="evaluate()">评测</button>
              </div></td>
            </tr>
            <tr v-for="v in paging.slice(rows)" :key="v.tag">
              <td><button class="lc-name" @click="dialog?.open('版本详情',v)">{{ v.tag }}</button></td>
              <td><span class="lc-clip" :title="v.note">{{ v.note||'—' }}</span></td>
              <td><span class="lc-state" :class="state(v)==='线上版本'?'lc-good':state(v)==='历史版本'?'':'lc-warn'">{{ state(v) }}</span></td>
              <td>{{ assessment(v) }}</td><td>{{ v.author||owner }}</td><td>{{ v.at?dateLabel(v.at,true):v.time }}</td>
              <td><div class="lc-actions">
                <button class="lc-link" @click="dialog?.open('版本详情',v)">详情</button>
                <button class="lc-link" @click="dialog?.open('版本对比',v)">对比</button>
                <button v-if="b.directory.publish&&publishable(item)&&(isApp(item)||(!pending&&v.tag!==item.versions[0]?.tag))" class="lc-link" @click="dialog?.open('发布版本',v)">{{wasLive(item,v)?'重新发布':'发起发布'}}</button>
                <button v-if="isApp(item)" class="lc-link" @click="dialog?.exportPackage(v)">导出离线包</button>
                <ElDropdown trigger="click" placement="bottom-end">
                  <button class="lc-link lc-row">更多<ChevronDown :size="13"/></button>
                  <template #dropdown><ElDropdownMenu>
                    <ElDropdownItem v-if="b.directory.edit&&isApp(item)" @click="debug.launch(item,undefined,v.tag)">调试预览</ElDropdownItem>
                    <ElDropdownItem v-if="b.directory.edit" @click="evaluate(v)">发起评测</ElDropdownItem>
                    <ElDropdownItem v-if="b.directory.edit" @click="restore(v)">恢复到草稿</ElDropdownItem>
                    <ElDropdownItem @click="download(item,v,b.w.objects)">导出版本</ElDropdownItem>
                  </ElDropdownMenu></template>
                </ElDropdown>
              </div></td>
            </tr>
          </tbody>
        </table>
        <p v-if="!rows.length" class="lc-empty">{{ query||filter?'没有符合条件的版本':'尚未创建版本' }}</p>
      </div>
      <ListPagination :paging="paging"/>
    </section>
    <VersionDialog ref="dialog" :item="item"/>
  </div>
</template>

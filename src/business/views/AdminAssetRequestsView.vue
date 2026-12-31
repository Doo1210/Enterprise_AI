<script setup lang="ts">
import { computed, ref } from 'vue'
import { usePublications } from '@/development/lifecycle/publication'
import { useOrganizationAdminStore } from '@/business/stores/organizationAdmin'
import { ElSwitch, ElMessage, ElTag } from 'element-plus'
import FilterTabs from '@/business/components/FilterTabs.vue'
import PageHeader from '@/business/components/PageHeader.vue'
import { assetRequestStatus } from '@/business/assetAccess'
import { useAdminReviews, reviewTypes, type AdminReview } from '@/business/stores/adminReviews'
import { useAdminListQuery } from '@/business/adminListQuery'

const pub=usePublications(),org=useOrganizationAdminStore()
const access = useAdminReviews()
const {field}=useAdminListQuery()
const category=field('category')
const requestId=field('request')
const tabs = [{ value: 'pending', label: '待审核' }, { value: 'reviewed', label: '已处理' }] as const
const tab = ref<(typeof tabs)[number]['value']>('pending')
const entries = computed(() => access.entries.filter(item => (!requestId.value||requestId.value===item.id)&&(!category.value || category.value === item.type)
  && (item.status === 'pending') === (tab.value === 'pending')))
const formatter = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Shanghai' })
const selected = ref<AdminReview>()
const dialogOpen = ref(false)
const decision = ref<'approved' | 'rejected'>('approved')
const note = ref('')
const error = ref('')

function start(request: AdminReview, result: 'approved' | 'rejected') {
  selected.value = request
  decision.value = result
  note.value = ''
  error.value = ''
  dialogOpen.value = true
}

function submit() {
  if (!selected.value) return
  error.value = access.decide(selected.value.id, decision.value, note.value)
  if (error.value) return
  requestId.value=''
  dialogOpen.value = false
  const failure=access.entries.find(r=>r.id===selected.value?.id)?.failure
  if(failure)return ElMessage.error('审批通过，发布失败。'+failure)
  ElMessage.success(decision.value === 'approved' ? '申请已通过。' : '申请已拒绝。')
}
</script>

<template>
  <section class="page-surface page-with-control-inset list-page" aria-label="审批中心">
    <PageHeader title="审批中心">
      <template v-if="org.isAdmin" #actions>
        <label class="approval-toggle">开发平台发布需审批 <ElSwitch v-model="pub.approval" aria-label="开发平台发布需审批"/></label>
      </template>
      <div class="page-toolbar page-tab-toolbar admin-list-toolbar">
        <el-button v-if="requestId" @click="requestId=''">查看全部审批</el-button>
        <FilterTabs v-model="tab" label="申请状态" :options="tabs" />
        <el-select v-model="category" class="admin-list-select" clearable aria-label="审批类型" placeholder="全部类型">
          <el-option v-for="kind in reviewTypes" :key="kind" :value="kind" :label="kind"/>
        </el-select>
        <span class="admin-list-count">{{ entries.length }} 条审批</span>
      </div>
    </PageHeader>

    <div v-if="entries.length" class="page-body request-list list-scroll">
      <article v-for="request in entries" :key="request.id" class="panel request-card">
        <div class="request-heading">
          <div>
            <h2>{{ request.title }}</h2>
            <p class="muted">{{ request.type }}{{request.accessApp?' · '+request.accessApp:''}} · {{ request.by }}{{request.department?' · '+request.department:''}} · {{ formatter.format(new Date(request.submittedAt)) }}</p>
          </div>
          <el-tag effect="plain" size="small" :type="request.status === 'approved' ? 'success' : request.status === 'pending' ? 'warning' : 'info'">{{ assetRequestStatus[request.status] }}</el-tag>
        </div>
        <dl class="request-details">
          <template v-if="request.source"><dt>来源空间</dt><dd>{{ request.source }}</dd></template>
          <template v-if="request.channel"><dt>发布渠道</dt><dd>{{ request.channel }}{{ request.takeDown?' · 下架':'' }}</dd></template>
          <template v-if="request.enterprise&&request.status==='approved'"><dt>发布结果</dt><dd>{{ request.failure?'发布失败 · '+request.failure:request.takeDown?'已下架':'已同步至应用管理' }}
            <RouterLink v-if="request.applicationId&&org.canVisitAdmin('admin-applications')" class="view-app" :to="{name:'admin-applications',query:{application:request.applicationId}}">查看应用</RouterLink></dd></template>
          <template v-if="request.failure&&!request.enterprise"><dt>发布失败</dt><dd>{{ request.failure }}</dd></template>
          <dt>{{ request.type === '使用申请' ? '申请用途' : '变更说明' }}</dt><dd>{{ request.detail }}</dd>
          <template v-if="request.dependencies?.length"><dt>关联依赖</dt><dd>{{ request.dependencies.join('　/　') }}</dd></template>
          <template v-if="request.reviewedAt">
            <dt>审核人</dt><dd>{{ request.reviewer ?? '已移除成员' }} · {{ formatter.format(new Date(request.reviewedAt)) }}</dd>
          </template>
          <template v-if="request.note"><dt>审核说明</dt><dd>{{ request.note }}</dd></template>
        </dl>
        <div v-if="request.status === 'pending'" class="request-actions">
          <span v-if="request.tool" class="muted">工具使用权统一在「资源管理 → 工具」分配。</span>
          <el-button :aria-label="`拒绝 ${request.title}`" @click="start(request, 'rejected')">拒绝</el-button>
          <el-button v-if="!request.tool" type="primary" :aria-label="`通过 ${request.title}`" @click="start(request, 'approved')">通过</el-button>
        </div>
      </article>
    </div>
    <el-empty v-else :description="tab === 'pending' ? '暂无待审核申请' : '暂无已处理申请'" :image-size="80" />

    <el-dialog v-model="dialogOpen" :title="decision === 'approved' ? '通过申请' : '拒绝申请'" width="min(460px, calc(100vw - 30px))" append-to-body>
      <p class="request-summary">{{ selected?.by }} · {{ selected?.title }}</p>
      <p v-if="selected?.accessApp && decision==='approved'" class="admin-note">通过后将授予该成员应用使用权限，工作台仍由成员自行安装。</p>
      <p v-if="decision==='approved' && selected?.type!=='使用申请'" class="admin-note">{{ selected?.enterprise?(selected.takeDown?'通过后，企业应用将停用，原有授权保留。':'通过并校验成功后同步至「应用管理」。首次发布默认隐藏，需单独分配使用权限。更新版本保留已有授权。'):selected?.linked?'通过后将在来源开发空间模拟生效，不改变应用平台使用授权。':'本次通过包含所列依赖。正式生效和使用授权需由管理员另行确认。' }}</p>
      <el-form label-position="top" @submit.prevent="submit">
        <el-form-item :label="decision === 'approved' ? '审核说明（可选）' : '未通过原因'" :required="decision === 'rejected'" :error="error">
          <el-input v-model="note" type="textarea" :aria-label="decision === 'approved' ? '审核说明' : '未通过原因'" :rows="4" maxlength="300" show-word-limit @input="error = ''" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogOpen = false">取消</el-button>
        <el-button :type="decision === 'approved' ? 'primary' : 'danger'" :disabled="decision === 'rejected' && !note.trim()" @click="submit">{{ decision === 'approved' ? '确认通过' : '确认拒绝' }}</el-button>
      </template>
    </el-dialog>
  </section>
</template>

<style scoped>
.request-list { display: grid; align-content:start; gap: 10px; }
.request-card { padding: 16px; min-width: 0; }
.request-heading { display: flex; align-items: start; justify-content: space-between; gap: 10px; }
.request-heading .el-tag { flex: none; }
.request-heading h2{margin:0 0 5px;font-size:16px;font-weight:650;color:var(--text)}
.view-app{color:var(--link);margin-left:12px}
.request-summary { margin: 0 0 4px; font-size: 15px; font-weight: 650; overflow-wrap: anywhere; }
.request-heading p { margin: 0; font-size: 12px; overflow-wrap: anywhere; }
.request-details { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 6px 12px; margin: 12px 0 0; font-size: 13px; }
.request-details dt { color: var(--muted); }
.request-details dd { margin: 0; overflow-wrap: anywhere; white-space: pre-wrap; }
.request-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; border-top: 1px solid var(--line); margin-top: 12px; padding-top: 10px; }
.request-actions .el-button { margin: 0; }
.request-summary { margin-bottom: 12px; }
</style>

<style scoped>
.approval-toggle { display:flex; gap:10px; align-items:center; font-size:13px; color:var(--text-secondary) }
</style>

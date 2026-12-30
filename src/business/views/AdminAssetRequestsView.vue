<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import FilterTabs from '@/business/components/FilterTabs.vue'
import PageHeader from '@/business/components/PageHeader.vue'
import { assetRequestStatus } from '@/business/assetAccess'
import { useAdminReviews, reviewTypes, type AdminReview } from '@/business/stores/adminReviews'
import { useAdminListQuery } from '@/business/adminListQuery'

const access = useAdminReviews()
const category = useAdminListQuery().field('category')
const tabs = [{ value: 'pending', label: '待审核' }, { value: 'reviewed', label: '已处理' }] as const
const tab = ref<(typeof tabs)[number]['value']>('pending')
const entries = computed(() => access.entries.filter(item => (!category.value || category.value === item.type)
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
  dialogOpen.value = false
  ElMessage.success(decision.value === 'approved' ? '申请已通过。' : '申请已拒绝。')
}
</script>

<template>
  <section class="page-surface page-with-control-inset list-page" aria-label="审批中心">
    <PageHeader title="审批中心">
      <div class="page-toolbar page-tab-toolbar admin-list-toolbar">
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
            <p class="muted">{{ request.type }} · {{ request.by }} · {{ formatter.format(new Date(request.submittedAt)) }}</p>
          </div>
          <el-tag effect="plain" size="small" :type="request.status === 'approved' ? 'success' : request.status === 'pending' ? 'warning' : 'info'">{{ assetRequestStatus[request.status] }}</el-tag>
        </div>
        <dl class="request-details">
          <dt>{{ request.type === '使用申请' ? '申请用途' : '变更说明' }}</dt><dd>{{ request.detail }}</dd>
          <template v-if="request.dependencies"><dt>关联依赖</dt><dd>{{ request.dependencies.join('　/　') }}</dd></template>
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
      <p v-if="decision==='approved' && selected?.type!=='使用申请'" class="admin-note">本次通过包含所列依赖。正式生效和使用授权需由管理员另行确认。</p>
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
.request-heading h2, .request-summary { margin: 0 0 4px; font-size: 15px; font-weight: 650; overflow-wrap: anywhere; }
.request-heading p { margin: 0; font-size: 12px; overflow-wrap: anywhere; }
.request-details { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 6px 12px; margin: 12px 0 0; font-size: 13px; }
.request-details dt { color: var(--muted); }
.request-details dd { margin: 0; overflow-wrap: anywhere; white-space: pre-wrap; }
.request-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; border-top: 1px solid var(--line); margin-top: 12px; padding-top: 10px; }
.request-actions .el-button { margin: 0; }
.request-summary { margin-bottom: 12px; }
</style>

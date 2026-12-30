<script setup lang="ts">
import { useListPaging } from '@/business/useListPaging'
import ListPagination from '@/business/components/ListPagination.vue'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Search } from 'lucide-vue-next'
import { extensionTabs, organizationExtensions } from '@/business/extensionCatalog'
import { activeCapabilityVersion } from '@/business/stores/organizationAdminData'
import FilterTabs from '@/business/components/FilterTabs.vue'
import { adminCardStatus } from '@/business/adminCatalogs'
import { useAdminListQuery } from '@/business/adminListQuery'
import AdminCapabilityMenu from '@/business/components/AdminCapabilityMenu.vue'
import AdminCapabilityCardActions from '@/business/components/AdminCapabilityCardActions.vue'
import AssistantCard from '@/business/components/AssistantCard.vue'
import PageHeader from '@/business/components/PageHeader.vue'
import ResourcePermissionDialog from '@/business/components/ResourcePermissionDialog.vue'
import { useOrganizationAdminStore } from '@/business/stores/organizationAdmin'
import { usePlatformStore } from '@/business/stores/platform'
import { useResourceManagementStore } from '@/business/stores/resourceManagement'

const title = '平台扩展'
const { field } = useAdminListQuery()
const query = field('q')
const authorization = field('authorization')
const legacyDetail = field('detail')
const router = useRouter()
const platform = usePlatformStore()
const organization = useOrganizationAdminStore()
const management = useResourceManagementStore()
const directoryPaths = computed(() => new Map(organization.accessibleDirectories.map(item => [item.extensionId, item.path])))
const requestedTab = field('tab')
const categories = computed(() => organization.managedExtensionCategories.filter(c=>c.value !== 'workbench'))
const tabs = computed(() => extensionTabs(categories.value))
const tab = computed({
  get: () => tabs.value.find(option => option.value === requestedTab.value)?.value ?? '',
  set: (value: string) => { requestedTab.value = value },
})
const items = computed(() => organizationExtensions(platform, categories.value))
const permissionId = ref('')
const permissionOpen = ref(false)
const filtered = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  return items.value.filter(item => !tab.value || item.category.value === tab.value)
    .map(item => ({ ...item, bundle: management.sourceBundleFor(item.id) }))
    .filter(item => [item.name, item.description, item.bundle?.name, item.bundle?.id].some(value => value?.toLowerCase().includes(keyword)))
})

function openPermissions(id: string) {
  if (!platform.canDistributeResource(id) || !items.value.some(item => item.id === id)) return
  permissionId.value = id
  permissionOpen.value = true
}

function updatePermissionOpen(open: boolean) {
  permissionOpen.value = open
  if (!open && authorization.value) authorization.value = ''
}

watch(legacyDetail, id => {
  if (!id) return
  const item = items.value.find(extension => extension.id === id)
  void router.replace({ query: { tab: item?.category.value ?? tab.value, q: item?.name || query.value || undefined } })
}, { immediate: true })
watch(() => platform.currentUser.id, () => { permissionOpen.value = false })
watch(authorization, id => {
  permissionOpen.value = false
  if (id) openPermissions(id)
}, { immediate: true })

const paging = useListPaging({
  directory: () => 'admin:' + title, total: () => filtered.value.length,
  filters: () => [query.value, tab.value], routePage: true,
})
const visible = computed(() => paging.slice(filtered.value).map(item => ({
  ...item, authorization: item.bundle ? management.bundleAuthorization(item.id, item.bundle) : undefined,
})))
</script>

<template>
  <section class="page-surface page-with-control-inset list-page" :aria-label="title">
    <PageHeader admin-tabs :title="title">
      <div class="page-toolbar page-tab-toolbar admin-list-toolbar">
        <FilterTabs v-model="tab" :options="tabs" label="平台扩展类型" />
        <el-input v-model="query" class="filter-field admin-list-search" :prefix-icon="Search" :aria-label="'搜索' + title" :placeholder="'搜索' + title" clearable />
        <span class="admin-list-count" role="status">{{ filtered.length }} 项{{ title }}</span>
      </div>
    </PageHeader>
    <div class="page-body list-column">
      <div v-if="filtered.length" :ref="paging.bind" class="admin-resource-grid list-scroll" :aria-label="title + '目录'">
        <AssistantCard v-for="item in visible" :key="item.id" compact :name="item.name" :description="item.description"
          :detail="item.category.kind === '能力扩展' ? directoryPaths.get(item.id) : undefined"
          :current-version="item.bundle ? undefined : activeCapabilityVersion(item)"
          :kind="item.category.kind" :status="adminCardStatus(item.status, item.authorization?.pendingMemberIds.length)"
          :bundle="item.bundle" :authorized-count="platform.bundleAuthorizedMemberIds(item.id).length"
          :unavailable-reason="platform.organizationResourceIssues(item.id).join('；') || undefined">
          <template #subtitle><small class="muted">{{ item.category.label }}</small></template>
          <template v-if="organization.isAdmin" #more>
            <AdminCapabilityMenu application :id="item.id" :name="item.name" :manage="() => openPermissions(item.id)" />
          </template>
          <template #actions>
            <AdminCapabilityCardActions :id="item.id" :name="item.name" :bundle="item.bundle"
              :pending-member-ids="item.authorization?.pendingMemberIds" @authorize="openPermissions(item.id)" />
          </template>
        </AssistantCard>
      </div>
      <el-empty v-else class="list-scroll" :description="'暂无符合条件的' + title" :image-size="80" />
      <ListPagination :paging="paging" />
    </div>
    <ResourcePermissionDialog :open="permissionOpen" :resource-id="permissionId" via="admin" allow-upgrade @update:open="updatePermissionOpen" />
  </section>
</template>

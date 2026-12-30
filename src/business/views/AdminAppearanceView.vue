<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { RotateCcw } from 'lucide-vue-next'
import PageHeader from '@/business/components/PageHeader.vue'
import FilterTabs from '@/business/components/FilterTabs.vue'
import AppearanceImageField from '@/business/components/AppearanceImageField.vue'
import AppearancePreview from '@/business/components/AppearancePreview.vue'
import { themeVars } from '@/business/themeColors'
import SettingsThemePicker from '@/business/components/SettingsThemePicker.vue'
import { defaultAppearance, platformNameLimit, sameAppearance, validAppearance, type OrganizationAppearance } from '@/business/organizationAppearance'
import { useOrganizationAdminStore } from '@/business/stores/organizationAdmin'

const organization = useOrganizationAdminStore()
const draft = ref<OrganizationAppearance>({ ...organization.appearance })
watch(() => organization.appearance.name, (name, previous) => {
  if (draft.value.name === previous) draft.value.name = name
})
watch(() => organization.appearance.logo, (logo, previous) => {
  if (draft.value.logo === previous) draft.value.logo = logo
})
watch(() => organization.appearance.squareLogo, (logo, previous) => {
  if (draft.value.squareLogo === previous) draft.value.squareLogo = logo
})
const compact = ref(false)
function previewLogo(folded: boolean) {
  compact.value = folded
  if (screen.value === 'login') screen.value = 'admin'
}
const screens = [
  { value: 'login', label: '登录页' },
  { value: 'portal', label: '应用平台' },
  { value: 'studio', label: '开发平台' },
  { value: 'admin', label: '管理后台' },
] as const
const screen = ref<typeof screens[number]['value']>('login')
const loadingLogo = ref(false)
const loadingSquare = ref(false)
const loadingBackground = ref(false)
const busy = computed(() => loadingLogo.value || loadingSquare.value || loadingBackground.value)
const previewStyle = computed(() => themeVars(draft.value.theme))
const invalidColor = ref(false)
const changed = computed(() => invalidColor.value || !sameAppearance(draft.value, organization.appearance))
const canSave = computed(() => changed.value && !busy.value && !invalidColor.value && validAppearance(draft.value))
const revision = ref(0)

function reset(values: Readonly<OrganizationAppearance>) {
  draft.value = { ...values }
  invalidColor.value = false
  revision.value++
}
async function save() {
  if (!canSave.value) return
  try {
    await ElMessageBox.confirm('平台名称和 Logo 将同步到当前浏览器的三个平台。其他外观设置仅在本轮演示中生效。', '保存外观设置？', {
      confirmButtonText: '确认保存', cancelButtonText: '取消',
    })
  } catch { return }
  if (!organization.applyAppearance(draft.value)) {
    ElMessage.warning('外观设置未保存，请检查管理权限、设置内容和浏览器存储空间')
    return
  }
  reset(organization.appearance)
  ElMessage.success({ message: '外观设置已保存。', grouping: true })
}
</script>

<template>
  <section v-if="organization.isAdmin" class="page-surface page-with-control-inset appearance" aria-label="外观设置">
    <PageHeader admin-tabs title="外观设置">
      <template #actions>
        <el-button v-if="changed" :disabled="busy" @click="reset(organization.appearance)">取消</el-button>
        <el-button type="primary" :disabled="!canSave" @click="save">保存设置</el-button>
      </template>
    </PageHeader>
    <div class="page-body">
      <div class="layout">
        <div class="editor">
          <div class="fields" :key="revision">
            <div class="name-field">
              <label for="platform-name">平台名称</label>
              <small>显示在浏览器标签页和「关于」中</small>
              <el-input id="platform-name" v-model="draft.name" :maxlength="platformNameLimit" show-word-limit
                placeholder="请输入平台名称" :aria-invalid="!draft.name.trim()" @blur="draft.name = draft.name.trim()" />
              <div v-if="!draft.name.trim()" role="alert">请输入平台名称</div>
            </div>
            <AppearanceImageField v-model="draft.logo" v-model:busy="loadingLogo" kind="logo" @update:model-value="previewLogo(false)" />
            <AppearanceImageField v-model="draft.squareLogo" v-model:busy="loadingSquare" kind="squareLogo" @update:model-value="previewLogo(true)" />
            <SettingsThemePicker v-model="draft.theme" v-model:invalid="invalidColor" :applied="organization.appearance.theme" />
            <AppearanceImageField v-model="draft.loginBackground" v-model:busy="loadingBackground" kind="loginBackground"
              @update:model-value="screen = 'login'" />
          </div>
          <el-button link :icon="RotateCcw" :disabled="busy || (!invalidColor && sameAppearance(draft, defaultAppearance))"
            @click="reset(defaultAppearance)">恢复全部默认设置</el-button>
        </div>
        <section class="preview-pane" aria-label="效果预览">
          <div class="preview-heading">
            <h2>效果预览</h2>
            <FilterTabs v-model="screen" label="预览页面" :options="screens" />
          </div>
          <label v-if="screen !== 'login'" class="compact-preview"><input v-model="compact" type="checkbox">预览收起的侧栏</label>
          <AppearancePreview :compact="compact" :style="previewStyle" :appearance="draft" :screen="screen" />
        </section>
      </div>
    </div>
  </section>
</template>

<style scoped>
.appearance { overflow: visible; }
.appearance :deep(.page-controls) { position: sticky; top: 0; z-index: 3; }
.layout {
  display: grid; align-items: start; grid-template-columns: minmax(310px, 36%) minmax(0, 1fr);
  gap: clamp(32px, 5cqi, 76px); max-width: 1330px; padding-bottom: 16px;
}
.editor { min-width: 0; container-type: inline-size; }
.fields { display: grid; gap: 25px; }
.name-field label, h2 { display: block; font-size: 15px; font-weight: 600; margin: 0; line-height: 22px; }
.name-field label { display: inline-block; margin: 0 10px 10px 0; }
.name-field small { color: var(--muted); font-size: 12px; }
.name-field :deep(.el-input__wrapper) { min-height: 38px; }
.name-field [role="alert"] { color: var(--palette-red); font-size: 13px; margin-top: 6px; }
.editor > .el-button { margin: 24px 0 0; padding: 0; font-size: 13px; }
.compact-preview { display: flex; align-items: center; gap: 6px; margin-bottom: 12px; font-size: 13px; cursor: pointer; }
.preview-pane { min-width: 0; position: sticky; top: 64px; }
.preview-heading { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin: -5px 0 15px; }
@container (max-width: 790px) {
  .layout { grid-template-columns: minmax(0, 1fr); gap: 28px; max-width: 600px; }
  .editor { max-width: 470px; }
  .preview-pane { position: static; }
  .fields { gap: 20px; }
}
@container (max-width: 510px) {
  .preview-heading { flex-wrap: wrap; }
  .preview-heading :deep(.page-segment) { padding-inline: 6px; font-size: 12px; }
}
</style>

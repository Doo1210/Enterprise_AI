import type { App } from 'vue'
import type { Pinia } from 'pinia'
import type { Router } from 'vue-router'
import type { Platform } from '../navigation'
import {
  ElAlert,ElButton,ElCheckbox,ElDialog,ElDropdown,ElDropdownItem,ElDropdownMenu,ElEmpty,ElForm,
  ElFormItem,ElIcon,ElInput,ElOption,ElPopover,ElProgress,ElSelect,ElTag,ElTooltip,ElOptionGroup,ElSwitch,ElRadioButton,ElRadioGroup,ElDescriptions,ElDescriptionsItem,ElTree,
} from 'element-plus'
import { installConversationIndex } from '@/portal/conversationIndex'
import { installRoutes } from './router'

import './styles.css'
import './adminExtensions.css'

export function install(app:App,router:Router,pinia:Pinia,platform:Platform){
  const components = {ElAlert,ElButton,ElCheckbox,ElDialog,ElDropdown,ElDropdownItem,ElDropdownMenu,
    ElEmpty,ElForm,ElFormItem,ElIcon,ElInput,ElOption,ElPopover,ElProgress,ElSelect,ElTag,ElTooltip,ElOptionGroup,ElSwitch,ElRadioButton,ElRadioGroup,ElDescriptions,ElDescriptionsItem,ElTree}
  for(const [name,component] of Object.entries(components))app.component(name,component)
  installRoutes(router,pinia,platform)
  if (platform === 'portal') installConversationIndex(pinia)
}

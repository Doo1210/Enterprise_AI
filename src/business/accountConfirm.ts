import { ElMessageBox, type ElMessageBoxOptions } from 'element-plus'
import { useOrganizationAdminStore } from './stores/organizationAdmin'
import { themeVars } from './themeColors'
import './styles.css'

// 确认框挂载在 body 下，原生页面和业务页面都要带上相同的主题。
export function accountConfirm(message: string, title: string, options: ElMessageBoxOptions) {
  return ElMessageBox.confirm(message, title, {
    customClass: 'business-root account-dialog',
    customStyle: themeVars(useOrganizationAdminStore().appearance.theme),
    cancelButtonText: '取消',
    ...options,
  }).then(() => true, () => false)
}

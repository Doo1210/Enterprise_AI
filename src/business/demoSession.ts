import { nextTick, ref, watchEffect } from 'vue'
import { platformUrl } from '@/navigation'
import { installResourceSession } from './resourceSession'
import { defineStore } from 'pinia'
import { usePlatformStore, type User } from './stores/platform'
import type { OrganizationRole, RoleAssignment } from './stores/organizationRoles'

const key = 'enterpriseai.demo.accounts.v1'

interface DemoSession {
  currentUserId: string
  signedOut: boolean
  members: User[]
  roles: OrganizationRole[]
  assignments: RoleAssignment[]
}

function read() {
  try { return sessionStorage.getItem(key) } catch { return null }
}

// 三端是独立页面。在同一标签页内沿用演示身份、角色配置和资源授权。
export const useDemoSession = defineStore('demo-session', () => {
  const store = usePlatformStore()
  const signedOut = ref(false)
  let saved = read()
  if (saved) {
    try {
      const session: DemoSession = JSON.parse(saved)
      const presets = new Map(store.users.map(user => [user.id, user]))
      if (!session.members.some(user => user.id === session.currentUserId && user.status !== 'disabled')
        || !Array.isArray(session.roles) || !Array.isArray(session.assignments)) throw new Error('无效的演示账号')
      store.users = session.members.map(user => ({ ...presets.get(user.id), ...user }))
      store.organizationRoles = session.roles
      store.organizationRoleAssignments = session.assignments
      store.setCurrentUser(session.currentUserId)
      signedOut.value = session.signedOut
    } catch { signedOut.value = true }
  }

  installResourceSession(store)
  watchEffect(() => {
    const session: DemoSession = {
      currentUserId: store.currentUser.id, signedOut: signedOut.value,
      members: store.users.map(({ id, name, initials, loginName, department, departmentId, title, role, status, roleAssignedAt,
        extensionEntrySettings, removedSkillIds, removedKnowledgeIds, removedMcpIds }) =>
        ({ id, name, initials, loginName, department, departmentId, title, role, status, roleAssignedAt,
        extensionEntrySettings, removedSkillIds, removedKnowledgeIds, removedMcpIds })),
      roles: store.organizationRoles, assignments: store.organizationRoleAssignments,
    }
    saved = JSON.stringify(session)
    try { sessionStorage.setItem(key, saved) } catch { /* 禁用存储时仅在本页切换账号。 */ }
  })
  // 浏览器回退可能直接恢复旧页面，此时要重新校验另一个平台上切换的身份。
  window.addEventListener('pageshow', event => {
    if (event.persisted && read() !== saved) location.reload()
  })
  async function redirectToPortal() {
    // 跨平台跳转前，先将本次登录或切换的账号写入同一标签页的会话。
    signedOut.value = false
    await nextTick()
    if (read() !== saved) return false
    location.replace(platformUrl('portal'))
    return true
  }

  return { signedOut, redirectToPortal }
})

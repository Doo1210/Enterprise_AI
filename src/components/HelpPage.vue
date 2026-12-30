<script setup lang="ts">
import { BookOpen } from 'lucide-vue-next'
import { useShell } from '@/store'
import { platformName } from '@/business/platformName'

const shell = useShell()
</script>

<template>
  <main class="help-page">
    <header><BookOpen :size="20" aria-hidden="true" />{{ platformName }}</header>
    <article>
      <h1>帮助文档</h1>
      <h2>{{ shell.title }}入门</h2>
      <p v-if="!shell.allowed">当前账号尚未获得{{ shell.title }}权限。请联系管理员，或在左下角用户菜单中选择其他可用平台。</p>
      <p v-else-if="shell.platform === 'portal'">在「应用探索」中查找智能体和工作台。点击左侧智能体名称开启会话，或进入「工作空间」查看和管理文件。</p>
      <p v-else-if="shell.platform === 'studio'">先在侧栏顶部选择开发空间，再进入「智能开发」描述需求。切换空间前，请确认当前编辑的内容已保存。</p>
      <p v-else>侧栏仅显示当前账号有权使用的菜单。管理成员时，在「组织架构 → 用户管理」中分配角色，在「角色与权限」中配置可访问的功能。</p>
      <h2>切换平台与导航</h2>
      <p>点击左下角头像，选择「前往」开头的菜单项即可切换平台。只显示有权访问的其他平台。点击左上角 Logo 返回当前平台首页。</p>
      <h2>个人设置</h2>
      <p>点击头像后选择「设置」，可调整会话偏好、交互偏好和 Agent 运行选项，也可以修改密码或查看平台信息。</p>
    </article>
  </main>
</template>

<style scoped>
.help-page { max-width: 780px; margin: auto; padding: 0 clamp(20px, 5vw, 48px) 64px; color: var(--rail-ink); }
header { display: flex; align-items: center; gap: 10px; padding: 22px 0; border-bottom: 1px solid var(--rail-line); font-size: 16px; font-weight: 600; overflow-wrap: anywhere; }
header svg { color: var(--rail-accent); }
h1 { margin-top: 36px; font-size: 28px; }
h2 { margin: 30px 0 8px; font-size: 18px; }
p { font-size: 15px; line-height: 1.9; color: var(--rail-text); }
</style>

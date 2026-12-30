import { Brain, Cable, IdCard, SlidersHorizontal, Smile } from 'lucide-vue-next'
import { kinds } from './objects'

export const categories = ['skills','flows','knowledge','tools','mcp','connectors'] as const
export const agentSections = [
  { label:'基本信息', icon:IdCard },
  { label:'人格', icon:Smile },
  ...categories.map(k => k === 'mcp'
    ? { label:'MCP', icon:Cable }
    : { label:k === 'knowledge' ? '知识' : kinds[k].title, icon:kinds[k].icon }),
  { label:'记忆', icon:Brain },
  { label:'高级设置', icon:SlidersHorizontal },
]

// 兼容早期智能开发面板保存的 Lucide 图标名。
const previous: Record<string,string> = {
  Bot:'bot', Telescope:'advisor', Sparkles:'spark-bot', Boxes:'clipboard-list',
  Headphones:'support-bot', PenTool:'file-text',
}
export const agentIcon = (id:string) => previous[id] ?? id

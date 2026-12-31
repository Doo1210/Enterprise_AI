import { ElMessageBox } from 'element-plus'
import { kinds, type Kind, type Resource } from './objects'
import { useBuilder } from './store'

export async function promptObjectName(kind:Kind,item?:Resource) {
  const b=useBuilder()
  const title=kinds[kind].title
  const result=await ElMessageBox.prompt(title+'名称',item?'重命名':'新建'+title,{
    inputValue:item?.config.name||'',inputPlaceholder:'输入'+title+'名称',
    confirmButtonText:item?'保存':'确定',cancelButtonText:'取消',
    inputValidator:value=>!value?.trim()?'请输入名称':value.trim().length>40?'名称不能超过 40 个字符':
      b.w.objects.some(other=>other!==item&&other.kind===kind&&other.config.name===value.trim())?'名称已存在':true,
  }).catch(()=>undefined)
  return result?.value.trim()
}

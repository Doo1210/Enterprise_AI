import type { Meter } from './store'

export function dateLabel(at:number, time=false) {
  const d=new Date(at)
  const pad=(n:number)=>String(n).padStart(2,'0')
  return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+(time?' '+pad(d.getHours())+':'+pad(d.getMinutes()):'')
}

export function daysInPeriod(length:number,now=Date.now()){
  return Array.from({length},(_,i)=>{
    const date=new Date(now)
    date.setDate(date.getDate()-length+1+i)
    return dateLabel(date.getTime())
  })
}
export type Metric='calls'|'tokens'|'tests'
export type Dimension='label'|'model'|'date'
const empty=()=>({calls:0,tokens:0,tests:0})
export function aggregate(rows:Meter[],days:string[],dimension:Dimension,metric:Metric){
  const byDay=new Map(days.map(day=>[day,empty()]))
  const groups=new Map<string,ReturnType<typeof empty>>()
  const totals=empty()
  for(const row of rows){
    const date=dateLabel(row.at)
    const day=byDay.get(date)
    if(!day)continue
    const key=dimension==='date'?date:row[dimension]
    const group=groups.get(key)??empty()
    groups.set(key,group)
    for(const bucket of [day,group,totals]){
      bucket.calls+=row.calls
      bucket.tokens+=row.tokens
      bucket.tests+=row.tests
    }
  }
  const daily=Array.from(byDay,([date,values])=>({date,...values}))
  const detail=Array.from(groups,([name,values])=>({name,...values}))
  detail.sort((a,b)=>dimension==='date'?b.name.localeCompare(a.name):b[metric]-a[metric])
  return {daily,totals,detail}
}

export function csv(rows:(string|number)[][]){
  return '\uFEFF'+rows.map(row=>row.map(value=>{
    const safe=typeof value==='string'&&/^\s*[=+@-]/.test(value)?"'"+value:String(value)
    return '"'+safe.replaceAll('"','""')+'"'
  }).join(',')).join('\r\n')
}
export function exportRows(title:string,rows:(string|number)[][]){
  const url=URL.createObjectURL(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}))
  const link=document.createElement('a')
  link.href=url
  link.download=title+'-'+dateLabel(Date.now())+'.csv'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}

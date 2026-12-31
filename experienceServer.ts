import type { Plugin } from 'vite'

// Local prototype only. Visitors get the rendered demo, never a development workspace.
export function experienceServer():Plugin {
  const links=new Map<string,{owner:string;data:string}>()
  return {
    name:'public-experience',
    configureServer(server){
      server.middlewares.use('/__experience', async (req,res)=>{
        const id=req.url?.slice(1)||''
        const end=(status:number,body='')=>{
          res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
          res.end(body)
        }
        if(!/^[a-f0-9-]{36}$/.test(id))return end(404)
        const previous=links.get(id)
        if(req.method==='GET')return previous?.data?end(200,previous.data):end(404)
        const owner=req.headers['x-experience-owner']
        if(req.method!=='PUT'||req.headers['sec-fetch-site']!=='same-origin'||typeof owner!=='string'||!owner||
          (previous&&previous.owner!==owner))return end(403)
        try {
          let data=''
          req.setEncoding('utf8')
          for await(const chunk of req){
            data+=chunk
            if(data.length>256000)return end(413)
          }
          if(data)JSON.parse(data)
          if(!previous&&links.size>=500)return end(507)
          links.set(id,{owner,data})
          end(204)
        }catch{end(400)}
      })
    },
  }
}

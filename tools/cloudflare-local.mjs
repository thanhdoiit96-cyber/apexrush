import {Miniflare,convertV4MiniflareOptions} from 'miniflare'
import {readFile} from 'node:fs/promises'

export async function localBackend(origin){
 const config=JSON.parse(await readFile('wrangler.jsonc','utf8'))
 const worker=new Miniflare(convertV4MiniflareOptions({
  modules:[config.main,'cloudflare/room.js','cloudflare/password.js'].map(path=>({type:'ESModule',path})),compatibilityDate:config.compatibility_date,
  compatibilityFlags:config.compatibility_flags,bindings:{ALLOWED_ORIGINS:origin},
  d1Databases:['DB'],durableObjects:{ROOMS:{className:'RaceRoom',useSQLite:true}},
  ratelimits:{LIMITER:{namespace_id:'2601',simple:{limit:12,period:60}}}
 }))
 try{
  const db=await worker.getD1Database('DB')
  const sql=await readFile('cloudflare/migrations/0001_apex.sql','utf8')
  await db.exec(sql.replace(/\s+/g,' ').replaceAll('; ',';\n').trim())
  return {db,url:(await worker.ready).origin,close:()=>worker.dispose()}
 }catch(e){await worker.dispose();throw e}
}

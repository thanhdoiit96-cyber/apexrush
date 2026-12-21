import {readFileSync,readdirSync,statSync,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {basename,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {courseCount,garageKeys} from '../src/career.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const read=file=>readFileSync(join(root,file))
const hash=data=>createHash('sha256').update(data).digest('hex')
const args=process.argv.slice(2)
const withEvidence=!args.includes('--without-evidence')
const zip=args.find(arg=>arg!=='--without-evidence')||'ApexRush-2.1-Windows.zip'
assert.match(zip,/^ApexRush-[\w.-]+\.zip$/)
const out=join(root,zip)
assert.ok(!existsSync(out),'Use a new ZIP name to retain the existing release')
const files=['Play Apex Rush.cmd','Open Blender MCP.cmd','index.html','package.json','package-lock.json','THREE-LICENSE.txt','README.md','PROGRESS.md','.gitignore']
function include(dir){
 for(const item of readdirSync(join(root,dir),{withFileTypes:true})){
  const name=dir+'/'+item.name
  if(name==='tools/audio-sources')continue
  if(item.isDirectory()&&item.name!=='__pycache__')include(name)
  else if(item.isFile()&&!/\.(blend1|log|pyc)$/.test(item.name))files.push(name)
 }
}
files.push('vite.config.js','wrangler.jsonc','vercel.json','DEPLOY.md','MODERN-CARS.md')
for(const dir of ['src','public','dist','tools','test','cloudflare'])include(dir)
if(withEvidence){
 for(const dir of ['evidence/fleet','evidence/detail']){
  assert.ok(existsSync(join(root,dir)),'Missing '+dir+'. Regenerate the reports or use --without-evidence.')
  include(dir)
 }
 for(const file of readdirSync(join(root,'evidence'))){
  if(/\.json$/.test(file)||/^(garage|engine|tune|tracks|ramps|live|real-finish|grid|charge|tunnel|contact|stunt|quality-0|quality-2|close-camera|nitro|vfx-[\w-]+|career-[\w-]+)\.jpg$/.test(file))files.push('evidence/'+file)
 }
}
const fleet=JSON.parse(read('src/fleet.json'))
execFileSync(process.execPath,['tools/fleet/audit.mjs','--dist'],{cwd:root,windowsHide:true})
for(const file of ['gate.glb','light.glb','streetlight.glb','road-marker.glb','verge.glb','vesper.glb','launch.jpg','share.jpg'])assert.equal(hash(read('dist/'+file)),hash(read('public/'+file)),file)
for(let i=0;i<courseCount;i++)assert.equal(hash(read('dist/circuits/'+i+'.jpg')),hash(read('public/circuits/'+i+'.jpg')))
const mtime=file=>statSync(join(root,file)).mtimeMs
const built=mtime('dist/index.html')
for(const file of files.filter(f=>f.startsWith('src/')||f==='index.html'))assert.ok(mtime(file)<=built,'Rebuild after changing '+file)
if(withEvidence){
 for(const report of ['profile','gl-profile','features','options','audio-v21','lap','career','fleet/review','fleet/review-gl','fleet/windows']){
  const result=JSON.parse(read('evidence/'+report+'.json'))
  assert.deepEqual(result.errors,[])
  if(report.startsWith('fleet/'))assert.deepEqual(result.report.map(r=>r.model??r.name),fleet.map(s=>s.name))
  if(report.endsWith('profile'))assert.equal(result.metrics.length,courseCount)
 }
 const detail=JSON.parse(read('evidence/detail/after/render.json'))
 assert.deepEqual(detail.errors,[])
 assert.equal(detail.rows.length,garageKeys.length)
 for(const file of ['compare.html','launch.jpg','mobile.jpg','race-load.jpg','garage-front.jpg','garage-rear.jpg'])assert.ok(read('evidence/detail/'+file).length)
 for(const i of detail.rows.keys())for(const phase of ['before','after'])for(const side of ['front','rear']){
  assert.ok(read('evidence/detail/'+phase+'/'+i+'-'+side+'.jpg').length)
 }
}
const tar=(...args)=>execFileSync('tar.exe',args,{cwd:dirname(root),windowsHide:true,maxBuffer:64*1024*1024})
const entries=files.map(file=>basename(root)+'/'+file)
tar('-acf',out,...entries)
const names=tar('-tf',out).toString().trim().split(/\r?\n/)
assert.deepEqual(names.toSorted(),entries.toSorted())
for(let i=0;i<files.length;i++)assert.equal(hash(tar('-xOf',out,entries[i])),hash(read(files[i])),entries[i])
console.log({out,verified:files.length,bytes:statSync(out).size,sha256:hash(read(zip))})

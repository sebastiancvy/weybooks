import site from './public/_worker.js'
import {inflateRawSync} from 'node:zlib'
import {createHash,timingSafeEqual} from 'node:crypto'
import {panel,login} from './panel.mjs'

const sha=s=>createHash('sha256').update(s).digest('hex')
const schema=[
 'CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,day TEXT,h INTEGER,k TEXT,country TEXT,device TEXT,lang TEXT,n INTEGER,pg INTEGER,detail TEXT)',
 'CREATE TABLE IF NOT EXISTS books(day TEXT,title TEXT,author TEXT,isbn TEXT,n INTEGER,total REAL,rated INTEGER,found INTEGER,miss INTEGER,PRIMARY KEY(day,title,author,isbn)) WITHOUT ROWID'
]
let initialized
async function init(db){
 if(!db)throw Error('D1')
 if(!initialized)initialized=db.batch(schema.map(q=>db.prepare(q))).catch(e=>{initialized=null;throw e})
 await initialized
}
const safe=(v,n)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,n):''
const int=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max?v:0
const blank=['','','']
function context(req,lang){
 return [req.cf?.country||'',/android|iphone|ipad|mobile/i.test(req.headers.get('user-agent')||'')?'Móvil':'Escritorio',lang==='en'?'EN':'ES']
}
async function record(env,k,meta,body={},id=crypto.randomUUID(),past=false){
 const db=env.STATS_DB
 await init(db)
 const now=new Date(),day=past?'':now.toISOString().slice(0,10)
 let n=0,pg=0,detail=[],rows=[]
 if(k==='generate'||k==='archive'||k==='covers'){
  if(!Array.isArray(body.books)||!body.books.length)return
  for(const item of body.books){
   if(!Array.isArray(item))continue
   const [title,author,isbn,pages,rating,status]=item
   const t=safe(title,180)
   if(!t)continue
   const score=Number.isFinite(rating)&&rating>0&&rating<=5?rating:0
   const hit=k==='covers'&&status===1?1:0,miss=k==='covers'&&status===0?1:0
   if(k==='covers'&&!hit&&!miss)continue
   n++;pg+=int(pages,9999999)
   rows.push([t,safe(author,108),/^(?:\d{9}[\dX]|\d{13})$/.test(isbn)?isbn:'',k==='covers'?0:1,score,score?1:0,hit,miss])
  }
  if(!n)return
  if(past)detail=body.detail||[]
  else if(k==='generate'&&/^[a-f0-9-]{36}$/.test(body.visit))detail=[sha(body.visit).slice(0,24)]
 }else if(k==='export'){
  if(!Array.isArray(body.cards))return
  const used=new Set()
  const cards=body.cards.filter(a=>Array.isArray(a)&&Number.isInteger(a[0])&&a[0]>=0&&a[0]<10&&!used.has(a[0])&&used.add(a[0])).map(([i,p])=>[i,int(p,5)])
  if(!cards.length)return
  detail=[!!body.video,!!body.story,cards,!!body.zip]
  n=cards.length
 }
 // Anonymous daily rollups. No book list is stored on an event.
 const commands=[]
 if(rows.length)commands.push(db.prepare(`INSERT INTO books
 SELECT ?, value->>0,value->>1,value->>2,value->>3,value->>4,value->>5,value->>6,value->>7
 FROM json_each(?) WHERE NOT EXISTS(SELECT 1 FROM events WHERE id=?)
 ON CONFLICT(day,title,author,isbn) DO UPDATE SET
 n=n+excluded.n,total=total+excluded.total,rated=rated+excluded.rated,found=found+excluded.found,miss=miss+excluded.miss`).bind(day,JSON.stringify(rows),id))
 commands.push(db.prepare('INSERT OR IGNORE INTO events VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id,day,past?-1:now.getUTCHours(),k,...meta,n,pg,JSON.stringify(detail)))
 const results=await db.batch(commands)
 return results.at(-1).meta.changes
}
async function sync(env,cursor){
 const kv=env.WEYBOOKS_KV,db=env.STATS_DB
 await init(db)
 const page=await kv.list({prefix:'recap:',limit:8,...(cursor?{cursor}:{})})
 let added=0,failed=0
 for(const {name} of page.keys){
  const id=sha(name)
  if(await db.prepare('SELECT 1 FROM events WHERE id=?').bind(id).first())continue
  try{
   const value=await kv.get(name)
   const fragment=value?.startsWith('{')?JSON.parse(value).fragment:value
   if(!/^#w1\.[a-f0-9]{16}\.[\w-]+$/.test(fragment))throw Error()
   const decoded=inflateRawSync(Buffer.from(fragment.split('.')[2],'base64url'),{maxOutputLength:524288})
   const [,,,story,colors,,,rows]=JSON.parse(decoded.toString())
   if(!Array.isArray(rows)||!Array.isArray(colors)||colors.length!==10)throw Error()
   const books=rows.map(([t,a,p,r,,isbn])=>[t,a,isbn,p,r])
   const ok=await record(env,'archive',blank,{books,detail:[!!story,colors.map(x=>int(x,5))]},id,true)
   if(ok)added++
   else if(ok===undefined)failed++
  }catch{failed++}
 }
 return {added,failed,cursor:page.list_complete?'':page.cursor,scanned:page.keys.length}
}
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'same-origin','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}
const json=(data,status=200)=>Response.json(data,{status,headers})
const html=(s,status=200)=>new Response(s,{status,headers:{...headers,'Content-Type':'text/html; charset=utf-8'}})
const redirect=token=>new Response(null,{status:303,headers:{...headers,Location:'/stats','Set-Cookie':'__Host-wbadmin='+token+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age='+(token?28800:0)}})
async function admin(req,env,url){
 const path=url.pathname,post=req.method==='POST'
 if(post&&req.headers.get('origin')!==url.origin)return json({},403)
 if(!post&&req.method!=='GET')return json({},405)
 if(post&&path==='/stats/logout')return redirect('')
 const signingIn=post&&path==='/stats/login'
 if(signingIn&&Number(req.headers.get('content-length'))>250)return json({},400)
 const token=signingIn?new URLSearchParams(await req.text()).get('token')?.trim():
 req.headers.get('authorization')?.replace(/^Bearer /,'')||req.headers.get('cookie')?.match(/(?:^|; )__Host-wbadmin=([a-f0-9]{64})(?:;|$)/)?.[1]
 const verifier=env.STATS_TOKEN_SHA256||(url.hostname==='weybooks.sebastiancv1.workers.dev'?'a0c9a819fb3decda00230fcf45941689dacab48ac030b3eff68e27f88075b19c':'')
 if(!/^[a-f0-9]{64}$/.test(verifier)||!/^[a-f0-9]{64}$/.test(token)||!timingSafeEqual(Buffer.from(sha(token)),Buffer.from(verifier))){
  return path==='/stats'||signingIn?html(login(signingIn),signingIn?401:200):json({},401)
 }
 if(signingIn)return redirect(token)
 if(path==='/stats'&&!post)return html(panel)
 if(path==='/stats/sync'&&post)return json(await sync(env,url.searchParams.get('cursor')))
 if(!post&&path==='/stats/data'){
  const db=env.STATS_DB
  await init(db)
  const events=await db.prepare('SELECT day,h,k,country,device,lang,n,pg,detail,count(*) AS qty FROM events GROUP BY day,h,k,country,device,lang,n,pg,detail').all()
  const books=await db.prepare('SELECT * FROM books').all()
  return json({events:events.results,books:books.results})
 }
 return json({},404)
}
export default {
 async fetch(req,env,ctx){
  const url=new URL(req.url),path=url.pathname
  if(path==='/stats'||path.startsWith('/stats/'))return admin(req,env,url).catch(()=>json({error:'No se pudo consultar D1 o KV'},503))
  if(path==='/api/activity'){
   if(req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json')return new Response(null,{status:403})
   const size=Number(req.headers.get('content-length'))
   if(!size||size>524288)return new Response(null,{status:413})
   try{
    const b=await req.json()
    if(!['generate','import','csv','export','covers'].includes(b.kind))return new Response(null,{status:400})
    await record(env,b.kind,context(req,b.lang),b)
    return new Response(null,{status:204})
   }catch{return new Response(null,{status:503})}
  }
  const res=await site.fetch(req,env,ctx)
  if(path==='/api/recaps'&&res.status===201){
   const meta=context(req,req.headers.get('x-weybooks-lang'))
   ctx.waitUntil(res.clone().json().then(({code})=>record(env,'share',meta,{},sha('recap:'+code))).catch(()=>{}))
  }
  return res
 }
}

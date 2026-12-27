// Las redes sociales necesitan URLs absolutas en el HTML inicial.
export function socialMeta(html,origin,en=false){
 if(en)html=html.replace('<html lang="es">','<html lang="en">')
  .replaceAll('Weybooks · Tu año en libros','Weybooks · Your year in books')
  .replaceAll('/weybooks-og.jpg','/weybooks-og-en.jpg')
  .replace('property="og:url" content="/"','property="og:url" content="/?lang=en"')
  .replace(/(<meta (?:property="og:description"|name="(?:twitter:)?description") content=")[^"]+/g,'$1Create and share your reading recap with book covers, stats and your favorite reads.')
  .replaceAll('Weybooks. Tu año en libros y una selección de tarjetas con portadas reales.','Weybooks. Your year in books with reading cards and real covers.')
 return html.replace(/(<meta (?:property="og:(?:url|image)"|name="twitter:image") content=")\//g,(_,prefix)=>prefix+origin+'/')
}
const validRecap=value=>typeof value==='string'&&/^#w1\.[a-f0-9]{16}\.[\w-]+$/.test(value)
function decodePreview(jpeg){
 const binary=atob(jpeg)
 const bytes=new Uint8Array(binary.length)
 for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i)
 return bytes
}
function validJPEG(s,maxWidth,maxHeight,exact=false){
 if(typeof s!=='string'||!s.startsWith('/9j/')||!/^[A-Za-z0-9+/]+=*$/.test(s)||s.length%4)return false
 // Canvas JPEGs have a short header. Check frame dimensions before accepting.
 const bytes=atob(s.slice(0,2048))
 const word=i=>bytes.charCodeAt(i)*256+bytes.charCodeAt(i+1)
 for(let i=2;i+9<bytes.length&&bytes.charCodeAt(i)===255;){
  const marker=bytes.charCodeAt(i+1)
  if(marker===192||marker===194){
   const h=word(i+5),w=word(i+7)
   return exact?w===maxWidth&&h===maxHeight:w>0&&w<=maxWidth&&h>0&&h<=maxHeight
  }
  i+=2+word(i+2)
 }
 return false
}
function validSnapshot(v){
 return validRecap(v?.fragment)&&typeof v.name==='string'&&v.name.length<=36&&v.name.trim()&&
  Number.isInteger(v.year)&&v.year>=0&&v.year<=9999&&typeof v.story==='boolean'&&
  validJPEG(v.preview,1080,v.story?1920:1350,true)&&Array.isArray(v.covers)&&v.covers.length<=32768&&
  v.covers.every(jpg=>jpg===''||validJPEG(jpg,192,384))
}
function recapMeta(html,record,url,en){
 const name=record.name.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const title=record.year?(en?name+'’s year in books':'El año de '+name+' en libros'):(en?name+'’s reading recap':'Las lecturas de '+name)
 const image=url.origin+url.pathname+'.jpg'
 const description=(en?'Reading recap':'Resumen de lecturas')+' · '+(record.year|| (en?'All years':'Todos los años'))+' · Weybooks'
 return html.replace(/<title>.*?<\/title>/,()=>'<title>'+title+'</title>')
  .replace(/(<meta (?:property="og:|name="twitter:)(title|description|image|image:width|image:height|image:alt)" content=")[^"]*/g,(_,prefix,key)=>prefix+({
   title,description,image,'image:width':1080,'image:height':record.story?1920:1350,'image:alt':title
  })[key])
  .replace('<script src="papaparse.min.js">',()=>'<script type="application/json" id="recap-covers">'+JSON.stringify(record.covers).replaceAll('<','\\u003c')+'</script><script src="papaparse.min.js">')
}
async function recap(request,env,url){
 const kv=env.WEYBOOKS_KV
 const headers={'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'}
 const error=(status,message='')=>new Response(message,{status,headers})
 if(url.pathname==='/api/recaps'){
  if(request.method!=='POST')return error(405)
  if(request.headers.get('origin')!==url.origin||request.headers.get('content-type')!=='application/json')return error(403)
  if(!kv)return error(503)
  const size=Number(request.headers.get('content-length'))
  if(!size||size>3000000)return error(413)
  const raw=await request.text()
  let value
  try{value=JSON.parse(raw)}catch{return error(400)}
  if(!validRecap(value)&&!validSnapshot(value))return error(400)
  const code=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(9)))).replaceAll('+','-').replaceAll('/','_')
  await kv.put('recap:'+code,typeof value==='string'?value:raw.trim())
  return Response.json({code},{status:201,headers})
 }
 if(!['GET','HEAD'].includes(request.method))return error(405)
 const photo=url.pathname.endsWith('.jpg')
 const code=url.pathname.slice(3,photo?-4:undefined)
 const en=url.searchParams.get('lang')==='en'
 const stored=/^[\w-]{12}$/.test(code)?await kv?.get('recap:'+code):null
 const record=stored?.startsWith('{')?JSON.parse(stored):null
 const value=record?.fragment||stored
 if(photo){
  if(!record?.preview)return error(404)
  return new Response(request.method==='HEAD'?null:decodePreview(record.preview),{headers:{'Content-Type':'image/jpeg','Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'}})
 }
 if(!validRecap(value))return error(404,en?'Recap not found. If it was just shared, try again in a minute.':'Resumen no encontrado. Si acaban de compartirlo, prueba de nuevo en un minuto.')
 const source=await env.ASSETS.fetch(new Request(url.origin+'/',{headers:{Accept:'text/html'}}))
 if(!source.ok)return error(503)
 let html=socialMeta(await source.text(),url.origin,en)
  .replace('<meta charset="utf-8">','<meta charset="utf-8"><base href="/">')
  .replace('<script src="papaparse.min.js">','<meta name="weybooks-recap" content="'+value+'"><script src="papaparse.min.js">')
  .replace(/property="og:url" content="[^"]+"/,'property="og:url" content="'+url.origin+url.pathname+(en?'?lang=en':'')+'"')
 if(record)html=recapMeta(html,record,url,en)
 return new Response(request.method==='HEAD'?null:html,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}})
}
// R2 stays private. Only the exact ISBN.jpg object can be read.
async function storedCover(request,url,bucket){
 const fail=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}})
 if(request.method!=='GET')return fail(405)
 const match=/^\/api\/cover\/r2\/(\d{9}[\dX]|\d{13})\.jpg$/.exec(url.pathname)
 if(!match||url.search)return fail(400)
 if(!bucket)return fail(501)
 try{
  const object=await bucket.get(match[1]+'.jpg')
  if(!object)return fail(404)
  if(object.size>8*1024*1024){
   await object.body.cancel()
   return fail(413)
  }
  const bytes=new Uint8Array(await object.arrayBuffer())
  if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)return fail(415)
  return new Response(bytes,{headers:{
   'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff',
   'Cache-Control':'public, max-age=300, s-maxage=3600',
   'Content-Disposition':'inline','ETag':object.httpEtag
  }})
 }catch{return fail(503)}
}
export default {
 async fetch(request,env,ctx){
  const url=new URL(request.url)
  if(url.pathname==='/api/recaps'||url.pathname.startsWith('/r/'))return recap(request,env,url).catch(()=>new Response('Weybooks · Inténtalo más tarde / Try again later',{status:503,headers:{'Cache-Control':'no-store'}}))
  if(url.pathname==='/'||url.pathname==='/index.html'){
   const response=await env.ASSETS.fetch(request)
   if(response.status!==200||request.method!=='GET')return response
   const headers=new Headers(response.headers)
   for(const key of ['content-length','content-encoding','etag'])headers.delete(key)
   return new Response(socialMeta(await response.text(),url.origin,url.searchParams.get('lang')==='en'),{headers})
  }
  if(!url.pathname.startsWith('/api/cover/'))return env.ASSETS.fetch(request)
  const cache=env.COVER_CACHE||globalThis.caches?.default
  if(cache&&request.method==='GET'){
   const cached=await cache.match(request).catch(()=>null)
   if(cached)return cached
  }
  const fromR2=url.pathname.startsWith('/api/cover/r2/')
  const result=fromR2?await storedCover(request,url,env.WEYBOOKS_COVERS):await fetchCover(request,url)
  if(result.ok){
   if(!fromR2)result.headers.set('Cache-Control','public, max-age=604800, s-maxage=2592000')
   result.headers.set('X-Content-Type-Options','nosniff')
   if(cache){
    const pending=cache.put(request,result.clone()).catch(()=>{})
    if(ctx)ctx.waitUntil(pending)
    else await pending
   }
  }
  return result
 }
}
async function fetchCover(request,url){
  const edition=/^\/api\/cover\/edition\/(\d{9}[\dX])$/.exec(url.pathname)
  if(edition&&request.method==='GET'&&!url.search){
   const isbn=edition[1]
   const sum=[...isbn].reduce((n,d,i)=>n+(d==='X'?10:Number(d))*(10-i),0)
   if(sum%11!==0)return new Response(null,{status:400})
   try{
    const image=await fetch('https://m.media-amazon.com/images/P/'+isbn+'.01.LZZZZZZZ.jpg',{redirect:'manual',signal:AbortSignal.timeout(4200)})
    if(!image.ok||!/^image\/jpeg\b/i.test(image.headers.get('content-type')||''))return new Response(null,{status:404})
    const bytes=new Uint8Array(await image.arrayBuffer())
    if(bytes.length<500||bytes[0]!==255||bytes[1]!==216)return new Response(null,{status:404})
    return new Response(bytes,{headers:{'Content-Type':'image/jpeg'}})
   }catch{return new Response(null,{status:502})}
  }
  const open=/^\/api\/cover\/open\/(id|isbn)\/([0-9]{1,13}X?)$/.exec(url.pathname)
  if(open&&request.method==='GET'&&!url.search){
   try{
    const r=await fetch('https://covers.openlibrary.org/b/'+open[1]+'/'+open[2]+'-M.jpg?default=false',{signal:AbortSignal.timeout(5500)})
    if(!r.ok)return new Response(null,{status:r.status})
    if(!r.headers.get('content-type')?.startsWith('image/jpeg'))return new Response(null,{status:404})
    return new Response(r.body,{headers:{'Content-Type':'image/jpeg'}})
   }catch{return new Response(null,{status:502})}
  }
  const goodreads=/^\/api\/cover\/goodreads\/(\d{1,12})$/.exec(url.pathname)
  if(goodreads&&request.method==='GET'&&!url.search){
   try{
    const id=goodreads[1]
    const page=await fetch('https://www.goodreads.com/book/show/'+id,{signal:AbortSignal.timeout(5500),redirect:'manual'})
    if(!page.ok)return new Response(null,{status:404})
    // Only inspect the public preview at the start of the page.
    const reader=page.body.getReader(),decoder=new TextDecoder()
    let head='',src
    try{
     while(head.length<65536){
      const {done,value}=await reader.read()
      if(done)break
      head+=decoder.decode(value,{stream:true})
      src=head.match(/<meta property="og:image" content="([^"]+)"/)?.[1]
      if(src||head.includes('</head>'))break
     }
    }finally{reader.cancel().catch(()=>{})}
    if(!/^https:\/\/m\.media-amazon\.com\/images\/S\/compressed\.photo\.goodreads\.com\/books\/\d+i\/\d+\.jpg$/.test(src)||!src.endsWith('/'+id+'.jpg'))return new Response(null,{status:404})
    const image=await fetch(src,{signal:AbortSignal.timeout(4000),redirect:'manual'})
    if(!image.ok||image.headers.get('Content-Type')!=='image/jpeg')return new Response(null,{status:404})
    const result=new Response(image.body,{headers:{'Content-Type':'image/jpeg','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'}})
    return result
   }catch{return new Response(null,{status:502})}
  }
  if(url.pathname==='/api/cover/ebook'&&request.method==='GET'){
   const title=url.searchParams.get('title'),author=url.searchParams.get('author')
   const term=title
   if(!title||!author||!(/^[a-z0-9 ]{2,240}$/).test(title+' '+author))return new Response(null,{status:400})
   try{
    const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()
    function sameAuthor(name){
     const authors=[author,...(url.searchParams.get('others')||'').slice(0,110).split(',')].filter(Boolean)
     return name.split(/ & |, | y /).some(part=>authors.some(candidate=>{
      const words=candidate.split(' ')
      const other=fold(part).split(' ')
      return fold(part)===candidate||words.length>=2&&words[0]===other[0]&&words.at(-1)===other.at(-1)
     }))
    }
    let item
    for(const [country,q] of [['ES',title+' '+author],['MX',term]]){
     try{
      const query=new URLSearchParams({term:q,entity:'ebook',country,limit:15})
      const response=await fetch('https://itunes.apple.com/search?'+query,{signal:AbortSignal.timeout(3500)})
      const {results}=await response.json()
      item=results.find(d=>d.artworkUrl100&&fold((d.trackName||'').split(/: | \(/)[0])===title&&sameAuthor(d.artistName||''))
      if(item)break
     }catch{}
    }
    if(!item?.artworkUrl100)return new Response(null,{status:404})
    const art=new URL(item.artworkUrl100)
    if(art.protocol!=='https:'||!/^is\d+-ssl\.mzstatic\.com$/.test(art.host))return new Response(null,{status:404})
    const full=art.href.replace('/100x100bb.', '/600x600bb.')
    let image=await fetch(full,{redirect:'manual',signal:AbortSignal.timeout(4000)}).catch(()=>null)
    if(!image?.ok)image=await fetch(art,{redirect:'manual',signal:AbortSignal.timeout(2500)})
    const type=image.headers.get('Content-Type')
    if(!image.ok||!/^image\/(jpeg|png|webp)$/i.test(type))return new Response(null,{status:404})
    return new Response(image.body,{headers:{'Content-Type':type,'Cache-Control':'public,max-age=86400'}})
   }catch{return new Response(null,{status:502})}
  }
  const match=/^\/api\/cover\/(?:google\/)?(\d{9}[0-9X]|\d{13})$/.exec(url.pathname)
  if(!match||request.method!=='GET'||url.search)return new Response(null,{status:400})
  const key='ISBN:'+match[1]
  // Some editions have a cover even when the metadata endpoint omits thumbnail_url.
  const direct=await googleImage('vid=ISBN'+match[1])
  if(direct)return direct
  try{
   const lookup=await fetch('https://books.google.com/books?bibkeys='+key+'&jscmd=viewapi&callback=callback',{signal:AbortSignal.timeout(4500)})
   const json=(await lookup.text()).trim().match(/^callback\(([\s\S]*)\);?$/)
   const item=json&&JSON.parse(json[1])[key]
   if(!item?.thumbnail_url)return new Response(null,{status:404})
   const id=new URL(item.thumbnail_url).searchParams.get('id')
   if(!id||!/^[-\w]+$/.test(id))return new Response(null,{status:404})
   return await googleImage('id='+id)||new Response(null,{status:404})
  }catch{return new Response(null,{status:502})}
}
const missingGoogleImages=new Set([
 'a9af512c1e52ed9cafd06b8f212bf13940976703ee3a38573df558e28ce31a21',
 '2391e84fe8ea8a1f0c8f5e4f35098aaa71fee54eccba1ecfe45adc85439e7ce7'
])
async function googleImage(query){
 try{
  const url='https://books.google.com/books/content?'+query+'&printsec=frontcover&img=1&zoom=1&hl=en'
  const image=await fetch(url,{signal:AbortSignal.timeout(3800)})
  const type=image.headers.get('Content-Type')?.split(';')[0]
  if(!image.ok||!/^image\/(jpeg|png|webp)$/i.test(type))return null
  const bytes=await image.arrayBuffer()
  if(bytes.byteLength<500)return null
  const digest=await crypto.subtle.digest('SHA-256',bytes)
  const fingerprint=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')
  if(missingGoogleImages.has(fingerprint))return null
  return new Response(bytes,{headers:{'Content-Type':type}})
 }catch{return null}
}

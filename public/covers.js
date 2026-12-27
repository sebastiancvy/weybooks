const demoIds=[7266165,1047466,8235363,12627383,11481354,3205226,13499066,9267242,14073660,13479285,13574150,5419076,15322147,13012019,4909999,14408958,9278312,3221667,15632575,5517733,10832290,12824691,15270291,8061086]

demoBooks.forEach((b,i)=>b.coverId=demoIds[i])
demoBooks[12].isbn='9780679720201'
const missed=new Map(),resolvedISBN=new Map()
const snapshotImages=new WeakMap()
const customImages=new WeakMap(),images=new Map(),jobs=new Map(),queue=[]
const cleanISBN=s=>String(s||'').replace(/[^\dX]/gi,'').toUpperCase().match(/^(?:\d{9}[\dX]|\d{13})$/)?.[0]||''
function isbnVariants(value){
 const isbn=cleanISBN(value)
 if(!isbn)return []
 const body=isbn.length===10?isbn.slice(0,9):isbn.slice(3,12)
 const prefix='978'+body
 const check10=(11-[...body].reduce((sum,d,i)=>sum+d*(10-i),0)%11)%11
 const short=body+(check10===10?'X':check10)
 const long=prefix+(10-[...prefix].reduce((sum,d,i)=>sum+d*(i%2?3:1),0)%10)%10
 return isbn===short?[short,long]:isbn===long?[long,short]:[isbn]
}
const coverKey=b=>JSON.stringify([b.isbn||'',b.coverId||0,b.title,b.author||'',b.editions||[],b.coauthors||'',b.goodreads||''])
const fileMode=location.protocol==='file:'
// En file:// Chrome no permite fetch de JPG vecinos. Las copias para uso local
// se generan fuera de public y se decodifican como imágenes exportables.
async function fileCover(key){
 if(!fileMode||!/^(?:(?:goodreads-\d{1,12})|\d{9}[0-9X]|\d{13}|carpeta)$/.test(key))return null
 const tag=document.createElement('script')
 tag.src='../.weybooks-local/'+key+'.js'
 await new Promise(done=>{tag.onload=tag.onerror=done;document.head.append(tag)})
 tag.remove()
 if(key==='carpeta')return JSON.parse(tag.dataset.covers||'{}')
 return tag.dataset.cover?remoteImage(tag.dataset.cover):null
}
let folder
function fileFolder(){return folder??=fileCover('carpeta')}
async function searchISBNs(){
 if(fileMode)return new Set(Object.keys(await fileFolder()).flatMap(isbnVariants))
 try{
  const res=await fetch('portadas/indice.json',{cache:'no-cache',signal:AbortSignal.timeout(2500)})
  if(res.ok)return new Set((await res.json()).flatMap(isbnVariants))
 }catch{}
 return new Set()
}
const coverOf=b=>customImages.get(b)||images.get(coverKey(b))
// La demo no depende de los catálogos ni de la conexión del lector.
const demoReady=Promise.all(demoBooks.map(async b=>{
 const src=typeof demoArt==='undefined'?null:demoArt[b.coverId]
 if(!src)return
 const img=new Image()
 img.src=src
 try{
  await img.decode()
  images.set(coverKey(b),img)
 }catch{}
}))
const coverURL=(kind,id)=>location.protocol!=='file:'?'/api/cover/open/'+kind+'/'+id:'https://covers.openlibrary.org/b/'+kind+'/'+id+'-M.jpg?default=false'
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()
let active=0,searchAfter=0,appleAfter=0
async function digitalCover(title,author,others=''){
 const start=Math.max(Date.now(),appleAfter)
 appleAfter=start+3100
 await new Promise(done=>setTimeout(done,start-Date.now()))
 if(!fileMode){
  const proxied=await remoteImage('/api/cover/ebook?'+new URLSearchParams({title:fold(title),author:fold(author),others:others.split(',').map(fold).join(',')}))
  if(proxied)return proxied
 }
 // Apple can return different results for the reader's region and the Worker.
 const names=[author,...others.split(',')].map(fold).filter(Boolean)
 const sameWriter=value=>value.split(/ & |, | y /).some(part=>{
  const actual=fold(part).split(' ')
  return names.some(name=>{
   const expected=name.split(' ')
   return name===fold(part)||(expected.length>1&&actual[0]===expected[0]&&actual.at(-1)===expected.at(-1))
  })
 })
 const query=new URLSearchParams({term:fold(title),entity:'ebook',country:L('MX','US'),limit:15})
 const response=await fetch('https://itunes.apple.com/search?'+query,{signal:AbortSignal.timeout(4500),credentials:'omit',referrerPolicy:'no-referrer'})
 if(!response.ok)return null
 const item=(await response.json()).results.find(d=>d.artworkUrl100&&fold((d.trackName||'').split(/: | \(/)[0])===fold(title)&&sameWriter(d.artistName||''))
 if(!item)return null
 const url=new URL(item.artworkUrl100)
 if(url.protocol!=='https:'||!/^is\d+-ssl\.mzstatic\.com$/.test(url.host))return null
 const full=url.href.replace('/100x100bb.', '/600x600bb.')
 return await remoteImage(full)||(full!==url.href?await remoteImage(url.href):null)
}
async function readImage(blob){
 const img=new Image()
 img.src=URL.createObjectURL(blob)
 try{
  await img.decode()
  if(img.width<25||img.height<35)throw Error('Imagen demasiado pequeña')
  const canvas=document.createElement('canvas'),scale=Math.min(1,480/img.height,400/img.width)
  canvas.width=img.width*scale;canvas.height=img.height*scale
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
  return canvas
 }finally{URL.revokeObjectURL(img.src)}
}
async function remoteImage(url){
 try{
  const response=await fetch(url,{signal:AbortSignal.timeout(url.startsWith('/')?10000:6200),credentials:'omit'})
  if(url.startsWith('/api/cover/open/')&&!response.ok)throw Error('Open Library')
  if([429,502,503,504].includes(response.status)&&url.startsWith('/api/cover/')&&!url.includes('ebook')&&!url.startsWith('/api/cover/r2/')){
   await new Promise(done=>setTimeout(done,1200))
   const retry=await fetch(url,{signal:AbortSignal.timeout(9500),credentials:'omit'})
   if(retry.ok&&retry.headers.get('Content-Type')?.startsWith('image/'))return await readImage(await retry.blob())
  }
  if(response.ok&&response.headers.get('Content-Type')?.startsWith('image/'))return await readImage(await response.blob())
 }catch{}
 if(url.startsWith('/api/cover/open/')){
  const path=url.slice('/api/cover/open/'.length)
  return remoteImage('https://covers.openlibrary.org/b/'+path+'-M.jpg?default=false')
 }
 return null
}
async function catalogCover(b){
 if(fileMode){
  const keys=[...isbnVariants(b.isbn)]
  if(b.goodreads)keys.push('goodreads-'+b.goodreads)
  for(const key of keys){
   const cached=await fileCover(key)
   if(cached)return cached
  }
 }
 if(b.coverId){
  const img=await remoteImage(coverURL('id',b.coverId))
  if(img)return img
 }
 if(b.isbn){
  const img=await remoteImage(coverURL('isbn',b.isbn))
  if(img)return img
  if(location.protocol!=='file:'){
   const other=await remoteImage('/api/cover/google/'+b.isbn)
   if(other)return other
  }
 }
 const title=b.title.split(/: | \(| \/ |(?<=[a-záéíóúñ]{3})\. /)[0]
 if(!title||(!b.author&&(b.isbn||b.goodreads)))return null
 const start=Math.max(Date.now(),searchAfter)
 searchAfter=start+1100
 await new Promise(done=>setTimeout(done,start-Date.now()))
 const params=new URLSearchParams({title,...(b.author?{author:b.author}:{}),lang:L('es','en'),fields:'title,author_name,cover_i',limit:5})
 try{
  const r=await fetch('https://openlibrary.org/search.json?'+params,{signal:AbortSignal.timeout(7000)})
  if(r.ok){
   const matches=(await r.json()).docs.filter(d=>fold(d.title)===fold(title))
   // Without an author, ambiguous titles require manual selection.
   const authors=new Set(matches.map(d=>fold(d.author_name?.[0]||'')))
   if(!b.author&&(authors.size!==1||authors.has('')))return null
   const ids=[...new Set(matches.map(d=>d.cover_i).filter(id=>id&&id!==b.coverId))]
   for(const id of ids.slice(0,2)){
    const img=await remoteImage(coverURL('id',id))
    if(img)return img
   }
  }
 }catch{}
 if(!b.author)return null
 const apple=await digitalCover(title,b.author,b.coauthors).catch(()=>null)
 if(apple)return apple
 if(!fileMode&&b.editions?.length){
  const checked=new Set(isbnVariants(b.isbn))
  let tries=0
  for(const code of b.editions){
   if(checked.has(code))continue
   isbnVariants(code).forEach(v=>checked.add(v))
   const other=await remoteImage('/api/cover/google/'+code)
   if(other){resolvedISBN.set(coverKey(b),code);return other}
   if(++tries===2)break
  }
 }
 return null
}
async function folderCover(code){
 if(!fileMode)return remoteImage('portadas/'+code+'.jpg')
 const src=(await fileFolder())[code]
 return src?remoteImage(src):null
}
async function resolveCover(b){
 const online=await catalogCover(b).catch(()=>null)
 if(online)return online
 if(b.goodreads&&location.protocol!=='file:'){
  const image=await remoteImage('/api/cover/goodreads/'+b.goodreads)
  if(image)return image
 }
 // A title search may return several editions. Limit speculative R2 reads.
 if(!fileMode){
  const short=isbnVariants(b.isbn).find(code=>code.length===10)
  if(short){
   const edition=await remoteImage('/api/cover/edition/'+short)
   if(edition)return edition
  }
  const candidates=new Set([b.isbn,...(b.editions||[]).slice(0,3)].flatMap(isbnVariants))
  for(const code of candidates){
   const img=await remoteImage('/api/cover/r2/'+code+'.jpg')
   if(img){resolvedISBN.set(coverKey(b),code);return img}
  }
 }
 const tried=new Set()
 async function localCover(isbn){
  for(const code of isbnVariants(isbn)){
   if(tried.has(code))continue
   tried.add(code)
   const img=await folderCover(code)
   if(img){resolvedISBN.set(coverKey(b),code);return img}
  }
  return null
 }
 const exact=await localCover(b.isbn)
 if(exact)return exact
 if(b.editions?.length){
  const index=await searchISBNs()
  for(const code of b.editions){
   if(!index.has(code))continue
   const img=await localCover(code)
   if(img)return img
  }
 }
 if(b.goodreads)return folderCover('goodreads-'+b.goodreads)
 return null
}
function drain(){
 while(active<5&&queue.length){
  const {key,book,finish}=queue.shift()
  active++
  resolveCover(book).catch(()=>null).then(img=>{
   if(img){images.set(key,img);missed.delete(key)}else missed.set(key,Date.now())
   jobs.delete(key);finish(img);active--;drain()
  })
 }
}
async function loadCover(b){
 if(snapshotImages.has(b)&&await snapshotImages.get(b))return coverOf(b)
 if(demoBooks.includes(b))await demoReady
 const key=coverKey(b)
 if(customImages.has(b)||images.has(key))return Promise.resolve(coverOf(b))
 if(Date.now()-missed.get(key)<30000||(!navigator.onLine&&!fileMode))return Promise.resolve(null)
 if(!jobs.has(key)){
  jobs.set(key,new Promise(finish=>{
   const task={key,book:{...b},finish}
   queue.push(task)
  }))
  drain()
 }
 return jobs.get(key)
}
function thumbnail(el,b){
 if(!el)return
 el.classList.add('thumb')
 loadCover(b).then(img=>{
  if(!el.isConnected)return
  if(!img){
   const info=el.closest('#list .item')?.querySelector('span')
   if(info){
    const note=document.createElement('small')
    const codes=isbnVariants(b.isbn)
    note.textContent=navigator.onLine?L('Sin portada · ',"No cover · ")+(codes.length?'ISBN '+(codes.find(c=>c.length===10)||codes[0]):b.goodreads?'Goodreads '+b.goodreads:L('Añade el ISBN de tu edición',"Add the ISBN of your edition")):L('Sin conexión',"Offline")
    info.append(note)
   }
   return
  }
  const c=document.createElement('canvas')
  c.width=img.width;c.height=img.height
  c.getContext('2d').drawImage(img,0,0)
  el.replaceChildren(c)
 })
}
function watchCovers(books,refresh){
 let count=0
 for(const b of books)loadCover(b).then(()=>refresh(++count,books.length))
}
function shelfBooks(data,id){
 if(id===5)return data.known.length>1?[data.known[0],data.known.at(-1)]:[]
 if(id===3)return data.featured.books
 if(id===8)return data.favorites
 if(id===9||id===4)return data.books
 if(id===2)return data.books.filter(b=>b.pages>0)
 return data.books.slice(0,[0,1,6].includes(id)?13:0)
}

// Agrupar tonos próximos evita que el ruido de un JPG divida el color principal.
const tones=new WeakMap()
function dominant(img){
 if(tones.has(img))return tones.get(img)
 const sample=document.createElement('canvas')
 sample.width=36;sample.height=50
 const ctx=sample.getContext('2d')
 ctx.drawImage(img,img.width*.035,img.height*.035,img.width*.93,img.height*.93,0,0,36,50)
 const bytes=ctx.getImageData(0,0,36,50).data
 const points=[]
 for(let i=0;i<bytes.length;i+=4)if(bytes[i+3]>128)points.push([bytes[i],bytes[i+1],bytes[i+2]])
 if(!points.length)points.push([166,164,158])
 const dist=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2
 let centers=[points[0]]
 const nearest=points.map(()=>Infinity)
 while(centers.length<7){
  let far=0
  for(let i=0;i<points.length;i++){
   nearest[i]=Math.min(nearest[i],dist(points[i],centers.at(-1)))
   if(nearest[i]>nearest[far])far=i
  }
  if(nearest[far]<35**2)break
  centers.push(points[far])
 }
 for(let pass=0;pass<7;pass++){
  const sums=centers.map(()=>[0,0,0,0])
  for(const p of points){
   let k=0
   for(let j=1;j<centers.length;j++)if(dist(p,centers[j])<dist(p,centers[k]))k=j
   const a=sums[k];a[0]+=p[0];a[1]+=p[1];a[2]+=p[2];a[3]++
  }
  centers=sums.filter(a=>a[3]).map(([r,g,b,n])=>[r/n,g/n,b/n,n])
 }
 const [r,g,b]=centers.sort((a,b)=>b[3]-a[3])[0].map(Math.round)
 const max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min
 const hue=delta===0?0:60*(max===r?(g-b)/delta:max===g?2+(b-r)/delta:4+(r-g)/delta)
 const linear=v=>v<11?v/3294.6:((v/255+.055)/1.055)**2.4
 const light=.2126*linear(r)+.7152*linear(g)+.0722*linear(b)
 const tone={fill:'rgb('+[r,g,b]+')',text:light>.179?'#000':'#fff',
  order:delta<22?360+light*100:(hue+375)%360,light}
 tones.set(img,tone)
 return tone
}
function bookTone(book){
 const img=coverOf(book)
 return img?dominant(img):{fill:'#bdb8ae',text:'#171511',order:500,light:0}
}
function byColor(books){
 return [...books].sort((a,b)=>{
  const x=bookTone(a),y=bookTone(b)
  return x.order-y.order||x.light-y.light
 })
}


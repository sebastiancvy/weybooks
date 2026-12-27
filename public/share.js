// Only the fields used to reconstruct the recap travel in the link.
const maxShareBytes=512*1024
function shareURL({data,chosen,story}){
 const payload=[
  data.name,data.social||'',data.year,story,
  titles.map((_,i)=>chosen[i]??i%6),
  data.favorites.map(book=>data.books.indexOf(book)),
  data.leaders.indexOf(data.featured),
  data.books.map(b=>[b.title,b.author||'',b.pages||0,b.rating||0,b.month||0,resolvedISBN.get(coverKey(b))||b.isbn||'',b.coverId||0,...(b.coauthors||b.goodreads?[b.coauthors||'',b.goodreads||'']:[])])
 ]
 const raw=fflate.strToU8(JSON.stringify(payload))
 if(raw.length>maxShareBytes)throw Error('size')
 const bytes=fflate.deflateSync(raw)
 let binary=''
 for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
 const url=new URL(location.href)
 url.search=english?'?lang=en':''
 const nonce=Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,'0')).join('')
 url.hash='w1.'+nonce+'.'+btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
 return url.href
}
function readShare(fragment){
 if(fragment.length>750000||!/^#w1\.[a-f0-9]{16}\.[\w-]+$/.test(fragment))throw Error('link')
 const bytes=Uint8Array.from(atob(fragment.split('.')[2].replaceAll('-','+').replaceAll('_','/')),ch=>ch.charCodeAt(0))
 const raw=fflate.inflateSync(bytes,{out:new Uint8Array(maxShareBytes+1)})
 if(raw.length>maxShareBytes)throw Error('size')
 const [name,social,year,story,colors,picks,leader,rows]=JSON.parse(fflate.strFromU8(raw))
 const valid=(s,max)=>typeof s==='string'&&s.length<=max
 const integer=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max
 if(!valid(name,36)||!name.trim()||!valid(social,33)||!integer(year,9999)||typeof story!=='boolean'||!Array.isArray(colors)||colors.length!==titles.length||!colors.every(c=>integer(c,themes.length-1))||!Array.isArray(rows)||!rows.length)throw Error('data')
 const books=rows.map(([title,author,pages,rating,month,isbn,coverId,coauthors='',goodreads=''])=>{
  if(!valid(goodreads,12)||!/^[0-9]*$/.test(goodreads)||!valid(coauthors,110)||!valid(title,4096)||!valid(author,2048)||!integer(pages,9999999)||!Number.isFinite(rating)||rating<0||rating>5||!integer(month,12)||!valid(isbn,13)||!integer(coverId,9999999999))throw Error('book')
  return {title,author,pages,rating,month,isbn:cleanISBN(isbn),coverId,coauthors,goodreads}
 })
 const data=stats({name,social,year,books})
 if(!Array.isArray(picks)||picks.length!==Math.min(5,books.length)||new Set(picks).size!==picks.length||!picks.every(i=>integer(i,books.length-1)))throw Error('picks')
 data.favorites=picks.map(i=>books[i])
 if(data.leaders.length&&!integer(leader,data.leaders.length-1))throw Error('author')
 data.featured=data.leaders[leader]
 return {data,chosen:colors,story}
}
// Keep the snapshot separate from the public catalogue cache.
function snapshot({data,chosen,story},fragment,includePersonal){
 const books=data.books.map(b=>customImages.has(b)&&!includePersonal?{...b}:b)
 const first=document.createElement('canvas')
 draw(first,{...data,books},0,chosen[0]??0,story,false)
 const preview=first.toDataURL('image/jpeg',.84).split(',')[1]
 const covers=[]
 const tile=document.createElement('canvas')
 const width=Math.min(192,Math.max(64,Math.floor(1450/Math.sqrt(books.length))))
 let budget=1350000
 for(const b of books){
  const img=coverOf(b)
  let jpeg=''
  if(img&&budget>1000){
   tile.width=Math.min(width,img.width)
   tile.height=Math.min(width*2,Math.round(tile.width*img.height/img.width))
   tile.getContext('2d').drawImage(img,0,0,tile.width,tile.height)
   jpeg=tile.toDataURL('image/jpeg',.76).split(',')[1]
   if(!jpeg||jpeg.length>budget)jpeg=''
   budget-=jpeg.length
  }
  covers.push(jpeg)
 }
 return {fragment,name:data.name,year:data.year,story,preview,covers}
}
function restoreSnapshot(books){
 const el=document.getElementById('recap-covers')
 if(!el)return
 const covers=JSON.parse(el.textContent)
 books.forEach((b,i)=>{
  if(!covers[i])return
  const img=new Image()
  img.src='data:image/jpeg;base64,'+covers[i]
  snapshotImages.set(b,img.decode().then(()=>{
   customImages.set(b,img)
   return img
  }).catch(()=>null))
 })
}
function setupShare(getState){
 const area=$('#shareBox')
 area.innerHTML=`<button id="share" class="outline"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="5" cy="12" r="3"/><circle cx="19" cy="5" r="3"/><circle cx="19" cy="19" r="3"/><path d="M8 11l8-5M8 13l8 5"/></svg>${getState().data.year?L('Compartir mi año en libros','Share my year in books'):L('Compartir mis lecturas','Share my reading recap')}</button>
 <small>${L('Al compartir, se guarda el resumen en Cloudflare KV. Cualquiera con el enlace podrá ver tu perfil, lecturas y puntuaciones. Las fotos personales se excluyen por defecto.','Sharing saves your recap in Cloudflare KV. Anyone with the link can see your profile, books and ratings. Personal photos are excluded by default.')}</small>
 ${getState().data.books.some(b=>customImages.has(b))?'<label><input type="checkbox" id="includePersonal" style="width:auto"> '+L('Incluir también mis portadas subidas en la galería y la vista previa pública','Also include my uploaded covers in the gallery and public preview')+'</label>':''}
 <small id="sharing" role="status"></small>
 <button type="button" class="outline" id="shareNow" hidden>${L('Continuar con las portadas disponibles','Continue with available covers')}</button>
 <div id="shareResult" hidden>

 <div class="row"><input id="shareURL" readonly aria-label="${L('Enlace único','Unique link')}"><button id="copyLink">${L('Copiar enlace','Copy link')}</button></div>
 <div class="row"><a id="openLink" target="_blank" rel="noopener noreferrer">${L('Ver galería','View gallery')} ↗</a><button id="sendLink">${L('Compartir…','Share…')}</button></div>
 <small id="shareNotice" role="status"></small></div>`
 const field=$('#shareURL'),notice=$('#shareNotice')
 $('#sendLink').hidden=!navigator.share
 let saved
 const personal=$('#includePersonal'),progress=$('#sharing'),skip=$('#shareNow')
 if(personal)personal.onchange=()=>{$('#shareResult').hidden=true}
 $('#share').onclick=async e=>{
  const btn=e.currentTarget
  btn.disabled=true
  $('#shareResult').hidden=true
  try{
   const state=getState(),include=!!personal?.checked
   if(personal)personal.disabled=true
   let loaded=0
   const books=state.data.books
   progress.textContent=L('Preparando portadas…','Preparing covers…')
   let waiting=true
   skip.hidden=false
   const continueNow=new Promise(done=>skip.onclick=done)
   const ready=Promise.all(books.map(async b=>{
    await loadCover(b)
    loaded++
    if(waiting)progress.textContent=L('Preparando portadas… ','Preparing covers… ')+loaded+' / '+books.length
   }))
   await Promise.all([document.fonts.ready,Promise.race([continueNow,ready])])
   waiting=false
   skip.hidden=true
   if(!btn.isConnected)return
   progress.textContent=L('Creando enlace…','Creating link…')
   let link=shareURL(state)
   const fragment=new URL(link).hash
   readShare(fragment)
   const key=fragment.split('.')[2]
   const count=books.filter(coverOf).length
   if(saved?.key===key&&saved.include===include&&saved.count===count)link=saved.link
   else if(location.protocol!=='file:'){
    try{
     const response=await fetch('/api/recaps',{method:'POST',headers:{'Content-Type':'application/json','X-Weybooks-Lang':english?'en':'es'},body:JSON.stringify(snapshot(state,fragment,include)),signal:AbortSignal.timeout(30000)})
     if(response.ok){
      const {code}=await response.json()
      if(/^[\w-]{12}$/.test(code)){
       link=location.origin+'/r/'+code+(english?'?lang=en':'')
       saved={key,link,include,count}
      }
     }
    }catch{}
   }
   if(!btn.isConnected)return
   if(new URL(shareURL(getState())).hash.split('.')[2]!==key){$('#msg').textContent=L('El resumen cambió. Vuelve a compartirlo.','Your recap changed. Share again.');return}
   field.value=link
   $('#openLink').href=link
   $('#shareResult').hidden=false
   notice.textContent=location.protocol==='file:'||['127.0.0.1','localhost'].includes(location.hostname)?L('Vista local. Genera el enlace desde el sitio publicado para compartirlo fuera de este equipo.','Local preview. Generate the link on your published site to share it with others.'):link.includes('#w1.')?L('Enlace corto no disponible. Envía el enlace largo completo.','Short link unavailable. Send the entire long link.'):''
   $('#shareResult').scrollIntoView({block:'nearest'})
  }catch{$('#msg').textContent=L('No se pudo crear el enlace. Prueba con un período más corto.','Could not create the link. Try a shorter period.')}
  finally{skip.hidden=true;btn.disabled=false;progress.textContent='';if(personal)personal.disabled=false}
 }
 field.onclick=()=>field.select()
 $('#copyLink').onclick=async e=>{
  const btn=e.currentTarget
  try{await navigator.clipboard.writeText(field.value);btn.textContent=L('¡Copiado!','Copied!')}
  catch{field.focus();field.select();btn.textContent=L('Copia el texto seleccionado','Copy selected text')}
  setTimeout(()=>btn.textContent=L('Copiar enlace','Copy link'),2000)
 }
 $('#sendLink').onclick=async()=>{
  try{await navigator.share({title:galleryTitle(getState().data),url:field.value})}
  catch(e){if(e.name!=='AbortError')notice.textContent=L('Copia el enlace para compartirlo.','Copy the link to share it.')}
 }
}
function galleryTitle({name,year}){
 return year?L('El año de '+name+' en libros',name+'’s year in books'):L('Las lecturas de '+name,name+'’s reading recap')
}
const gallery=document.createElement('section')
gallery.id='gallery'
$('main').prepend(gallery)
let observer
function renderSharedCard(c,state,id){
 const {data,chosen,story}=state
 const renderId=c.renderId=(c.renderId||0)+1
 const valid=()=>c.isConnected&&c.renderId===renderId
 Promise.allSettled([document.fonts.ready,demoReady,...shelfBooks(data,id).map(b=>snapshotImages.get(b))]).then(()=>{
  if(!valid())return
  draw(c,data,id,chosen[id],story)
  let scheduled=false
  watchCovers(shelfBooks(data,id),()=>{
   if(!valid()||scheduled||c.moving)return
   scheduled=true
   requestAnimationFrame(()=>{
    scheduled=false
    if(valid()&&!c.moving)paint(c,data,id,chosen[id])
   })
  })
 })
}
function showGallery(){
 observer?.disconnect()
 gallery.replaceChildren()
 const fragment=document.querySelector('meta[name="weybooks-recap"]')?.content||location.hash
 const active=fragment.startsWith('#w1.')
 gallery.hidden=!active
 $('.hero').hidden=$('#steps').hidden=$('#how').hidden=active
 if(!active)return
 try{
  const {data,chosen,story}=readShare(fragment)
  restoreSnapshot(data.books)
  const heading=galleryTitle(data)
  document.title=heading+' · Weybooks'
  gallery.innerHTML=`<div class="edition">✳ ${data.year||L('Todos los años','All years')}</div><h1>${esc(heading)}</h1>
   <p>${esc(data.social)}${data.social?' · ':''}${data.books.length} ${data.books.length===1?L('libro','book'):L('libros','books')}${data.total?' · '+num(data.total)+L(' páginas',' pages'):''}</p>
   <div class="galleryGrid"></div>`
  const grid=gallery.querySelector('.galleryGrid')
  const ordered=data.available
  observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
    if(!entry.isIntersecting)continue
    const c=entry.target
    observer.unobserve(c)
    const id=+c.dataset.id
    renderSharedCard(c,{data,chosen,story},id)
   }
  },{rootMargin:'120px'})
  for(const id of ordered){
   const btn=document.createElement('button')
   btn.innerHTML=`<canvas data-id="${id}" width="1080" height="${story?1920:1350}"></canvas><span>${titles[id]} ↗</span>`
   btn.querySelector('canvas').style.background=themes[chosen[id]][0]
   btn.onclick=()=>openGalleryCard({data,chosen,story},id)
   grid.append(btn)
   observer.observe(btn.querySelector('canvas'))
  }
 }catch{
  gallery.innerHTML=`<h2>${L('Enlace incompleto o no válido','Incomplete or invalid link')}</h2><p>${L('Pide a quien lo compartió que vuelva a enviarte el enlace completo.','Ask the sender to share the full link again.')}</p>`
 }
 const home=document.createElement('a')
 home.href=english?'?lang=en':'./'
 home.className='primary'
 home.textContent=L('Crear mi resumen','Create my recap')
 gallery.append(home)
}
function openGalleryCard({data,chosen,story},id){
 const ids=data.available
 screen(`<canvas id="poster"></canvas><div class="controls"><button id="left" aria-label="${L('Anterior','Previous')}">${icon('arrow-left')}</button><span id="pos"></span><button id="right" aria-label="${L('Siguiente','Next')}">${icon('arrow-right')}</button></div>`)
 const c=$('#poster')
 function move(step){
  id=ids[(ids.indexOf(id)+step+ids.length)%ids.length]
  $('#pos').textContent=titles[id]
  renderSharedCard(c,{data,chosen,story},id)
 }
 $('#left').onclick=()=>move(-1)
 $('#right').onclick=()=>move(1)
 move(0)
}
function refreshLanguage(){
 titles=english?englishTitles:spanishTitles
 translateHome()
 $('.brand').href=english?'?lang=en':'./'
 hero(slide,false)
 showGallery()
}
$('#language').onchange=e=>{
 english=e.target.value==='en'
 const url=new URL(location.href)
 if(english)url.searchParams.set('lang','en')
 else url.searchParams.delete('lang')
 try{history.replaceState(null,'',url)}catch{}
 refreshLanguage()
}
window.addEventListener('hashchange',()=>{dialog.close();refreshLanguage()})
$('.brand').href=english?'?lang=en':'./'
showGallery()


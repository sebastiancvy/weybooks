const $=s=>document.querySelector(s),dialog=$('dialog'),body=$('#body')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const icon=k=>'<i>'+icons[k]+'</i>'
document.querySelectorAll('[data-i]').forEach(i=>i.innerHTML=icons[i.dataset.i])
$('.year').textContent=YEAR
$('#theme').onclick=()=>document.documentElement.classList.toggle('dark')
$('#how').onclick=()=>$('#steps').scrollIntoView({behavior:'smooth'})
$('#close').onclick=()=>dialog.close()
function screen(html,viewer=false){
 dialog.classList.toggle('viewer',viewer)
 body.innerHTML=html
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
$('#faq').onclick=()=>screen(english?englishHelp():`<h2>Ayuda</h2>
<details open><summary>¿Cómo importo desde Goodreads?</summary><p>Desde la web de Goodreads, abre <a href="https://www.goodreads.com/review/import" target="_blank" rel="noopener">Import and Export</a>, pulsa Export Library y descarga el CSV cuando esté listo. En «Crear mi resumen», selecciona «Importar CSV».</p></details>
<details><summary>¿Qué libros se incluyen?</summary><p>Solo los marcados como leídos. Filtramos por fecha de finalización. Los que no tienen fecha aparecen en «Todos los años». Cada fila cuenta una vez. También puedes usar un CSV con Título, Autor, Páginas, Fecha de lectura (AAAA-MM-DD) y Valoración de 1 a 5. Sin columna de estado, todas las filas se consideran leídas.</p></details>
<details><summary>¿Cómo se calculan las estadísticas?</summary><p>Las páginas se suman solo si están disponibles. Estimamos 250 palabras por página y 30 páginas por hora. Los empates mantienen el orden de tu lista.</p></details>
<details><summary>¿Cómo se ordenan los colores?</summary><p>El lomo toma el tono que más se repite en la portada. «Por colores» incluye todas las lecturas del período. Primero aparecen los colores del arcoíris, después los tonos neutros y al final los libros sin imagen. Puedes subir una portada al editar cada libro.</p></details>
<details><summary>¿Se guardan mis datos?</summary><p>Al compartir, el resumen se guarda en Cloudflare KV para generar un enlace corto. Si los catálogos fallan, el Worker consulta la portada de Amazon por ISBN antes de buscar en R2. Para recuperar portadas de Goodreads se consulta el identificador público de cada libro. Quien tenga el enlace compartido puede ver tu perfil y las lecturas incluidas. Para medir el uso guardamos estadísticas de generación, importación y descargas, país, dispositivo, idioma y recuentos diarios de títulos, autores, ISBN, portadas y valoraciones. Una visita se distingue hasta recargar la pestaña. Estas estadísticas excluyen nombres de lectores, IP y archivos CSV. La lista se procesa en esta pestaña y se borra al recargar. Para buscar portadas se consulta el ISBN en Open Library y, si hace falta, en Google Books mediante Cloudflare. El título y el autor también pueden enviarse a Apple Books y a <a href="https://openlibrary.org" target="_blank" rel="noopener">Open Library</a>. Las páginas sugeridas pueden variar según la edición.</p></details>`)
let slide=0
const sample=stats(demo),slides=[0,1,2,9,7]
function hero(i,animate=true){
 slide=(i+slides.length)%slides.length
 draw($('#back1'),sample,2,1,false,false)
 draw($('#back2'),sample,4,2,false,false)
 draw($('#front'),sample,slides[slide],slide,false,animate)
 $('#dots').innerHTML=slides.map((v,j)=>`<button aria-label="${titles[v]}" class="${slide===j?'active':''}"></button>`).join('')
 ;[...$('#dots').children].forEach((b,j)=>b.onclick=()=>hero(j))
}
Promise.allSettled([demoReady,...['550 50px F','italic 550 50px F','500 50px DM'].map(f=>document.fonts.load(f))]).then(()=>{
 hero(slide,false)
})
$('#prev').onclick=()=>hero(slide-1)
$('#next').onclick=()=>hero(slide+1)
$('#demo').onclick=$('#front').onclick=()=>viewer(sample,slides[slide])
$('#front').onkeydown=e=>{if(e.key==='Enter')$('#front').click()}
function activity(kind,values={}){
 if(location.protocol!=='https:'&&!['127.0.0.1','localhost'].includes(location.hostname))return
 try{
  const body=JSON.stringify({kind,lang:english?'en':'es',...values})
  fetch('/api/activity',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body,keepalive:body.length<30000}).catch(()=>{})
 }catch{}
}
const readingVisit=crypto.randomUUID?.()||''
function measureGeneration(books){
 activity('generate',{visit:readingVisit,books:books.map(b=>[b.title,b.author,b.isbn,b.pages,b.rating])})
 if(navigator.onLine)Promise.all(books.filter(b=>!customImages.has(b)).map(async b=>[b.title,b.author,b.isbn,0,0,await loadCover(b)?1:0])).then(rows=>{
  if(rows.length&&navigator.onLine)activity('covers',{books:rows})
 }).catch(()=>{})
}
const profile={name:'',social:'',year:YEAR,books:[]}
const filtered=()=>profile.books.filter(b=>!profile.year||b.year===profile.year)
function parseCSV(source){
 const csv=Papa.parse(source.trim(),{header:true,skipEmptyLines:'greedy',transformHeader:k=>k.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')})
 if(csv.errors.some(e=>e.type==='Quotes'))throw Error(L('Revisa las comillas del CSV.',"Check the quotation marks in your CSV."))
 const results=[]
 for(const row of csv.data){
 const field=(...keys)=>keys.map(k=>row[k]?.trim()).find(Boolean)||''
 const state=field('exclusive shelf','read status','estado','status').toLowerCase()
 if(state&&!['read','leído','leido','finished'].includes(state))continue
 const title=field('title','titulo')
 if(!title)continue
 const date=field('date read','fecha de lectura','last date read','date finished','fecha','ano')
 const parts=date.split(/[\/\-. ]/),year=Number(parts[0].length===4?parts[0]:parts[2])||0
 const month=Number(parts[1])||0,rating=Number(field('my rating','star rating','valoracion','rating').replace(',','.'))
 const bookID=field('book id')
 results.push({title,goodreads:/^\d{1,12}$/.test(bookID)?bookID:'',isbn:cleanISBN(field('isbn13','isbn-13','isbn 13'))||cleanISBN(field('isbn','isbn10','isbn-10','isbn 10','isbn/uid')),author:field('author','autor','authors'),coauthors:field('additional authors').slice(0,110),pages:Math.max(0,parseInt(field('number of pages','pages','paginas'))||0),year,month:month>=1&&month<=12?month:0,rating:rating>0&&rating<=5?rating:0})
 }
 if(!results.length)throw Error(L('No se encontraron libros leídos. Comprueba las columnas Title o Título y el estado de lectura.',"No finished books found. Check the Title column and reading status."))
 return results
}
function editor(message=''){
 screen(`<h2>${L("Tu año en libros","Your year in books")}</h2>
 <form id="create"><div class="row"><label>${L("Tu nombre","Your name")}<input id="name" required maxlength="36" placeholder="Clara" value="${esc(profile.name)}"></label>
 <label>${L("Red social (opcional)","Social handle (optional)")}<input id="social" maxlength="32" placeholder="@claralee" value="${esc(profile.social)}"></label></div>
 <div class="row"><button type="button" class="outline" id="import">${icon('upload')}${L("Importar CSV","Import CSV")}</button><button type="button" class="outline" id="add">${icon('plus')}${L("Añadir libro","Add book")}</button></div>
 <input type="file" id="file" hidden accept=".csv,text/csv">
 <p><small>${L("CSV de Goodreads o compatible. Para las portadas se consultan ISBN, título y autor en Open Library, Google Books y Apple Books.","Goodreads or compatible CSV. Cover searches use ISBNs, titles and authors on Open Library, Google Books and Apple Books.")} <a href="#" id="guide">${L("Cómo exportar","How to export")}</a></small></p>
 ${fileMode?`<small>${L("Vista de archivo. Para consultar todos los catálogos y leer los JPG nuevos, abre «Abrir Weybooks.cmd» en la carpeta del proyecto.","File preview. Run “Abrir Weybooks.cmd” from the project folder to use all catalogs and new local JPGs.")}</small>`:""}
 <label>${L("Período","Period")}<select id="period"></select></label>
 <div id="msg" role="status">${esc(message)}</div><div id="summary"></div><div class="list" id="list"></div>
 <button class="primary">${icon('sparkles')}${L("Generar tarjetas","Generate cards")}</button></form>`)
 $('#guide').onclick=e=>{e.preventDefault();window.open('https://www.goodreads.com/review/import','_blank','noopener')}
 $('#name').oninput=e=>profile.name=e.target.value
 $('#social').oninput=e=>profile.social=e.target.value
 $('#import').onclick=()=>$('#file').click()
 $('#file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 try{
 const source=await file.text()
 const incoming=parseCSV(source)
 const existing=new Set(profile.books.map(b=>JSON.stringify(b)))
 const fresh=incoming.filter(b=>!existing.has(JSON.stringify(b)))
 profile.books.push(...fresh)
 if(fresh.length)activity(/exclusive shelf/i.test(source.split('\n',1)[0])?'import':'csv')
 if(!filtered().length)profile.year=Math.max(...incoming.map(b=>b.year))
 editor(fresh.length+L(' libros añadidos a la biblioteca. '," books added to your library. ")+(incoming.length-fresh.length?L('Se omitieron los ya importados.',"Previously imported books were skipped."):''))
 }catch(error){$('#msg').textContent=error.message;e.target.value=''}
 }
 $('#add').onclick=()=>search()
 $('#period').onchange=e=>{profile.year=+e.target.value;refresh()}
 $('#create').onsubmit=e=>{
 e.preventDefault()
 if(!profile.name.trim())return $('#msg').textContent=L('Escribe tu nombre.',"Enter your name.")
 if(!filtered().length)return $('#msg').textContent=L('Añade algún libro o elige otro período.',"Add a book or choose a different period.")
 measureGeneration(filtered())
 viewer(stats({...profile,name:profile.name.trim(),social:profile.social.trim().replace(/^@?(.+)$/,'@$1'),books:filtered()}))
 }
 refresh()
}
function refresh(){
 const years=[...new Set([YEAR,profile.year,...profile.books.map(b=>b.year)])].filter(Boolean).sort((a,b)=>b-a)
 $('#period').innerHTML=[...years,0].map(y=>`<option value="${y}" ${y===profile.year?'selected':''}>${y||L('Todos los años',"All years")}</option>`).join('')
 const books=filtered()
 $('#summary').innerHTML=`<p>${books.length} ${L('de','of')} ${profile.books.length} ${L('libros','books')} · ${num(stats({books}).total)} ${L('páginas','pages')}</p>`
 $('#list').innerHTML=books.map((b,i)=>`<div class="row item"><div class="mini"></div><span>${esc(b.title)}<small>${esc(b.author)} · ${b.pages||'?'} ${L('pág.','pp.')} · ${b.year||L('Sin fecha',"Undated")}</small></span><button type="button" data-edit="${i}" aria-label="${L("Editar","Edit")}">${icon('pencil')}</button><button type="button" data-del="${i}" aria-label="${L("Quitar","Remove")}">${icon('trash-2')}</button></div>`).join('')
 document.querySelectorAll('#list .mini').forEach((el,i)=>{thumbnail(el,books[i])})
 $('#list').onclick=e=>{
 const a=e.target.closest('button');if(!a)return
 if(a.dataset.edit)bookForm(books[a.dataset.edit])
 else{profile.books.splice(profile.books.indexOf(books[a.dataset.del]),1);refresh()}
 }
}
document.querySelectorAll('.start').forEach(b=>b.onclick=()=>editor())
function search(){
 screen(`<h2>${L("Añadir libro","Add book")}</h2><form class="row"><input aria-label="${L("Título, autor o ISBN","Title, author or ISBN")}" placeholder="${L("Título, autor o ISBN","Title, author or ISBN")}" required><button class="round" aria-label="${L("Buscar","Search")}">${icon('search')}</button></form><p>${L("Busca en Open Library o introduce los datos a mano.","Search Open Library or enter book details manually.")}</p><div class="list"></div>
 <button class="primary">${L("Añadir manualmente","Add manually")}</button><button id="return">${L("← Volver a mi lista","← Back to my list")}</button>`)
 $('#return').onclick=()=>editor()
 const query=$('dialog input')
 const typedISBN=()=>/^[0-9Xx\s-]+$/.test(query.value)?cleanISBN(query.value):''
 $('dialog .primary').onclick=()=>bookForm({title:typedISBN()?'':query.value,isbn:typedISBN()})
 $('dialog form').onsubmit=async e=>{
 e.preventDefault()
 const p=$('dialog p'),list=$('dialog .list'),btn=$('dialog form button')
 list.innerHTML='';btn.disabled=true;p.textContent=L('Buscando en Open Library…',"Searching Open Library…")
 try{
 const exact=typedISBN()
 const res=await fetch('https://openlibrary.org/search.json?lang='+L('es','en')+'&limit=12&fields=title,author_name,isbn,cover_i,number_of_pages_median&q='+encodeURIComponent(exact?'isbn:'+exact:query.value.trim()),{signal:AbortSignal.timeout(12000)})
 if(!res.ok)throw Error()
 const {docs}=await res.json()
 p.textContent=docs.length?L('Elige un título y revisa las páginas de tu edición.',"Choose a book and check the page count for your edition."):L('Sin resultados. Prueba con otro título.',"No results. Try another title.")
 docs.forEach(d=>{
 const codes=(d.isbn||[]).map(cleanISBN).filter(Boolean)
 const isbn=exact||codes[0]||''
 const b={isbn,editions:exact?[]:codes.slice(1),coverId:d.cover_i,title:d.title,author:d.author_name?.[0]||'',pages:d.number_of_pages_median||0}
 const el=document.createElement('button');el.className='item row';el.style='width:100%;text-align:left'
 el.innerHTML='<span>'+esc(b.title)+'<small>'+esc(b.author)+'</small></span>'+icon('plus')
 el.onclick=()=>bookForm(b);list.append(el)
 const mini=document.createElement('div');el.prepend(mini);thumbnail(mini,b)
 })
 }catch{p.textContent=L('No se pudo consultar Open Library. Vuelve a intentar o añade el libro manualmente.',"Open Library is unavailable. Try again or enter the book manually.")}
 finally{btn.disabled=false}
 }
}
function bookForm(b){
 const editing=profile.books.includes(b)
 screen(`<h2>${editing?L('Editar libro',"Edit book"):L('Nueva lectura',"New book")}</h2>
 <form><div class="row"><div class="thumb" id="mini"></div><label>${L("Portada opcional","Optional cover")}<input id="photo" type="file" accept="image/jpeg,image/webp,image/png"></label></div>
 <label>${L("Título","Title")}<input name="title" required pattern=".*\\S.*" value="${esc(b.title)}"></label>
 <label>${L("Autor","Author")}<input name="author" value="${esc(b.author)}"></label>
 <label>${L("ISBN de tu edición (opcional)","Edition ISBN (optional)")}<input name="isbn" placeholder="${L("10 o 13 dígitos","10 or 13 digits")}" value="${esc(b.isbn)}"></label>
 <div class="row"><label>${L("Páginas","Pages")}<input name="pages" type="number" min="1" max="99999" value="${b.pages||''}"></label>
 <label>${L("Nota sobre 5","Rating out of 5")}<input name="rating" type="number" min="0" max="5" step="any" value="${b.rating||''}"></label></div>
 <div class="row"><label>${L("Año de lectura","Year read")}<input type="number" name="year" min="1000" max="${YEAR}" value="${editing?b.year||'':profile.year||YEAR}"></label>
 <label>${L("Mes","Month")}<select name="month"><option value="0">${L("Sin mes","No month")}</option>${monthsList().map((m,i)=>`<option value="${i+1}" ${b.month===i+1?'selected':''}>${m}</option>`).join('')}</select></label></div>
 <button class="primary">${L("Guardar libro","Save book")}</button></form><button id="return">${L("Cancelar","Cancel")}</button>`)
 let custom=null
 if(b.title||b.isbn)thumbnail($('#mini'),b)
 $('#photo').onchange=async e=>{
 const input=e.target,save=input.form.querySelector('button'),mini=$('#mini')
 if(!input.files.length)return
 save.disabled=true
 try{
 custom=await readImage(input.files[0])
 const replacement=mini.cloneNode(false)
 replacement.append(custom);mini.replaceWith(replacement)
 }catch{input.value='';alert(L('No se pudo abrir la imagen. Prueba con un JPG o PNG.',"Unable to open the image. Try a JPG or PNG."))}
 finally{save.disabled=false}
 }
 $('#return').onclick=()=>editor()
 $('dialog form').onsubmit=e=>{
 e.preventDefault()
 const v=Object.fromEntries(new FormData(e.target))
 if(v.isbn.trim()&&!cleanISBN(v.isbn)){alert(L('Revisa el ISBN. Debe tener 10 o 13 caracteres.',"Check the ISBN. It must be 10 or 13 characters long."));return}
 v.isbn=cleanISBN(v.isbn)
 if(v.isbn!==(b.isbn||'')||v.title.trim()!==b.title||v.author.trim()!==(b.author||'')){
  delete b.goodreads;delete b.coauthors;delete b.coverId;delete b.editions;customImages.delete(b)
 }
 if(custom)customImages.set(b,custom)
 for(const k in v)b[k]=['title','author','isbn'].includes(k)?v[k].trim():Number(v[k])
 loadCover(b)
 if(!editing)profile.books.push(b)
 if(profile.year)profile.year=b.year
 editor()
 }
}
const favoriteLists=new Map()
function viewer(data,id=0){
 const example=data===sample,ids=data.available,chosen={3:0,5:2,8:4}
 const automatic=data.favorites.slice(),keyOfList=example?'demo':data.year
 const previous=favoriteLists.get(keyOfList)||[]
 data={...data,favorites:[...new Set([...previous.filter(b=>data.books.includes(b)),...automatic])].slice(0,5)}
 let story=false
 screen(`<div class="result"><div><canvas id="poster"></canvas><div class="controls"><button id="left" aria-label="${L("Anterior","Previous")}">${icon('arrow-left')}</button><span id="pos"></span><button id="right" aria-label="${L("Siguiente","Next")}">${icon('arrow-right')}</button></div></div>
 <div><h2>${example?L('Ejemplo',"Example"):L('Tu resumen',"Your recap")}</h2>
 <label>${L("Tarjeta","Card")}<select id="card">${ids.map(x=>`<option value="${x}">${titles[x]}</option>`).join('')}</select></label>
 <label id="tie" hidden>${L("Empate · Elige a quién destacar","Tie · Choose an author")}<select id="authorPick">${data.leaders.map((author,i)=>`<option value="${i}">${esc(author.name)}</option>`).join('')}</select></label>
 <details id="editPicks" hidden><summary>${L("Elegir y ordenar favoritos","Choose and rank favorites")}</summary>
 <small>${L("Elige otro título o usa las flechas para cambiar el orden. Si repites un libro, se intercambian los puestos.","Pick another title or use the arrows to change the order. Choosing a book already on the list swaps the two positions.")}</small>
 <div id="picks"></div><button id="resetPicks">${L("Restablecer según puntuación","Reset to highest rated")}</button></details>
 <div class="colors">${themes.map(([bg],i)=>`<button aria-label="${L(['Coral','Azul','Bosque','Crema','Noche','Rosa'],['Coral','Blue','Forest','Cream','Night','Pink'])[i]}" style="background:${bg}"></button>`).join('')}</div>
 <label>${L("Formato","Format")}<select id="format"><option>${L("Post de Facebook","Facebook post")} · 1080 × 1350</option><option>${L("Historia de Instagram","Instagram Story")} · 1080 × 1920</option></select></label>
 <small id="coverStatus" role="status"></small><button id="retryCovers" class="outline" hidden>${L('Reintentar portadas','Retry covers')}</button>
 <div class="zipRow"><button id="zip" class="primary">${icon('download')}${L("Descargar todas (ZIP)","Download all (ZIP)")}</button><select aria-label="${L("Contenido del ZIP","ZIP contents")}" id="zipType"><option>PNG</option></select></div>
 <small id="zipInfo"></small>
 <div class="individual"><button id="png">${L("Solo esta · PNG","This card · PNG")}</button><button id="video">${L("Animación","Animation")}</button></div>
 <button id="cancelExport" hidden>${L("Cancelar descarga","Cancel download")}</button>
 <div id="msg" role="status"></div><div id="shareBox"></div><button id="return">${example?L('Crear mi resumen',"Create my recap"):L('← Editar lecturas',"← Edit books")}</button></div></div>`,true)
 if(!example)setupShare(()=>({data,chosen,story}))
 const canvas=$('#poster'),msg=$('#msg'),video=$('#video')
 let revision=0,ready=Promise.resolve()
 const status=$('#coverStatus'),retry=$('#retryCovers')
 retry.onclick=()=>{missed.clear();render()}
 $('#authorPick').onchange=e=>{
  data.featured=data.leaders[+e.target.value]
  render()
 }
 const picker=$('#editPicks')
 function updatePicks(next,focus){
  data.favorites=next
  favoriteLists.set(keyOfList,next)
  render()
  if(focus!==undefined)$('#pick'+focus)?.focus({preventScroll:true})
 }
 function showPicks(){
  picker.hidden=id!==8
  if(picker.hidden)return
  const selected=data.favorites
  const options=data.books.map((b,j)=>`<option value="${j}">${b.rating?num(b.rating)+' ★ · ':''}${esc(b.title)}${b.author?' — '+esc(b.author):''}</option>`).join('')
  $('#picks').innerHTML=selected.map((b,i)=>`<div class="pick"><b>${i+1}</b><div class="mini"></div>
   <select id="pick${i}" aria-label="${L("Libro del puesto","Book at rank")} ${i+1}">${options}</select>
   <button aria-label="${L("Subir puesto","Move up from rank")} ${i+1}" ${i===0?'disabled':''}>↑</button>
   <button aria-label="${L("Bajar puesto","Move down from rank")} ${i+1}" ${i===selected.length-1?'disabled':''}>↓</button></div>`).join('')
  document.querySelectorAll('.pick').forEach((el,i)=>{
   thumbnail(el.querySelector('.mini'),selected[i])
   const select=el.querySelector('select')
   select.value=data.books.indexOf(selected[i])
   function choose(book){
    const next=selected.slice(),j=selected.indexOf(book)
    if(j>=0)next[j]=selected[i]
    next[i]=book
    updatePicks(next,i)
   }
   select.onchange=()=>choose(data.books[+select.value])
   el.querySelectorAll('button').forEach((btn,k)=>btn.onclick=()=>choose(selected[i+(k?1:-1)]))
  })
  $('#resetPicks').onclick=()=>{
   favoriteLists.delete(keyOfList)
   data.favorites=automatic.slice()
   render()
  }
 }
 function render(){
 retry.hidden=true
 if($('#shareResult'))$('#shareResult').hidden=true
 $('#zipInfo').textContent=ids.length+L(' tarjetas en formato '," cards · ")+(story?L('historia',"story"):'post')
 $('#tie').hidden=id!==3||data.leaders.length<2
 showPicks()
 $('#pos').textContent=(ids.indexOf(id)+1)+' / '+ids.length
 $('#card').value=id
 ;[...$('.colors').children].forEach((b,i)=>{
 b.classList.toggle('chosen',i===(chosen[id]??id%6))
 b.onclick=()=>{chosen[id]=i;render()}
 })
 draw(canvas,data,id,chosen[id],story)
 const current=++revision,books=shelfBooks(data,id)
 status.textContent=books.length?L('Buscando portadas…',"Looking for covers…"):''
 ready=new Promise(done=>{
  if(!books.length)return done()
  let scheduled=false
  watchCovers(books,(count,total)=>{
   if(current===revision&&canvas.isConnected){
    if(count<total)status.textContent=L('Cargando portadas… ',"Loading covers… ")+count+' / '+total
    else{
     const found=books.filter(coverOf).length
     retry.hidden=found===total
     status.textContent=found+L(' de '," of ")+total+L(' portadas · '," covers · ")+(found===total?L('Listas',"Ready"):L('Puedes subir las que faltan al editar cada libro.',"You can upload missing covers when editing each book."))
    }
    if(!scheduled){
     scheduled=true
     requestAnimationFrame(()=>{
      scheduled=false
      if(current===revision&&!canvas.moving&&canvas.isConnected)paint(canvas,data,id,chosen[id])
     })
    }
   }
   if(count===total)done()
  })
 })
 }
 async function waitForCovers(){
  const current=revision
  await ready
  return current===revision&&canvas.isConnected&&dialog.open
 }
 $('#card').onchange=e=>{id=+e.target.value;render()}
 $('#left').onclick=()=>{id=ids[(ids.indexOf(id)+ids.length-1)%ids.length];render()}
 $('#right').onclick=()=>{id=ids[(ids.indexOf(id)+1)%ids.length];render()}
 $('#format').onchange=e=>{story=!!e.target.selectedIndex;render()}
 $('#return').onclick=()=>editor()
 function download(blob,file,items,video,zip){
 const a=document.createElement('a');a.download=file;a.href=URL.createObjectURL(blob);a.click()
 if(!example&&blob?.size)activity('export',{cards:items,story,video,zip})
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }
 const filename=()=>'Weybooks-'+(data.year||L('historial',"all-years"))+'-'+titles[id]+'-'+(story?L('historia',"story"):'post')
 $('#png').onclick=async e=>{
 const btn=e.currentTarget
 btn.disabled=true
 const ok=await waitForCovers()
 btn.disabled=false
 if(!ok)return
 draw(canvas,data,id,chosen[id],story,false)
 const file=filename(),cards=[[id,chosen[id]??id%6]];canvas.toBlob(blob=>download(blob,file+'.png',cards,false,false))
 }
 const type=window.MediaRecorder&&['video/mp4;codecs=avc1.42002a','video/mp4','video/webm;codecs=vp8','video/webm'].find(v=>MediaRecorder.isTypeSupported(v))
 const zip=$('#zip'),kind=$('#zipType'),cancel=$('#cancelExport')
 const supported=type&&canvas.captureStream
 if(!supported){video.hidden=true;kind.hidden=true}
 else{
  const ext=type.includes('mp4')?'MP4':'WebM'
  video.textContent+=' · '+ext
  kind.add(new Option(ext,'video'))
 }
 async function runExport(all){
  const motion=!all||kind.value==='video'
  const controller=new AbortController(),signal=controller.signal
  const controls=[...body.querySelectorAll('button:not(:disabled),select')].filter(el=>el!==cancel)
  controls.forEach(el=>el.disabled=true)
  cancel.hidden=false
  cancel.onclick=()=>controller.abort()
  dialog.addEventListener('close',cancel.onclick,{once:true})
  const report=text=>{if(!signal.aborted)msg.textContent=text}
  const file=all?'Weybooks-'+(data.year||L('historial',"all-years"))+'-'+(story?L('historia',"story"):'post')+'-'+kind.selectedOptions[0].text+'.zip':filename()+(type.includes('mp4')?'.mp4':'.webm')
  try{
   report(L('Preparando descarga…',"Preparing download…"))
   let blob
   if(all){
    blob=await exportCollection({data,ids,chosen,story,type:motion?type:null,signal,report})
   }else{
    await ready
    signal.throwIfAborted()
    report(L('Generando vídeo… Mantén la pestaña activa.',"Creating video… Keep this tab active."))
    const out=document.createElement('canvas')
    out.width=1080;out.height=story?1920:1350
    blob=await recordCard(out,data,id,chosen[id]??id%6,type,signal)
   }
   if(!signal.aborted&&dialog.open&&canvas.isConnected)download(blob,file,(all?ids:[id]).map(i=>[i,chosen[i]??i%6]),motion,all)
   report('')
  }catch(error){
   report(L('No se pudo completar la descarga. ',"Could not complete the download. ")+(motion?L('Prueba con PNG.',"Try PNG."):L('Vuelve a intentarlo.',"Please try again.")))
  }finally{
   dialog.removeEventListener('close',cancel.onclick)
   controls.forEach(el=>el.disabled=false)
   cancel.hidden=true
   if(signal.aborted)msg.textContent=''
  }
 }
 zip.onclick=()=>runExport(true)
 video.onclick=()=>runExport(false)
 render()
}

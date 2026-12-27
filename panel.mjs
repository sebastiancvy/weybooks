const shell=`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Weybooks · Estadísticas</title><link rel="icon" href="/favicon.svg">
<style>
@font-face{font-family:D;src:url(/dm-sans-latin-wght-normal.woff2)}@font-face{font-family:F;src:url(/fraunces-latin-wght-normal.woff2)}
*{box-sizing:border-box}body{--bg:#f6f4ec;--card:#fffef9;--fg:#23241e;--muted:#65665c;--line:#dfded4;--red:#cd4023;--green:#116651;margin:0;background:var(--bg);color:var(--fg);font:15px D,sans-serif}body.dark{--bg:#161b19;--card:#222924;--fg:#fff6df;--muted:#c3c7b9;--line:#3a453f;--red:#ff8761;--green:#6ed5ad}
main{max-width:1240px;width:92%;margin:auto;padding-bottom:64px}header,.row,nav{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}header{padding:22px 0;border-bottom:1px solid var(--line)}nav{gap:8px}b,h1,h2,strong{font-family:F,serif;letter-spacing:-.035em;font-weight:560}b{font-size:29px}i{color:var(--red);font-style:normal}h1{font-size:clamp(36px,5vw,64px);margin:35px 0 18px}h2{font-size:24px;margin:0 0 18px}small,p,footer{color:var(--muted);line-height:1.55}small{font-size:13px}button,select,input{font:600 14px D;color:inherit;background:var(--card);border:1px solid var(--line);border-radius:32px;padding:11px 16px;cursor:pointer}button:hover,select:hover{border-color:var(--red)}button.primary{background:var(--fg);color:var(--bg)}button:disabled{opacity:.56}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px;margin:17px 0}.kpis{grid-template-columns:repeat(4,minmax(0,1fr))}
article,.login{background:var(--card);border:1px solid var(--line);border-radius:21px;padding:24px;min-width:0}strong{display:block;font-size:clamp(34px,3.6vw,52px);margin:6px 0}
.kpis article:first-child{background:#124d40;color:#fff3d6;border:0}.kpis article:first-child small{color:#cce8d6}
.list{display:grid;gap:10px}.entry{position:relative;display:flex;justify-content:space-between;gap:15px;padding:9px 8px;isolation:isolate;align-items:center;overflow-wrap:anywhere}.entry:before{content:"";position:absolute;inset:0 auto 0 0;width:var(--bar);background:var(--green);opacity:.11;border-radius:6px;z-index:-1}.entry span:last-child{white-space:nowrap;font-weight:680}.entry small{display:block}.dot{display:inline-block;border-radius:50%;width:13px;height:13px;margin-right:8px}.chart{display:flex;align-items:end;gap:5px;height:205px;margin:25px 0 10px;overflow-x:auto}.bar{flex:1;min-width:14px;background:var(--green);border-radius:6px 6px 1px 1px;text-align:center;position:relative;cursor:pointer}.bar:hover{background:var(--red)}.bar em{position:absolute;left:50%;transform:translateX(-50%);bottom:100%;font:600 12px D}.note{padding:18px;border-left:4px solid var(--red);background:var(--card);border-radius:6px 16px 16px 6px}.login{width:min(92%,435px);margin:14vh auto}.login input,.login button{width:100%;margin:10px 0;padding:14px}.login h1{font-size:40px}footer{font-size:14px;margin-top:24px}#state{color:var(--green)}
@media(max-width:860px){.grid{grid-template-columns:1fr}.kpis{grid-template-columns:repeat(2,minmax(0,1fr))}article{padding:17px}.grid{gap:10px}header button{padding:9px 12px}.kpis article{padding:13px}.kpis strong{font-size:30px;overflow-wrap:anywhere}select,button{padding:10px;font-size:13px}.row h2{margin:0}}
</style><body>`
const brand='<b><i>✳</i> Weybooks</b>'
export const login=bad=>shell+'<form class="login" action="/stats/login" method="post">'+brand+'<h1>Panel privado</h1><label>Token de administrador<input name="token" type="password" autocomplete="current-password" maxlength="64" required></label>'+(bad?'<p>El token no es válido.</p>':'')+'<button class="primary">Entrar</button><small>La sesión se cierra en 8 horas.</small></form>'
export const panel=shell+`<main>
<header>`+brand+`<nav><button id="theme">Modo oscuro</button><form action="/stats/logout" method="post"><button>Salir</button></form></nav></header>
<div class="row"><h1>Estadísticas<i>.</i></h1><nav><select id="period" aria-label="Período"><option value="0">Todo el historial</option><option value="1">Hoy</option><option value="7">7 días</option><option value="30">30 días</option><option value="90">90 días</option><option value="365">365 días</option></select><button id="reload" class="primary">Actualizar</button></nav></div>
<small id="state" role="status">Consultando D1…</small>
<section class="grid kpis" id="metrics"></section>
<article><div class="row"><h2>Actividad</h2><nav><select id="metric" aria-label="Métrica"><option value="generate">Resúmenes</option><option value="share">Enlaces</option><option value="export">Tarjetas</option><option value="import">Goodreads</option></select><select id="grain" aria-label="Agrupación"><option value="1">Diaria</option><option value="7">Semanal</option><option value="month">Mensual</option><option value="hour">Por hora</option></select></nav></div>
<div class="chart" id="chart"></div><div class="row"><small id="start"></small><small id="point"></small><small id="end"></small></div></article>
<div class="grid" id="breakdown"></div>
<article><div class="row"><h2>Historial de KV</h2><button id="sync">Recuperar enlaces antiguos</button></div><p id="archive"></p><small id="syncState"></small><div id="old" class="grid"></div></article>
<footer>Las fechas y horas están en UTC. Cada generación cuenta una vez, incluso si se repite. País, dispositivo e idioma corresponden a generaciones, no a personas únicas. Las descargas indican archivos preparados por el navegador. Un ZIP suma cada tarjeta incluida. Los enlaces cuentan al crearse, aunque nadie los abra. La cobertura excluye fotos personales y consultas incompletas. Las cifras son orientativas y pueden variar por bloqueadores o actividad automatizada.</footer></main>
<script>
const $=id=>document.getElementById(id),fmt=n=>n.toLocaleString('es-MX',{maximumFractionDigits:1})
const cardNames=['Portada','Libros leídos','Páginas leídas','Mis autores','Mi estantería','Entre extremos','Tiempo de lectura','Mes a mes','Mis favoritos','Por colores']
const palette=['Naranja','Azul','Verde','Crema','Carbón','Rosa'],swatches=['#eb502c','#194faf','#144f40','#ffe5ab','#252326','#e9a8bb']
const countryNames=new Intl.DisplayNames(['es'],{type:'region'})
const day=86400000,date=t=>new Date(t).toISOString().slice(0,10)
let data
function el(parent,tag,text,cls){
 const n=document.createElement(tag)
 if(text!=null)n.textContent=text
 if(cls)n.className=cls
 parent.append(n);return n
}
function theme(dark){
 document.body.classList.toggle('dark',dark)
 $('theme').textContent=dark?'Modo claro':'Modo oscuro'
}
theme(localStorage.wbDark==='1')
$('theme').onclick=()=>{const d=!document.body.classList.contains('dark');theme(d);localStorage.wbDark=d?'1':'0'}
async function request(path,method='GET'){
 const res=await fetch('/stats/'+path,{method,cache:'no-store'})
 if(res.status===401)location.replace('/stats')
 if(!res.ok)throw Error('No se pudo consultar el panel. Prueba a actualizar.')
 return res.json()
}
async function load(){
 try{
  data=await request('data')
  $('state').textContent='Actualizado a las '+new Date().toLocaleTimeString('es-MX')+' · Fechas en UTC'
  render()
 }catch(err){$('state').textContent=err.message}
}
$('reload').onclick=load
$('sync').onclick=async()=>{
 $('sync').disabled=true
 let cursor='',added=0,failed=0,total=0
 try{
  do{
   const r=await request('sync?cursor='+encodeURIComponent(cursor),'POST')
   added+=r.added;failed+=r.failed;total+=r.scanned;cursor=r.cursor
   $('syncState').textContent=total+' revisados · '+added+' recuperados · '+failed+' pendientes'
  }while(cursor)
  await load()
 }catch(err){$('syncState').textContent=err.message}finally{$('sync').disabled=false}
}
function sum(rows,k,field){return rows.reduce((a,r)=>a+(r.k===k?r.qty*(field?r[field]:1):0),0)}
function add(map,key,n){map.set(key,(map.get(key)||0)+n)}
function rank(parent,title,values,unit='',colors=false){
 const block=el(parent,'article')
 el(block,'h2',title)
 const list=el(block,'div',null,'list')
 const items=[...values].filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,10)
 if(!items.length)el(list,'small','Sin datos para este período')
 for(const [name,v,caption] of items){
  const row=el(list,'div',null,'entry')
  row.style.setProperty('--bar',100*v/items[0][1]+'%')
  const text=el(row,'span',name)
  if(colors){const dot=document.createElement('i');dot.className='dot';dot.style.background=swatches[palette.indexOf(name)];text.prepend(dot)}
  if(caption)el(text,'small',caption)
  el(row,'span',fmt(v)+unit)
 }
}
function library(parent,rows,old){
 const titles=new Map(),authors=new Map(),miss=new Map()
 for(const b of rows){
  const key=JSON.stringify([b.title,b.author]).toLocaleLowerCase()
  const t=titles.get(key)||{title:b.title,author:b.author,n:0,total:0,rated:0}
  t.n+=b.n;t.total+=b.total;t.rated+=b.rated;titles.set(key,t)
  if(b.author)add(authors,b.author,b.n)
  if(b.miss)add(miss,b.title+' · '+(b.isbn||'Sin ISBN'),b.miss)
 }
 const items=[...titles.values()]
 rank(parent,'Libros más leídos',items.map(t=>[t.title,t.n,t.author]))
 rank(parent,'Autores más leídos',authors)
 rank(parent,'Mejor valorados',items.filter(t=>t.rated).map(t=>[t.title,t.total/t.rated,t.author+' · '+t.rated+' votos']),' ★')
 if(!old)rank(parent,'Portadas faltantes',miss)
}
function render(){
 if(!data)return
 const period=+$('period').value,today=Date.parse(date(Date.now()))
 const all=data.events.filter(r=>r.day)
 const from=period?date(today-(period-1)*day):all.map(r=>r.day).sort()[0]||date(today)
 const prev=period?date(today-(period*2-1)*day):''
 const current=all.filter(r=>r.day>=from),before=all.filter(r=>r.day>=prev&&r.day<from)
 const books=data.books.filter(b=>b.day&&b.day>=from)
 const generated=sum(current,'generate'),count=sum(current,'generate','n')
 const hit=books.reduce((a,b)=>a+b.found,0),miss=books.reduce((a,b)=>a+b.miss,0)
 const kpis=$('metrics'),blocks=$('breakdown')
 kpis.replaceChildren();blocks.replaceChildren()
 function tile(title,value,sub){
  const a=el(kpis,'article')
  el(a,'span',title);el(a,'strong',typeof value==='number'?fmt(value):value);el(a,'small',sub)
 }
 function delta(k,field){
  if(!period)return 'Desde el inicio del registro'
  const a=sum(current,k,field),b=sum(before,k,field)
  return (a>b?'+':'')+fmt(a-b)+' frente al período anterior'
 }
 tile('Resúmenes',generated,delta('generate'))
 tile('Libros',count,generated?fmt(count/generated)+' por resumen':'Sin generaciones')
 tile('Páginas',sum(current,'generate','pg'),delta('generate','pg'))
 tile('Enlaces creados',sum(current,'share'),delta('share'))
 tile('Tarjetas descargadas',sum(current,'export','n'),delta('export','n'))
 tile('Vídeos',sum(current.filter(r=>JSON.parse(r.detail)[0]),'export','n'),'Incluidos en ZIP o sueltos')
 tile('Importaciones Goodreads',sum(current,'import'),fmt(sum(current,'csv'))+' de otros CSV')
 tile('Portadas automáticas',hit+miss?fmt(100*hit/(hit+miss))+' %':'—',fmt(hit)+' de '+fmt(hit+miss)+' búsquedas')
 const readers=new Map()
 for(const r of current)if(r.k==='generate'){
  const key=JSON.parse(r.detail)[0]
  if(key)readers.set(key,Math.max(readers.get(key)||0,r.n))
 }
 const avg=[...readers.values()].reduce((x,y)=>x+y,0)/(readers.size||1)
 const note=el(blocks,'article')
 el(note,'h2','Lectores estimados')
 el(note,'strong',fmt(readers.size))
 el(note,'p',fmt(avg)+' libros por lector estimado · '+fmt(count/(generated||1))+' por resumen')
 el(note,'small','Una visita por pestaña hasta recargar. Si se generan varios resúmenes en la misma visita, se usa el de más libros para este promedio.')
 const byCountry=new Map(),device=new Map(),language=new Map(),formats=new Map(),cards=new Map(),colors=new Map(),hours=new Map()
 for(const r of current){
  if(r.k==='generate'){
   let country='Sin identificar'
   try{if(r.country)country=countryNames.of(r.country)}catch{}
   add(byCountry,country,r.qty);add(device,r.device,r.qty);add(language,r.lang==='EN'?'Inglés':'Español',r.qty);add(hours,String(r.h).padStart(2,'0')+' h',r.qty)
  }
  if(r.k==='export'){
   const [,story,selected]=JSON.parse(r.detail)
   add(formats,story?'Historia · Instagram':'Post · Facebook',r.n*r.qty)
   for(const [i,p] of selected){add(cards,cardNames[i],r.qty);add(colors,palette[p],r.qty)}
  }
 }
 library(blocks,books,false)
 rank(blocks,'Tarjetas más descargadas',cards)
 rank(blocks,'Colores descargados',colors,'',true)
 rank(blocks,'Formatos',formats);rank(blocks,'Idiomas',language)
 rank(blocks,'Países',byCountry);rank(blocks,'Dispositivos',device)
 rank(blocks,'Horas de mayor actividad · UTC',hours)
 const g=$('grain').value,k=$('metric').value,series=new Map()
 function group(d){return g==='month'?d.slice(0,7):g==='7'?date(Date.parse(d)-((new Date(d).getUTCDay()+6)%7)*day):d}
 if(g==='hour'){for(let i=0;i<24;i++)series.set(i+' h',0)}
 else for(let d=Date.parse(from);d<=today;d+=day)series.set(group(date(d)),0)
 for(const r of current)if(r.k===k)add(series,g==='hour'?r.h+' h':group(r.day),r.qty*(k==='export'?r.n:1))
 const chart=$('chart');chart.replaceChildren()
 const peak=Math.max(1,...series.values())
 $('start').textContent=[...series.keys()][0];$('end').textContent=[...series.keys()].at(-1)
 $('point').textContent=fmt(sum(current,k,k==='export'?'n':null))+' en total'
 for(const [x,y] of series){
  const bar=el(chart,'div',null,'bar')
  bar.style.height=Math.max(2,170*y/peak)+'px'
  bar.title=x+' · '+fmt(y)
  bar.onmouseenter=bar.onclick=()=>$('point').textContent=bar.title
  if(series.size<28||y===peak)el(bar,'em',fmt(y))
 }
 chart.scrollLeft=chart.scrollWidth
 const history=data.events.filter(r=>r.k==='archive')
 $('archive').textContent=fmt(sum(history,'archive'))+' enlaces anteriores · '+fmt(sum(history,'archive','n'))+' libros · '+fmt(sum(history,'archive','pg'))+' páginas. Sin fecha de creación verificable. Se muestran aparte, sin aplicar el filtro ni sumarlos a las generaciones nuevas.'
 $('old').replaceChildren()
 if(history.length){
  library($('old'),data.books.filter(b=>!b.day),true)
  const oldFormats=new Map()
  for(const r of history)add(oldFormats,JSON.parse(r.detail)[0]?'Historia':'Post',r.qty)
  rank($('old'),'Formato de enlaces anteriores',oldFormats)
 }
}
for(const id of ['period','metric','grain'])$(id).onchange=render
load()
</script>`

const YEAR=new Date().getFullYear()
const themes=[['#eb502c','#fff1cc'],['#194faf','#fff2ce'],['#144f40','#f9eabb'],['#ffe5ab','#232221'],['#252326','#ffeddb'],['#e9a8bb','#491b33']]
const colors=['#173d82','#ffbf38','#f4dcbc','#291f29','#eb775e','#20715c','#a6c6ed','#942e3c','#ffd34b','#1e293d','#efa7b7','#217d8b','#f7e4c4','#d34523','#42417a']
const num=x=>x.toLocaleString(english?'en-US':'es-ES',{useGrouping:'always',maximumFractionDigits:1})
const spanishTitles=['Portada','Libros leídos','Páginas leídas','Mis autores','Mi estantería','Entre extremos','Tiempo de lectura','Mes a mes','Mis favoritos','Por colores']
const englishTitles=['Cover','Books read','Pages read','My authors','My bookshelf','Longest and shortest','Reading time','Month by month','My favorites','By color']
let titles=english?englishTitles:spanishTitles
const demoBooks='La Odisea|Rayuela|Jane Eyre|Cien años de soledad|Dune|La casa de los espíritus|El principito|1984|La metamorfosis|El gran Gatsby|Orgullo y prejuicio|Pedro Páramo|El extranjero|Mujercitas|La tregua|El Aleph|Emma|La ciudad y los perros|Seda|El túnel|Ficciones|Persuasión|El Hobbit|El retrato de Dorian Gray'.split('|').map((title,i)=>({title,author:'Homero|Julio Cortázar|Charlotte Brontë|Gabriel García Márquez|Frank Herbert|Isabel Allende|Antoine de Saint-Exupéry|George Orwell|Franz Kafka|F. Scott Fitzgerald|Jane Austen|Juan Rulfo|Albert Camus|Louisa May Alcott|Mario Benedetti|Jorge Luis Borges|Jane Austen|Mario Vargas Llosa|Alessandro Baricco|Ernesto Sabato|Jorge Luis Borges|Jane Austen|J. R. R. Tolkien|Oscar Wilde'.split('|')[i],pages:[416,600,512,496,784,448,96,328,128,208,432,144,160,768,208,224,560,448,128,160,216,320,320,304][i],year:YEAR,month:(i*i+3*i+Math.floor(i/4))%12+1,rating:5-i%3}))
const demo={name:'Clara Ruiz',social:'@claralee',year:YEAR,books:demoBooks}
const noise=document.createElement('canvas')
noise.width=noise.height=256
const nx=noise.getContext('2d'),pixels=nx.createImageData(256,256)
for(let k=0;k<pixels.data.length;k+=4){pixels.data.fill(Math.random()*255,k,k+3);pixels.data[k+3]=255}
nx.putImageData(pixels,0,0)
document.body.style.setProperty('--grain','url('+noise.toDataURL()+')')
function stats(profile){
 const {books}=profile,known=books.filter(b=>b.pages).sort((a,b)=>b.pages-a.pages)
 const authors=new Map(),months=Array(12).fill(0)
 for(const b of books){
 const author=b.author?.trim().replace(/\s+/g,' ').normalize('NFC')
 if(author){
  const key=author.toLocaleLowerCase('es')
  if(!authors.has(key))authors.set(key,{name:author,books:[]})
  authors.get(key).books.push(b)
 }
 if(b.month)months[b.month-1]++
 }
 const ranked=[...authors.values()].sort((a,b)=>b.books.length-a.books.length)
 const leaders=ranked.filter(a=>a.books.length===ranked[0].books.length)
 const rated=books.filter(b=>b.rating).sort((a,b)=>b.rating-a.rating)
 const favorites=rated.slice(0,5)
 for(const b of books){
  if(favorites.length===5)break
  if(!b.rating)favorites.push(b)
 }
 const available=[true,true,known.length,ranked.length,true,known.length>1,known.length,months.some(Boolean),books.length,true]
 return {...profile,known,ranked,leaders,featured:leaders[0],rated,favorites,months,total:known.reduce((a,b)=>a+b.pages,0),available:titles.map((_,i)=>i).filter(i=>available[i])}
}
// Se conserva el orden de lectura y una escala común a todas las filas.
function pageLayout(books){
 const count=Math.ceil(books.length/20)
 const rows=[]
 let remaining=books.reduce((s,b)=>s+b.pages,0),start=0
 for(let r=0;r<count;r++){
  const target=remaining/(count-r)
  let sum=0,end=start
  while(end<books.length-(count-r-1)){
   const next=sum+books[end].pages
   if(end>start&&r<count-1&&Math.abs(next-target)>Math.abs(sum-target))break
   sum=next
   end++
  }
  rows.push({list:books.slice(start,end),sum,start})
  remaining-=sum
  start=end
 }
 const scale=rows.reduce((s,row)=>Math.min(s,1080/row.sum,220*books.length/row.sum),Infinity)
 return rows.map(row=>({...row,scale}))
}
const brandMark=new Path2D(document.querySelector('.brand path').getAttribute('d'))
function signCard(c,color,baseline){
 c.save()
 c.globalAlpha=.86
 c.fillStyle=color
 c.textAlign='right'
 c.font='650 34px F'
 const width=c.measureText('Weybooks').width
 c.fillText('Weybooks',1016,baseline)
 c.translate(1016-width-49,baseline-29)
 c.scale(.86,.86)
 c.fill(brandMark)
 c.restore()
}
function ease(time,start=0,end=1){
 const u=Math.max(0,Math.min(1,(time-start)/(end-start)))
 return u*u*(3-2*u)
}
function paint(canvas,data,id,palette=id%6,time=1){
 const t=ease(time,0,.85)
 const c=canvas.getContext('2d'),H=canvas.height,[bg,fg]=themes[palette]
 const {books,year,name,social,known,total,ranked,rated,months}=data,n=books.length
 const extra=H-1350
 function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 function txt(s,x,y,size,max=950,color=fg,font='600 F',center=false){
 c.fillStyle=color;c.textAlign=center?'center':'left'
 c.font=font.split(' ').slice(0,-1).join(' ')+' '+size+'px '+(font.endsWith('DM')?'DM':'F')
 c.fillText(String(s),x,y,max)
 }
 function line(s,y,size=55,font='500 DM',max=930){txt(s,540,y,size,max,fg,font,true)}
 function shorten(s,len){
 if(s.length<=len)return s
 const simple=s.split(/: | \(/)[0]
 return simple.length<=len?simple:simple.slice(0,len-1).trimEnd()+'…'
 }
 function star(x,y,r,k=4,color=fg){
 c.fillStyle=color;c.beginPath()
 for(let i=0;i<k*2;i++){const a=i*Math.PI/k,d=i%2?r*.26:r;c.lineTo(x+d*Math.cos(a),y+d*Math.sin(a))}
 c.closePath();c.fill()
 }
 function shelf(list,bottom,height,offset=0,row=null){
 const grid=id===9,authorShelf=id===3
 const step=Math.min(authorShelf?426:200,(grid?1000:1080)/list.length)
 const gap=grid||authorShelf?Math.min(authorShelf?6:4,step*.06):0
 let cursor=(1080-(row?row.sum*row.scale:list.length*step))/2
 c.save()
 c.beginPath();c.rect(0,bottom-height,1080,height);c.clip()
 list.forEach((b,j)=>{
 const i=(j+offset)%15,variation=[.84,.95,.78,.99,.89,.82,.96,.9,.77,.98,.84,.94,.8,1,.89][i]
 const h=height*(authorShelf ? [1,.86,.94,.8,.97,.9][j%6] : grid ? .57+.43*variation : variation)
 const w=row?b.pages*row.scale:step-gap
 const delay=.04+.28*(j/Math.max(1,list.length-1))+.035*(offset%3)
 const rise=ease(time,delay,delay+.6)
 const x=cursor+gap/2,y=bottom-h*rise
 cursor+=row?w:step
 c.save();c.translate(x,y)
 if(row){c.beginPath();c.rect(0,0,w,h);c.clip()}
 const tone=bookTone(b),u=Math.min(85,w,h*.23),col=tone.text
 box(0,0,w,h,tone.fill)
 if(!grid&&!row&&!authorShelf){box(0,0,4,h,'#0002');box(5,0,2,h,'#fff3')}
 const img=coverOf(b),band=height*(authorShelf ? .46 : grid ? .39 : .365)
 if(img){
 const scale=Math.max(w/img.width,band/img.height)
 const sw=w/scale,sh=band/scale
 c.drawImage(img,(img.width-sw)/2,(img.height-sh)*.72,sw,sh,0,h-band,w,band)
 }else{
 if(!grid&&!row&&!authorShelf)for(const a of [.11,.18])box(6,h-u*a,w-12,3,col)
 star(w/2,h-u*.62,u*.29,4+i%5,col)
 }
 if(grid||row||authorShelf){
 c.strokeStyle=tone.light>.5?'#271a1250':'#ffffff44'
 c.lineWidth=Math.min(2,w*.04)
 c.strokeRect(0,0,w,h)
 }else for(const a of [.11,.18])box(6,u*a,w-12,3,col)
 const base=img?h-band-Math.min(13,u*.16):h-Math.min(h*.28,u*1.1)
 c.translate(w*.5,base);c.rotate(-Math.PI/2)
 const room=Math.max(1,base-(grid?u*.18:u*.26+8))
 const title=shorten(b.title.split(authorShelf?/ \(|: | \/ /:' / ')[0],grid?Math.max(12,Math.min(32,Math.round(room/7))):authorShelf&&w>85?50:32)
 if(authorShelf&&w>85){
  const words=title.split(' ')
  const lines=['']
  const limit=Math.max(10,Math.ceil(title.length/3)+1)
  for(const word of words){
   const last=lines.length-1
   if(last<2&&lines[last]&&lines[last].length+word.length+1>limit)lines.push(word)
   else lines[last]=(lines[last]+' '+word).trim()
  }
  const size=Math.min(w*.82/lines.length,room*.27,102)
  lines.forEach((s,k)=>txt(s,0,size*(k-(lines.length-1)/2+.32),size,room,col))
  c.restore()
  return
 }
 if(title.length>(grid?12:17)&&w>32&&(!row||w<room*.6)){
 const cut=title.lastIndexOf(' ',Math.ceil(title.length*.63))
 const pos=cut>0?cut:Math.ceil(title.length/2)
 txt(title.slice(0,pos),0,-w*.04,Math.min(w*.36,room*.17),room,col)
 txt(title.slice(pos).trim(),0,w*.33,Math.min(w*.36,room*.17),room,col)
 }else{
 const size=Math.min(w*.5,room*.25)
 txt(title,0,row?size*.34:w*.17,size,room,col)
 }
 c.restore()
 })
 c.restore()
 }
 box(0,0,1080,H,bg)
 c.save()
 const intro=ease(time,0,.48)
 c.translate(0,extra*.32+52*(1-intro));c.globalAlpha=intro
 if(id!==0){
   txt(social||name,64,96,35,331,fg,'600 DM')
   txt(year?L('Mi año en libros · ',"My year in books · ")+year:L('Mis lecturas',"My books"),592,95,30,336,fg,'500 DM',true)
 box(64,135,952,3,fg)
 }
 const count=num(Math.round(t*n)),pages=num(Math.round(t*total))
 const note=known.length===n?'': ' · '+known.length+L(' de '," of ")+n+L(' con páginas'," with page counts")
 switch(id){
 case 9:
 txt(english?(n===1?'My book in color':num(n)+' books by color'):n===1?'Mi libro, a color':'Los '+num(n)+', por colores',42,264,109,996,fg,'550 F')
 break
 case 0:
 line(year?L('Mi año',"My year"):L('Mi vida',"My"),222,166,'540 F')
 line(english?(year?'in books':'reading life'):'en libros',391,166,'italic 525 F')
 star(144,165,61);star(927,293,64);star(969,204,25)
 line(year||L('lectora','in books'),715,year?390:245,'570 F',935)
 line([name,social].filter(Boolean).join('   ·   '),801,41,'600 DM',890)
 break
 case 1:
 line(count,554,440,'580 F')
 line(n===1?L('libro leído',"book read"):L('libros leídos',"books read"),706,132,'italic 560 F')
 line(ranked.length?ranked.length+' '+(ranked.length===1?L('autor',"author"):L('autores',"authors"))+L(' en mi estantería'," on my shelf"):(year?L('Mis lecturas de ',"My books in ")+year:L('Mi biblioteca',"My library")),825)
 break
 case 2:{
 const compact=known.length>20
 line(pages,compact?374:460,compact?235:290,'600 F')
 line(L('páginas leídas',"pages read"),compact?484:596,compact?100:122,'italic 550 F')
 const equivalent=Math.round(total/30)/10
 const comparison=equivalent>=2
  ?L('Como leer '+num(equivalent)+' libros de 300 páginas.','Like reading '+num(equivalent)+' books of 300 pages each.')
  :L('Cada página me llevó un poco más lejos.','Every page took me a little further.')
 line(comparison,compact?566:706,45)
 line(num(Math.round(total/known.length))+L(' pág. por libro · ≈ '," pages per book · ≈ ")+num(total*250)+L(' palabras'," words")+note,compact?626:771,41)
 break
 }
 case 3:{
 const {featured,leaders}=data
 const count=featured.books.length,second=ranked[1]
 const label=leaders.length>1?L('Entre mis autores más leídos',"One of my most-read authors"):year?L('Mi autor del año',"My author of the year"):L('Mi autor más leído',"My most-read author")
 txt(label,64,222,49,952,fg,'500 DM')
 txt(featured.name,58,376,150,962,fg,'560 F')
 let caption=count===1?L('1 libro',"1 book"):num(count)+L(' libros'," books")
 if(leaders.length>1)caption+=' · '+leaders.length+L(' autores en primer lugar'," authors tied for first")
 else if(second){
  const tied=ranked.filter(a=>a.books.length===second.books.length).length
  caption+=english?(tied===1?'. Next: '+second.name+' with '+second.books.length+'.':'. Then '+tied+' authors with '+second.books.length+' each.'):tied===1?'. Le sigue '+second.name+' con '+second.books.length+'.':'. Le siguen '+tied+' autores con '+second.books.length+' cada uno.'
 }
 txt(caption,64,462,46,952,fg,'500 DM')
 break
 }
 case 4:
 line(L('Mi estantería',"My bookshelf"),328,126,'540 F')
 line(n===1?L('Un libro, un mundo',"One book, one world"):n+L(' historias en color'," stories in color"),427)
 break
 case 5:{
 const pitch=573+extra*.19,coverH=pitch-86,coverW=334+extra*.09
 box(64,145+pitch,952,2,fg+'88')
 shelfBooks(data,id).forEach((b,i)=>{
  const img=coverOf(b),progress=ease(time,.22*i,.76+.22*i)
  const x=64+coverW+54,right=1016-x
  c.save()
  c.globalAlpha=progress
  c.translate(0,188+i*pitch+60*(1-progress))
  if(img){
   const scale=Math.min(coverW/img.width,coverH/img.height)
   const w=img.width*scale,h=img.height*scale
   c.drawImage(img,64+(coverW-w)/2,(coverH-h)/2,w,h)
  }else{
   box(64,0,coverW,coverH,i?'#edb952':'#2a3562')
   star(64+coverW/2,coverH*.45,coverW*.26,8,i?'#29241b':'#fff0cf')
   txt(L('Sin portada',"No cover"),64+coverW/2,coverH*.84,36,coverW-30,i?'#29241b':'#fff0cf','500 DM',true)
  }
  txt(i?L('El más corto',"Shortest book"):L('El más largo',"Longest book"),x,coverH*.12,66,right,fg,'550 F')
  txt(num(Math.round(b.pages*progress)),x-6,coverH*.51,coverH*.4,right,fg,'600 F')
  txt(b.pages===1?L('página',"page"):L('páginas',"pages"),x,coverH*.64,51,right,fg,'500 DM')
  const title=shorten(b.title.split(/ \(| \/ /)[0],42)
  const cut=title.length>21?title.lastIndexOf(' ',24):-1
  if(cut>0)txt(title.slice(0,cut),x,coverH*.79,49,right,fg,'italic 550 F')
  txt(title.slice(cut+1),x,coverH*.89,49,right,fg,'italic 550 F')
  txt((b.author||'').trim().replace(/\s+/g,' '),x,coverH*.99,36,right,fg,'500 DM')
  c.restore()
 })
 break
 }
 case 6:
  line(num(Math.round(t*total/30)),465,290,'560 F')
  line(L('horas leyendo',"hours reading"),606,120,'italic 550 F')
  line('≈ '+num(total/720)+L(' días enteros'," full days"),714,62)
  line(L('Estimación a 30 páginas por hora',"Estimated at 30 pages per hour")+note,790,44)
 break
 case 7:
 line(L('Mes a mes',"Month by month"),310,132,'550 F')
 const best=Math.max(...months)
 const monthName=monthsList()[months.indexOf(best)]
 line(monthName+' · '+best+(best===1?L(' libro terminado'," book finished"):L(' libros terminados'," books finished"))+L(' · máximo mensual'," · best month"),397,48)
 months.forEach((v,i)=>{
 let y=494+i*(68+extra*.027)
 txt(monthsList()[i].slice(0,3),67,y,38)
 box(175,y-38,732,39,fg+'22');box(175,y-38,732*ease(time,.035*i,.61+.035*i)*v/Math.max(...months),39,colors[i])
 txt(v,936,y,42,82)
 });break
 case 8:{
 const picks=data.favorites,second=picks.length>2
 const heading=picks.length===5&&year?L('Mis cinco del año',"My top five"):picks.length===1?L('Mi favorito',"My favorite"):L('Mis favoritos',"My favorites")
 txt(heading,60,265,114,960,fg,'540 F')
 picks.forEach((b,i)=>{
  const lower=i>=2,cols=lower?picks.length-2:Math.min(2,picks.length)
  const slot=966/cols,large=!second&&cols===1
  const height=large?790+extra*.38:lower?340+extra*.14:445+extra*.22
  const width=Math.min(height*.71,slot*.76)
  const x=57+slot*(lower?i-2:i)+(slot-width)*.14
  const y=(lower?880+extra*.34:315+extra*.04)+(!second&&!large?165:0)
  const img=coverOf(b),size=cols===3?35:41
  const progress=ease(time,i*.105,.57+i*.105)
  c.save()
  c.globalAlpha=progress
  c.translate(x,y+90*(1-progress))
  if(img){
   const scale=Math.min(width/img.width,height/img.height)
   const w=img.width*scale,h=img.height*scale
   c.drawImage(img,(width-w)/2,height-h,w,h)
  }else{
   box(0,0,width,height,colors[i])
   star(width/2,height*.38,width*.2,8,i===1||i===2||i===4?'#281f1c':'#fff1cf')
   txt(shorten(b.author||L('Sin portada',"No cover"),24),width/2,height*.8,size,width*.84,i===1||i===2||i===4?'#281f1c':'#fff1cf','600 DM',true)
  }
  const rankSize=cols===3?108:148
  txt(i+1,width+12,rankSize*.78,rankSize,slot-width-23,palette===4?'#ed7754':fg,'italic 600 F')
  const title=shorten(b.title.split(/ \(|: | \/ /)[0],cols===3?30:46)
  const limit=cols===3?15:22
  let cut=title.lastIndexOf(' ',limit)
  if(title.length<=limit||cut<4)cut=title.length
  const first=title.slice(0,cut),last=title.slice(cut).trim()
  txt(first,0,height+size+9,size,slot-25,fg,'600 DM')
  if(last)txt(last,0,height+size*2+13,size,slot-25,fg,'600 DM')
  c.restore()
 })
 break
 }
 }
 c.restore()
 if([0,1,6].includes(id))shelf(books.slice(0,13),H,485+extra*.53,id)
 if(id===3){
  const list=shelfBooks(data,3),rows=Math.ceil(list.length/11)
  const height=(835+extra*.65)/rows
  for(let r=0;r<rows;r++){
   const start=Math.round(r*list.length/rows)
   shelf(list.slice(start,Math.round((r+1)*list.length/rows)),H-(rows-r-1)*height,height*.985,start)
  }
 }
 if(id===2){
  const rows=pageLayout(shelfBooks(data,2))
  const rh=((rows.length>1?684:526)+extra*.62)/rows.length
  rows.forEach((row,i)=>shelf(row.list,H-(rows.length-1-i)*rh,rh*.98,row.start,row))
 }
 if(id===4){
 const list=books,rows=Math.min(Math.ceil(n/12),Math.ceil(Math.sqrt(n/4))),cols=Math.ceil(list.length/rows),h=(H-490-extra*.32)/rows
 for(let j=0;j<rows;j++)shelf(list.slice(j*cols,(j+1)*cols),H-(rows-j-1)*h,h-14,j*cols)
 }
 if(id===9){
 const list=byColor(books),top=306+extra*.32,space=H-top-34
 const rows=Math.max(1,Math.round(Math.sqrt(n*space/(1000*3.55))))
 const rh=space/rows
 for(let row=0;row<rows;row++){
  const start=Math.round(row*n/rows),end=Math.round((row+1)*n/rows)
  shelf(list.slice(start,end),top+(row+1)*rh,rh*.966,start)
 }
 }
 signCard(c,fg,(id===0?66:95)+extra*.32)
 c.globalAlpha=.085;c.fillStyle=c.createPattern(noise,'repeat');c.fillRect(0,0,1080,H);c.globalAlpha=1
}
function draw(canvas,data,id,palette=id%6,story=false,animate=true){
 cancelAnimationFrame(canvas.frame)
 canvas.width=1080;canvas.height=story?1920:1350
 canvas.setAttribute('aria-label',titles[id])
 const start=performance.now()
 function frame(now){
 const t=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?Math.min(1,Math.max(0,(now-start)/900)):1
 canvas.moving=t<1
 paint(canvas,data,id,palette,t)
 if(t<1)canvas.frame=requestAnimationFrame(frame)
 }
 frame(start)
}


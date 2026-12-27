let english=new URLSearchParams(location.search).get('lang')==='en'
const L=(es,en)=>english?en:es
const monthsList=()=>L('Enero Febrero Marzo Abril Mayo Junio Julio Agosto Septiembre Octubre Noviembre Diciembre','January February March April May June July August September October November December').split(' ')
const words={
 'Cómo funciona':'How it works','Ayuda':'Help','Edición':'Edition','Tu año':'Your year','en':'in','libros':'books',
 'Convierte tus lecturas en tarjetas animadas con estadísticas, curiosidades y tus libros favoritos.':'Turn your reading into animated cards with stats, fun facts and your favorite books.',
 'Crear mi resumen':'Create my recap','Ver ejemplo':'See example','Agrega tus libros':'Add your books',
 'Importa tu CSV de Goodreads, busca títulos o añádelos a mano.':'Import your Goodreads CSV, search for books or add them by hand.',
 'Personaliza tu resumen':'Make it yours','Elige el año, añade tu nombre y dale tu color a cada tarjeta.':'Choose a year, add your name and pick a color for each card.',
 'Descarga y comparte':'Download and share','Guarda tus tarjetas para Facebook o las historias de Instagram.':'Save your cards as Facebook posts or Instagram Stories.',
 'Hecho con':'Made with','por':'by','Cambiar tema':'Change theme','Idioma':'Language','Abrir ejemplo':'Open example','Anterior':'Previous','Siguiente':'Next','Cerrar':'Close'
}
const staticLabels=[]
for(const el of document.querySelectorAll('header *,main *,footer,dialog > button')){
 for(const n of el.childNodes){
  if(n.nodeType!==3)continue
  const key=n.data.trim()
  if(words[key]){
   const original=n.data
   staticLabels.push(()=>n.data=original.replace(key,L(key,words[key])))
  }
 }
 for(const attr of ['aria-label','title']){
  const key=el.getAttribute(attr)
  if(words[key])staticLabels.push(()=>el.setAttribute(attr,L(key,words[key])))
 }
}
function translateHome(){
 document.documentElement.lang=L('es','en')
 document.title='Weybooks · '+L('Tu año en libros','Your year in books')
 document.querySelector('#language').value=document.documentElement.lang
 staticLabels.forEach(update=>update())
}
translateHome()
function englishHelp(){
 return `<h2>Help</h2>
 <details open><summary>How do I import from Goodreads?</summary><p>Open <a href="https://www.goodreads.com/review/import" target="_blank" rel="noopener">Import and Export</a>, choose Export Library and download your CSV. In “Create my recap”, choose “Import CSV”.</p></details>
 <details><summary>Which books count?</summary><p>Only finished books count. The year comes from the finish date. Undated books appear under “All years”. Each row counts once. A compatible CSV can use Title, Author, Pages, Date Read (YYYY-MM-DD) and Rating (1 to 5). Without a status column all rows are treated as read.</p></details>
 <details><summary>How are the stats calculated?</summary><p>Only known page counts are included. Estimates use 250 words per page and 30 pages an hour. Ties follow your list order.</p></details>
 <details><summary>How are colors sorted?</summary><p>Each spine uses the dominant cover color. “By color” includes every book in the selected period, with neutral colors and missing covers at the end. You can upload a cover when editing a book.</p></details>
 <details><summary>What happens to my data?</summary><p>We measure generations, imports and downloads, country, device, language and daily totals by title, author, ISBN, cover availability and rating. Analytics exclude reader names, IP addresses and CSV files. Your list stays in this tab until you reload. Cover requests can send ISBNs, titles and authors to Open Library, Google Books and Apple Books. When catalogs fail, the Worker checks Amazon by ISBN before looking in R2. Missing covers can be requested from Goodreads using the public book ID. Sharing saves your recap in Cloudflare KV to create a short link. Anyone with a recap link can read the included profile and book details. The original CSV, reviews and private notes are excluded.</p></details>`
}

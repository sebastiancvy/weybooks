const fps=30,seconds=4,motionSeconds=2.4
// Cada fotograma tiene su propio tiempo de presentación, independiente de la carga del equipo.
async function encodeMP4(out,data,key,color,signal){
 const {width,height}=out
 const config={codec:'avc1.42002a',width,height,framerate:fps,bitrate:9000000,
  latencyMode:'realtime',avc:{format:'avc'}}
 if(!(await VideoEncoder.isConfigSupported(config)).supported)throw Error('H.264 no disponible')
 const target=new Mp4Muxer.ArrayBufferTarget()
 const muxer=new Mp4Muxer.Muxer({target,video:{codec:'avc',width,height,frameRate:fps},fastStart:'in-memory'})
 let failure,written=0
 const encoder=new VideoEncoder({
  output(chunk,metadata){
   try{muxer.addVideoChunk(chunk,metadata);written++}catch(err){failure=err}
  },
  error(err){failure=err}
 })
 const stamp=i=>Math.round(i*1000000/fps)
 try{
  encoder.configure(config)
  for(let i=0;i<fps*seconds;i++){
   signal.throwIfAborted()
   if(failure)throw failure
   if(i<=fps*motionSeconds)paint(out,data,key,color,i/(fps*motionSeconds))
   const frame=new VideoFrame(out,{timestamp:stamp(i),duration:stamp(i+1)-stamp(i)})
   try{encoder.encode(frame,{keyFrame:i%(fps*2)===0})}finally{frame.close()}
   if(encoder.encodeQueueSize>6)await encoder.flush()
   if(i%5===4)await new Promise(resolve=>setTimeout(resolve,0))
  }
  await encoder.flush()
  if(failure)throw failure
  if(written!==fps*seconds)throw Error('Faltan fotogramas')
  muxer.finalize()
  return new Blob([target.buffer],{type:'video/mp4'})
 }finally{if(encoder.state!=='closed')encoder.close()}
}

async function recordCard(out,data,key,color,type,signal){
 await document.fonts.ready
 signal.throwIfAborted()
 if(type.includes('mp4')&&window.VideoEncoder&&window.VideoFrame&&window.Mp4Muxer){
  try{return await encodeMP4(out,data,key,color,signal)}
  catch(error){
   signal.throwIfAborted()
   console.warn('Se usará la grabación en tiempo real.',error)
  }
 }
 return captureCard(out,data,key,color,type,signal)
}
function captureCard(out,data,key,color,type,signal){
 paint(out,data,key,color,0)
 return new Promise((resolve,reject)=>{
  const chunks=[],stream=out.captureStream(fps)
  let frame,recorder
  function stop(){
   cancelAnimationFrame(frame)
   signal.removeEventListener('abort',abort)
   if(recorder?.state==='recording')recorder.stop()
   stream.getTracks().forEach(track=>track.stop())
  }
  function fail(error){reject(error);stop()}
  function abort(){fail(signal.reason)}
  try{
   recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:8000000})
   recorder.ondataavailable=e=>chunks.push(e.data)
   recorder.onerror=e=>fail(e.error)
   recorder.onstop=()=>{
    stop()
    const blob=new Blob(chunks,{type})
    if(blob.size)resolve(blob)
    else reject(Error('Vídeo vacío'))
   }
   signal.addEventListener('abort',abort,{once:true})
   recorder.start()
   const start=performance.now()
   function loop(now){
    try{
     const elapsed=Math.max(0,(now-start)/1000)
     paint(out,data,key,color,Math.min(elapsed/motionSeconds,1))
     if(elapsed<seconds)frame=requestAnimationFrame(loop)
     else recorder.stop()
    }catch(e){fail(e)}
   }
   frame=requestAnimationFrame(loop)
  }catch(e){fail(e)}
 })
}

async function exportCollection({data,ids,chosen,story,type,signal,report}){
 const books=new Set(ids.flatMap(key=>shelfBooks(data,key)))
 let loaded=0
 await Promise.all([...books].map(async book=>{
  await loadCover(book)
  signal.throwIfAborted()
  report(L('Revisando portadas… ',"Checking covers… ")+(++loaded)+' / '+books.size)
 }))
 await document.fonts.ready
 const out=document.createElement('canvas')
 out.width=1080;out.height=story?1920:1350
 const files={},ext=type?(type.includes('mp4')?'mp4':'webm'):'png'
 try{
  for(const [index,key] of ids.entries()){
   signal.throwIfAborted()
   report((index+1)+' / '+ids.length+' · '+titles[key]+(type?L(' · Mantén la pestaña activa.'," · Keep this tab active."):''))
   const color=chosen[key]??key%6
   let blob
   if(type)blob=await recordCard(out,data,key,color,type,signal)
   else{
    paint(out,data,key,color)
    blob=await new Promise(resolve=>out.toBlob(resolve,'image/png'))
   }
   if(!blob?.size)throw Error('Tarjeta vacía')
   const filename=String(index+1).padStart(2,'0')+' - '+titles[key]+'.'+ext
   files[filename]=new Uint8Array(await blob.arrayBuffer())
  }
  signal.throwIfAborted()
  report(L('Preparando ZIP…',"Preparing ZIP…"))
  // PNG y vídeo ya vienen comprimidos.
  return new Blob([fflate.zipSync(files,{level:0})],{type:'application/zip'})
 }finally{out.width=out.height=0}
}

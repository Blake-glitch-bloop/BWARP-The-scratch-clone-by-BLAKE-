import {art} from './art.js'
import {handles,findNode,moveNode,removeNode,insertNode,toggleCurve} from './reshape.js'
let clipboard=[]
import {editableSvg,imageLayer,render,drawing,hit,bounds,matrixArray} from './vector.js'

export function surface(width=960,height=720){
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  return canvas
}
export async function loadImage(url){
  const img=new Image()
  img.src=url
  await img.decode()
  return img
}
export async function raster(bytes,type,centerX,centerY,resolution=1){
  const url=URL.createObjectURL(new Blob([bytes],{type}))
  try{
    const img=await loadImage(url)
    const w=img.naturalWidth,h=img.naturalHeight
    const x=Number.isFinite(centerX)?centerX:w/2,y=Number.isFinite(centerY)?centerY:h/2
    const width=2*Math.max(x,w-x),height=2*Math.max(y,h-y)
    if(!w||!h||width>8192||height>8192)throw Error('Costume dimensions are too large.')
    const scale=Math.min(2/resolution,1800/Math.max(width,height))
    const canvas=surface(Math.ceil(width*scale),Math.ceil(height*scale))
    const ctx=canvas.getContext('2d')
    ctx.scale(scale,scale)
    ctx.drawImage(img,width/2-x,height/2-y)
    const item={image:canvas.toDataURL(),width:Math.min(2000,width/resolution),height:Math.min(2000,height/resolution)}
    if(type==='image/svg+xml'){
      const text=typeof bytes==='string'?bytes:new TextDecoder().decode(bytes)
      const left=480-item.width,top=360-item.height
      const vector=editableSvg(text,w,h,left+(width-2*x)/resolution,top+(height-2*y)/resolution,2/resolution)
      item.vector=vector||[imageLayer(item.image,left,top,2*item.width,2*item.height)]
      item.view=[left,top,2*item.width,2*item.height]
    }
    return item
  }finally{URL.revokeObjectURL(url)}
}
export async function costumesFor(s){
  if(s.costumes)return s.costumes
  return Promise.all([0,1].map(async pose=>{
    const svg=art({...s,pose}).replace('<svg ','<svg width="110" height="106" ')
    const image=await raster(svg,'image/svg+xml')
    return {...image,name:'costume'+(pose+1)}
  }))
}
export function cropped(canvas,background=false,vector){
  const {width:w,height:h}=canvas
  if(background)return {image:canvas.toDataURL(),width:480,height:360,...vector?{vector,view:[0,0,w,h]}:{}}
  const pixels=canvas.getContext('2d').getImageData(0,0,w,h).data
  let l=w,t=h,r=-1,b=-1
  for(let i=3;i<pixels.length;i+=4){
    if(!pixels[i])continue
    const x=(i>>2)%w,y=Math.floor((i>>2)/w)
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
  }
  if(r<0)throw Error('Draw something first.')
  const out=surface(r-l+1,b-t+1)
  out.getContext('2d').drawImage(canvas,-l,-t)
  return {image:out.toDataURL(),width:out.width/2,height:out.height/2,...vector?{vector,view:[l,t,out.width,out.height]}:{}}
}

export async function paint(modal,{title,source,background=false,name,save,restore}){
  const img=source?await loadImage(source.image):null
  let vector=source?structuredClone(source.vector):[]
  const images=new Map()
  for(const item of vector||[])if(item.url)images.set(item.url,await loadImage(item.url))
  modal(title,`
   <div class="paint-tools">
    <label>${background?'Backdrop':'Costume'} <input id="artName" maxlength="60" aria-label="Artwork name"></label>
    <button id="vectorMode">Vector</button><button id="bitmapMode">Bitmap</button>
    <select id="layers" aria-label="Shape"></select>
    <button id="ungroup" class="secondary">Ungroup…</button>
    <button class="secondary" id="copyArt">Copy</button><button class="secondary" id="pasteArt">Paste</button>
    <button class="secondary" id="removeShape">Delete</button>
   </div>
   <div class="paint-tools">
    ${['Select','Reshape','Brush','Eraser','Line','Rectangle','Ellipse'].map(name=>'<button class="secondary" data-tool="'+name+'">'+name+'</button>').join('')}
    <button id="curve" class="secondary">Curve / line</button>
    <input aria-label="Paint color" type="color" value="#438ef7" id="ink">
    <label>Fill <input type="checkbox" id="filled"></label>
    <label>Size <input aria-label="Brush size" type="range" min="1" max="55" value="7" id="brushSize"></label>
   </div>
   <canvas id="paint" width="960" height="720" aria-label="Drawing area"></canvas>
   <div id="paintTip"></div>
   <div class="row paint-footer"><button class="secondary" id="undoPaint">Undo</button><button class="secondary" id="redoPaint">Redo</button>
   <button class="secondary" id="clearPaint">Clear</button><button class="primary" id="applyPaint">Save ${background?'backdrop':'costume'}</button></div>
   <div class="error" role="alert"></div>`,true)
  const $=s=>document.querySelector('#modal '+s)
  $('#artName').value=name||source?.name||(background?'backdrop1':'costume1')
  const canvas=$('#paint'),ctx=canvas.getContext('2d',{willReadFrequently:true})
  const large=source&&!background?Math.min(4,Math.max(1,source.width/430,source.height/322)):1
  const W=canvas.width=4*Math.ceil(240*large),H=canvas.height=W*3/4
  if(vector && source?.view){
    const [x,y,w,h]=source.view
    for(const item of vector) {
      item.matrix[4]+=W/2-x-w/2
      item.matrix[5]+=H/2-y-h/2
    }
  }
  let tool='Brush',drag,selected=-1,focus=-1
  const group=new Set()
  function groupBounds(items){
    const boxes=items.map(bounds)
    return [0,1,2,3].map(i=>Math[i<2?'min':'max'](...boxes.map(b=>b[i])))
  }
  const selectedItems=()=>vector.filter((_,i)=>group.has(i))
  const undo=[],redo=[]
  if(img&&!vector){
    const scale=Math.min(2,W/source.width,H/source.height)
    const w=source.width*scale,h=source.height*scale
    ctx.drawImage(img,(W-w)/2,(H-h)/2,w,h)
  }
  const pixels=()=>ctx.getImageData(0,0,W,H)
  const layers=$('#layers')
  function selectItem(i,extend=false){
    if(!extend)group.clear()
    if(i>=0)group.add(i)
    focus=-1
    selected=i
    const item=vector?.[i]
    if(item && !item.url){
      $('#ink').value=item.fill==='none'?item.stroke:item.fill
      $('#filled').checked=item.fill!=='none'
      $('#brushSize').value=Math.max(1,item.size/2)
    }
  }
  layers.onchange=()=>{
    const i=Number(layers.value)
    if(tool!=='Reshape')choose('Select')
    selectItem(i);refresh()
  }
  $('#ungroup').onclick=()=>restore()
  function refresh(){
    if(vector){
      ctx.clearRect(0,0,W,H)
      for(const item of vector)render(ctx,item,images)
      if(vector[selected] && tool==='Reshape'&&!vector[selected].url){
        handles(ctx,vector[selected],focus,large)
      }else if(vector[selected]){
        const [l,t,r,b]=groupBounds(selectedItems())
        ctx.save()
        ctx.strokeStyle=ctx.fillStyle='#2585ff'
        ctx.lineWidth=2
        ctx.setLineDash([7,4])
        ctx.strokeRect(l-4,t-4,r-l+8,b-t+8)
        ctx.fillRect(r-5*large,b-5*large,16*large,16*large)
        ctx.restore()
      }
    }
    $('#undoPaint').disabled=!undo.length
    $('#redoPaint').disabled=!redo.length
    $('#vectorMode').className=vector?'primary':'secondary'
    $('#bitmapMode').className=vector?'secondary':'primary'
    $('#removeShape').hidden=!vector
    layers.hidden=!vector?.length
    if(vector && layers.options.length!==vector.length+1){
      layers.replaceChildren(new Option(vector.length+' shapes','-1'))
      vector.forEach((item,i)=>layers.add(new Option((item.url?'Image ':item.fillGradient?'Gradient ':'Path ')+(i+1),i)))
    }
    layers.value=String(selected)
    $('#ungroup').hidden=!restore||!!source?.vector?.some(item=>!item.url)
    $('#removeShape').disabled=selected<0
    $('#removeShape').textContent=tool==='Reshape'&&focus>=0?'Delete point':'Delete'
    $('#pasteArt').disabled=!clipboard.length
    $('#copyArt').disabled=!!vector&&!vector.length
    $('[data-tool="Select"]').hidden=!vector
    $('[data-tool="Reshape"]').hidden=!vector
    $('#curve').hidden=tool!=='Reshape'
    $('#curve').disabled=focus<0
    $('[data-tool="Eraser"]').hidden=!!vector
    $('#paintTip').textContent=tool==='Reshape'?
      (vector[selected]?.url?'This layer is a bitmap. Import the original SVG sprite to edit its points.':'Drag points and handles. Click an edge to insert a point. Curve / line changes the selected segment.'):
      vector?'Shift-click to select several shapes. Copy and paste between costumes. Bitmap flattens layers.':'Bitmap edits pixels. Convert to vector to move this image as one layer and add shapes.'
  }
  function choose(name){
    tool=name
    drag=null
    if(name==='Reshape'||name==='Select')selectItem(selected)
    else selectItem(-1)
    canvas.style.cursor=name==='Select'?'default':'crosshair'
    for(const b of document.querySelectorAll('[data-tool]'))b.className=b.dataset.tool===name?'primary':'secondary'
    refresh()
  }
  for(const btn of document.querySelectorAll('[data-tool]'))btn.onclick=()=>choose(btn.dataset.tool)
  function snapshot(){return vector?{objects:structuredClone(vector)}:{data:pixels()}}
  function record(){
    undo.push(snapshot())
    if(undo.length>Math.max(2,Math.floor(18/(large*large))))undo.shift()
    redo.length=0
  }
  function travel(from,to){
    if(!from.length)return
    to.push(snapshot())
    const saved=from.pop()
    vector=saved.objects
    if(!vector)ctx.putImageData(saved.data,0,0)
    choose('Brush')
  }
  $('#undoPaint').onclick=()=>travel(undo,redo)
  $('#redoPaint').onclick=()=>travel(redo,undo)
  $('#clearPaint').onclick=()=>{
    record();selected=-1
    if(vector)vector=[]
    ctx.clearRect(0,0,W,H)
    refresh()
  }
  $('#removeShape').onclick=()=>{
    if(!vector?.[selected])return
    record()
    if(tool==='Reshape'&&focus>=0){
      removeNode(vector[selected],focus);focus=-1
    }else{
      vector=vector.filter((_,i)=>!group.has(i));selectItem(-1)
    }
    refresh()
  }
  $('#curve').onclick=()=>{record();toggleCurve(vector[selected],focus);refresh()}
  $('#copyArt').onclick=()=>{
    try{
      if(vector)clipboard=structuredClone(group.size?selectedItems():vector)
      else{
        const asset=cropped(canvas,background,[])
        clipboard=[imageLayer(asset.image,...asset.view)]
      }
      refresh()
      $('#paintTip').textContent='Copied '+clipboard.length+' item(s). Open another costume or backdrop and paste.'
    }catch(error){$('.error').textContent=error.message}
  }
  $('#pasteArt').onclick=async()=>{
    if(!clipboard.length)return
    const items=structuredClone(clipboard)
    for(const item of items)if(item.url&&!images.has(item.url))images.set(item.url,await loadImage(item.url))
    if((vector?.length||0)+items.length>1000)return
    record()
    const [l,t,r,b]=groupBounds(items)
    const scale=Math.min(1,W*.9/(r-l),H*.9/(b-t))
    const m=new DOMMatrix().translate(W/2,H/2).scale(scale).translate(-(l+r)/2,-(t+b)/2)
    for(const item of items)item.matrix=matrixArray(m.multiply(new DOMMatrix(item.matrix)))
    if(vector){
      choose('Select')
      const start=vector.length
      vector.push(...items)
      items.forEach((_,i)=>selectItem(start+i,i>0))
    }else for(const item of items)render(ctx,item,images)
    refresh()
  }
  $('#paint').closest('dialog').onkeydown=e=>{
    if(!$('#paint')||e.target.matches('input,textarea')||drag)return
    const key=e.key.toLowerCase()
    if(e.ctrlKey||e.metaKey){
      const action={c:'copyArt',v:'pasteArt',z:e.shiftKey?'redoPaint':'undoPaint',y:'redoPaint'}[key]
      if(action){e.preventDefault();$('#'+action).click()}
      if(key==='a'&&vector?.length){
        e.preventDefault();choose('Select')
        vector.forEach((_,i)=>selectItem(i,i>0));refresh()
      }
    }else if(key==='delete'||key==='backspace'){e.preventDefault();$('#removeShape').click()}
  }
  $('#bitmapMode').onclick=()=>{
    if(!vector)return
    record();selected=-1;refresh();vector=undefined;choose('Brush')
  }
  $('#vectorMode').onclick=async()=>{
    if(vector)return
    let asset
    try{asset=cropped(canvas,background,[])}catch{
      record();vector=[];choose('Brush');return
    }
    const url=asset.image
    images.set(url,await loadImage(url))
    record()
    const [x,y,w,h]=asset.view
    vector=[imageLayer(url,x,y,w,h)]
    choose('Select')
  }
  function editColor(e){
    const item=vector?.[selected]
    if(!item||item.url)return
    record()
    if(e.target.id==='brushSize')item.size=Number(e.target.value)*2
    else if(e.target.id==='filled')item.fill=e.target.checked?$('#ink').value:'none'
    else {
      if(item.fill!=='none'){
        item.fill=$('#ink').value
        item.fillGradient?.stops.forEach(stop=>stop[1]=item.fill)
      }else{
        item.stroke=$('#ink').value
        item.strokeGradient?.stops.forEach(stop=>stop[1]=item.stroke)
      }
    }
    refresh()
  }
  for(const id of ['ink','brushSize','filled'])$('#'+id).onchange=editColor
  function point(e) {
    const rect=canvas.getBoundingClientRect()
    return [Math.round((e.clientX-rect.left)*W/rect.width),Math.round((e.clientY-rect.top)*H/rect.height)]
  }
  function draw(e){
    if(!drag)return
    const [x,y]=point(e),[a,b]=drag.start
    if(tool==='Reshape'){
      moveNode(vector[selected],drag.node,[x,y])
    }else if(tool==='Select'){
      const [l,t,r,bottom]=drag.bounds
      const m=drag.resize?new DOMMatrix().translate(l,t).scale(Math.max(.02,(x-l)/Math.max(1,r-l)),Math.max(.02,(y-t)/Math.max(1,bottom-t))).translate(-l,-t):new DOMMatrix().translate(x-a,y-b)
      for(const [i,original] of drag.matrices)vector[i].matrix=matrixArray(m.multiply(new DOMMatrix(original)))
    }else if(tool==='Eraser'){
      const [u,v]=drag.points.at(-1)
      ctx.save()
      ctx.lineCap='round'
      ctx.lineWidth=Number($('#brushSize').value)*2
      ctx.globalCompositeOperation='destination-out'
      ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(x===u?x+.01:x,y);ctx.stroke()
      ctx.restore()
      drag.points.push([x,y])
    }else{
      if(tool==='Brush')drag.points.push([x===a?x+.01:x,y])
      else drag.points[1]=[x,y]
      const item=drawing(tool,drag.points,$('#ink').value,Number($('#brushSize').value)*2,$('#filled').checked)
      if(vector)vector[drag.index]=item
      else {ctx.putImageData(undo.at(-1).data,0,0);render(ctx,item,images)}
    }
    refresh()
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0 || drag)return
    canvas.setPointerCapture(e.pointerId)
    const start=point(e),[x,y]=start
    if(tool==='Reshape'){
      const item=vector[selected]
      if(item&&!item.url){
        const node=findNode(item,start,focus,large)
        if(node){
          record();focus=node.i;drag={node,start};refresh();return
        }
        const original=snapshot()
        const i=insertNode(item,start,large)
        if(i>=0){
          undo.push(original);redo.length=0;focus=i;refresh();return
        }
      }
      selectItem(vector.findLastIndex(item=>hit(ctx,item,x,y)))
      refresh()
      return
    }
    if(tool==='Select'){
      const old=vector[selected]?groupBounds(selectedItems()):null
      const resize=old && Math.hypot(x-old[2],y-old[3])<20*large
      if(!resize){
        const index=vector.findLastIndex(item=>hit(ctx,item,x,y))
        if(e.shiftKey&&group.has(index)){
          group.delete(index);selected=[...group].at(-1)??-1;refresh();return
        }
        if(!group.has(index))selectItem(index,e.shiftKey&&index>=0)
      }
      if(selected<0){refresh();return}
      record()
      drag={start,matrices:[...group].map(i=>[i,vector[i].matrix]),bounds:groupBounds(selectedItems()),resize}
      refresh()
      return
    }
    if(vector?.length>=1000)return
    record()
    drag={start,points:[start],index:vector?.length}
    draw(e)
  }
  canvas.onpointermove=draw
  canvas.onpointerup=canvas.onpointercancel=()=>{drag=null}
  choose(source&&vector?'Select':'Brush')
  $('#applyPaint').onclick=async()=>{
    try {
      selected=-1;refresh()
      const name=$('#artName').value.trim()
      if(!name)throw Error('Enter a name.')
      const asset={...cropped(canvas,background,vector),name}
      await save(asset)
      document.querySelector('#modal').close()
    }catch(e){$('.error').textContent=e.message}
  }
}

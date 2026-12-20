import {art, sprites, scenes} from './art.js'
import {starter, newProject, makeSprite, validProject, sounds, specs} from './model.js'
import {icon, tool} from './icons.js'
import {renderScripts, running, setupBlocks, center} from './blocks.js'
import {createRuntime, mouse, pressed, clamp, heading, fx, playSound, unlock} from './runtime.js'
import {paint, costumesFor} from './paint.js'
import {exportScratch, importScratch, backdrop} from './scratch.js'

const $=s=>document.querySelector(s)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const dialog=$('#modal'), menuBox=$('#menu'), stage=$('#stage')
let timer
function toast(message){
  $('#toast').textContent=message
  $('#toast').hidden=false
  clearTimeout(timer)
  timer=setTimeout(()=>$('#toast').hidden=true,2800)
}
function modal(title,content,wide=false){
  dialog.className=wide?'wide':''
  dialog.innerHTML=tool('close','close','Close')+'<h2>'+esc(title)+'</h2>'+content
  $('#close').onclick=()=>dialog.close()
  if(!dialog.open) dialog.showModal()
}
dialog.onclick=e=>{if(e.target===dialog){
  const r=dialog.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
}}
function menu(x,y,items){
  menuBox.replaceChildren()
  for (const [title,action,disabled] of items){
    const button=document.createElement('button')
    button.textContent=title
    button.disabled=!!disabled
    button.onclick=()=>{menuBox.hidden=true;action()}
    menuBox.append(button)
  }
  menuBox.hidden=false
  menuBox.style.left=Math.min(x,innerWidth-menuBox.offsetWidth-6)+'px'
  menuBox.style.top=Math.min(y,innerHeight-menuBox.offsetHeight-6)+'px'
}
function dropdown(button,items) {
  const r=button.getBoundingClientRect()
  menu(r.left,r.bottom+6,items)
}
document.addEventListener('pointerdown',e=>{if(!menuBox.contains(e.target))menuBox.hidden=true})
function local(key,fallback) {
  try{return JSON.parse(localStorage.getItem('bwarp:'+key))??fallback}catch{return fallback}
}
function store(key,data) {
  try{localStorage.setItem('bwarp:'+key,JSON.stringify(data));return true}
  catch{toast('Browser storage is full. Download your project from File.');return false}
}

let project=local('draft',null)
if(!validProject(project)) project=starter()
let selected=0, tab='Code', undo=[], redo=[], shared=null
const current=()=>project.sprites[selected]
const runtime=createRuntime(()=>project,draw,active=>{
  running(active)
  $('#start').classList.toggle('running',active.size>0)
})
function save(){
  if(!validProject(project)){
    toast('Project limit reached. Edit reverted.')
    if(undo.length) {project=undo.pop();refresh()}
    return false
  }
  historyButtons()
  if(shared) {
    shared=null
    history.replaceState(null,'',location.pathname)
  }
  return store('draft',project)
}
function before(){
  runtime.stop()
  undo.push(structuredClone(project))
  if(undo.length>60)undo.shift()
  redo=[]
}
function travel(from,to){
  if(!from.length)return
  runtime.stop()
  to.push(project)
  project=from.pop()
  save()
  refresh()
}
function historyButtons(){
  $('#undo').disabled=!undo.length
  $('#redo').disabled=!redo.length
}
function refresh(){
  if(!current()) selected=0
  $('#title').value=project.title
  document.title=project.title+' • Bwarp'
  historyButtons()
  inspect()
  cast()
  draw()
  renderScripts()
  studio()
}
function choose(i){
  selected=i
  refresh()
  center()
}
function archive(){
  const saved=local('projects',[])
  if(JSON.stringify(saved[0])!==JSON.stringify(project)) saved.unshift(project)
  return store('projects',saved.slice(0,40))
}
function openProject(data,by=null){
  if(!validProject(data)) return toast('Cannot open this project.')
  runtime.stop()
  if(!shared && (!by || local('draft',null)) && !archive()) return
  shared=by
  project=data
  undo=[];redo=[]
  tab='Code'
  dialog.close()
  choose(0)
  if(!by) {
    history.replaceState(null,'',location.pathname)
    save()
  }
}
function insert(blocks){
  before()
  const count=current().scripts.length
  current().scripts.push({x:25+count%5*26,y:40+count%6*85,blocks:structuredClone(blocks)})
  renderScripts()
  save()
  $('#canvas').lastElementChild?.scrollIntoView({block:'nearest'})
}
function pack(blocks){
  const bag=local('bag',[])
  bag.unshift(blocks)
  if(store('bag',bag.slice(0,40)))toast('Copied to Backpack')
}
$('#backpack').onclick=()=>{
  const bag=local('bag',[])
  modal('Backpack',bag.length?'<p>Choose a script to add it to '+esc(current().name)+'.</p><div class="choices">'+bag.map((blocks,i)=>
    `<button class="choice" data-index="${i}">${esc(specs.get(blocks[0].op).parts[0])}…<small>${blocks.length} blocks</small></button>`).join('')+'</div>':'<p>Drag a block or stack onto Backpack to reuse it in any project on this browser.</p>')
  dialog.querySelectorAll('.choice').forEach((btn,i)=>btn.onclick=()=>{dialog.close();tab='Code';studio();insert(bag[i])})
}
$('#history').innerHTML=tool('undo','undo','Undo')+tool('redo','redo','Redo')
$('#undo').onclick=()=>travel(undo,redo)
$('#redo').onclick=()=>travel(redo,undo)
$('#edit').onclick=()=>dropdown($('#edit'),[
  ['Undo',$('#undo').onclick,!undo.length],['Redo',$('#redo').onclick,!redo.length],
  ['Clean up blocks',()=>{
    before()
    let y=45
    Array.from($('#canvas').children).forEach((node,i)=>{
      Object.assign(current().scripts[i],{x:42,y})
      y+=node.offsetHeight+55
    })
    renderScripts()
    center()
    save()
  }],
  ['Clear workspace',()=>{before();current().scripts=[];renderScripts();save()}]
])
$('#title').onchange=e=>{
  before()
  project.title=e.target.value.trim()||'Untitled'
  e.target.value=project.title
  document.title=project.title+' • Bwarp'
  save()
}
function download(blob=new Blob([JSON.stringify(project)],{type:'application/json'}),filename=project.title+'.bwarp'){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=filename
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
async function exportFile(sprite){
  try{
    const name=sprite?sprite.name+'.sprite3':project.title+'.sb3'
    download(await exportScratch(project,sprite),name)
    toast('Exported '+name)
  }catch(error){toast('Export failed. '+error.message)}
}
function pickFile(accept){
  dialog.close()
  $('#import').accept=accept
  $('#import').click()
}
function restoreVectors(s){
  modal('Ungroup from the original sprite',`
    <p>Choose the original .sprite3 file to recover its separate SVG shapes. Only matching, unchanged costumes will be restored. Existing scripts and positions stay in place.</p>
    <input type="file" id="restoreFile" accept=".sprite3">
    <div class="error" role="alert"></div>`)
  $('#restoreFile').onchange=async e=>{
    try{
      const file=e.target.files[0]
      if(!file)return
      const result=await importScratch(file)
      if(!result.sprite)throw Error('Choose a .sprite3 file.')
      const originals=result.project.sprites[0].costumes||[]
      const matches=[]
      for(const old of s.costumes||[]){
        if(old.vector?.some(item=>!item.url))continue
        const item=originals.find(c=>c.image===old.image && c.vector?.some(v=>!v.url))
        if(item)matches.push([old,item])
      }
      if(!matches.length)throw Error('No matching original SVGs found. Use File → Import sprite to open a separate copy.')
      before()
      for(const [old,item] of matches)Object.assign(old,{vector:item.vector,view:item.view})
      refresh()
      dialog.close()
      const stored=save()
      toast('Restored '+matches.length+' costumes. '+(stored?'Select individual shapes with Edit costume.':'Download a copy to keep these edits.'))
    }catch(error){$('#modal .error').textContent=error.message}
  }
}
$('#import').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file)return
  try {
    if(/\.(sb3|sprite3)$/i.test(file.name)){
      const result=await importScratch(file)
      if(result.sprite)addSprite(result.project.sprites[0],true)
      else openProject(result.project)
      if(result.skipped.size)modal('Imported with limits','<p>Bwarp skipped unsupported Scratch features. Keep the original file to preserve them.</p><p>'+esc([...result.skipped].slice(0,12).join(', '))+'</p>')
      else toast('Imported '+file.name)
      return
    }
    if(file.size>32000000)throw Error('File too large.')
    openProject(JSON.parse(await file.text()))
  } catch(error){toast('Import failed. '+error.message)}
}
function thumbnail(scene,sprite) {
  return `<div class="thumbnail" style="background:${scenes[scene].replaceAll('"',"'")}">${sprite?art(sprite):''}</div>`
}
function gallery(title,entries,action){
  modal(title,entries.length?'<div class="gallery">'+entries.map(p=>
    `<button class="choice">${thumbnail(p.scene,p.sprites?.[0]||p)}${esc(p.title)}<small>${p.owner?'by '+esc(p.owner):'Saved on this browser'}</small></button>`
  ).join('')+'</div>':'<p>No projects here yet.</p>',true)
  dialog.querySelectorAll('.choice').forEach((btn,i)=>btn.onclick=()=>action(entries[i]))
}
$('#file').onclick=()=>dropdown($('#file'),[
  ['New project',()=>openProject(newProject())],
  ['Open starter project',()=>openProject(starter())],
  ['Save a copy',()=>{if(archive())toast('Saved to My projects on this browser')}],
  ['My projects',()=>gallery('My projects',local('projects',[]),p=>openProject(p))],
  ['Import sprite (.sprite3)',()=>pickFile('.sprite3')],
  ['Export sprite (.sprite3)',()=>exportFile(current())],
  ['Import project (.sb3)',()=>pickFile('.sb3')],
  ['Export project (.sb3)',()=>exportFile()],
  ['Load Bwarp project',()=>pickFile('.bwarp,.json')],['Save to computer (.bwarp)',()=>download()]
])
$('#tutorial').onclick=()=>modal('Make your first project',`
  <h3>1. Try Rainbow Run</h3><p>Click the green flag to start. Press space to change the fox’s color and hear a pop. Click the red stop sign to stop.</p>
  <h3>2. Build a script</h3><p>Choose File → New project. Drag a yellow “when flag clicked” block from Events. Drag a Looks block just below it until the connection glows blue, then release.</p>
  <h3>3. Change a color</h3><p>Click the swatch in “Turn color into” to choose a color. Click the block to try it. Right-click a block to duplicate or remove it.</p>
  <h3>4. Save and share</h3><p>Edits save on this browser. Use File to download a copy or Share to sign in and publish a snapshot.</p>`)

let lastScene
const artKeys=new WeakMap()
function draw(){
  const custom=project.backdrops?.[project.backdropIndex]
  if(lastScene!==(custom||project.scene)) {
    lastScene=custom||project.scene
    const bg=custom?'white url("'+custom.image+'") center / contain no-repeat':scenes[project.scene]
    stage.style.background=bg
    $('#scene').innerHTML='Stage'+thumbnail(project.scene)+'<small>'+esc(custom?.name||project.scene)+'</small><small>Backdrops<br>'+(project.backdrops?.length||1)+'</small>'
    $('#scene .thumbnail').style.background=bg
  }
  while(stage.children.length>project.sprites.length)stage.lastChild.remove()
  project.sprites.forEach((s,i)=>{
    const f=fx(s)
    let node=stage.children[i]
    if(!node) {
      node=document.createElement('div')
      node.className='actor'
      node.dataset.index=i
      stage.append(node)
    }
    node.hidden=!s.visible
    node.style.left=50+s.x/4.8+'%'
    node.style.top=50-s.y/3.6+'%'
    const asset=s.costumes?.[s.pose]
    node.style.width=(asset?.width||110.4)/4.8*s.size/100+'%'
    const key=[s.kind,s.pose,s.color,f.speech?.text,f.speech?.think].join(':')
    if(node.dataset.key!==key || asset!==artKeys.get(node)) {
      artKeys.set(node,asset)
      node.dataset.key=key
      node.innerHTML=art(s)+(f.speech?.text?'<span class="bubble">'+esc(f.speech.text)+'</span>':'')
    }
    const svg=node.firstChild
    svg.style.transform=f.style==='all around'?'rotate('+(s.direction-90)+'deg)':f.style==='left-right' && s.direction<0?'scaleX(-1)':''
    svg.style.filter='hue-rotate('+(f.hue||0)+'deg)'
    svg.style.opacity=f.opacity
    if(node.children[1])node.children[1].className='bubble'+(s.x>20?' flip':'')+(s.y>68?' low':'')+(f.speech.think?' think':'')
  })
  const s=current()
  if(!s)return
  for(const key of ['x','y','direction','size']){
    const input=$('#'+key)
    if(input && document.activeElement!==input)input.value=Math.round(s[key])
  }
  $('#show')?.classList.toggle('active',s.visible)
  $('#hide')?.classList.toggle('active',!s.visible)
  const tile=$('.tile.active button')
  if(tile && tile.dataset.color!==s.color){
    tile.firstChild.outerHTML=art(s)
    tile.dataset.color=s.color
  }
}
function inspect(){
  const s=current()
  const field=(key,label)=>`<label>${label}<input id="${key}" aria-label="${key}" ${key==='name'?'maxlength="25"':'inputmode="decimal"'} value="${esc(s[key])}"></label>`
  $('#inspector').innerHTML=`<div class="row">${field('name','Sprite')}<div class="coords">${field('x',icon('x')+' x')}${field('y',icon('y')+' y')}</div></div>
    <div class="row"><div class="coords">Show <div class="switch">${tool('show','eye','Show sprite')}${tool('hide','hidden','Hide sprite')}</div></div>
    ${field('size','Size')}${field('direction','Direction')}</div>`
  $('#inspector').querySelectorAll('input').forEach(input=>{
    const key=input.id
    input.onfocus=()=>input.select()
    input.onkeydown=e=>{if(e.key==='Enter')input.blur()}
    input.onchange=()=>{
      before()
      const n=Number(input.value)
      if(key==='name')s.name=input.value.trim()||s.name
      else if(Number.isFinite(n)){
        s[key]=key==='direction'?heading(n):key==='size'?clamp(n,5,300):key==='x'?clamp(n,-240,240):clamp(n,-180,180)
        if(key==='direction')fx(s).style='all around'
      }
      input.value=s[key]
      cast();draw();save()
    }
  })
  for(const id of ['show','hide'])$('#'+id).onclick=()=>{before();s.visible=id==='show';draw();save()}
}
function cast() {
  $('#cast').innerHTML=project.sprites.map((s,i)=>`<div class="tile ${i===selected?'active':''}">
    <button data-color="${s.color}">${art(s)}<span>${esc(s.name)}</span></button>
    ${i===selected?`<button class="delete" title="Delete sprite" aria-label="Delete sprite">${icon('trash')}</button>`:''}</div>`).join('')
  $('#watermark').innerHTML=art(current())
  document.querySelectorAll('.tile').forEach((tile,i)=>{
    tile.firstElementChild.onclick=()=>choose(i)
    tile.oncontextmenu=e=>{
      e.preventDefault()
      menu(e.clientX,e.clientY,[['Duplicate',()=>addSprite(structuredClone(project.sprites[i]))],
        ['Export (.sprite3)',()=>exportFile(project.sprites[i])],['Delete',()=>remove(i)]])
    }
  })
  $('.delete').onclick=()=>remove(selected)
}
function remove(i){
  before()
  project.sprites.splice(i,1)
  if(!project.sprites.length){
    const empty=makeSprite('Fox')
    empty.visible=false
    project.sprites.push(empty)
  }
  choose(0)
  save()
}
function addSprite(s,imported=false){
  if(project.sprites.length>=30)return toast('This project already has 30 sprites.')
  before()
  let i=2,base=s.name.slice(0,22)
  while(project.sprites.some(t=>t.name===s.name))s.name=base+i++
  if(!imported){s.x=project.sprites.length%2?110:-110;s.y=50}
  project.sprites.push(s)
  choose(project.sprites.length-1)
  save()
}
function renameBlocks(sprites,op,from,to){
  if(!from || from===to)return
  function visit(blocks){
    for(const block of blocks){
      if(block.op===op && block.args[0]===from)block.args[0]=to
      if(block.body)visit(block.body)
    }
  }
  for(const sprite of sprites)for(const script of sprite.scripts)visit(script.blocks)
}
function unusedName(items,base){
  let i=1,name=base
  while(items.some(item=>item.name===name))name=base.slice(0,50)+' '+(++i)
  return name
}
async function editScene(duplicate=false){
  runtime.stop()
  const [items,index]=await backdrop(project)
  const source=items[index]
  const pos=duplicate||project.backdropIndex===undefined?(project.backdrops?.length||0):index
  const list=project.backdrops||[]
  const name=unusedName(list.filter((_,i)=>pos!==i),duplicate?source.name+' copy':source.name)
  await paint(modal,{title:duplicate?'Duplicate backdrop':'Edit backdrop',source,name,background:true,save:asset=>{
    if(list.some((item,i)=>i!==pos&&item.name===asset.name))throw Error('That backdrop name is taken.')
    before()
    if(!duplicate)renameBlocks(project.sprites,'backdrop',source.name,asset.name)
    project.backdrops??=[]
    project.backdrops[pos]=asset
    project.backdropIndex=pos
    refresh();save()
  }})
}
function library(sprite){
  const names=Object.keys(sprite?sprites:scenes)
  const custom=sprite?[]:project.backdrops||[]
  if(!sprite)runtime.stop()
  modal(sprite?'Choose a Sprite':'Choose a Backdrop',
    '<div class="paint-tools"><button id="paintNew" class="primary">'+icon('brush')+' Paint</button>'+
    (sprite?'<button id="uploadSprite" class="secondary">Import .sprite3</button>':
      '<button id="editScene" class="primary">Edit backdrop</button><button id="copyScene" class="secondary">Duplicate backdrop</button>')+
    '</div><div class="choices">'+names.map(name=>
    `<button class="choice">${sprite?art(makeSprite(name)):thumbnail(name)}${name}</button>`).join('')+
    custom.map(item=>`<button class="choice"><img width="85" src="${item.image}">${esc(item.name)}</button>`).join('')+'</div>',true)
  $('#paintNew').onclick=()=>paint(modal,{title:sprite?'Paint a sprite':'Paint a backdrop',background:!sprite,
    name:sprite?'costume1':unusedName(custom,'backdrop'+(custom.length+1)),save:asset=>{
    if(sprite){
      const s=makeSprite('Fox','Sprite')
      s.costumes=[asset]
      addSprite(s)
    }else{
      if(custom.some(item=>item.name===asset.name))throw Error('That backdrop name is taken.')
      before()
      project.backdrops??=[]
      project.backdropIndex=project.backdrops.length
      project.backdrops.push(asset)
      refresh();save()
    }
  }})
  if(sprite)$('#uploadSprite').onclick=()=>pickFile('.sprite3')
  else {
    $('#editScene').onclick=()=>editScene().catch(e=>toast(e.message))
    $('#copyScene').onclick=()=>editScene(true).catch(e=>toast(e.message))
  }
  dialog.querySelectorAll('.choice').forEach((btn,i)=>btn.onclick=()=>{
    dialog.close()
    if(sprite)addSprite(makeSprite(names[i]))
    else {
      before()
      if(i<names.length){project.scene=names[i];delete project.backdropIndex}
      else project.backdropIndex=i-names.length
      draw();save()
    }
  })
}
$('#addSprite').onclick=()=>library(true)
$('#addScene').onclick=$('#scene').onclick=()=>library(false)
function locate(e){
  const r=stage.getBoundingClientRect()
  mouse.x=Math.round((e.clientX-r.left)*480/r.width-240)
  mouse.y=Math.round(180-(e.clientY-r.top)*360/r.height)
}
stage.onpointermove=locate
stage.onpointerdown=e=>{
  const actor=e.target.closest('.actor')
  if(!actor || e.button!==0)return
  locate(e)
  const i=Number(actor.dataset.index),s=project.sprites[i],dx=s.x-mouse.x,dy=s.y-mouse.y
  let drag=false
  function move(ev){
    if(!drag && Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<4)return
    if(!drag){before();choose(i);drag=true}
    locate(ev)
    s.x=clamp(mouse.x+dx,-240,240)
    s.y=clamp(mouse.y+dy,-180,180)
    draw()
  }
  function end(){
    window.removeEventListener('pointermove',move)
    window.removeEventListener('pointerup',end)
    window.removeEventListener('pointercancel',end)
    if(drag)save()
    else {choose(i);runtime.event('click',undefined,s)}
  }
  window.addEventListener('pointermove',move)
  window.addEventListener('pointerup',end)
  window.addEventListener('pointercancel',end)
}
function studio(){
  document.querySelectorAll('[data-tab]').forEach(btn=>btn.classList.toggle('active',btn.dataset.tab===tab))
  const panel=$('#studio')
  panel.hidden=tab==='Code'
  if(panel.hidden)return
  const s=current()
  if(tab==='Costumes'){
    const names=s.costumes?.map(c=>c.name)||['costume1','costume2']
    panel.innerHTML='<h3>Costumes for '+esc(s.name)+'</h3><div class="paint-tools"><button class="primary" id="draw">'+icon('brush')+' Edit costume</button><button class="secondary" id="newCostume">New costume</button><button class="secondary" id="duplicateCostume">Duplicate</button><button class="secondary" id="exportSprite">Export .sprite3</button></div><div class="choices">'+names.map((name,pose)=>
      `<button class="choice ${s.pose===pose?'active':''}">${art({...s,pose})} ${esc(name)}</button>`).join('')+
      '</div><button class="costumeArt" title="Edit selected costume">'+art(s)+'</button><div class="row"><label>Tint <input id="fill" type="color" value="'+(s.color||sprites[s.kind][0])+'"></label><button class="secondary" id="resetFill">Original color</button></div>'
    if(s.costumes?.some(item=>!item.vector?.some(shape=>!shape.url))){
      $('#exportSprite').insertAdjacentHTML('beforebegin','<button class="secondary" id="restore">Ungroup from .sprite3</button>')
      $('#restore').onclick=()=>restoreVectors(s)
    }
    panel.querySelectorAll('button.choice').forEach((btn,i)=>btn.onclick=()=>{
      if(i===s.pose)return $('#draw').click()
      before();s.pose=i;refresh();save()
    })
    $('#fill').onchange=e=>{before();s.color=e.target.value;refresh();save()}
    $('#resetFill').onclick=()=>{before();s.color='';refresh();save()}
    $('#exportSprite').onclick=()=>exportFile(s)
    async function edit(newItem){
      runtime.stop()
      const items=await costumesFor(s)
      const pos=newItem?items.length:s.pose
      const name=newItem?unusedName(items,'costume'+(pos+1)):items[pos].name
      await paint(modal,{title:newItem?'Paint a costume':'Edit costume',source:items[pos],name,
        restore:!newItem&&s.costumes?()=>restoreVectors(s):null,save:asset=>{
        if(items.some((item,i)=>i!==pos&&item.name===asset.name))throw Error('That costume name is taken.')
        before()
        renameBlocks([s],'costume',items[pos]?.name,asset.name)
        items[pos]=asset
        s.costumes=items;s.pose=pos;s.color=''
        refresh();save()
      }})
    }
    $('#draw').onclick=()=>edit(false).catch(e=>toast(e.message))
    $('.costumeArt').onclick=$('#draw').onclick
    $('#duplicateCostume').onclick=async()=>{
      try{
        runtime.stop()
        const items=await costumesFor(s)
        if(items.length>=100)return toast('This sprite already has 100 costumes.')
        before()
        const base=items[s.pose].name.slice(0,73)
        let name=base+' copy',i=1
        while(names.includes(name))name=base+' '+(++i)
        items.push({...items[s.pose],name})
        s.costumes=items;s.pose=items.length-1;s.color=''
        refresh();save()
      }catch(error){toast(error.message)}
    }
    $('#newCostume').onclick=()=>edit(true).catch(e=>toast(e.message))
  } else {
    const names=options('play')
    panel.innerHTML='<h3>Sounds</h3><p>Click to preview. Use a Sound block to play it in a script.</p><div class="choices">'+names.map(name=>`<button class="choice">${icon('play')}${esc(name)}</button>`).join('')+'</div>'
    panel.querySelectorAll('.choice').forEach((btn,i)=>btn.onclick=()=>playSound(names[i],100,s))
  }
}
$('#tabs').onclick=e=>{
  const b=e.target.closest('button')
  if(b){tab=b.dataset.tab;studio()}
}
$('#play').innerHTML=tool('start','flag','Run project')+tool('stop','stop','Stop all')
$('#start').onclick=()=>{unlock();runtime.flag()}
$('#stop').onclick=()=>{unlock();runtime.stopClicked();save()}
$('#layout').innerHTML=tool('small','small','Small stage')+tool('large','large','Large stage')+tool('full','full','Full screen')
for(const id of ['large','small'])$('#'+id).onclick=()=>{
  document.body.classList.toggle('small',id==='small')
  $('#large').classList.toggle('active',id==='large')
  $('#small').classList.toggle('active',id==='small')
}
$('#large').click()
$('#full').onclick=()=>{
  const full=document.body.classList.toggle('full')
  $('#full').innerHTML=icon(full?'exit':'full')
  $('#full').title=full?'Exit full screen':'Full screen'
}
const keyName=e=>e.key===' '?'space':e.key.toLowerCase().replace(/^arrow(.*)/,'$1 arrow')
window.addEventListener('keydown',e=>{
  if(dialog.open || e.target.matches('input,select,textarea'))return
  if(e.key==='Escape'){
    menuBox.hidden=true
    if(document.body.classList.contains('full'))$('#full').click()
    return
  }
  if(e.metaKey||e.ctrlKey){
    if(e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?$('#redo').click():$('#undo').click()}
    if(e.key==='s'){e.preventDefault();if(save())toast('Saved on this browser')}
    return
  }
  const name=keyName(e)
  if(name==='space'||name.endsWith(' arrow'))e.preventDefault()
  pressed.add(name)
  if(!e.repeat){unlock();runtime.event('key',name)}
})
window.addEventListener('keyup',e=>pressed.delete(keyName(e)))
window.addEventListener('blur',()=>pressed.clear())
function options(op){
  if(op==='costume')return current().costumes?.map(c=>c.name)||['costume1','costume2']
  if(op==='backdrop')return [...(project.backdrops||[]).map(item=>item.name),...Object.keys(scenes)]
  if(op==='play'||op==='sound')return [...new Set([...(current().sounds||[]).map(item=>item.name),...sounds])]
}
setupBlocks({sprite:current,before,save,menu,insert,pack,options,run:(blocks,script)=>{
  unlock()
  runtime.run(current(),blocks,script)
}})
refresh()

let user
if(location.pathname==='/')history.replaceState(null,'','/editor'+location.search)
const example=new URLSearchParams(location.search).get('example')
if(example)import('./examples.js').then(({examples})=>{
  const data=examples.find(item=>item.slug===example)
  if(data)openProject(data.project)
})
async function api(path,body){
  const res=await fetch('/api/'+path, body===undefined?{}:{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  })
  const result=await res.json()
  if(!res.ok) throw Object.assign(new Error(result.error),{status:res.status})
  return result
}
function account(name){
  user=name
  $('#join').hidden=!!user
  $('#account').innerHTML=user?icon('person')+esc(user):'Sign in'
}
$('#join').onclick=()=>auth(true)
function auth(register=false,sharing=false){
  modal(register?'Join Bwarp':sharing?'Sign in to share':'Sign in to Bwarp',`
    <p>${register?'Choose a public username. Avoid using your real name.':'You can create projects as a guest. Sign in to share them with others.'}</p>
    <form>
      <label>Username<input name="username" minlength="3" maxlength="20" autocomplete="username" placeholder="Username" required></label>
      <label>Password<input name="password" type="password" autocomplete="${register?'new':'current'}-password" placeholder="At least 8 characters" minlength="8" maxlength="128" required></label>
      <div class="error" role="alert"></div>
      <button class="primary">${register?'Create account':'Sign in'}</button>
      <button class="secondary" type="button">${register?'Already have an account? Sign in':'Create an account'}</button>
    </form>`)
  const form=dialog.querySelector('form')
  form.querySelector('.secondary').onclick=()=>auth(!register,sharing)
  form.onsubmit=async e=>{
    e.preventDefault()
    const submit=form.querySelector('.primary')
    submit.disabled=true
    try{
      const data=await api(register?'register':'login',Object.fromEntries(new FormData(form)))
      account(data.name)
      dialog.close()
      if(sharing)share()
      else toast('Signed in as '+user)
    }catch(error){form.querySelector('.error').textContent=error.message}
    finally{submit.disabled=false}
  }
}
function sharedLink(id){
  const url=new URL(location.pathname,location.origin)
  url.searchParams.set('project',id)
  return url.href
}
function linkDialog(id){
  const localOnly=['localhost','127.0.0.1'].includes(location.hostname)
  modal('Project shared',`<p>Your project is now in Explore. ${localOnly?'This server is running locally. The link works only on this computer.':'Anyone with this link can open it.'}</p>
    <input id="link" aria-label="Project link" readonly value="${esc(sharedLink(id))}">
    <button id="copy" class="primary wideButton">Copy link</button>
    <button id="unshare" class="secondary wideButton">Unshare</button>`)
  $('#copy').onclick=async()=>{
    $('#link').select()
    try{await navigator.clipboard.writeText($('#link').value);$('#copy').textContent='Copied!'}
    catch{$('#copy').textContent='Use Ctrl+C to copy'}
  }
  $('#unshare').onclick=async()=>{
    try {await api('projects/'+id,{unshare:true});dialog.close();toast('Project unshared')}
    catch(e){dialog.close();toast(e.message)}
  }
}
function share(){
  if(!user)return auth(false,true)
  modal('Share project',`<p>Publish a copy of <b>${esc(project.title)}</b> as <b>${esc(user)}</b>? Anyone on this Bwarp server can see the project and its code in Explore.</p>
    <div class="error" role="alert"></div><button class="primary wideButton" id="publish">${icon('share')} Share project</button>`)
  $('#publish').onclick=async e=>{
    const btn=e.currentTarget
    btn.disabled=true
    try{linkDialog((await api('projects',{project})).id)}
    catch(error){
      if(error.status===401){account();auth(false,true)}
      else {btn.disabled=false;dialog.querySelector('.error').textContent=error.message}
    }
  }
}
$('#share').onclick=share
async function explore(mine=false){
  try{
    const entries=await api('projects'+(mine?'?mine=1':''))
    const items=mine?entries.filter(p=>p.owner===user):entries
    gallery(mine?'My shared projects':'Explore projects',items,
      entry=>mine?linkDialog(entry.id):location.assign(sharedLink(entry.id)))
  }catch(e){toast(e.message)}
}
$('#explore').onclick=()=>explore()
$('#account').onclick=()=>{
  if(!user)return auth()
  dropdown($('#account'),[
    ['My shared projects',()=>explore(true)],
    ['Sign out',async()=>{
      try{await api('logout',{});account();toast('Signed out')}
      catch(e){toast(e.message)}
    }]
  ])
}
account()
api('me').then(data=>account(data.name)).catch(()=>toast('Sharing is offline. You can still create projects.'))
const id=new URLSearchParams(location.search).get('project')
if(id && /^[a-f0-9]{16}$/.test(id)) {
  api('projects/'+id).then(({project:data,owner})=>{
    openProject(data,owner)
    toast('Shared by '+owner+' • Edit a copy on this browser')
  }).catch(e=>toast(e.message))
}

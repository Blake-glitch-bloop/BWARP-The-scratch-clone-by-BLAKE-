import { categories, definitions, isArg, specs, hats, makeBlock } from './model.js'
import { icon, tool } from './icons.js'

const $ = selector=>document.querySelector(selector)
const el = (tag,cls) => Object.assign(document.createElement(tag),{className:cls})
const canvas=$('#canvas'), palette=$('#palette'), view=$('#viewport')
const refs = new WeakMap()
let zoom=1, category='Looks', editor
const samples = new Map([...specs.keys()].map(op=>[op,makeBlock(op)]))

function argument(b,i,type,sample) {
  const value=b.args[i]
  const choice=Array.isArray(type), color=type[0]==='#', numeric=typeof type==='number'
  const input=document.createElement(choice?'select':'input')
  input.setAttribute('aria-label',color?'Turn color into':b.op+' input '+(i+1))
  if (choice) {
    const options=editor.options(b.op) || type
    for(const label of new Set([...options,value]))input.add(new Option(label,label))
  }
  else if (color) input.type='color'
  else {
    input.maxLength=numeric?9:80
    if(numeric) input.inputMode='decimal'
    input.onfocus=()=>input.select()
    input.onkeydown=e=>{ if(e.key==='Enter') input.blur() }
  }
  input.value=value
  function width() {
    if (!choice && !color) input.style.width=Math.min(120,Math.max(34,input.value.length*7.6+18))+'px'
  }
  width()
  input.oninput=()=>{
    if(color) input.parentElement.style.setProperty('--color',input.value)
    width()
    for(let p=input.closest('.block');p;p=p.parentElement.closest('.block')) paint(p)
  }
  input.onchange=()=>{
    const v=numeric?Number(input.value):input.value
    if(numeric && (!Number.isFinite(v)||Math.abs(v)>1000000)) {input.value=value;return}
    if(!sample) editor.before()
    b.args[i]=v
    if(!sample) editor.save()
  }
  if(!color) return input
  const label=el('label','swatch')
  label.title='Choose color'
  label.style.setProperty('--color',value)
  label.append(input)
  return label
}

function block(b,sample=false) {
  const {category,parts}=specs.get(b.op)
  const hat=hats.includes(b.op)
  const node=el('div','block'+(hat?' hat':''))
  const face=el('div','face')
  node.tabIndex=0
  node.dataset.op=b.op
  const fill=categories[category]
  node.innerHTML=`<svg class="shape" aria-hidden="true"><path fill="${fill}" stroke="color-mix(in srgb,${fill} 80%,#1c2745)" stroke-width="1.2"/></svg>`
  let i=0
  for(const part of parts){
    if(isArg(part)) face.append(argument(b,i++,part,sample))
    else if(part[0]==='@') {
      face.insertAdjacentHTML('beforeend',icon(part.slice(1)))
      const label={flag:'green flag',stop:'stop sign',left:'left',right:'right'}[part.slice(1)]
      face.lastElementChild.removeAttribute('aria-hidden')
      face.lastElementChild.setAttribute('role','img')
      face.lastElementChild.setAttribute('aria-label',label)
    }
    else face.append(part)
  }
  node.append(face)
  if(b.body) {
    const body=el('div','cavity'), end=el('div','end')
    end.innerHTML=icon('loop')
    refs.set(body,{list:b.body})
    b.body.forEach((child,j)=>body.append(renderOne(b.body,j,sample)))
    node.append(body,end)
  }
  return node
}
function renderOne(list,i,sample){
  const item=block(list[i],sample)
  refs.set(item,{list,i,sample})
  return item
}
function paint(node) {
  const shape=node.firstChild
  const h=node.offsetHeight,w=node.offsetWidth
  const notch='h12 c3 0 3 5 7 5 h12 c4 0 4 -5 7 -5'
  const back='h-12 c-4 0 -4 5 -7 5 h-12 c-4 0 -4 -5 -7 -5'
  let d=node.classList.contains('hat')?'M0 7 Q0 2 7 -2 C31 -17 74 -16 102 0':'M0 6 Q0 0 6 0 '+notch
  d+=` H${w-6} q6 0 6 6`
  if(node.children.length>2) {
    const y=node.children[1].offsetHeight
    d+=` V${y-6} q0 6 -6 6 H76 ${back} h-12 q-6 0 -6 6 V${h-29} q0 6 6 6 ${notch} H${w-6} q6 0 6 6`
  }
  d+=` V${h-6} q0 6 -6 6 H56 ${back} h-12 q-6 0 -6 -6 Z`
  shape.setAttribute('width',w)
  shape.setAttribute('height',h)
  shape.firstChild.setAttribute('d',d)
}
const resize = new ResizeObserver(entries=>entries.forEach(({target})=>paint(target)))
function draw(parent) {
  parent.querySelectorAll('.block').forEach(n=>{paint(n);resize.observe(n)})
}
function fitPalette(){
  const available=palette.clientWidth-parseFloat(getComputedStyle(palette).paddingLeft)-7
  for(const row of palette.querySelectorAll('.sample')) {
    row.style.zoom=Math.min(1,Math.max(.72,available/row.offsetWidth))
  }
}
function empty(parent) {
  parent.querySelectorAll('.block').forEach(n=>resize.unobserve(n))
  parent.replaceChildren()
}
function showPalette(cat) {
  category=cat
  $('#categories').innerHTML=Object.entries(categories).map(([c,color])=>
    `<button style="--color:${color}" class="${c===cat?'active':''}"><span class="dot"></span>${c}</button>`).join('')
  empty(palette)
  palette.innerHTML='<h3>'+cat+'</h3>'
  for (const op of Object.keys(definitions[cat])) {
    const row=el('div','sample'+(['costume','grow','goto','effect','show','sayFor','volume'].includes(op)?' split':''))
    row.append(renderOne([samples.get(op)],0,true))
    palette.append(row)
  }
  palette.scrollTop=palette.scrollLeft=0
  draw(palette)
  fitPalette()
}
function stack(blocks,sample=false){
  const div=el('div','stack')
  blocks.forEach((b,i)=>div.append(renderOne(blocks,i,sample)))
  return div
}
export function renderScripts() {
  for(const op of ['costume','backdrop','play','sound']){
    const options=editor.options(op)
    if(!options.includes(samples.get(op).args[0]))samples.get(op).args[0]=options[0]
  }
  const old=palette.scrollTop
  showPalette(category)
  palette.scrollTop=old
  empty(canvas)
  for (const script of editor.sprite().scripts) {
    const div=stack(script.blocks)
    div.style.left=script.x+'px'
    div.style.top=script.y+'px'
    script.blocks && refs.set(div,script)
    canvas.append(div)
  }
  draw(canvas)
}
export function running(scripts) {
  for(const div of canvas.children) div.classList.toggle('active',scripts.has(refs.get(div)))
}
function scale(z) {
  const old=zoom
  zoom=Math.max(.55,Math.min(1.6,z))
  canvas.style.zoom=zoom
  view.scrollLeft*=zoom/old
  view.scrollTop*=zoom/old
  $('#workspace').style.backgroundSize=20*zoom+'px '+20*zoom+'px'
}
export function center() {
  scale(Math.min(1,Math.max(.7,(view.clientWidth||450)/355),Math.max(.68,(view.clientHeight||600)/560)))
  view.scrollTo(0,0)
}
function cut(list,i) {
  const blocks=list.splice(i)
  const sprite=editor.sprite()
  sprite.scripts=sprite.scripts.filter(s=>s.blocks.length)
  return blocks
}
function nearest(x,y,hat) {
  if(hat) return
  let best, distance=48*zoom
  function candidate(node,list,index,atBottom=false) {
    const r=node.getBoundingClientRect()
    const top=atBottom?r.bottom:r.top
    const d=Math.hypot((r.left-x)*.5,top-y)
    if(d<distance && Math.abs(top-y)<29*zoom) {
      distance=d
      best={list,index,left:r.left,top}
    }
  }
  for(const node of canvas.querySelectorAll('.block,.cavity')) {
    if(node.closest('.removing')) continue
    const {list,i}=refs.get(node)
    if(i===undefined) {if(!list.length) candidate(node,list,0);continue}
    if(!hats.includes(list[i].op)) candidate(node,list,i)
    candidate(node,list,i+1,true)
  }
  return best
}
const inside=(e,node)=>{
  const {left,right,top,bottom}=node.getBoundingClientRect()
  return e.clientX>=left && e.clientX<=right && e.clientY>=top && e.clientY<=bottom
}
function interaction(e) {
  const node=e.target.closest('.block')
  if(!node || e.target.closest('input,label,select') || e.button!==0) return
  const {list,i,sample}=refs.get(node)
  const r=node.getBoundingClientRect(), from=node.closest('.stack')
  const blocks=sample?[structuredClone(list[i])]:list.slice(i)
  const offsetX=(e.clientX-r.left)*(sample?zoom:1), offsetY=(e.clientY-r.top)*(sample?zoom:1)
  let ghost,point,target
  const snap=el('div','')
  snap.id='snap'
  function move(ev) {
    if(!ghost && Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<5) return
    if(!ghost) {
      ghost=stack(blocks)
      ghost.className='ghostStack'
      ghost.style.transform='scale('+zoom+')'
      document.body.append(ghost,snap)
      ghost.querySelectorAll('.block').forEach(paint)
      if(!sample) for(let p=node;p;p=p.nextElementSibling) p.classList.add('removing')
    }
    point={x:ev.clientX-offsetX,y:ev.clientY-offsetY}
    ghost.style.left=point.x+'px'
    ghost.style.top=point.y+'px'
    target=inside(ev,view) && nearest(point.x,point.y,hats.includes(blocks[0].op))
    snap.hidden=!target
    if(target){snap.style.left=target.left+'px';snap.style.top=target.top-3+'px'}
    palette.classList.toggle('trash',!sample && inside(ev,palette))
  }
  function end(ev) {
    window.removeEventListener('pointermove',move)
    window.removeEventListener('pointerup',end)
    window.removeEventListener('pointercancel',end)
    const cancel=ev.type==='pointercancel'
    if(!ghost) {
      if(!cancel) editor.run(sample?blocks:list.slice(i),refs.get(from))
      return
    }
    ghost.remove()
    snap.remove()
    palette.classList.remove('trash')
    canvas.querySelectorAll('.removing').forEach(n=>n.classList.remove('removing'))
    if(cancel) return
    if(inside(ev,$('#backpack'))) return editor.pack(blocks)
    const drop=inside(ev,view)
    if(!drop && (sample || !inside(ev,palette))) return
    editor.before()
    if(!sample) cut(list,i)
    if(drop) {
      if(target && (target.list!==list || i>0)) {
        target.list.splice(target.index,0,...blocks)
      } else {
        const rect=canvas.getBoundingClientRect()
        const x=Math.min(10000,Math.max(5,Math.round((point.x-rect.left)/zoom)))
        const y=Math.min(10000,Math.max(16,Math.round((point.y-rect.top)/zoom)))
        editor.sprite().scripts.push({x,y,blocks})
      }
    }
    editor.save()
    renderScripts()
  }
  window.addEventListener('pointermove',move)
  window.addEventListener('pointerup',end)
  window.addEventListener('pointercancel',end)
}
export function setupBlocks(api) {
  editor=api
  $('#categories').onclick=e=>{const b=e.target.closest('button');if(b) showPalette(b.textContent)}
  $('#zoom').innerHTML=tool('larger','zoomin','Zoom in')+tool('smaller','zoomout','Zoom out')+tool('home','center','Reset zoom')
  $('#larger').onclick=()=>scale(zoom+.1)
  $('#smaller').onclick=()=>scale(zoom-.1)
  $('#home').onclick=center
  for(const region of [canvas,palette]) {
    region.onpointerdown=interaction
    region.onkeydown=e=>{
      if(!e.target.matches('.block') || e.key!=='Enter') return
      const {list,i,sample}=refs.get(e.target)
      if(sample) editor.insert([list[i]])
      else editor.run(list.slice(i),refs.get(e.target.closest('.stack')))
    }
    region.oncontextmenu=e=>{
      const node=e.target.closest('.block')
      if(!node || e.target.closest('input,select')) return
      e.preventDefault()
      const {list,i,sample}=refs.get(node)
      const options=[[sample?'Add to workspace':'Duplicate',()=>editor.insert(list.slice(i))],
        ['Copy to backpack',()=>editor.pack(list.slice(i))]]
      if(!sample) options.push(['Delete block',()=>{
        editor.before()
        list.splice(i,1)
        editor.sprite().scripts=editor.sprite().scripts.filter(s=>s.blocks.length)
        editor.save()
        renderScripts()
      }])
      editor.menu(e.clientX,e.clientY,options)
    }
  }
  showPalette(category)
  new ResizeObserver(fitPalette).observe(palette)
  window.addEventListener('resize',()=>{if(view.clientWidth)center()})
  center()
}

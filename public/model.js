import { sprites, scenes } from './art.js'

export const categories = {
  Motion: '#4c97ff', Looks: '#9966ff', Sound: '#cf63cf', Events: '#ffbf00',
  Control: '#ffab19', Sensing: '#5cb1d6', Operators: '#59c059',
  Variables: '#ff8c1a', 'My Blocks': '#ff6680'
}

export const keys = ['space','up arrow','down arrow','right arrow','left arrow',...'abcdefghijklmnopqrstuvwxyz0123456789']
export const sounds = ['Pop','Chirp','Boing','Chime','Laser']
export const sceneList = Object.keys(scenes)
const targets = ['random position','mouse-pointer']
const effects = ['color','ghost']
const pink = '#ff4785'
export const definitions = {
  Motion: {
    move:['move',10,'steps'], right:['turn','@right',15,'degrees'], left:['turn','@left',15,'degrees'],
    goto:['go to',targets], xy:['go to x:',0,'y:',0], glide:['glide',1,'secs to',targets],
    point:['point in direction',90], dx:['change x by',10], x:['set x to',0],
    dy:['change y by',10], y:['set y to',0], bounce:['if on edge, bounce'],
    style:['set rotation style',['left-right','all around',"don't rotate"]]
  },
  Looks: {
    color:['Turn color into',pink],
    sayFor:['say','*Hello!','for',2,'seconds'], say:['say','*Hello!'],
    thinkFor:['think','*Hmm...','for',2,'seconds'], think:['think','*Hmm...'],
    costume:['switch costume to',['costume1','costume2']], next:['next costume'],
    backdrop:['switch backdrop to',sceneList], nextBackdrop:['next backdrop'],
    grow:['change size by',10], size:['set size to',100,'%'],
    effect:['change',effects,'effect by',25], clear:['clear graphic effects'], show:['show'], hide:['hide']
  },
  Sound: {
    play:['play sound',sounds,'until done'], sound:['start sound',sounds], silence:['stop all sounds'],
    volume:['set volume to',100,'%'], dv:['change volume by',-10]
  },
  Events: {
    flag:['when','@flag','clicked'], stopClicked:['when','@stop','clicked'],
    key:['when',keys,'key pressed'], click:['when this sprite clicked'],
    receive:['when I receive','*message1'], send:['broadcast','*message1']
  },
  Control: {
    wait:['wait',1,'seconds'], repeat:['repeat',10], forever:['forever'],
    ifKey:['if',keys,'pressed then'], ifEdge:['if touching edge then'], stop:['stop',['all','this script']]
  },
  Sensing: {
    waitKey:['wait until',keys,'pressed'], mouse:['go to mouse-pointer'],
    follow:['point towards mouse-pointer'], timer:['say timer'], resetTimer:['reset timer']
  },
  Operators: {
    random:['pick random',1,'to',10,'steps'], math:['say',2,['+','−','×','÷'],3],
    join:['say join','*apple','*banana']
  },
  Variables: {
    set:['set','*score','to',0], add:['change','*score','by',1], read:['say','*score','value'],
    test:['if','*score',['>','=','<'],10,'then']
  },
  'My Blocks': { define:['define','*jump'], call:['run','*jump'] }
}

export const hats = ['flag','stopClicked','key','click','receive','define']
export const wraps = ['forever','repeat','ifKey','ifEdge','test']
export const specs = new Map()
export const isArg = part => typeof part !== 'string' || ['*','#'].includes(part[0])
for (const [category, entries] of Object.entries(definitions)) {
  for (const [op, parts] of Object.entries(entries)) {
    specs.set(op,{category, parts, inputs:parts.filter(isArg)})
  }
}

export function makeBlock(op, ...args) {
  const block = {op, args:specs.get(op).inputs.map((a,i) => args[i] ??
    (Array.isArray(a) ? a[0] : typeof a==='string' && a.startsWith('*') ? a.slice(1) : a))}
  if (wraps.includes(op)) block.body = []
  return block
}
export function makeSprite(kind, name=kind) {
  return { kind, name, x:0, y:0, size:100, direction:90, visible:true, color:'', pose:0, scripts:[] }
}
export const newProject = () => ({title:'Untitled', scene:'White', sprites:[makeSprite('Fox')]})
export function starter() {
  const fox = makeSprite('Fox')
  const loop = makeBlock('forever')
  loop.body = [makeBlock('move',10), makeBlock('bounce'), makeBlock('next'), makeBlock('wait',0.15)]
  fox.scripts = [
    {x:42,y:54,blocks:[makeBlock('flag'), makeBlock('sayFor'),loop]},
    {x:66,y:395,blocks:[makeBlock('key'),makeBlock('color'),makeBlock('play')]}
  ]
  return {title:'Rainbow Run',scene:'White',sprites:[fox]}
}

const str = (x,max) => typeof x==='string' && x.length<=max
const n = (x,min,max) => Number.isFinite(x) && x>=min && x<=max
const rgb = x => typeof x==='string' && /^#[\da-f]{6}$/i.test(x)
const numbers=(a,len)=>Array.isArray(a)&&a.length===len&&a.every(v=>n(v,-1e7,1e7))
const paintColor=x=>x==='none'||rgb(x)
const alpha=x=>x===undefined||n(x,0,1)
const gradient=g=>g===undefined || (g && (numbers(g.coords,4)||
  (numbers(g.coords,6)&&g.coords[2]>=0&&g.coords[5]>=0)) &&
  Array.isArray(g.stops)&&g.stops.length<=128&&g.stops.every(s=>Array.isArray(s)&&
    n(s[0],0,1)&&rgb(s[1])&&n(s[2],0,1)))
const png=x=>str(x,6000000)&&/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(x)
export const validVector=item=>item.vector===undefined||
  (numbers(item.view,4)&&Array.isArray(item.vector)&&item.vector.length<=1000&&
    item.vector.every(v=>v&&numbers(v.matrix,6)&&numbers(v.box,4)&&
      (v.url?png(v.url):str(v.d,1000000)&&/^[MmZzLlHhVvCcSsQqTtAaEe0-9+.,\s-]+$/.test(v.d)&&
        paintColor(v.fill)&&paintColor(v.stroke)&&n(v.size,0,10000)&&alpha(v.fillAlpha)&&alpha(v.strokeAlpha)&&
        gradient(v.fillGradient)&&gradient(v.strokeGradient))))
const artwork = items => Array.isArray(items) && items.length<=100 && items.length>0 &&
  items.every(item=>item && str(item.name,80) && n(item.width,0.1,2000) && n(item.height,0.1,2000) &&
    png(item.image) && validVector(item))
const audio = items => items===undefined || (Array.isArray(items) && items.length<=100 &&
  items.every(item=>item && str(item.name,80) && ['wav','mp3'].includes(item.format) &&
    n(item.rate,1,192000) && n(item.sampleCount,0,100000000) &&
    str(item.data,12000000) && /^[A-Za-z0-9+/]+=*$/.test(item.data)))
export function validProject(p) {
  let left = 1500
  function sequence(list,depth=0) {
    return depth<=16 && Array.isArray(list) && list.every((block,i) => {
      const spec = specs.get(block?.op)
      if (!spec || --left<0 || (hats.includes(block.op) && (i || depth))) return false
      const args = block.args
      if (!Array.isArray(args) || args.length!==spec.inputs.length) return false
      return spec.inputs.every((part,j)=>{
        const a = args[j]
        if (Array.isArray(part)) return part.includes(a) ||
          (['costume','backdrop','play','sound'].includes(block.op) && str(a,80))
        if (typeof part==='number') return n(a,-1e6,1e6)
        return part[0]==='#' ? rgb(a) : str(a,80)
      }) && (wraps.includes(block.op) ? sequence(block.body,depth+1) : block.body===undefined)
    })
  }
  return str(p?.title,60) && !!p.title.trim() && sceneList.includes(p.scene) &&
    (p.backdrops===undefined || artwork(p.backdrops)) &&
    (p.backdropIndex===undefined || (Number.isInteger(p.backdropIndex) && !!p.backdrops?.[p.backdropIndex])) &&
    Array.isArray(p.sprites) && p.sprites.length>0 && p.sprites.length<=30 &&
    p.sprites.every(s => s && typeof s.kind==='string' && Object.hasOwn(sprites,s.kind) &&
      str(s.name,25) && s.name.trim() && n(s.x,-240,240) && n(s.y,-180,180) &&
      n(s.size,5,300) && n(s.direction,-180,180) && typeof s.visible==='boolean' &&
      (s.color==='' || rgb(s.color)) && Number.isInteger(s.pose) && audio(s.sounds) &&
      (s.costumes===undefined ? [0,1].includes(s.pose) : artwork(s.costumes) && !!s.costumes[s.pose]) &&
      Array.isArray(s.scripts) && s.scripts.length<=300 &&
      s.scripts.every(t=>n(t?.x,0,10000) && n(t.y,0,10000) && sequence(t.blocks)))
}

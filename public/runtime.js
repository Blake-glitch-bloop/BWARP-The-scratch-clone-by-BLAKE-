import {sceneList,sounds} from './model.js'

export const clamp=(x,min,max)=>Math.min(max,Math.max(min,x))
export const heading=v=>((v+179)%360+360)%360-179
export const mouse={x:0,y:0}, pressed=new Set()
const effects=new WeakMap()
const state=s=>{
  if(!effects.has(s)) effects.set(s,{style:'left-right',opacity:1,volume:100})
  return effects.get(s)
}
export const fx=state
let audio
const players=new Set()
export function unlock(){
  if(!window.AudioContext) return
  audio??=new AudioContext()
  if(audio.state==='suspended') audio.resume()
}
function quiet(){
  players.forEach(player=>{if(!('buffer' in player)||player.buffer)player.stop()})
  players.clear()
}
export function playSound(name,volume=100,sprite){
  unlock()
  const asset=sprite?.sounds?.find(s=>s.name===name)
  if(asset && audio){
    const duration=asset.sampleCount/asset.rate*1000
    const source=audio.createBufferSource()
    players.add(source)
    const bytes=Uint8Array.from(atob(asset.data),c=>c.charCodeAt(0))
    audio.decodeAudioData(bytes.buffer).then(buffer=>{
      if(!players.has(source))return
      source.buffer=buffer
      const gain=audio.createGain()
      gain.gain.value=volume/100
      source.connect(gain).connect(audio.destination)
      source.onended=()=>players.delete(source)
      source.start()
    }).catch(()=>players.delete(source))
    return duration
  }
  if(!sounds.includes(name))return 0
  const [start,end,secs]=[[480,1050,.15],[950,1700,.21],[160,620,.38],[1320,880,.6],[900,90,.26]][sounds.indexOf(name)]
  if(audio){
    const osc=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime
    osc.frequency.setValueAtTime(start,t)
    osc.frequency.exponentialRampToValueAtTime(end,t+secs)
    gain.gain.setValueAtTime(volume*.002,t)
    gain.gain.exponentialRampToValueAtTime(.0001,t+secs)
    osc.connect(gain).connect(audio.destination)
    osc.onended=()=>players.delete(osc)
    players.add(osc)
    osc.start()
    osc.stop(t+secs)
  }
  return secs*1000
}
const delay=ms=>new Promise(done=>setTimeout(done,ms))
const edge=s=>({x:Math.max(0,240-56*s.size/100),y:Math.max(0,180-54*s.size/100)})
const moveTo=(s,x,y)=>{s.x=clamp(x,-240,240);s.y=clamp(y,-180,180)}
const position=target=>target==='mouse-pointer'?mouse:{x:Math.round(Math.random()*360-180),y:Math.round(Math.random()*240-120)}
function move(s,n) {
  const angle=s.direction*Math.PI/180
  moveTo(s,s.x+n*Math.sin(angle),s.y+n*Math.cos(angle))
}
function bounce(s) {
  const {x,y}=edge(s)
  const rad=s.direction*Math.PI/180
  if(Math.abs(s.x)>=x && s.x*Math.sin(rad)>0) s.direction=-s.direction
  if(Math.abs(s.y)>=y && s.y*Math.cos(rad)>0) s.direction=heading(180-s.direction)
  moveTo(s,clamp(s.x,-x,x),clamp(s.y,-y,y))
}
const halt=Symbol('stop')
export function createRuntime(project,draw,highlight) {
  let start=performance.now()
  const active=new Map(), variables=new Map()
  function update(){ highlight(new Set(active.keys())) }
  function stop() {
    active.clear()
    quiet()
    for(const s of project().sprites) state(s).speech=null
    draw()
    update()
  }
  function event(op,arg,which) {
    for(const sprite of which?[which]:project().sprites) {
      for(const script of sprite.scripts) {
        const hat=script.blocks[0]
        if(hat?.op===op && hat.args[0]===arg) run(sprite,script.blocks,script)
      }
    }
  }
  async function run(s,blocks,id=blocks) {
    if(active.size>=100) return
    const token={}
    active.set(id,token)
    update()
    const f=state(s)
    function check(){ if(active.get(id)!==token) throw halt }
    async function wait(ms) {
      const until=performance.now()+ms
      do {
        await delay(clamp(until-performance.now(),0,120))
        check()
      } while(performance.now()<until)
    }
    function speak(text,think=false){ f.speech={text:String(text),think} }
    async function sequence(list,depth=0) {
      if(depth>35) throw halt
      for (const {op,args:[a,b,c],body} of list) {
        check()
        const bounds=edge(s)
        switch(op) {
          case 'move': move(s,a);break
          case 'right': s.direction=heading(s.direction+a);f.style='all around';break
          case 'left': s.direction=heading(s.direction-a);f.style='all around';break
          case 'point': s.direction=heading(a);f.style='all around';break
          case 'style': f.style=a;break
          case 'goto': case 'mouse': case 'glide': {
            const {x,y}=position(op==='mouse'?'mouse-pointer':op==='glide'?b:a)
            if(op==='glide' && a>0) {
              const sx=s.x,sy=s.y,t=performance.now()
              while(performance.now()-t<a*1000){
                const k=(performance.now()-t)/(a*1000)
                moveTo(s,sx+(x-sx)*k,sy+(y-sy)*k)
                draw()
                await wait(16)
              }
            }
            moveTo(s,x,y)
            break
          }
          case 'xy': moveTo(s,a,b);break
          case 'dx': moveTo(s,s.x+a,s.y);break
          case 'dy': moveTo(s,s.x,s.y+a);break
          case 'x': moveTo(s,a,s.y);break
          case 'y': moveTo(s,s.x,a);break
          case 'bounce': bounce(s);break
          case 'color': s.color=a;break
          case 'sayFor': case 'say': case 'thinkFor': case 'think': {
            speak(a,op.startsWith('think'))
            if(b!==undefined) {
              const bubble=f.speech
              draw()
              await wait(b*1000)
              if(f.speech===bubble) f.speech=null
            }
            break
          }
          case 'costume': s.pose=s.costumes?Math.max(0,s.costumes.findIndex(item=>item.name===a)):a==='costume1'?0:1;break
          case 'next': s.pose=(s.pose+1)%(s.costumes?.length||2);break
          case 'backdrop': {
            const p=project(), index=p.backdrops?.findIndex(item=>item.name===a)
            if(index>=0)p.backdropIndex=index
            else if(sceneList.includes(a)){delete p.backdropIndex;p.scene=a}
            break
          }
          case 'nextBackdrop': {
            const p=project()
            if(p.backdrops)p.backdropIndex=((p.backdropIndex??-1)+1)%p.backdrops.length
            else p.scene=sceneList[(sceneList.indexOf(p.scene)+1)%sceneList.length]
            break
          }
          case 'grow': s.size=clamp(s.size+a,5,300);break
          case 'size': s.size=clamp(a,5,300);break
          case 'effect': if(a==='ghost') f.opacity=clamp(f.opacity-b/100,0,1)
            else f.hue=((f.hue||0)+b*1.8)%360
            break
          case 'clear': f.opacity=1;f.hue=0;s.color='';break
          case 'show': case 'hide': s.visible=op==='show';break
          case 'play': await wait(playSound(a,f.volume,s));break
          case 'sound': playSound(a,f.volume,s);break
          case 'silence': quiet();break
          case 'volume': f.volume=clamp(a,0,100);break
          case 'dv': f.volume=clamp(f.volume+a,0,100);break
          case 'send': await wait(16);event('receive',a);break
          case 'wait': await wait(a*1000);break
          case 'repeat': case 'forever':
            for(let i=0;op==='forever'||i<a;i++){
              await sequence(body,depth+1)
              await wait(16)
            }
            break
          case 'ifKey': if(pressed.has(a)) await sequence(body,depth+1);break
          case 'ifEdge': if(Math.abs(s.x)>=bounds.x||Math.abs(s.y)>=bounds.y) await sequence(body,depth+1);break
          case 'stop': if(a==='all') stop();throw halt
          case 'waitKey': while(!pressed.has(a)) await wait(16);break
          case 'follow': s.direction=Math.atan2(mouse.x-s.x,mouse.y-s.y)*180/Math.PI;f.style='all around';break
          case 'timer': speak(((performance.now()-start)/1000).toFixed(1));break
          case 'resetTimer': start=performance.now();break
          case 'random': move(s,Math.round(a+Math.random()*(b-a)));break
          case 'math': speak(b==='+'?a+c:b==='−'?a-c:b==='×'?a*c:a/c);break
          case 'join': speak(a+b);break
          case 'set': variables.set(a,b);break
          case 'add': variables.set(a,(variables.get(a)||0)+b);break
          case 'read': speak(variables.get(a)||0);break
          case 'test': {
            const v=variables.get(a)||0
            if(b==='>'?v>c:b==='<'?v<c:v===c) await sequence(body,depth+1)
            break
          }
          case 'call': {
            const proc=s.scripts.find(t=>t.blocks[0]?.op==='define' && t.blocks[0].args[0]===a)
            if(proc) {await wait(16);await sequence(proc.blocks,depth+1)}
            break
          }
        }
        draw()
      }
    }
    try {await sequence(blocks)}
    catch(err){if(err!==halt) throw err}
    finally {if(active.get(id)===token) active.delete(id);update()}
  }
  return {
    run,event,stop,
    flag(){
      stop()
      start=performance.now()
      event('flag')
    },
    // Only a click on the stage's stop button fires this event. Internal
    // cancellation (including "stop all" inside a handler) must stay silent.
    stopClicked(){
      stop()
      event('stopClicked')
    }
  }
}

import {makeBlock, makeSprite, newProject, validProject, specs, hats} from './model.js'
import {costumesFor, raster, surface, loadImage, cropped} from './paint.js'
import {clamp} from './runtime.js'
import {svgFor} from './vector.js'

// Each parameter is either a field, a literal shadow input or a menu block.
const conversions={
  flag:['event_whenflagclicked'],click:['event_whenthisspriteclicked'],key:['event_whenkeypressed',':KEY_OPTION'],
  move:['motion_movesteps','STEPS'],right:['motion_turnright','DEGREES'],left:['motion_turnleft','DEGREES'],
  xy:['motion_gotoxy','X','Y'],point:['motion_pointindirection','DIRECTION'],
  x:['motion_setx','X'],y:['motion_sety','Y'],dx:['motion_changexby','DX'],dy:['motion_changeyby','DY'],
  style:['motion_setrotationstyle',':STYLE'],bounce:['motion_ifonedgebounce'],
  say:['looks_say','MESSAGE'],sayFor:['looks_sayforsecs','MESSAGE','SECS'],
  think:['looks_think','MESSAGE'],thinkFor:['looks_thinkforsecs','MESSAGE','SECS'],
  costume:['looks_switchcostumeto','COSTUME/looks_costume'],next:['looks_nextcostume'],
  backdrop:['looks_switchbackdropto','BACKDROP/looks_backdrops'],nextBackdrop:['looks_nextbackdrop'],
  size:['looks_setsizeto','SIZE'],grow:['looks_changesizeby','CHANGE'],
  clear:['looks_cleargraphiceffects'],show:['looks_show'],hide:['looks_hide'],
  silence:['sound_stopallsounds'],volume:['sound_setvolumeto','VOLUME'],dv:['sound_changevolumeby','VOLUME'],
  play:['sound_playuntildone','SOUND_MENU/sound_sounds_menu'],sound:['sound_play','SOUND_MENU/sound_sounds_menu'],
  wait:['control_wait','DURATION'],repeat:['control_repeat','TIMES'],forever:['control_forever'],
  stop:['control_stop',':STOP_OPTION'],resetTimer:['sensing_resettimer']
}
const byCode=new Map(Object.entries(conversions).map(([op,[code,...args]])=>[code,[op,args]]))
const own=(dict,key)=>typeof key==='string'&&Object.hasOwn(dict,key)?dict[key]:undefined
const num=(value,min,max,defaultValue=0)=>Number.isFinite(value)?clamp(value,min,max):defaultValue
export function readScripts(blocks,skipped) {
  const scripts=[],seen=new Set()
  function sequence(id,depth=0) {
    const list=[]
    while(typeof id==='string' && !seen.has(id)){
      if(depth>16 || seen.size>5000)throw Error('Too many Scratch blocks.')
      seen.add(id)
      const record=own(blocks,id)
      if(!record)break
      id=record.next
      const entry=byCode.get(record.opcode)
      if(!entry){skipped.add(record.opcode);continue}
      const [op,params]=entry
      if(hats.includes(op) && (depth || list.length))continue
      const b=makeBlock(op)
      params.forEach((param,i)=>{
        const [key]=param.split('/')
        let raw
        if(key.startsWith(':'))raw=record.fields?.[key.slice(1)]?.[0]
        else{
          const input=record.inputs?.[key]
          const child=own(blocks,input?.[1])
          if(child && !child.shadow)skipped.add('reporter inputs')
          const value=Array.isArray(input?.[1])?input[1]:input?.[2]
          raw=child?.fields?.[key]?.[0]??value?.[1]
        }
        const part=specs.get(op).inputs[i]
        if(typeof part==='number')b.args[i]=num(Number(raw),-1e6,1e6,b.args[i])
        else if(typeof raw==='string' && (!Array.isArray(part)||part.includes(raw)||['costume','backdrop','play','sound'].includes(op)))b.args[i]=raw.slice(0,80)
        else skipped.add(record.opcode)
      })
      if(b.body)b.body=sequence(record.inputs?.SUBSTACK?.[1],depth+1)
      list.push(b)
    }
    return list
  }
  for(const [id,record] of Object.entries(blocks)){
    if(!record?.topLevel || record.shadow)continue
    const blocks=sequence(id)
    if(blocks.length)scripts.push({blocks,x:num(record.x,8,10000,40),y:num(record.y,18,10000,40)})
  }
  return scripts
}
export function writeScripts(scripts){
  const blocks={}
  let count=0
  const uid=()=>'b'+(++count)
  function sequence(list,parent,script){
    let first=null,previous=null
    for(const b of list) {
      const mapped=own(conversions,b.op)
      if(!mapped) {
        if(hats.includes(b.op))break
        continue
      }
      const [opcode,...params]=mapped
      const id=uid(), inputs={}, fields={}
      const record={opcode,next:null,parent:previous||parent,inputs,fields,shadow:false,topLevel:!parent&&!previous}
      blocks[id]=record
      if(record.topLevel)Object.assign(record,{x:Math.round(script.x),y:Math.round(script.y)})
      if(previous)blocks[previous].next=id
      first??=id
      previous=id
      params.forEach((param,i)=>{
        const [key,menu]=param.split('/'),a=b.args[i]
        if(key.startsWith(':'))fields[key.slice(1)]=[a,null]
        else if(menu){
          const child=uid()
          blocks[child]={opcode:menu,next:null,parent:id,inputs:{},fields:{[key]:[a,null]},shadow:true,topLevel:false}
          inputs[key]=[1,child]
        }else{
          const type=typeof a==='string'?10:key==='TIMES'?6:key==='DIRECTION'?8:key==='DURATION'?5:4
          inputs[key]=[1,[type,String(a)]]
        }
      })
      if(b.body){
        const child=sequence(b.body,id)
        if(child)inputs.SUBSTACK=[2,child]
      }
    }
    return first
  }
  for(const script of scripts)sequence(script.blocks,null,script)
  return blocks
}

const fromBase64=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0))
function base64(bytes){
  let data=''
  for(let i=0;i<bytes.length;i+=16384)data+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return btoa(data)
}
export async function backdrop(p){
  if(p.backdrops && p.backdropIndex!==undefined)return [p.backdrops,p.backdropIndex]
  const canvas=surface(),ctx=canvas.getContext('2d')
  if(p.scene==='Meadow'){
    const svg=await (await fetch('meadow.svg')).text()
    const pic=await raster(svg.replace('<svg ','<svg width="480" height="360" '),'image/svg+xml')
    ctx.drawImage(await loadImage(pic.image),0,0,960,720)
  }else{
    const gradient=ctx.createLinearGradient(0,0,0,720)
    const colors={Sky:['#62bfff','#e4fbff'],Sunset:['#946de9','#ff9b99','#ffdc80','#d47db1'],Space:['#15193c','#563a99'],White:['#fff','#fff']}[p.scene]
    colors.forEach((c,i)=>gradient.addColorStop(i/(colors.length-1),c))
    ctx.fillStyle=gradient
    ctx.fillRect(0,0,960,720)
  }
  return [[{...cropped(canvas,true),name:p.scene},...p.backdrops||[]],0]
}
export async function exportScratch(project,sprite){
  const files={}
  function asset(bytes,dataFormat){
    const assetId=globalThis.md5(bytes),md5ext=assetId+'.'+dataFormat
    files[md5ext]=bytes
    return {assetId,dataFormat,md5ext}
  }
  function costume(item){
    const {image,width,height,name}=item
    if(item.vector){
      return {...asset(fflate.strToU8(svgFor(item)),'svg'),name,bitmapResolution:1,
        rotationCenterX:width/2,rotationCenterY:height/2}
    }
    const data=fromBase64(image.split(',')[1])
    return {...asset(data,'png'),name,bitmapResolution:2,rotationCenterX:width,rotationCenterY:height}
  }
  async function target(s,index){
    const stage=!s
    const [art,pose]=stage?await backdrop(project):[await costumesFor(s),s.pose]
    const sounds=(s?.sounds||[]).map(({name,format,data,rate,sampleCount})=>({
      ...asset(fromBase64(data),format),name,rate,sampleCount,format:''
    }))
    return {isStage:stage,name:stage?'Stage':s.name,variables:{},lists:{},broadcasts:{},
      blocks:stage?{}:writeScripts(s.scripts),comments:{},currentCostume:pose,
      costumes:art.map(costume),sounds,volume:100,layerOrder:index,
      ...stage?{tempo:60,videoTransparency:50,videoState:'on',textToSpeechLanguage:null}:
        {visible:s.visible,x:s.x,y:s.y,size:s.size,direction:s.direction,draggable:false,rotationStyle:'left-right'}}
  }
  const doc=sprite?await target(sprite,1):{
    targets:await Promise.all([null,...project.sprites].map(target)),
    monitors:[],extensions:[],meta:{semver:'3.0.0',vm:'0.2.0',agent:'Bwarp'}
  }
  const encode=item=>fflate.strToU8(JSON.stringify(item))
  files[sprite?'sprite.json':'project.json']=encode(doc)
  // Scratch reads its standard manifest. Bwarp can restore nonstandard blocks
  // exactly, without registering unsupported opcodes in the Scratch VM.
  files['bwarp.json']=encode(sprite?{...newProject(),sprites:[sprite]}:project)
  return new Blob([fflate.zipSync(files,{level:5})],{type:'application/zip'})
}

export async function importScratch(file){
  if(file.size>32000000)throw Error('Choose a Scratch archive under 32 MB.')
  let budget=64000000
  const files=fflate.unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:entry=>{
    if(!/^(?:(?:sprite|project|bwarp)\.json|[\w-]+\.(?:png|jpe?g|svg|wav|mp3))$/i.test(entry.name))return false
    budget-=entry.originalSize
    if(budget<0||entry.originalSize>16000000)throw Error('Archive content is too large.')
    return true
  }})
  const sprite=!!files['sprite.json']
  const root=files[sprite?'sprite.json':'project.json']
  if(!root)throw Error('Choose a .sprite3 or .sb3 file from Scratch.')
  const skipped=new Set()
  if(files['bwarp.json']){
    const project=JSON.parse(fflate.strFromU8(files['bwarp.json']))
    if(validProject(project))return {project,sprite,skipped}
  }
  const doc=JSON.parse(fflate.strFromU8(root))
  const targets=sprite?[doc]:doc.targets
  if(!Array.isArray(targets)||targets.length>31)throw Error('Bwarp supports up to 30 sprites.')
  const project=newProject()
  project.title=file.name.replace(/\.[^.]+$/,'').slice(0,60).trim()||'Untitled'
  project.sprites=[]
  let remaining=32000000
  for(const target of targets) {
    const costumes=[]
    for(const c of target.costumes||[]){
      const bytes=own(files,c.md5ext||c.assetId+'.'+c.dataFormat)
      const type={svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg'}[c.dataFormat]
      if(!bytes||typeof type!=='string'){skipped.add('unavailable costumes');continue}
      const asset=await raster(bytes,type,c.rotationCenterX,c.rotationCenterY,c.bitmapResolution===2?2:1)
      remaining-=asset.image.length
      if(remaining<0 || costumes.length>=100)throw Error('Too much artwork in this file.')
      costumes.push({...asset,name:String(c.name||'costume'+(costumes.length+1)).slice(0,80)})
    }
    const pose=num(Math.trunc(target.currentCostume),0,costumes.length-1)
    if(target.isStage){
      if(costumes.length){project.backdrops=costumes;project.backdropIndex=pose}
      if(Object.keys(target.blocks||{}).length)skipped.add('stage scripts')
      if(target.sounds?.length)skipped.add('stage sounds')
      continue
    }
    if(!costumes.length)throw Error('No readable sprite costume found.')
    const s=makeSprite('Fox',String(target.name||'Sprite').slice(0,25).trim()||'Sprite')
    Object.assign(s,{costumes,pose,visible:target.visible!==false,x:num(target.x,-240,240),
      y:num(target.y,-180,180),size:num(target.size,5,300,100),direction:num(target.direction,-180,180,90),
      scripts:readScripts(target.blocks||{},skipped),sounds:[]})
    for(const sound of target.sounds||[]){
      const bytes=own(files,sound.md5ext||sound.assetId+'.'+sound.dataFormat)
      if(!bytes||!['wav','mp3'].includes(sound.dataFormat)){skipped.add('unavailable sounds');continue}
      remaining-=bytes.length*1.4
      if(remaining<0)throw Error('Too much sound data.')
      s.sounds.push({name:String(sound.name).slice(0,80),format:sound.dataFormat,data:base64(bytes),
        rate:num(sound.rate,1,192000,44100),sampleCount:num(sound.sampleCount,0,100000000)})
    }
    project.sprites.push(s)
  }
  if(!project.sprites.length){project.sprites.push(makeSprite('Fox'));project.sprites[0].visible=false}
  if(!validProject(project))throw Error('This project exceeds Bwarp’s supported limits.')
  return {project,sprite,skipped}
}

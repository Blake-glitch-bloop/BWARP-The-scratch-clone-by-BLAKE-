const ns='http://www.w3.org/2000/svg'
let path
const end=segment=>segment.values.slice(-2)
const mix=([x,y],[u,v],t)=>[x+(u-x)*t,y+(v-y)*t]
const distance=([x,y],[u,v])=>Math.hypot(x-u,y-v)
function transform(matrix,[x,y]){
  const p=matrix.transformPoint({x,y})
  return [p.x,p.y]
}
function segments(item){
  path??=document.createElementNS(ns,'path')
  path.setAttribute('d',item.d)
  return path.getPathData({normalize:true})
}
function write(item,parts){
  const round=v=>Math.round(v*10000)/10000
  item.d=parts.map(p=>p.type+p.values.map(round).join(' ')).join(' ')
  path.setAttribute('d',item.d)
  const svg=document.createElementNS(ns,'svg')
  svg.style.cssText='position:fixed;width:0;height:0;pointer-events:none'
  svg.append(path)
  document.body.append(svg)
  const b=path.getBBox()
  item.box=[b.x,b.y,b.width,b.height]
  svg.remove()
}
function nodes(item,parts){
  const list=[]
  const m=new DOMMatrix(item.matrix)
  parts.forEach(({values},i)=>{
    for(let j=0;j<values.length;j+=2){
      list.push({i,j,anchor:j===values.length-2,p:transform(m,values.slice(j,j+2))})
    }
  })
  return list
}
export function handles(ctx,item,focus,scale){
  const parts=segments(item),m=new DOMMatrix(item.matrix)
  ctx.save()
  ctx.lineWidth=2*scale
  ctx.strokeStyle='#2585ff'
  ctx.save()
  ctx.setTransform(m)
  ctx.lineWidth=2*scale/Math.max(.05,Math.hypot(m.a,m.b))
  ctx.stroke(new Path2D(item.d))
  ctx.restore()
  for(const node of nodes(item,parts)){
    const {i,j,p,anchor}=node
    const active=i===focus
    if(!anchor){
      if(!active && focus!==i-1)continue
      const from=transform(m,end(parts[j===0?i-1:i]))
      ctx.beginPath()
      ctx.moveTo(...from)
      ctx.lineTo(...p)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.fillStyle=active&&anchor?'#2585ff':'white'
    ctx.arc(...p,(anchor?7:5)*scale,0,Math.PI*2)
    ctx.fill()
    ctx.stroke()
  }
  ctx.restore()
}
export function findNode(item,at,focus,scale){
  const parts=segments(item)
  const list=nodes(item,parts).filter(n=>n.anchor || n.i===focus || n.i===focus+1)
  const node=list.sort((a,b)=>distance(a.p,at)-distance(b.p,at))[0]
  if(!node || distance(node.p,at)>13*scale)return
  return node
}
export function moveNode(item,{i,j,anchor},at){
  const parts=segments(item)
  const [x,y]=transform(new DOMMatrix(item.matrix).inverse(),at)
  const values=parts[i].values
  const dx=x-values[j],dy=y-values[j+1]
  values[j]=x;values[j+1]=y
  if(anchor){
    if(j===4){values[2]+=dx;values[3]+=dy}
    const next=parts[i+1]
    if(next?.type==='C'){next.values[0]+=dx;next.values[1]+=dy}
  }
  write(item,parts)
}
export function removeNode(item,i){
  const parts=segments(item)
  if(!parts[i] || parts.filter(p=>p.type!=='Z').length<=2)return
  if(parts[i].type==='M'){
    if(!parts[i+1]?.values.length)return
    parts[i+1]={type:'M',values:end(parts[i+1])}
  }
  parts.splice(i,1)
  write(item,parts)
}
export function toggleCurve(item,i){
  const parts=segments(item)
  if(i<0)return
  if(parts[i]?.type==='M')i++
  const seg=parts[i]
  if(!seg?.values.length)return
  const a=end(parts[i-1]),b=end(seg)
  if(seg.type==='L')parts[i]={type:'C',values:[...mix(a,b,1/3),...mix(a,b,2/3),...b]}
  else parts[i]={type:'L',values:b}
  write(item,parts)
}
export function insertNode(item,at,scale){
  const parts=segments(item)
  const m=new DOMMatrix(item.matrix)
  let start,best,dist=12*scale
  for(let i=0;i<parts.length;i++){
    const seg=parts[i]
    if(seg.type==='M'){start=end(seg);continue}
    const a=end(parts[i-1]),b=seg.type==='Z'?start:end(seg)
    const [x,y,u,v]=seg.values
    const steps=Math.min(140,Math.max(20,Math.ceil(distance(transform(m,a),transform(m,b))/4)))
    for(let j=1;j<steps;j++){
      const t=j/steps
      let p= mix(a,b,t),left={type:'L',values:p},right=seg
      if(seg.type==='C'){
        const c=mix(a,[x,y],t),d=mix([x,y],[u,v],t),e=mix([u,v],b,t)
        const f=mix(c,d,t),g=mix(d,e,t)
        p=mix(f,g,t)
        left={type:'C',values:[...c,...f,...p]}
        right={type:'C',values:[...g,...e,...b]}
      }
      const delta=distance(transform(m,p),at)
      if(delta<dist){best={i,left,right};dist=delta}
    }
  }
  if(!best)return -1
  parts.splice(best.i,1,best.left,best.right)
  write(item,parts)
  return best.i
}

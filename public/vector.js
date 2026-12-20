// Coordinates use the paint surface's 2x pixel grid. Paths retain their own
// local coordinates so resizing doesn't rewrite or resample their curves.
const svgNS='http://www.w3.org/2000/svg'
const identity=()=>[1,0,0,1,0,0]
const rectangle=(x,y,w,h)=>`M${x} ${y}h${w}v${h}h${-w}Z`
function ellipse(x,y,rx,ry){
  return `M${x-rx} ${y}a${rx} ${ry} 0 1 0 ${2*rx} 0a${rx} ${ry} 0 1 0 ${-2*rx} 0Z`
}
export function drawing(tool,points,color,size,filled){
  const [x,y]=points[0],[u,v]=points.at(-1)
  const w=u-x,h=v-y
  let d
  if(tool==='Rectangle')d=rectangle(x,y,w,h)
  else if(tool==='Ellipse')d=ellipse(x+w/2,y+h/2,Math.abs(w)/2,Math.abs(h)/2)
  else d='M'+points.map(p=>p.join(' ')).join(' L')
  let x0=x,y0=y,x1=x,y1=y
  for(const [a,b] of points){
    x0=Math.min(x0,a);y0=Math.min(y0,b);x1=Math.max(x1,a);y1=Math.max(y1,b)
  }
  return {d,matrix:identity(),box:[x0,y0,x1-x0,y1-y0],stroke:color,size,
    fill:filled&&['Rectangle','Ellipse'].includes(tool)?color:'none'}
}
export function imageLayer(url,x,y,w,h){
  return {url,box:[x,y,w,h],matrix:identity()}
}
export function bounds(item){
  const [x,y,w,h]=item.box
  const m=new DOMMatrix(item.matrix)
  const pts=[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(([x,y])=>m.transformPoint({x,y}))
  const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y)
  return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]
}
export function hit(ctx,item,x,y){
  const [l,t,r,b]=bounds(item)
  if(x<l-10||y<t-10||x>r+10||y>b+10)return false
  if(item.url)return true
  ctx.save()
  ctx.setTransform(...item.matrix)
  ctx.lineWidth=Math.max(item.size,15)
  const path=new Path2D(item.d)
  const yes=ctx.isPointInStroke(path,x,y)||ctx.isPointInPath(path,x,y)
  ctx.restore()
  return yes
}
export function render(ctx,item,images){
  ctx.save()
  ctx.setTransform(...item.matrix)
  if(item.url)ctx.drawImage(images.get(item.url),...item.box)
  else{
    const path=new Path2D(item.d)
    ctx.lineJoin=ctx.lineCap='round'
    if(item.fill!=='none'){ctx.fillStyle=item.fill;ctx.fill(path)}
    if(item.stroke!=='none' && item.size>0){ctx.lineWidth=item.size;ctx.strokeStyle=item.stroke;ctx.stroke(path)}
  }
  ctx.restore()
}
export function svgFor(asset){
  const content=asset.vector.map(item=>{
    const tr='transform="matrix('+item.matrix.join(' ')+')"'
    if(item.url){
      const [x,y,width,height]=item.box
      return `<image ${tr} x="${x}" y="${y}" width="${width}" height="${height}" xlink:href="${item.url}"/>`
    }
    return `<path ${tr} d="${item.d}" stroke="${item.stroke}" stroke-width="${item.size}" fill="${item.fill}" stroke-linecap="round" stroke-linejoin="round"/>`
  }).join('')
  return `<svg xmlns="${svgNS}" xmlns:xlink="http://www.w3.org/1999/xlink" width="${asset.width}" height="${asset.height}" viewBox="${asset.view.join(' ')}">${content}</svg>`
}
function pathOf(node){
  const field=k=>Number(node.getAttribute(k)||0)
  const x=field('cx'),y=field('cy')
  switch(node.localName){
    case 'path':return node.getAttribute('d')
    case 'rect':return rectangle(field('x'),field('y'),field('width'),field('height'))
    case 'circle':return ellipse(x,y,field('r'),field('r'))
    case 'ellipse':return ellipse(x,y,field('rx'),field('ry'))
    case 'line':return `M${field('x')} ${field('y')}L${field('x2')} ${field('y2')}`
    case 'polygon':case 'polyline':return 'M'+node.getAttribute('points')+(node.localName==='polygon'?'Z':'')
    default:throw Error('Grouped artwork')
  }
}
function colorValue(value) {
  if(value==='none')return value
  const ctx=document.createElement('canvas').getContext('2d')
  if(!CSS.supports('color',value)||value.includes('url('))throw Error()
  ctx.fillStyle=value
  if(!/^#[a-f0-9]{6}$/i.test(ctx.fillStyle))throw Error()
  return ctx.fillStyle
}
export const matrixArray=({a,b,c,d,e,f})=>[a,b,c,d,e,f]
// Read geometry only. Imported markup is never mounted into the document.
export function editableSvg(text,w,h,offsetX,offsetY,scale){
  const svg=new DOMParser().parseFromString(text,'image/svg+xml').documentElement
  const vb=svg.viewBox?.baseVal
  const matrix=new DOMMatrix().translate(offsetX,offsetY).scale(scale)
  if(vb?.width && vb.height)matrix.scaleSelf(w/vb.width,h/vb.height).translateSelf(-vb.x,-vb.y)
  const items=[]
  const measure=document.createElementNS(svgNS,'svg')
  measure.setAttribute('width','0')
  measure.setAttribute('height','0')
  document.body.append(measure)
  const probe=document.createElementNS(svgNS,'path')
  measure.append(probe)
  function visit(node,inherited,transform,depth){
    if(depth>40||items.length>=500)throw Error()
    if(['title','desc','metadata','defs','namedview'].includes(node.localName))return
    if(node.hasAttribute('mask')||node.hasAttribute('clip-path')||node.hasAttribute('filter'))throw Error()
    const get=(name,fallback)=>node.style?.getPropertyValue(name)||node.getAttribute(name)||fallback
    if(get('display')==='none')return
    if(['opacity','fill-opacity','stroke-opacity'].some(prop=>Number(get(prop,'1'))!==1))throw Error()
    const style={fill:get('fill',inherited.fill),stroke:get('stroke',inherited.stroke),size:get('stroke-width',inherited.size)}
    if(node.hasAttribute('transform')){
      const group=document.createElementNS(svgNS,'g')
      group.setAttribute('transform',node.getAttribute('transform'))
      const local=group.transform.baseVal.consolidate()?.matrix
      if(local)transform=transform.multiply(new DOMMatrix(matrixArray(local)))
    }
    if(node.localName==='g'||node===svg){
      for(const child of node.children)visit(child,style,transform,depth+1)
      return
    }
    const d=pathOf(node)
    if(!d || !/^[MmZzLlHhVvCcSsQqTtAaEe0-9+.,\s-]+$/.test(d))throw Error()
    probe.setAttribute('d',d)
    const {x,y,width,height}=probe.getBBox()
    items.push({d,box:[x,y,width,height],matrix:matrixArray(transform),fill:colorValue(style.fill),stroke:colorValue(style.stroke),size:parseFloat(style.size)})
  }
  try{
    visit(svg,{fill:'#000',stroke:'none',size:1},matrix,0)
    if(items.length)return items
  }catch{ /* Complex effects remain a single image layer. */ }
  finally{measure.remove()}
}

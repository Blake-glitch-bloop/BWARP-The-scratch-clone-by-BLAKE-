import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {app} from '../server.js'
import {makeBlock, newProject, starter, validProject} from '../public/model.js'
import {readScripts,writeScripts} from '../public/scratch.js'
import {createRuntime} from '../public/runtime.js'
import {svgFor} from '../public/vector.js'
import {examples} from '../public/examples.js'
import {readFile} from 'node:fs/promises'

test('home, starter links, old project links and Windows download',async t=>{
  const server=app(':memory:').listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const base='http://127.0.0.1:'+server.address().port
  assert.match(await (await fetch(base)).text(),/Get the desktop version!/)
  for(const entry of examples)assert.ok(validProject(entry.project))
  for(const path of ['/editor','/?project=0123456789abcdef']){
    assert.match(await (await fetch(base+path)).text(),/id="workspace"/)
  }
  const exe=await fetch(base+'/Bwarp.exe')
  assert.match(exe.headers.get('content-disposition'),/attachment/)
  assert.deepEqual(Buffer.from(await exe.arrayBuffer()),await readFile(new URL('../Bwarp.exe',import.meta.url)))
})

test('gradients and opacity survive SVG export as editable layers',()=>{
  const project=newProject()
  const shape={d:'M0 0L20 0L10 20Z',box:[0,0,20,20],matrix:[1,0,0,1,0,0],stroke:'none',size:0,
    fill:'#438ef7',fillAlpha:0.5,fillGradient:{coords:[10,10,0,10,10,10],stops:[[0,'#438ef7',1],[1,'#438ef7',0]]}}
  const costume={name:'glow',width:10,height:10,view:[0,0,20,20],image:'data:image/png;base64,AA==',vector:[shape]}
  project.sprites[0].costumes=[costume]
  assert.ok(validProject(project))
  const text=svgFor(costume)
  assert.match(text,/<radialGradient/)
  assert.match(text,/fill-opacity="0.5"/)
  assert.match(text,/stop-opacity="0"/)
  shape.fillGradient.stops[0][2]=10
  assert.equal(validProject(project),false)
})

test('Stop sign cancels waits and dispatches exactly once without firing on internal stops',async()=>{
  const p=newProject(),s=p.sprites[0]
  const script=(...blocks)=>({x:20,y:30,blocks})
  s.scripts=[
    script(makeBlock('flag'),makeBlock('wait',0.02),makeBlock('x',100)),
    script(makeBlock('stopClicked'),makeBlock('dx',10),makeBlock('color','#04a7ff'),makeBlock('stop'))
  ]
  assert.ok(validProject(p))
  const vm=createRuntime(()=>p,()=>{},()=>{})
  vm.flag()
  assert.equal(s.x,0)
  vm.stopClicked()
  await new Promise(done=>setTimeout(done,50))
  assert.equal(s.x,10)
  assert.equal(s.color,'#04a7ff')
  vm.stop()
  assert.equal(s.x,10)
  vm.stopClicked()
  assert.equal(s.x,20)
})

test('Scratch standard scripts keep hats, nested loops, fields, menus and literal inputs',()=>{
  const data=starter().sprites[0].scripts
  data[1].blocks.splice(1,1)
  const skipped=new Set()
  const blocks=writeScripts(data)
  assert.equal(blocks.b1.opcode,'event_whenflagclicked')
  assert.deepEqual(readScripts(blocks,skipped),data)
  assert.equal(skipped.size,0)
})

test('project validation rejects invalid shapes, nested events and invalid image data',()=>{
  const p=starter()
  assert.ok(validProject(p))
  const loop=p.sprites[0].scripts[0].blocks[2]
  loop.body.push(makeBlock('stopClicked'))
  assert.equal(validProject(p),false)
  loop.body.pop()
  p.sprites[0].costumes=[{name:'abc',image:'data:text/html,xyz',width:50,height:50}]
  assert.equal(validProject(p),false)
})

test('only signed-in accounts can share and only the owner can unshare',async t=>{
  const server=app(':memory:').listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const base='http://127.0.0.1:'+server.address().port
  const post=(path,body,cookie='')=>fetch(base+'/api/'+path,{method:'POST',headers:{'content-type':'application/json',cookie},body:JSON.stringify(body)})
  const login={username:'tester',password:'temporary test string'}
  const project=starter()
  assert.equal((await post('projects',{project})).status,401)
  const signup=await post('register',login)
  assert.equal(signup.status,200)
  const session=signup.headers.get('set-cookie').split(';')[0]
  assert.equal((await post('projects',{project:{}},session)).status,400)
  const published=await post('projects',{project},session)
  assert.equal(published.status,201)
  const {id}=await published.json()
  assert.deepEqual(await (await fetch(base+'/api/projects/'+id)).json(),{owner:login.username,project})
  const other=await post('register',{...login,username:'different'})
  const second=other.headers.get('set-cookie').split(';')[0]
  assert.equal((await post('projects/'+id,{unshare:true},second)).status,403)
  await post('logout',{},session)
  assert.equal((await post('projects',{project},session)).status,401)
  const again=await post('login',login)
  const newCookie=again.headers.get('set-cookie').split(';')[0]
  assert.equal((await post('projects/'+id,{unshare:true},newCookie)).status,200)
  assert.equal((await fetch(base+'/api/projects/'+id)).status,404)
})

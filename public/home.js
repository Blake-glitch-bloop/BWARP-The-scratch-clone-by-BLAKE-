import './icons.js'
import {art,scenes} from './art.js'
import {examples} from './examples.js'
const $=s=>document.querySelector(s)
$('#fox').innerHTML=art({kind:'Fox'})
$('#star').innerHTML=art({kind:'Star'})
function card(parent,href,title,subtitle,scene,sprite){
  const link=document.createElement('a')
  link.href=href
  const cover=document.createElement('div')
  cover.className='cover'
  cover.style.background=scenes[scene]
  cover.innerHTML=art(sprite)
  const name=document.createElement('strong'),info=document.createElement('small')
  name.textContent=title
  info.textContent=subtitle
  link.append(cover,name,info)
  parent.append(link)
}
for(const {slug,tip,project:p} of examples)
  card($('#examples'),'/editor?example='+slug,p.title,tip,p.scene,p.sprites[0])

let user,projects=[]
async function api(path,body){
  const res=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
  const data=await res.json()
  if(!res.ok)throw Error(data.error)
  return data
}
function filter(){
  const query=$('input[type=search]').value.toLowerCase().trim()
  const matches=p=>(p.title+' '+p.owner).toLowerCase().includes(query)
  const visible=projects.filter(matches)
  $('#community').replaceChildren()
  for(const p of visible)card($('#community'),'/editor?project='+p.id,p.title,'by '+p.owner,p.scene,p)
  $('#status').hidden=visible.length>0
  $('#status').textContent=query?'No matching community projects.':'Be the first to share a project here. Open Create and choose Share.'
  for(const a of $('#examples').children)a.hidden=!a.textContent.toLowerCase().includes(query)
  $('#starters').hidden=!$('#examples a:not([hidden])')
}
$('input[type=search]').oninput=filter
api('projects').then(data=>{projects=data;filter()}).catch(()=>$('#status').textContent='Community projects are unavailable right now.')
function account(name){
  user=name
  $('#join').hidden=!!name
  $('#login').textContent=name?'Sign out':'Sign in'
  $('#login').title=name||''
}
api('me').then(data=>account(data.name)).catch(()=>account())
const modal=$('dialog'),form=$('form')
function auth(join){
  form.reset()
  $('dialog h2').textContent=join?'Join Bwarp':'Sign in to Bwarp'
  $('form button').textContent=join?'Create account':'Sign in'
  form.elements.password.autocomplete=join?'new-password':'current-password'
  $('#toggle').textContent=join?'Already a member? Sign in':'Create an account'
  $('#toggle').onclick=()=>auth(!join)
  $('[role=alert]').textContent=''
  form.onsubmit=async e=>{
    e.preventDefault()
    $('form button').disabled=true
    try{
      const data=await api(join?'register':'login',Object.fromEntries(new FormData(form)))
      account(data.name)
      modal.close()
    }catch(err){$('[role=alert]').textContent=err.message}
    finally{$('form button').disabled=false}
  }
  modal.showModal()
  form.elements.username.focus()
}
$('#close').onclick=()=>modal.close()
$('#join').onclick=()=>auth(true)
$('#login').onclick=async()=>{
  if(!user)return auth(false)
  try{await api('logout',{});account()}catch{$('#login').textContent='Retry sign out'}
}

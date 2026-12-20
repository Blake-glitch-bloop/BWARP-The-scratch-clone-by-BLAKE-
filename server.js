import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { validProject } from './public/model.js'

const derive = promisify(scrypt)
const token = () => randomBytes(24).toString('hex')
const hash = value => createHash('sha256').update(value).digest('hex')
const life = 7 * 86400
const types = {html:'text/html', js:'text/javascript', css:'text/css', svg:'image/svg+xml', woff2:'font/woff2', txt:'text/plain'}
function fail(status, message) {
  throw Object.assign(new Error(message),{status})
}

export function app(file='bwarp.sqlite') {
  const db = new DatabaseSync(file)
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (name TEXT PRIMARY KEY COLLATE NOCASE, salt TEXT, password BLOB);
    CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, name TEXT, expires INTEGER);
    CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, owner TEXT, data TEXT, updated INTEGER);
  `)
  const limits = new Map()
  const server = createServer(async (req,res) => {
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cache-Control','no-store')
    function reply(data,code=200) {
      res.writeHead(code,{'Content-Type':'application/json'})
      res.end(JSON.stringify(data))
    }
    try {
      const path = req.url.split('?')[0]
      if (!path.startsWith('/api/')) {
        if(path==='/Bwarp.exe'){
          const data=await readFile(new URL('./Bwarp.exe',import.meta.url))
          res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="Bwarp.exe"','Content-Length':data.length})
          return res.end(data)
        }
        const home=path==='/' && !new URL(req.url,'http://localhost').searchParams.has('project')
        const name=home?'home.html':path==='/'||path==='/editor'?'index.html':path.slice(1)
        const type = types[name.split('.').pop()]
        if (!/^[-\w]+\.[a-z0-9]+$/.test(name) || !type) fail(404,'File not found')
        const data = await readFile(new URL('./public/'+name,import.meta.url))
        res.writeHead(200,{'Content-Type':type})
        return res.end(data)
      }
      const sid = hash(req.headers.cookie?.match(/(?:^|; *)bwarp=([0-9a-f]+)/)?.[1] || '')
      const now = Date.now()
      const name = db.prepare('SELECT name FROM sessions WHERE id=? AND expires>?').get(sid,now)?.name
      const id = path.match(/^\/api\/projects\/([a-f0-9]{16})$/)?.[1]
      if (req.method==='GET') {
        if (path==='/api/me') return reply({name})
        if (path==='/api/projects') {
          const mine = new URL(req.url,'http://localhost').searchParams.has('mine')
          if (mine && !name) fail(401,'Sign in to view your shared projects.')
          const selection = `SELECT id,owner,json_extract(data,'$.title') title,
            json_extract(data,'$.scene') scene,json_extract(data,'$.sprites[0].kind') kind,
            json_extract(data,'$.sprites[0].color') color FROM projects`
          return reply(mine ? db.prepare(selection+' WHERE owner=? ORDER BY updated DESC').all(name)
            : db.prepare(selection+' ORDER BY updated DESC LIMIT 100').all())
        }
        if (id) {
          const row = db.prepare('SELECT owner,data FROM projects WHERE id=?').get(id)
          if (!row) fail(404,'This project is unavailable.')
          return reply({owner:row.owner, project:JSON.parse(row.data)})
        }
        fail(404,'Not found')
      }
      if (req.method!=='POST') fail(405,'Use POST')
      if (req.headers.origin && new URL(req.headers.origin).host!==req.headers.host) fail(403,'Invalid origin')
      if (req.headers['content-type']!=='application/json') fail(415,'Expected JSON')
      let raw=''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        raw+=chunk
        if (raw.length>12000000) fail(413,'Project exceeds the 12 MB sharing limit.')
      }
      const body = JSON.parse(raw) || {}
      function session(value,seconds) {
        db.prepare('DELETE FROM sessions WHERE id=? OR expires<=?').run(sid,now)
        res.setHeader('Set-Cookie',`bwarp=${value}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${seconds}${process.env.SECURE_COOKIE==='1'?'; Secure':''}`)
      }
      if (path==='/api/logout') {
        session('',0)
        return reply({})
      }
      if (path==='/api/register' || path==='/api/login') {
        const ip = req.socket.remoteAddress
        const recent = (limits.get(ip)||[]).filter(t=>now-t<60000)
        if (recent.length>=20) fail(429,'Try again in a minute.')
        limits.set(ip,[...recent,now])
        const {username,password} = body
        if (typeof username!=='string' || !/^[a-zA-Z0-9_-]{3,20}$/.test(username))
          fail(400,'Use 3–20 letters, numbers, dashes or underscores.')
        if (typeof password!=='string' || password.length<8 || password.length>128)
          fail(400,'Use a password with 8–128 characters.')
        let user = db.prepare('SELECT * FROM users WHERE name=?').get(username)
        if (path==='/api/register') {
          const salt=token()
          const key=await derive(password,salt,64)
          const result=db.prepare('INSERT OR IGNORE INTO users VALUES (?,?,?)').run(username,salt,key)
          if (!result.changes) fail(409,'This username is taken.')
          user={name:username}
        } else {
          const key=await derive(password,user?.salt || token(),64)
          if (!user || !timingSafeEqual(key,user.password)) fail(401,'Incorrect username or password.')
        }
        const value=token()
        session(value,life)
        db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(hash(value),user.name,now+life*1000)
        return reply({name:user.name})
      }
      if (!name) fail(401,'Sign in to share your project.')
      if (path==='/api/projects') {
        if (!validProject(body.project)) fail(400,'Invalid Bwarp project.')
        const key=randomBytes(8).toString('hex')
        db.prepare('INSERT INTO projects VALUES (?,?,?,?)').run(key,name,JSON.stringify(body.project),now)
        return reply({id:key},201)
      }
      if (id && body.unshare===true) {
        const result=db.prepare('DELETE FROM projects WHERE id=? AND owner=?').run(id,name)
        if (!result.changes) fail(403,'Only the creator can unshare this project.')
        return reply({})
      }
      fail(404,'Not found')
    } catch (error) {
      if (error.status) reply({error:error.message},error.status)
      else if (error instanceof SyntaxError || error instanceof TypeError) reply({error:'Invalid request.'},400)
      else if (error.code==='ENOENT') reply({error:'File not found.'},404)
      else { console.error(error); reply({error:'Server error.'},500) }
    }
  })
  server.on('close',()=>db.close())
  return server
}

if (import.meta.main) {
  const port=Number(process.env.PORT||3000)
  app().listen(port,process.env.HOST||'127.0.0.1',()=>console.log('Bwarp on http://localhost:'+port))
}

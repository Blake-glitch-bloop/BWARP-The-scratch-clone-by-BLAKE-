import {app} from './server.js'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'

const handler=app(':memory:')
const checks=readFileSync(new URL('./test/browser.html',import.meta.url))
createServer((req,res)=>{
  if(req.url==='/checks'){
    res.setHeader('content-type','text/html')
    res.end(checks)
  }else handler.emit('request',req,res)
}).listen(3199,'127.0.0.1',()=>console.log('Open http://127.0.0.1:3199/checks'))

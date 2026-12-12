import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync} from 'node:fs';
import app from '../dist/server/index.js';
const port=Number(process.env.PORT)||4819,origin='http://127.0.0.1:'+port;
mkdirSync('.sites-runtime',{recursive:true});
const db=new DatabaseSync('.sites-runtime/preview.sqlite');
if(!db.prepare("SELECT name FROM sqlite_master WHERE name='memberships'").get())db.exec(readFileSync('drizzle/0000_memberships.sql','utf8'));
if(!db.prepare("SELECT name FROM sqlite_master WHERE name='applications'").get())db.exec(readFileSync('drizzle/0001_applications.sql','utf8'));
if(!db.prepare('PRAGMA table_info(applications)').all().some(col=>col.name==='url'))db.exec(readFileSync('drizzle/0002_listing.sql','utf8'));
const env={DB:{prepare(sql){return {bind(...args){const stmt=db.prepare(sql);return {first:async()=>stmt.get(...args),all:async()=>({results:stmt.all(...args)}),run:async()=>({meta:stmt.run(...args)})};}};}}};
http.createServer(async(req,res)=>{
 try{
  const headers=new Headers({'oai-authenticated-user-id':'local-preview'});if(req.headers.origin)headers.set('Origin',req.headers.origin);
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  const response=await app.fetch(new Request(origin+req.url,{method:req.method,headers,body:chunks.length?Buffer.concat(chunks):undefined}),env);
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500);res.end('Request failed');}
}).listen(port,'127.0.0.1',()=>console.log(origin));


import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
const site=path.resolve('dist');
const orbit=path.resolve('apps/orbit');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.pdf':'application/pdf','.mp4':'video/mp4'};
http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');const prefix='/apps/orbit/';
if(url.pathname==='/apps/orbit'||url.pathname==='/apps/threejs'||url.pathname.startsWith('/apps/threejs/')){
  const suffix=url.pathname.startsWith('/apps/threejs/')?url.pathname.slice('/apps/threejs/'.length):'';
  res.writeHead(308,{Location:prefix+suffix+url.search}).end();return;
}
const isOrbit=url.pathname.startsWith(prefix);
const root=isOrbit?orbit:site;
const pathname=isOrbit?url.pathname.slice(prefix.length-1):url.pathname;
let file=path.resolve(root,'.'+decodeURIComponent(pathname));if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403).end();return;}if(url.pathname.endsWith('/'))file=path.join(file,'index.html');const body=await fs.readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'}).end(body);}catch{res.writeHead(404).end('Not found');}}).listen(8517,'0.0.0.0',()=>console.log('Local: http://localhost:8517'));

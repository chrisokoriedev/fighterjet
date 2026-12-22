import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {attachRooms} from './rooms.js';
const root=resolve(new URL('../dist',import.meta.url).pathname),args=process.argv.slice(2),at=args.indexOf('--port'),port=Number(process.env.PORT||(at>=0?args[at+1]:null)||5173);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://server');if(url.pathname==='/health'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({ok:true,rooms:true}));}const path=resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(path!==root&&!path.startsWith(root+sep)){res.writeHead(403);return res.end();}const file=await stat(path);if(!file.isFile())throw new Error('Not a file');res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream','Cache-Control':extname(path)==='.html'?'no-store':'public, max-age=3600'});res.end(req.method==='HEAD'?undefined:await readFile(path));}catch{res.writeHead(404);res.end('Not found');}});
const rooms=attachRooms(server);server.listen(port,'0.0.0.0',()=>console.log(`DEADLIGHT · shared rooms + game · 0.0.0.0:${port}`));
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>{rooms.close();server.close(()=>process.exit(0));});

import { interactions, notifyOnAir } from "./discord";
import { publicPages } from "./pages";
import { publicSponsors, rightsBlock } from "./rights";
import { publicPoll, recordAdmin } from "./polls";
import { publicListener } from "./listener";
import { broadcastExtras, featureRoutes } from "./features";
export interface Env {
  DB: D1Database;
  GITHUB_TOKEN?: string;
  GITHUB_REPO?: string;
  GITHUB_RELEASE_TAG?: string;
  PODCAST_ADMIN_PASSWORD: string;
  PODCAST_SESSION_SECRET: string;
  RECAPTCHA_SITE_KEY?: string;
  IA_ACCESS_KEY?: string;
  IA_SECRET_KEY?: string;
  RECAPTCHA_SECRET_KEY?: string;
  ALLOWED_ORIGINS?: string;
  PUBLIC_SITE_ORIGIN?: string;
}
const enc=new TextEncoder(), SESSION=43200;
const j=(v:unknown,s=200,h:HeadersInit={})=>new Response(JSON.stringify(v),{status:s,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store",...h}});
const b64=(v:Uint8Array)=>{let x="";for(const b of v)x+=String.fromCharCode(b);return btoa(x).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");};
async function mac(secret:string,data:string){const k=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return b64(new Uint8Array(await crypto.subtle.sign("HMAC",k,enc.encode(data))));}
// ログインはサーバー側にも記録し、ログアウトで即時に無効化する。署名鍵にパスワードを含めるので、変更すると全ログインが切れる
const signingKey=(e:Env)=>e.PODCAST_SESSION_SECRET+"\n"+e.PODCAST_ADMIN_PASSWORD;
async function token(env:Env){
 const now=Math.floor(Date.now()/1000),sid=crypto.randomUUID();
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS podcast_sessions (sid TEXT PRIMARY KEY, expiresAt INTEGER NOT NULL)").run();
 await env.DB.prepare("DELETE FROM podcast_sessions WHERE expiresAt<?").bind(now).run();
 await env.DB.prepare("INSERT INTO podcast_sessions(sid,expiresAt) VALUES(?,?)").bind(sid,now+SESSION).run();
 const h=b64(enc.encode('{"alg":"HS256","typ":"JWT"}')),p=b64(enc.encode(JSON.stringify({sub:"password-admin",sid,iat:now,exp:now+SESSION}))),v=h+"."+p;
 return v+"."+await mac(signingKey(env),v);
}
async function session(req:Request,env:Env):Promise<string|null>{try{
 const a=req.headers.get("Authorization")||"";if(!a.startsWith("Bearer "))return null;
 const [h,p,s]=a.slice(7).split(".");if(!h||!p||!s||s!==await mac(signingKey(env),h+"."+p))return null;
 const d=JSON.parse(atob(p.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-p.length%4)%4)));
 if(d.sub!=="password-admin"||!(d.exp>Date.now()/1000))return null;
 return await env.DB.prepare("SELECT sid FROM podcast_sessions WHERE sid=?").bind(String(d.sid)).first()?String(d.sid):null;
}catch{return null;}}
const signedIn=async(req:Request,env:Env)=>Boolean(await session(req,env));
// 2つのキーが揃ったときだけ有効にする（片方だけで管理者が締め出されないように）
const captchaOn=(e:Env)=>Boolean(e.RECAPTCHA_SITE_KEY&&e.RECAPTCHA_SECRET_KEY);
async function captchaPassed(e:Env,response:string,ip:string){
 if(!response)return false;
 const res=await fetch("https://www.google.com/recaptcha/api/siteverify",{method:"POST",body:new URLSearchParams({secret:e.RECAPTCHA_SECRET_KEY!,response,remoteip:ip})});
 const d=await res.json() as {success?:boolean;hostname?:string};
 return d.success===true&&[...origins(e)].some(o=>new URL(o).hostname===d.hostname);
}
const MAX_LISTENERS=50, PRESENCE_SECONDS=150;
const origins=(e:Env)=>new Set((e.ALLOWED_ORIGINS||"https://sqahia.github.io").split(",").map(x=>x.trim()).filter(Boolean));
const cors=(r:Request,e:Env)=>{const h=new Headers({"Vary":"Origin","Access-Control-Max-Age":"86400","Access-Control-Allow-Methods":"GET,HEAD,POST,PATCH,PUT,DELETE,OPTIONS","Access-Control-Allow-Headers":"Content-Type, X-SQAHIA-Request, Authorization, Range","Access-Control-Expose-Headers":"Content-Length, Content-Range, Accept-Ranges"}),o=r.headers.get("Origin");if(o&&origins(e).has(o))h.set("Access-Control-Allow-Origin",o);return h;};
const txt=(v:unknown,d="")=>typeof v==="string"?v.trim():d, num=(v:unknown)=>v===null||v===undefined||v===""?null:Number.isSafeInteger(Number(v))?Number(v):null;
async function body(r:Request){try{return await r.json() as Record<string,unknown>}catch{return {};}}
const slug=(s:string)=>s.trim().toLowerCase().normalize("NFKC").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,110)||"show";
const xml=(v:unknown)=>String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
async function getEpisode(e:Env,id:number){const x=await e.DB.prepare("SELECT ep.*,s.slug AS showSlug,s.name AS showName,m.storageKey,m.stableUrl,m.originalName,m.mimeType,m.sizeBytes,m.durationSeconds,m.createdAt AS mediaCreatedAt FROM podcast_episodes ep JOIN podcast_shows s ON s.id=ep.showId JOIN podcast_media m ON m.id=ep.mediaId WHERE ep.id=?").bind(id).first<any>();return x?{...x,media:{id:x.mediaId,storageKey:x.storageKey,stableUrl:x.stableUrl,originalName:x.originalName,mimeType:x.mimeType,sizeBytes:Number(x.sizeBytes),durationSeconds:x.durationSeconds,createdAt:x.mediaCreatedAt}}:null;}
async function listEpisodes(e:Env,pub=false,showId?:number){const f:string[]=[],a:unknown[]=[];if(pub)f.push("ep.status='published'","s.status='published'","(ep.publishAt IS NULL OR datetime(ep.publishAt)<=datetime('now'))");if(showId){f.push("ep.showId=?");a.push(showId);}const rows=await e.DB.prepare("SELECT ep.*,s.slug AS showSlug,s.name AS showName,m.storageKey,m.stableUrl,m.originalName,m.mimeType,m.sizeBytes,m.durationSeconds,m.createdAt AS mediaCreatedAt FROM podcast_episodes ep JOIN podcast_shows s ON s.id=ep.showId JOIN podcast_media m ON m.id=ep.mediaId "+(f.length?"WHERE "+f.join(" AND "):"")+" ORDER BY COALESCE(ep.publishAt,ep.createdAt) DESC").bind(...a).all();return rows.results.map((x:any)=>({...x,media:{id:x.mediaId,storageKey:x.storageKey,stableUrl:x.stableUrl,originalName:x.originalName,mimeType:x.mimeType,sizeBytes:Number(x.sizeBytes),durationSeconds:x.durationSeconds,createdAt:x.mediaCreatedAt}}));}
async function getBroadcast(e:Env){const row=await e.DB.prepare("SELECT status,episodeId,startedAt FROM podcast_broadcast WHERE id=1").first<any>(),n=await e.DB.prepare("SELECT COUNT(*) AS listeners FROM podcast_presence WHERE lastSeenAt>=datetime('now','-"+PRESENCE_SECONDS+" seconds')").first<any>();const ep=row?.episodeId?await getEpisode(e,Number(row.episodeId)):null;const extras=await broadcastExtras(e,ep?.media?.id??null);return {...extras,status:row?.status==="on_air"?"on_air":"off_air",episodeId:row?.episodeId??null,startedAt:row?.startedAt??null,startedAtUnixMs:row?.startedAt?Date.parse(row.startedAt):null,serverUnixMs:Date.now(),listeners:Number(n?.listeners||0),episode:ep?.status==="published"?ep:null};}
const PART_BYTES=95*1024*1024;
const MAX_AUDIO_BYTES=1_990_000_000;
const PARTS_KEY=/^parts\/([A-Za-z0-9._-]+)\/([a-f0-9-]+)\.(mp3|wav)$/;
type Part={name:string;size:number;id:number};
type Upload={uploadId:string;storageKey:string;originalName:string;mimeType:string;sizeBytes:number;receivedBytes:number;partsJson:string};
const AUDIO_TYPES:Record<string,string>={"audio/mpeg":"mp3","audio/wav":"wav","audio/x-wav":"wav"};
const KEY=/^github\/([A-Za-z0-9._-]+)\/([a-f0-9-]+\.(mp3|wav))$/;
const storageReady=(e:Env)=>Boolean(e.GITHUB_TOKEN&&e.GITHUB_REPO);
const releaseTag=(e:Env)=>e.GITHUB_RELEASE_TAG||"sair-audio";
const gh=(e:Env,url:string,init:RequestInit={})=>fetch(url,{...init,headers:{Accept:"application/vnd.github+json",Authorization:"Bearer "+e.GITHUB_TOKEN,"User-Agent":"sqahia-sair-api","X-GitHub-Api-Version":"2022-11-28",...(init.headers as Record<string,string>||{})}});
async function releaseId(e:Env):Promise<number>{const base="https://api.github.com/repos/"+e.GITHUB_REPO+"/releases",tag=releaseTag(e);let res=await gh(e,base+"/tags/"+tag);if(res.status===404)res=await gh(e,base,{method:"POST",body:JSON.stringify({tag_name:tag,name:"S-AIR Podcast audio",body:"Podcast CMSがアップロードした音声ファイル",make_latest:"false"})});if(!res.ok)throw new Error("GitHub release lookup failed: "+res.status);return ((await res.json()) as {id:number}).id;}
async function uploadMedia(r:Request,e:Env,u:URL){
 if(!storageReady(e))return j({error:"音声の保存先（GitHub）が未設定です。WorkerのSecret GITHUB_TOKEN を設定してください。"},503);
 const name=(u.searchParams.get("name")||"").normalize("NFKC"),mime=(r.headers.get("Content-Type")||"").toLowerCase(),ext=AUDIO_TYPES[mime],size=Number(r.headers.get("Content-Length"));
 if(!ext||!name.toLowerCase().endsWith("."+ext))return j({error:"MP3またはWAVのみアップロードできます"},415);
 if(!Number.isSafeInteger(size)||size<=0||!r.body)return j({error:"ファイルが空か、サイズを確認できません"},400);
 if(size>PART_BYTES)return j({error:"ファイルサイズは95MB以下にしてください"},413);
 const file=crypto.randomUUID()+"."+ext,key="github/"+releaseTag(e)+"/"+file,id=await releaseId(e);
 const {readable,writable}=new FixedLengthStream(size),piping=r.body.pipeTo(writable);
 const [res]=await Promise.all([gh(e,"https://uploads.github.com/repos/"+e.GITHUB_REPO+"/releases/"+id+"/assets?name="+file,{method:"POST",headers:{"Content-Type":mime,"Content-Length":String(size)},body:readable}),piping]);
 if(res.status!==201){console.error("GitHub upload failed",res.status,await res.text());return j({error:"GitHubへの保存に失敗しました（"+res.status+"）"},502);}
 const asset=await res.json() as {id:number;size:number};
 const discard=()=>gh(e,"https://api.github.com/repos/"+e.GITHUB_REPO+"/releases/assets/"+asset.id,{method:"DELETE"});
 if(asset.size!==size){await discard();return j({error:"保存されたサイズが一致しません。もう一度お試しください。"},502);}
 try{const x=await e.DB.prepare("INSERT INTO podcast_media(storageKey,stableUrl,originalName,mimeType,sizeBytes,durationSeconds) VALUES(?,?,?,?,?,NULL)").bind(key,"/api/podcast/media/file/"+key,name.slice(0,255),mime,size).run();return j(await e.DB.prepare("SELECT * FROM podcast_media WHERE id=?").bind(x.meta.last_row_id).first(),201);}
 catch(err){await discard();throw err;}
}
// Internet Archive（S3互換API）。1回のアップロードにつき1アイテムを作る
const IA_KEY=/^ia\/([a-z0-9-]+)\/([a-f0-9-]+\.(mp3|wav))$/;
const iaReady=(e:Env)=>Boolean(e.IA_ACCESS_KEY&&e.IA_SECRET_KEY);
const ia=(e:Env,path:string,init:RequestInit={})=>fetch("https://s3.us.archive.org/"+path,{...init,headers:{Authorization:"LOW "+e.IA_ACCESS_KEY+":"+e.IA_SECRET_KEY,...(init.headers as Record<string,string>||{})}});
const iaItemHeaders=(name:string,size:number)=>({"x-amz-auto-make-bucket":"1","x-archive-meta-mediatype":"audio","x-archive-meta-collection":"opensource_audio","x-archive-meta-title":"uri("+encodeURIComponent("S-AIR "+name)+")","x-archive-size-hint":String(size)});
type IaState={iaUpload:string|null;etags:(string|null)[]};
async function iaMultipart(r:Request,e:Env,up:Upload,action:string|undefined,done:unknown){
 const path=up.storageKey.slice(3),state=JSON.parse(up.partsJson) as IaState,total=partCount(up.sizeBytes);
 const fail=async(res:Response)=>{console.error("IA request failed",res.status,await res.text());return j({error:"Internet Archiveへの保存に失敗しました（"+res.status+"）"},502);};
 const save=()=>e.DB.prepare("UPDATE podcast_uploads SET partsJson=? WHERE uploadId=?").bind(JSON.stringify(state),up.uploadId).run();
 if(r.method==="DELETE"&&!action){if(done)return j({error:"保存済みです"},409);if(state.iaUpload)await ia(e,path+"?uploadId="+encodeURIComponent(state.iaUpload),{method:"DELETE"});await e.DB.prepare("DELETE FROM podcast_uploads WHERE uploadId=?").bind(up.uploadId).run();return j({ok:true});}
 if(r.method==="POST"&&action==="complete"){
  if(done)return j(done,200);
  for(let i=0;i<total;i++)if(!state.etags[i])return j({error:"未送信の部分があります"},409);
  if(state.iaUpload){const xml="<CompleteMultipartUpload>"+state.etags.map((t,i)=>"<Part><PartNumber>"+(i+1)+"</PartNumber><ETag>"+t+"</ETag></Part>").join("")+"</CompleteMultipartUpload>";const res=await ia(e,path+"?uploadId="+encodeURIComponent(state.iaUpload),{method:"POST",body:xml});if(!res.ok)return fail(res);}
  const x=await e.DB.prepare("INSERT INTO podcast_media(storageKey,stableUrl,originalName,mimeType,sizeBytes,durationSeconds) VALUES(?,?,?,?,?,NULL)").bind(up.storageKey,"/api/podcast/media/file/"+up.storageKey,up.originalName,up.mimeType,up.sizeBytes).run();
  return j(await e.DB.prepare("SELECT * FROM podcast_media WHERE id=?").bind(x.meta.last_row_id).first(),201);
 }
 const n=Number(action);
 if(r.method!=="PUT"||done||!Number.isInteger(n)||n<0||n>=total)return j({error:"Not found"},404);
 const size=Number(r.headers.get("Content-Length")),expected=Math.min(PART_BYTES,up.sizeBytes-n*PART_BYTES);
 if(size!==expected||!r.body)return j({error:"分割サイズが一致しません"},400);
 if(total>1&&!state.iaUpload){const res=await ia(e,path+"?uploads",{method:"POST",headers:{...iaItemHeaders(up.originalName,up.sizeBytes),"Content-Type":up.mimeType}});if(!res.ok)return fail(res);const id=/<UploadId>([^<]+)<\/UploadId>/.exec(await res.text());if(!id)return j({error:"Internet Archiveの応答を解釈できません"},502);state.iaUpload=id[1];await save();}
 const {readable,writable}=new FixedLengthStream(size),piping=r.body.pipeTo(writable);
 const url=total>1?path+"?partNumber="+(n+1)+"&uploadId="+encodeURIComponent(state.iaUpload!):path;
 const [res]=await Promise.all([ia(e,url,{method:"PUT",headers:{"Content-Length":String(size),"Content-Type":up.mimeType,...(total>1?{}:iaItemHeaders(up.originalName,up.sizeBytes))},body:readable}),piping]);
 if(!res.ok)return fail(res);
 while(state.etags.length<total)state.etags.push(null);
 state.etags[n]=res.headers.get("ETag")||"single";await save();
 return j({ok:true});
}
async function serveIa(r:Request,e:Env,m:RegExpExecArray,mime:string){
 const range=r.headers.get("Range"),res=await fetch("https://archive.org/download/"+m[1]+"/"+m[2],{method:r.method,headers:range?{Range:range}:{}});
 if(res.status===404||res.status===503)return new Response("Internet Archive is still processing this file",{status:503,headers:{"Retry-After":"120"}});
 if(![200,206,416].includes(res.status))return new Response("Media unavailable",{status:502});
 const h=new Headers({"Content-Type":mime,"Accept-Ranges":"bytes","Cache-Control":"public, max-age=3600"});
 for(const k of ["Content-Length","Content-Range","ETag"]){const v=res.headers.get(k);if(v)h.set(k,v);}
 return new Response(res.body,{status:res.status,headers:h});
}
// 95MBを超える音声は分割してReleaseに保存し、再生時につなげる。podcast_uploadsの行が分割の一覧になる
const partCount=(size:number)=>Math.ceil(size/PART_BYTES);
const deleteAsset=(e:Env,id:number)=>gh(e,"https://api.github.com/repos/"+e.GITHUB_REPO+"/releases/assets/"+id,{method:"DELETE"});
async function startMultipart(r:Request,e:Env){
 const b=await body(r) as any,toIa=b.storage==="ia",name=String(b.name||"").normalize("NFKC"),mime=String(b.mimeType||""),ext=AUDIO_TYPES[mime],size=Number(b.size);
 if(!ext||!name.toLowerCase().endsWith("."+ext))return j({error:"MP3またはWAVのみアップロードできます"},415);
 if(!Number.isSafeInteger(size)||size<=0)return j({error:"ファイルサイズを確認できません"},400);
 if(toIa&&!iaReady(e))return j({error:"Internet Archiveのキーが未設定です"},503);
 if(!toIa&&!storageReady(e))return j({error:"音声の保存先（GitHub）が未設定です。"},503);
 if(size>MAX_AUDIO_BYTES)return j({error:"ファイルサイズは1.99GB以下にしてください"},413);
 const id=crypto.randomUUID(),key=toIa?"ia/sqahia-sair-"+id+"/"+id+"."+ext:"parts/"+releaseTag(e)+"/"+id+"."+ext;
 await e.DB.prepare("INSERT INTO podcast_uploads(uploadId,storageKey,originalName,mimeType,sizeBytes) VALUES(?,?,?,?,?)").bind(id,key,name.slice(0,255),mime,size).run();
 if(toIa)await e.DB.prepare("UPDATE podcast_uploads SET partsJson=? WHERE uploadId=?").bind(JSON.stringify({iaUpload:null,etags:[]}),id).run();
 return j({uploadId:id,partSize:PART_BYTES,partCount:partCount(size)},201);
}
async function multipart(r:Request,e:Env,uploadId:string,action:string|undefined){
 const up=await e.DB.prepare("SELECT * FROM podcast_uploads WHERE uploadId=?").bind(uploadId).first<Upload>(),m=up&&PARTS_KEY.exec(up.storageKey);
 if(up&&IA_KEY.test(up.storageKey))return iaMultipart(r,e,up,action,await e.DB.prepare("SELECT * FROM podcast_media WHERE storageKey=?").bind(up.storageKey).first());
 if(!up||!m)return j({error:"アップロードが見つかりません"},404);
 const done=await e.DB.prepare("SELECT * FROM podcast_media WHERE storageKey=?").bind(up.storageKey).first();
 const parts=JSON.parse(up.partsJson) as (Part|null)[],total=partCount(up.sizeBytes);
 if(r.method==="DELETE"&&!action){if(done)return j({error:"保存済みです"},409);for(const p of parts)if(p)await deleteAsset(e,p.id);await e.DB.prepare("DELETE FROM podcast_uploads WHERE uploadId=?").bind(uploadId).run();return j({ok:true});}
 if(r.method==="POST"&&action==="complete"){
  if(done)return j(done,200);
  for(let i=0;i<total;i++)if(!parts[i])return j({error:"未送信の部分があります"},409);
  const x=await e.DB.prepare("INSERT INTO podcast_media(storageKey,stableUrl,originalName,mimeType,sizeBytes,durationSeconds) VALUES(?,?,?,?,?,NULL)").bind(up.storageKey,"/api/podcast/media/file/"+up.storageKey,up.originalName,up.mimeType,up.sizeBytes).run();
  return j(await e.DB.prepare("SELECT * FROM podcast_media WHERE id=?").bind(x.meta.last_row_id).first(),201);
 }
 const n=Number(action);
 if(r.method!=="PUT"||done||!Number.isInteger(n)||n<0||n>=total)return j({error:"Not found"},404);
 const size=Number(r.headers.get("Content-Length")),expected=Math.min(PART_BYTES,up.sizeBytes-n*PART_BYTES);
 if(size!==expected||!r.body)return j({error:"分割サイズが一致しません"},400);
 if(parts[n])return j({ok:true});
 const rid=await releaseId(e),name=m[2]+"."+m[3]+"."+String(n).padStart(3,"0")+"."+crypto.randomUUID().slice(0,8);
 const {readable,writable}=new FixedLengthStream(size),piping=r.body.pipeTo(writable);
 const [res]=await Promise.all([gh(e,"https://uploads.github.com/repos/"+e.GITHUB_REPO+"/releases/"+rid+"/assets?name="+name,{method:"POST",headers:{"Content-Type":"application/octet-stream","Content-Length":String(size)},body:readable}),piping]);
 if(res.status!==201){console.error("GitHub part upload failed",res.status,await res.text());return j({error:"GitHubへの保存に失敗しました（"+res.status+"）"},502);}
 const asset=await res.json() as {id:number;size:number};
 if(asset.size!==size){await deleteAsset(e,asset.id);return j({error:"保存されたサイズが一致しません"},502);}
 while(parts.length<total)parts.push(null);
 parts[n]={name,size,id:asset.id};
 await e.DB.prepare("UPDATE podcast_uploads SET partsJson=?,receivedBytes=receivedBytes+? WHERE uploadId=?").bind(JSON.stringify(parts),size,uploadId).run();
 return j({ok:true});
}
async function serveParts(r:Request,e:Env,key:string,tag:string,mime:string){
 const up=await e.DB.prepare("SELECT sizeBytes,partsJson FROM podcast_uploads WHERE storageKey=?").bind(key).first<Upload>();
 if(!up)return new Response("Media not found",{status:404});
 const parts=JSON.parse(up.partsJson) as Part[],total=up.sizeBytes,range=/^bytes=(\d*)-(\d*)$/.exec(r.headers.get("Range")||"");
 let start=0,end=total-1,status=200;
 if(range&&(range[1]||range[2])){
  if(range[1]){start=Number(range[1]);if(range[2])end=Math.min(Number(range[2]),end);}else start=Math.max(total-Number(range[2]),0);
  if(start>end)return new Response(null,{status:416,headers:{"Content-Range":"bytes */"+total}});
  status=206;
 }
 const h=new Headers({"Content-Type":mime,"Accept-Ranges":"bytes","Cache-Control":"public, max-age=3600","Content-Length":String(end-start+1)});
 if(status===206)h.set("Content-Range","bytes "+start+"-"+end+"/"+total);
 if(r.method==="HEAD")return new Response(null,{status,headers:h});
 const {readable,writable}=new FixedLengthStream(end-start+1);
 const pump=async()=>{let offset=0;for(const p of parts){const from=Math.max(start-offset,0),to=Math.min(end-offset,p.size-1);offset+=p.size;if(from>to)continue;
   const whole=from===0&&to===p.size-1,res=await fetch("https://github.com/"+e.GITHUB_REPO+"/releases/download/"+tag+"/"+p.name,{headers:whole?{}:{Range:"bytes="+from+"-"+to}});
   if(res.status!==(whole?200:206)||!res.body)throw new Error("part fetch failed: "+res.status);
   await res.body.pipeTo(writable,{preventClose:true});}
  await writable.close();};
 pump().catch(async err=>{console.error("media stream stopped",err);await writable.abort(err).catch(()=>{});});
 return new Response(readable,{status,headers:h});
}
// GitHubの配信にはCORSヘッダーがなくContent-Typeも汎用のため、Workerで中継する
async function serveMedia(r:Request,e:Env,key:string){
 const row=await e.DB.prepare("SELECT mimeType FROM podcast_media WHERE storageKey=?").bind(key).first<{mimeType:string}>(),m=KEY.exec(key),big=PARTS_KEY.exec(key);
 const archived=IA_KEY.exec(key);
 if(row&&archived)return serveIa(r,e,archived,row.mimeType);
 if(row&&big&&e.GITHUB_REPO)return serveParts(r,e,key,big[1],row.mimeType);
 if(!row||!m||!e.GITHUB_REPO)return new Response("Media not found",{status:404});
 const range=r.headers.get("Range"),res=await fetch("https://github.com/"+e.GITHUB_REPO+"/releases/download/"+m[1]+"/"+m[2],{method:r.method,headers:range?{Range:range}:{}});
 if(![200,206,416].includes(res.status))return new Response("Media unavailable",{status:502});
 const h=new Headers({"Content-Type":row.mimeType,"Accept-Ranges":"bytes","Cache-Control":"public, max-age=3600"});
 for(const k of ["Content-Length","Content-Range","ETag"]){const v=res.headers.get(k);if(v)h.set(k,v);}
 return new Response(res.body,{status:res.status,headers:h});
}
async function handle(r:Request,e:Env):Promise<Response>{
 const u=new URL(r.url),p=u.pathname,o=r.headers.get("Origin"),mut=!["GET","HEAD","OPTIONS"].includes(r.method);
 if(r.method==="OPTIONS")return new Response(null,{status:!o||origins(e).has(o)?204:403});
 if(o&&!origins(e).has(o))return j({error:"Origin is not allowed"},403);
 if(mut&&o&&r.headers.get("X-SQAHIA-Request")!=="1")return j({error:"Missing request verification header"},403);
 if(p==="/api/podcast/epg.txt"&&r.method==="GET"){const row=await e.DB.prepare("SELECT content FROM podcast_epg WHERE id=1").first<any>();return new Response(typeof row?.content==="string"?row.content:"# S-AIR EPG v1\n# DATE|START|END|TITLE|DESCRIPTION|GENRE",{headers:{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store"}});}
 if(p==="/api/podcast/health"&&r.method==="GET"){try{await e.DB.prepare("SELECT 1").first();return j({ok:true,databaseConfigured:true,storageConfigured:storageReady(e),storageProvider:"github-releases",mediaDeliveryMode:"worker-proxy",migrationStage:"staging",mediaUploadReady:storageReady(e),recaptchaEnabled:captchaOn(e),internetArchiveReady:iaReady(e)});}catch{return j({ok:false,databaseConfigured:false,storageConfigured:storageReady(e),storageProvider:"github-releases",mediaDeliveryMode:"worker-proxy",migrationStage:"staging"},503);}}
 if(p==="/api/auth/me"&&r.method==="GET"){const ok=await signedIn(r,e);return j({authenticated:ok,admin:ok,user:ok?{openId:"password-admin",name:"SQAHIA Admin"}:null});}
 if(p==="/api/auth/config"&&r.method==="GET")return j({recaptchaSiteKey:captchaOn(e)?e.RECAPTCHA_SITE_KEY:null});
 if(p==="/api/auth/password-login"&&r.method==="POST"){
  if(!e.PODCAST_ADMIN_PASSWORD||!e.PODCAST_SESSION_SECRET||enc.encode(e.PODCAST_SESSION_SECRET).length<32)return j({error:"Authentication is not configured"},503);
  const d=await body(r),v=txt(d.password),ip=r.headers.get("CF-Connecting-IP")||"unknown",ipHash=b64(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(ip)))),now=Math.floor(Date.now()/1000);
  // 確認と加算を1文で行い、同時に大量送信されても回数制限をすり抜けられないようにする
  const attempt=await e.DB.prepare("INSERT INTO podcast_login_attempts(ipHash,count,resetAt) VALUES(?1,1,?2+900) ON CONFLICT(ipHash) DO UPDATE SET count=CASE WHEN resetAt>?2 THEN count+1 ELSE 1 END, resetAt=CASE WHEN resetAt>?2 THEN resetAt ELSE ?2+900 END RETURNING count").bind(ipHash,now).first<{count:number}>();
  if(!attempt||Number(attempt.count)>5)return j({error:"試行回数が多すぎます。15分後に再試行してください。"},429);
  if(captchaOn(e)&&!await captchaPassed(e,txt(d.recaptchaToken),ip))return j({error:"reCAPTCHAの確認に失敗しました。もう一度チェックしてください。"},400);
  const a=new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(v))),b=new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(e.PODCAST_ADMIN_PASSWORD)));let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];
  if(!v||diff)return j({error:"パスワードが正しくありません"},401);
  await e.DB.prepare("DELETE FROM podcast_login_attempts WHERE ipHash=?").bind(ipHash).run();
  return j({ok:true,token:await token(e)});
 }
 if(p==="/api/auth/logout"&&r.method==="POST"){const sid=await session(r,e);if(sid)await e.DB.prepare("DELETE FROM podcast_sessions WHERE sid=?").bind(sid).run();return j({ok:true});}
 if(p==="/api/discord/interactions"&&r.method==="POST")return interactions(r,e);
 const sitePages=await publicPages(r,e,p);if(sitePages)return sitePages;
 const sponsors=await publicSponsors(r,e,p);if(sponsors)return sponsors;
 const poll=await publicPoll(r,e,u);if(poll)return poll;
 const listener=await publicListener(r,e,u);if(listener)return listener;
 if(p==="/api/podcast/public"&&r.method==="GET"){const s=await e.DB.prepare("SELECT * FROM podcast_shows WHERE status='published' ORDER BY updatedAt DESC").all();return j({shows:s.results,episodes:await listEpisodes(e,true)});}
 const pub=p.match(/^\/api\/podcast\/public\/([^/]+)$/);if(pub&&r.method==="GET"){const s=await e.DB.prepare("SELECT * FROM podcast_shows WHERE slug=? AND status='published'").bind(decodeURIComponent(pub[1])).first<any>();return s?j({show:s,episodes:await listEpisodes(e,true,Number(s.id))}):j({error:"番組が見つかりません"},404);}
 if(p==="/api/podcast/broadcast"&&r.method==="GET")return j(await getBroadcast(e));
 if(p==="/api/podcast/presence"&&r.method==="POST"){const d=await body(r),id=txt(d.clientId);if(!/^[a-zA-Z0-9_-]{12,80}$/.test(id))return j({error:"clientIdが不正です"},400);
  // 空きがあるか、既に参加中の人だけを1文で登録する（同時アクセスでも上限を超えない）
  const active="datetime('now','-"+PRESENCE_SECONDS+" seconds')";
  await e.DB.prepare("DELETE FROM podcast_presence WHERE lastSeenAt<"+active).run();
  await e.DB.prepare("INSERT INTO podcast_presence(clientId,lastSeenAt) SELECT ?1,datetime('now') WHERE EXISTS(SELECT 1 FROM podcast_presence WHERE clientId=?1) OR (SELECT COUNT(*) FROM podcast_presence)<"+MAX_LISTENERS+" ON CONFLICT(clientId) DO UPDATE SET lastSeenAt=datetime('now')").bind(id).run();
  const joined=await e.DB.prepare("SELECT clientId FROM podcast_presence WHERE clientId=?").bind(id).first();
  return j({...await getBroadcast(e),full:!joined,maxListeners:MAX_LISTENERS});}
 const play=p.match(/^\/api\/podcast\/episodes\/(\d+)\/play$/);if(play&&r.method==="POST"){const id=Number(play[1]),ep=await getEpisode(e,id);if(!ep||ep.status!=="published")return j({error:"エピソードが見つかりません"},404);await e.DB.prepare("UPDATE podcast_episodes SET playCount=playCount+1 WHERE id=?").bind(id).run();return j({ok:true});}
 if(p.startsWith("/api/podcast/")&&!((p.startsWith("/api/podcast/media/file/")&&(r.method==="GET"||r.method==="HEAD")||p.startsWith("/api/podcast/rss/")&&r.method==="GET"))&&!(await signedIn(r,e)))return j({error:"認証が必要です"},401);
 if(r.method!=="GET"&&r.method!=="HEAD"&&!/\/(presence|play)$/.test(p)&&await signedIn(r,e))await recordAdmin(r,e,p);
 const blocked=await rightsBlock(r,e,p);if(blocked)return blocked;
 if(p==="/api/podcast/epg"&&r.method==="GET"){const row=await e.DB.prepare("SELECT content FROM podcast_epg WHERE id=1").first<any>();return j({content:typeof row?.content==="string"?row.content:"# S-AIR EPG v1\n# DATE|START|END|TITLE|DESCRIPTION|GENRE"});}
 if(p==="/api/podcast/epg"&&r.method==="PUT"){const d=await body(r),raw=typeof d.content==="string"?d.content.replace(/^\uFEFF/,""):null;if(raw===null)return j({error:"TXT本文が必要です"},400);if(new TextEncoder().encode(raw).length>1000000)return j({error:"TXTは1MB以下にしてください"},413);const errors:string[]=[];for(const [i,lineRaw] of raw.split(/\r?\n/).entries()){const line=lineRaw.trim();if(!line||line.startsWith("#"))continue;const fields=line.split("|").map(x=>x.trim());if(fields.length!==6){errors.push((i+1)+"行目: 6項目を | で区切ってください");continue;}const [date,start,end,title]=fields;const dm=/^(\d{4})-(\d{2})-(\d{2})$/.exec(date);if(!dm||new Date(Date.UTC(Number(dm[1]),Number(dm[2])-1,Number(dm[3]))).toISOString().slice(0,10)!==date)errors.push((i+1)+"行目: 日付は実在するYYYY-MM-DDで指定してください");if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(end))errors.push((i+1)+"行目: 時刻は00:00〜23:59で指定してください");if(!title)errors.push((i+1)+"行目: 番組名が必要です");}if(errors.length)return j({error:"TXTの形式を確認してください",details:errors.slice(0,20)},400);await e.DB.prepare("INSERT INTO podcast_epg(id,content,updatedAt) VALUES(1,?,datetime('now')) ON CONFLICT(id) DO UPDATE SET content=excluded.content,updatedAt=datetime('now')").bind(raw).run();return j({content:raw,saved:true});}
 if(p==="/api/podcast/dashboard"&&r.method==="GET"){const x=await e.DB.prepare("SELECT (SELECT COUNT(*) FROM podcast_shows WHERE status<>'archived') AS shows,(SELECT COUNT(*) FROM podcast_episodes WHERE status='published' AND (publishAt IS NULL OR datetime(publishAt)<=datetime('now'))) AS publishedEpisodes,(SELECT COUNT(*) FROM podcast_episodes WHERE status='draft') AS draftEpisodes,(SELECT COALESCE(SUM(sizeBytes),0) FROM podcast_media) AS totalBytes,(SELECT COALESCE(SUM(playCount),0) FROM podcast_episodes) AS totalPlays").first<any>();return j({...x,recent:(await listEpisodes(e)).slice(0,8)});}
 if(p==="/api/podcast/shows"&&r.method==="GET")return j((await e.DB.prepare("SELECT * FROM podcast_shows ORDER BY updatedAt DESC").all()).results);
 if(p==="/api/podcast/episodes"&&r.method==="GET")return j(await listEpisodes(e));
 if(p==="/api/podcast/shows"&&r.method==="POST"){const d=await body(r),name=txt(d.name);if(!name)return j({error:"番組名は必須です"},400);const base=slug(name);let s=base;for(let i=2;await e.DB.prepare("SELECT id FROM podcast_shows WHERE slug=?").bind(s).first();i++)s=base+"-"+i;const x=await e.DB.prepare("INSERT INTO podcast_shows(slug,name,description,coverImageUrl,category,creator,status) VALUES(?,?,?,?,?,?,?)").bind(s,name,txt(d.description),txt(d.coverImageUrl)||null,txt(d.category,"Special"),txt(d.creator,"SQAHIA Digital"),["draft","published"].includes(txt(d.status))?txt(d.status):"draft").run();return j(await e.DB.prepare("SELECT * FROM podcast_shows WHERE id=?").bind(x.meta.last_row_id).first(),201);}
 const sm=p.match(/^\/api\/podcast\/shows\/(\d+)$/);if(sm&&["PATCH","DELETE"].includes(r.method)){const id=Number(sm[1]);if(r.method==="DELETE"){await e.DB.prepare("UPDATE podcast_shows SET status='archived',updatedAt=datetime('now') WHERE id=?").bind(id).run();return j({ok:true});}const d=await body(r),old=await e.DB.prepare("SELECT * FROM podcast_shows WHERE id=?").bind(id).first<any>();if(!old)return j({error:"番組が見つかりません"},404);const name=txt(d.name,old.name),base=slug(name);let s=old.slug;if(name!==old.name){s=base;for(let i=2;await e.DB.prepare("SELECT id FROM podcast_shows WHERE slug=? AND id<>?").bind(s,id).first();i++)s=base+"-"+i;}await e.DB.prepare("UPDATE podcast_shows SET slug=?,name=?,description=?,coverImageUrl=?,category=?,creator=?,status=?,updatedAt=datetime('now') WHERE id=?").bind(s,name,txt(d.description,old.description),txt(d.coverImageUrl,old.coverImageUrl||"")||null,txt(d.category,old.category),txt(d.creator,old.creator),["draft","published","archived"].includes(txt(d.status))?txt(d.status):old.status,id).run();return j(await e.DB.prepare("SELECT * FROM podcast_shows WHERE id=?").bind(id).first());}
 if(p==="/api/podcast/episodes"&&r.method==="POST"){const d=await body(r),sid=num(d.showId),mid=num(d.mediaId);if(!sid||!mid||!txt(d.title)||!await e.DB.prepare("SELECT id FROM podcast_shows WHERE id=?").bind(sid).first()||!await e.DB.prepare("SELECT id FROM podcast_media WHERE id=?").bind(mid).first())return j({error:"番組、音声、タイトルを確認してください"},400);const x=await e.DB.prepare("INSERT INTO podcast_episodes(showId,title,description,episodeNumber,category,thumbnailUrl,mediaId,publishAt,status) VALUES(?,?,?,?,?,?,?,?,?)").bind(sid,txt(d.title),txt(d.description),num(d.episodeNumber),txt(d.category,"Special"),txt(d.thumbnailUrl)||null,mid,txt(d.publishAt)||null,["draft","private","published"].includes(txt(d.status))?txt(d.status):"draft").run();return j(await getEpisode(e,Number(x.meta.last_row_id)),201);}
 const em=p.match(/^\/api\/podcast\/episodes\/(\d+)$/);if(em&&["PATCH","DELETE"].includes(r.method)){const id=Number(em[1]);if(r.method==="DELETE"){await e.DB.prepare("UPDATE podcast_episodes SET status='archived',updatedAt=datetime('now') WHERE id=?").bind(id).run();return j({ok:true,archived:true});}const d=await body(r),old=await getEpisode(e,id);if(!old)return j({error:"エピソードが見つかりません"},404);await e.DB.prepare("UPDATE podcast_episodes SET showId=?,title=?,description=?,episodeNumber=?,category=?,thumbnailUrl=?,mediaId=?,publishAt=?,status=?,updatedAt=datetime('now') WHERE id=?").bind(num(d.showId)||old.showId,txt(d.title,old.title),txt(d.description,old.description),num(d.episodeNumber)??old.episodeNumber,txt(d.category,old.category),txt(d.thumbnailUrl,old.thumbnailUrl||"")||null,num(d.mediaId)||old.mediaId,txt(d.publishAt,old.publishAt||"")||null,["draft","private","published","archived"].includes(txt(d.status))?txt(d.status):old.status,id).run();return j(await getEpisode(e,id));}
 if(p==="/api/podcast/broadcast/start"&&r.method==="POST"){const d=await body(r),id=num(d.episodeId),ep=id?await getEpisode(e,id):null;if(!ep||ep.status!=="published")return j({error:"公開済みエピソードを選択してください"},400);await e.DB.prepare("UPDATE podcast_broadcast SET episodeId=?,status='on_air',startedAt=datetime('now'),updatedAt=datetime('now') WHERE id=1").bind(id).run();await notifyOnAir(e);return j(await getBroadcast(e));}
 if(p==="/api/podcast/broadcast/stop"&&r.method==="POST"){await e.DB.prepare("UPDATE podcast_broadcast SET status='off_air',episodeId=NULL,startedAt=NULL,updatedAt=datetime('now') WHERE id=1").run();return j(await getBroadcast(e));}
 const feature=await featureRoutes(r,e,p);if(feature)return feature;
 const media=p.match(/^\/api\/podcast\/media\/file\/(.+)$/);if(media&&(r.method==="GET"||r.method==="HEAD"))return serveMedia(r,e,decodeURIComponent(media[1]));
 if(p==="/api/podcast/media/upload"&&r.method==="PUT")return uploadMedia(r,e,u);
 if(p==="/api/podcast/media/multipart"&&r.method==="POST")return startMultipart(r,e);
 const mp=p.match(/^\/api\/podcast\/media\/multipart\/([a-f0-9-]+)(?:\/(complete|\d+))?$/);if(mp)return multipart(r,e,mp[1],mp[2]);
 const rss=p.match(/^\/api\/podcast\/rss\/([^/]+)$/);if(rss&&r.method==="GET"){const s=await e.DB.prepare("SELECT * FROM podcast_shows WHERE slug=? AND status='published'").bind(decodeURIComponent(rss[1])).first<any>();if(!s)return new Response("Feed not found",{status:404});const list=await listEpisodes(e,true,Number(s.id)),origin=e.PUBLIC_SITE_ORIGIN||"https://sqahia.github.io";const items=list.map((x:any)=>'<item><title>'+xml(x.title)+'</title><description>'+xml(x.description)+'</description><pubDate>'+new Date(x.publishAt||x.createdAt).toUTCString()+'</pubDate><guid isPermaLink="false">sqahia-podcast-episode-'+x.id+'</guid><enclosure url="'+xml((x.media?.stableUrl && /^https?:\/\//i.test(x.media.stableUrl) ? x.media.stableUrl : new URL("/api/podcast/media/file/"+String(x.storageKey).split("/").map(encodeURIComponent).join("/"),u.origin).toString()))+'" length="'+(x.media?.sizeBytes||0)+'" type="'+xml(x.media?.mimeType||"audio/mpeg")+'"/><itunes:episodeType>full</itunes:episodeType></item>').join("");const doc='<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"><channel><title>'+xml(s.name)+'</title><link>'+xml(origin+"/podcast/show/"+s.slug)+'</link><description>'+xml(s.description)+'</description>'+items+'</channel></rss>';return new Response(doc,{headers:{"Content-Type":"application/rss+xml; charset=utf-8","Cache-Control":"public, max-age=120"}});}
 return j({error:"Not found"},404);
}
export default {async fetch(r:Request,e:Env){try{const res=await handle(r,e),h=new Headers(res.headers);cors(r,e).forEach((v,k)=>h.set(k,v));h.set("X-Content-Type-Options","nosniff");h.set("Referrer-Policy","no-referrer");return new Response(res.body,{status:res.status,statusText:res.statusText,headers:h});}catch(err){console.error("S-AIR Worker request failed",err);return j({error:"サーバー処理に失敗しました"},500,cors(r,e));}}};

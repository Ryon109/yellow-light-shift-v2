// Versioned, lossless save handoff. YLS2 is always readable. YLS3 is gzip + base64url.
// Only the export string is compressed; localStorage structure is unmodified.
const MAX_JSON_BYTES=2*1024*1024;
const MAX_CODE_CHARS=4*1024*1024;
const enc=new TextEncoder();
const dec=new TextDecoder('utf-8',{fatal:true});
function b64(bytes,url=false){
 let binary='';
 for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
 const s=btoa(binary);return url?s.replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''):s
}
function unb64(s,url=false){
 const valid=url?/^[A-Za-z0-9_-]+$/:/^[A-Za-z0-9+/]+={0,2}$/;
 if(!valid.test(s))throw Error('存檔碼格式不符');
 if(url)s=s.replace(/-/g,'+').replace(/_/g,'/');
 if(s.length%4===1)throw Error('存檔碼格式不符');
 if(s.length%4)s+='='.repeat(4-s.length%4);
 return Uint8Array.from(atob(s),c=>c.charCodeAt(0));
}
async function readLimited(stream,max){
 const reader=stream.getReader(),chunks=[];let size=0;
 try{
  while(true){
   const {done,value}=await reader.read();if(done)break;
   size+=value.byteLength;
   if(size>max){await reader.cancel();throw Error('存檔過大');}
   chunks.push(value)
  }
 }finally{reader.releaseLock()}
 const out=new Uint8Array(size);let p=0;
 for(const c of chunks){out.set(c,p);p+=c.byteLength}
 return out
}
export function encodeLegacySave(save){
 const bytes=enc.encode(JSON.stringify(save));
 if(bytes.byteLength>MAX_JSON_BYTES)throw Error('存檔過大');
 return 'YLS2:'+b64(bytes);
}
export async function encodeSave(save){
 const legacy=encodeLegacySave(save);
 if(typeof CompressionStream!=='function'||typeof Blob!=='function')return legacy;
 try{
  const bytes=enc.encode(JSON.stringify(save));
  const out=await readLimited(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip')),MAX_JSON_BYTES);
  const compressed='YLS3:'+b64(out,true);
  return compressed.length<legacy.length?compressed:legacy
 }catch{return legacy}
}
export async function decodeSave(code){
 const raw=String(code||'').trim();
 if(raw.length>MAX_CODE_CHARS)throw Error('存檔過大');
 const normalized=raw.replace(/\s+/g,'');
 let bytes;
 if(normalized.startsWith('YLS2:'))bytes=unb64(normalized.slice(5));
 else if(normalized.startsWith('YLS3:')){
  if(typeof DecompressionStream!=='function'||typeof Blob!=='function')throw Error('此瀏覽器不支援新版短存檔碼，請更新瀏覽器');
  const payload=unb64(normalized.slice(5),true);
  if(payload[0]!==31||payload[1]!==139)throw Error('存檔碼損毀');
  bytes=await readLimited(new Blob([payload]).stream().pipeThrough(new DecompressionStream('gzip')),MAX_JSON_BYTES);
 }else throw Error('存檔碼格式不符');
 if(bytes.byteLength>MAX_JSON_BYTES)throw Error('存檔過大');
 let parsed;
 try{parsed=JSON.parse(dec.decode(bytes))}catch{throw Error('存檔碼損毀')}
 if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)||!['version','coins','stats','unlockedChars'].some(k=>Object.hasOwn(parsed,k)))throw Error('存檔資料格式不符');
 return parsed
}

// YLS4 wire format: frozen schema + columnar diary. Never change this schema
// for an existing format; new fields round-trip in the extension object.
// This is a JSON-to-JSON transform; it does not alter localStorage.
const ROOT={
 version:'v0.67',coins:0,csSupport:0,crewPity:0,honorCelebrated:false,
 shiftDiary:0,seenChangelogVersion:'',claimedMigrationV2:false,muted:false,
 musicVolume:16,effectsVolume:42,selectedChar:'rookie',selectedSuit:'suit_white',
 equippedAccs:{},unlockedChars:{rookie:1},unlockedSuits:['suit_white'],
 unlockedAccs:[],training:[],shift:null,achievements:{},stats:0
};
const STATS={plays:0,clears:0,bestStdScore:0,bestStdGrade:'I',bestEndlessScore:0,
 bestEndlessTime:0,maxCombo:0,charTaps:0,photosExported:0};
const PITY={character:0,sr:0,ur:0};
const DIARY=['date','char','eventId','mode','solved','failed','usedItems','finalScore',
 'elapsedSec','grade','earnedCoins','cleared','incidentTitle','incidentResult'];
const own=(o,k)=>Object.hasOwn(o,k);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const put=(o,k,v)=>Object.defineProperty(o,k,{value:v,enumerable:true,writable:true,configurable:true});
const bad=()=>{throw Error('存檔碼損毀')};
function packRecord(o,schema,transforms={}){
 const keys=Object.keys(schema),known=new Set(keys);
 let present=0,changed=0;const values=[],extra={};
 keys.forEach((k,i)=>{
  if(!own(o,k))return;
  present|=1<<i;
  const special=own(transforms,k);
  if(special||!same(o[k],schema[k])){
   changed|=1<<i;values.push(special?transforms[k](o[k]):o[k]);
  }
 });
 for(const k of Object.keys(o))if(!known.has(k))put(extra,k,o[k]);
 return [present,changed,values,extra];
}
function unpackRecord(p,schema,transforms={}){
 const keys=Object.keys(schema),max=2**keys.length-1;
 if(!Array.isArray(p)||p.length!==4||!Number.isInteger(p[0])||p[0]<0||p[0]>max||
 !Number.isInteger(p[1])||p[1]<0||p[1]>max||(p[1]&p[0])!==p[1]||!Array.isArray(p[2])||!obj(p[3]))bad();
 const [present,changed,values,extra]=p;const o={};let j=0;
 keys.forEach((k,i)=>{
  if(!(present&(1<<i)))return;
  if(changed&(1<<i)){
   if(j>=values.length)bad();
   const v=values[j++];put(o,k,own(transforms,k)?transforms[k](v):v);
  }else{
   if(own(transforms,k))bad();
   put(o,k,JSON.parse(JSON.stringify(schema[k])));
  }
 });
 if(j!==values.length)bad();
 for(const k of Object.keys(extra)){if(own(schema,k))bad();put(o,k,extra[k]);}
 return o;
}
function delta(values){
 const out=[values[0]];
 for(let i=1;i<values.length;i++){
  const d=values[i]-values[i-1];if(!Number.isSafeInteger(d))return null;out.push(d);
 }
 return out;
}
function undelta(d,n){
 if(!Array.isArray(d)||d.length!==n||!d.every(Number.isSafeInteger))bad();
 let sum=0;return d.map(x=>{sum+=x;if(!Number.isSafeInteger(sum))bad();return sum});
}
function isoNumber(x){
 if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x))return null;
 const t=Date.parse(x);return Number.isFinite(t)&&new Date(t).toISOString()===x?t:null;
}
function packColumn(rows,k){
 const idx=[],vals=[];
 rows.forEach((r,i)=>{if(own(r,k)){idx.push(i);vals.push(r[k])}});
 if(idx.length!==rows.length)return [4,idx,vals];
 if(vals.every(v=>same(v,vals[0])))return [0,vals[0]];
 const allInts=vals.every(Number.isSafeInteger);
 if(allInts){const d=delta(vals);if(d&&JSON.stringify(d).length<JSON.stringify(vals).length)return [2,d]}
 const times=vals.map(isoNumber);
 if(times.every(v=>v!==null)){const d=delta(times);if(d)return [3,d]}
 return [1,vals];
}
function unpackColumn(col,n){
 if(!Array.isArray(col)||col.length<2)bad();
 switch(col[0]){
 case 0: if(col.length!==2)bad();return Array(n).fill(col[1]);
 case 1: if(col.length!==2||!Array.isArray(col[1])||col[1].length!==n)bad();return col[1];
 case 2: if(col.length!==2)bad();return undelta(col[1],n);
 case 3: if(col.length!==2)bad();return undelta(col[1],n).map(x=>{try{return new Date(x).toISOString()}catch{bad()}});
 case 4:{
  if(col.length!==3||!Array.isArray(col[1])||!Array.isArray(col[2])||col[1].length!==col[2].length)bad();
  const vals=new Array(n);
  col[1].forEach((i,j)=>{if(!Number.isInteger(i)||i<0||i>=n||own(vals,i))bad();vals[i]=col[2][j]});return vals;
 }
 default: bad();
 }
}
function packDiary(rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>50||!rows.every(obj))return [0,rows];
 const keys=[...new Set(rows.flatMap(Object.keys))];
 if(keys.length>128)return [0,rows];
 const cols=keys.map(k=>[DIARY.includes(k)?DIARY.indexOf(k):k,packColumn(rows,k)]);
 return [1,rows.length,cols];
}
function unpackDiary(p){
 if(!Array.isArray(p))bad();
 if(p[0]===0&&p.length===2)return p[1];
 if(p[0]!==1||p.length!==3||!Number.isInteger(p[1])||p[1]<1||p[1]>50||!Array.isArray(p[2])||p[2].length>128)bad();
 const rows=Array.from({length:p[1]},()=>({})),seen=new Set();
 const encoder=new TextEncoder();let expanded=2+3*rows.length;
 for(const item of p[2]){
  if(!Array.isArray(item)||item.length!==2)bad();
  const k=typeof item[0]==='number'?DIARY[item[0]]:item[0];
  if(typeof k!=='string'||seen.has(k))bad();seen.add(k);
  const vals=unpackColumn(item[1],rows.length);
  vals.forEach((v,i)=>{
   const encoded=JSON.stringify(v);if(encoded===undefined)bad();
   expanded+=encoder.encode(JSON.stringify(k)).length+encoder.encode(encoded).length+2;
   if(expanded>2*1024*1024)bad();
   put(rows[i],k,JSON.parse(encoded));
  });
 }
 return rows;
}
const recordPack=(v,s)=>obj(v)?[1,packRecord(v,s)]:[0,v];
const recordUnpack=(p,s)=>{
 if(!Array.isArray(p)||p.length!==2)bad();
 if(p[0]===0)return p[1];
 if(p[0]===1)return unpackRecord(p[1],s);
 bad();
};
export const packSave=save=>packRecord(save,ROOT,{
 crewPity:v=>recordPack(v,PITY),stats:v=>recordPack(v,STATS),shiftDiary:packDiary
});
export const unpackSave=p=>unpackRecord(p,ROOT,{
 crewPity:v=>recordUnpack(v,PITY),stats:v=>recordUnpack(v,STATS),shiftDiary:unpackDiary
});

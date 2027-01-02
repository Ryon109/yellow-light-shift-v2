// [seconds, lyricIndex] cues. -1 denotes an instrumental-only passage.
// Populate only from verified alignment against the corresponding exact audio.
export const LYRIC_TIMING = Object.freeze({
  'shift-theme': Object.freeze([]),
  'after-shift-theme': Object.freeze([]),
  'happy-clockout-theme': Object.freeze([]),
  'euv-miracle-theme': Object.freeze([]),
});

export const SONG_TIMING_SECONDS=Object.freeze({'shift-theme':122.096,'after-shift-theme':168.307,'happy-clockout-theme':155.794,'euv-miracle-theme':178.782});
const keys=Object.keys(SONG_TIMING_SECONDS);
export function sanitizeLyricCues(raw){
 const out={};for(const song of keys){
  const src=raw?.[song];if(!Array.isArray(src))continue;
  const byTime=new Map();
  for(const row of src.slice(0,400)){
   const time=Number(row?.time),text=String(row?.text??'').slice(0,180);
   if(Number.isFinite(time)&&time>=0&&time<=SONG_TIMING_SECONDS[song]+2)byTime.set(time,{time,text});
  }
  const cue=[...byTime.values()].sort((a,b)=>a.time-b.time);if(cue.length)out[song]=cue;
 }return out;
}
export function parseLRC(input,song){
 if(!keys.includes(song))return [];
 const str=String(input||'').slice(0,50000),offset=Number(str.match(/\[offset:([+-]?\d+)\]/i)?.[1]||0)/1000;
 const rows=[];
 for(const line of str.split(/\r?\n/)){
  const re=/\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;let match;const times=[];
  while((match=re.exec(line))){const second=+match[2];if(second<60)times.push(Math.max(0,+match[1]*60+second+(match[3]?Number('0.'+match[3]):0)+offset))}
  const text=line.replace(re,'').trim();for(const time of times)rows.push({time,text});
 }
 return sanitizeLyricCues({[song]:rows})[song]||[];
}
export function lyricsCueAt(song,seconds,duration,lines,cues={}){
 const custom=cues[song]||[],s=Number(seconds)||0;
 if(custom.length){let i=-1;for(let n=0;n<custom.length;n++){if(custom[n].time>s)break;i=n}return {key:song+':sync:'+i,line:i<0?'♫':custom[i].text||'♫',synced:true};}
 const authored=LYRIC_TIMING[song]||[];
 if(authored.length){let i=-1;for(let n=0;n<authored.length;n++)if(authored[n][0]<=s)i=n;else break;return {key:song+':verified:'+i,line:i<0||authored[i][1]<0?'♫':lines[authored[i][1]]||'♫',synced:true}}
 const fraction=Math.max(0,Math.min(.999,(s-2)/Math.max(1,(duration||SONG_TIMING_SECONDS[song]||1)-4))),index=Math.min(lines.length-1,Math.floor(fraction*lines.length));
 return {key:song+':approx:'+index,line:lines[index]||'♫',synced:false};
}

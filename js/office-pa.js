// Occasional internal PA announcements. No network TTS, no game effects.
const lines=[
 ['請白色小客車車主移車，您的同事已經在車旁懷疑人生。','Please move the white compact car. Your coworker is waiting.'],
 ['福委會通知：本週五祈福拜拜，歡迎同仁自由參加。','Welfare committee: Friday blessing activity. Everyone is welcome.'],
 ['茶水間冰箱清潔提醒，三天前的便當請勿繼續培養。','Fridge cleanup reminder: please collect old lunches.'],
 ['本週餐廳甜點特賣，數量有限，請依照順序排隊。','Cafeteria dessert sale this week. Please queue in order.'],
 ['環保活動開始報名，歡迎自備環保杯，一起減少塑膠垃圾。','Bring a reusable cup and join our sustainability activity.'],
 ['失物招領：有一個沒有名字的保溫杯，請主人前來相認。','Lost and found: an unlabelled tumbler is waiting for its owner.'],
 ['請各位同仁記得補水，咖啡不算一整天的水分來源。','Stay hydrated. Coffee alone is not enough.'],
 ['已逾午休時間，請不要再對微波爐許願。','Lunch break is over. Please stop wishing upon the microwave.']
];
let due=0,last=-1,utterance=null;
export function tickOfficePA(now,{blocked=false,muted=false,powerSaving=false,en=false,volume=.42,onDisplay=()=>{},onChime=()=>{}}={}){
 if(!due){due=now+75000+Math.random()*65000;return false;}
 if(blocked||now<due)return false;
 due=now+120000+Math.random()*100000;
 let i=Math.floor(Math.random()*lines.length);if(i===last)i=(i+1)%lines.length;last=i;
 const text=lines[i][en?1:0];onDisplay(text);
 if(!muted&&!powerSaving){
  try{onChime();const synth=globalThis.speechSynthesis;
   // Only an on-device voice is allowed: avoid sending game text to a cloud provider.
   const voice=synth?.getVoices().find(v=>v.localService&&v.lang?.toLowerCase().startsWith(en?'en':'zh-tw'))||synth?.getVoices().find(v=>v.localService&&v.lang?.toLowerCase().startsWith(en?'en':'zh'));
   if(voice&&globalThis.SpeechSynthesisUtterance){utterance=new SpeechSynthesisUtterance(text);utterance.voice=voice;utterance.lang=voice.lang;utterance.rate=.88;utterance.pitch=1;utterance.volume=Math.min(.36,Math.max(.08,volume*.52));utterance.onend=()=>utterance=null;synth.speak(utterance)}
  }catch{}
 }
 return true;
}
export function stopOfficePA(){if(utterance){try{speechSynthesis.cancel()}catch{}utterance=null}}

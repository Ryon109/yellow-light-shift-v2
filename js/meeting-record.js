// Meeting progression is deliberately independent of ordinary shift scores and fortune.
export const MEETING_TITLES=[
 {id:'survivor',zh:'交接小菜鳥',en:'Handover rookie',hint:'完成第一場會議',tier:'B'},
 {id:'action',zh:'Action 追蹤專員',en:'Action coordinator',hint:'首次 A 以上考績',tier:'A'},
 {id:'coordinator',zh:'跨部門協調大師',en:'Cross-team master',hint:'首次 S 以上考績',tier:'S'},
 {id:'closure',zh:'零缺失結案王',en:'Flawless closer',hint:'首次 O 考績',tier:'O'},
 {id:'senior',zh:'資深會議室工程師',en:'Senior meeting engineer',hint:'正式會議完成 10 場',tier:'S'},
 {id:'perfect',zh:'永遠不會被長官追問的人',en:'Never questioned',hint:'連續三場十關完全正確',tier:'O'},
 {id:'speed',zh:'會議縮時工程師',en:'Meeting time engineer',hint:'隱藏成就',tier:'O',hidden:true}
];
export const AUTHOR_TITLE={id:'author',zh:'這遊戲我說了算',en:'My game, my rules',tier:'EX'};
const n=(v,max=100000000)=>Math.max(0,Math.min(max,Math.floor(Number(v)||0)));
const valid=MEETING_TITLES.map(t=>t.id);
export function sanitizeMeeting(m){
 m=(m&&typeof m==='object')?m:{};
 const titles=Array.from(new Set((Array.isArray(m.titles)?m.titles:[]).filter(v=>valid.includes(v))));
 const selected=titles.includes(m.selected)?m.selected:'';
 const ids=Array.isArray(m.ids)?m.ids.filter(v=>typeof v==='string'&&v.length<120).slice(0,32):[];
 return {plays:n(m.plays),clears:n(m.clears),traineePlays:n(m.traineePlays),traineeClears:n(m.traineeClears),best:n(m.best,1000),traineeBest:n(m.traineeBest,1000),bestGrade:['C','B','A','S','O'].includes(m.bestGrade)?m.bestGrade:'C',bestChar:typeof m.bestChar==='string'?m.bestChar.slice(0,60):'',bestTitle:titles.includes(m.bestTitle)?m.bestTitle:'',perfectStreak:n(m.perfectStreak,100000),titles,selected,ids,lastDailyA:typeof m.lastDailyA==='string'?m.lastDailyA.slice(0,10):'',lastResult:m.lastResult&&typeof m.lastResult==='object'?{score:n(m.lastResult.score,1000),grade:['C','B','A','S','O'].includes(m.lastResult.grade)?m.lastResult.grade:'C',coins:n(m.lastResult.coins,120),beginner:m.lastResult.beginner===true}:null};
}
export const meetingGrade=score=>score>=900?'O':score>=750?'S':score>=550?'A':score>=350?'B':'C';
export const meetingReward=grade=>({C:0,B:30,A:60,S:90,O:120}[grade]||0);
export function activeMeetingTitle(save){
 if(save?.selectedChar==='awei_author'&&save?.unlockedChars?.awei_author)return AUTHOR_TITLE;
 const m=sanitizeMeeting(save?.meeting);return MEETING_TITLES.find(t=>t.id===m.selected)||null;
}
const localDay=(date=new Date())=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
export function applyMeetingResult(save,result,{rng=Math.random,date=new Date()}={}){
 const m=sanitizeMeeting(save.meeting),id=String(result?.id||'');
 if(!id||id.length>=120||m.ids.includes(id)||!Array.isArray(result.stageOutcomes)||result.stageOutcomes.length!==10)return null;
 const score=n(result.score,1000),grade=meetingGrade(score),beginner=result.beginner===true,passed=grade!=='C',coins=Math.floor(meetingReward(grade)*(beginner?.4:1));
 m.ids.unshift(id);m.ids=m.ids.slice(0,32);const newTitles=[];
 const unlock=t=>{if(!m.titles.includes(t)){m.titles.push(t);newTitles.push(t)}};
 let ticket=false;
 if(beginner){m.traineePlays++;if(passed)m.traineeClears++;m.traineeBest=Math.max(m.traineeBest,score)}
 else{
  m.plays++;if(passed){m.clears++;unlock('survivor')}
  if(score>=550)unlock('action');if(score>=750)unlock('coordinator');if(score>=900)unlock('closure');
  if(m.clears>=10)unlock('senior');
  m.perfectStreak=result.perfect===true?m.perfectStreak+1:0;if(m.perfectStreak>=3)unlock('perfect');
  // Hidden title: all ten fast AND correct, not a random drop.
  if(result.perfect&&result.stageOutcomes.every(o=>Number.isFinite(o.elapsed)&&Number.isFinite(o.timeLimit)&&o.elapsed<=o.timeLimit*.70))unlock('speed');
  if(score>m.best){m.best=score;m.bestGrade=grade;m.bestChar=save.selectedChar||'rookie';m.bestTitle=m.selected||m.titles[0]||''}
  if(score>=550&&m.lastDailyA!==localDay(date)){
   m.lastDailyA=localDay(date);
   if(rng()<.30&&save.blindbox&&n(save.blindbox.tickets)<99999){save.blindbox.tickets=n(save.blindbox.tickets)+1;ticket=true}
  }
 }
 if(!m.selected&&m.titles.length)m.selected=m.titles[0];
 m.lastResult={score,grade,coins,beginner};save.meeting=m;save.coins=Math.max(0,Math.floor(Number(save.coins)||0))+coins;
 return {score,grade,coins,ticket,newTitles,beginner,passed};
}

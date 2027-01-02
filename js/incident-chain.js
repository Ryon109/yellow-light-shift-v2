// v0.65 — fictional shift incident chains; no real facility procedures.
// Pure state transitions: all state is JSON-safe for the existing shift checkpoint.
export const INCIDENTS = [
  {id:'rush',title:'急件紅單',stages:[
    {label:'急件到站',games:['hold','filter_wafer']},
    {label:'支援催單',games:['mail','find_error_code']},
    {label:'結案確認',games:['fdc_check','test_setting']}
  ]},
  {id:'inspection',title:'長官 突擊巡檢',stages:[
    {label:'暫存區巡查',games:['zone','hold']},
    {label:'工具箱大檢查',games:['brake','lamps']},
    {label:'巡檢結案',games:['mail','fdc_check']}
  ]},
  {id:'mystery',title:'班頭留下的驚喜',stages:[
    {label:'不明警報',games:['lamps','find_error_code']},
    {label:'前班交接',games:['filter_wafer','test_setting']},
    {label:'確認恢復',games:['fdc_check','mail']}
  ]}
];
const byId = id => INCIDENTS.find(x => x.id===id);
const validStates = new Set(['scheduled','waiting','active','complete','failed']);
export function planIncident(eventId,rng=Math.random){
  if(eventId==='happy')return null;
  const forced={quake:'rush',boss:'inspection',smelly:'mystery'}[eventId];
  if(!forced&&rng()>=(eventId==='early'?.35:.60))return null;
  const choice=forced||INCIDENTS[Math.min(INCIDENTS.length-1,Math.floor(rng()*INCIDENTS.length))].id;
  return {id:choice,stage:0,status:'scheduled',dueAt:12+Math.floor(rng()*7),activeId:null,assisted:0,bonus:0};
}
export function restoreIncident(state,alarms=[]){
  if(!state||typeof state!=='object'||!byId(state.id)||!validStates.has(state.status))return null;
  if(!Number.isInteger(state.stage)||state.stage<0||state.stage>3)return null;
  if((state.status==='complete')!==(state.stage===3))return null;
  if((state.status==='scheduled'&&state.stage!==0)||(state.status==='waiting'&&state.stage===0))return null;
  const next={id:state.id,stage:state.stage,status:state.status,dueAt:Math.max(0,Number.isFinite(state.dueAt)?state.dueAt:0),activeId:null,assisted:Math.min(state.stage,Math.max(0,Math.floor(Number(state.assisted)||0))),bonus:0};
  if(next.status==='complete')next.bonus=1200-200*next.assisted;
  if(next.status==='active'){
    const active=alarms.find(a=>a.id===state.activeId&&byId(state.id).stages[state.stage].games.includes(a.gameId));
    if(!active)return {...next,status:'failed'};
    next.activeId=active.id;
  }
  return next;
}
export function nextIncidentStage(state,{elapsed,alarms=[],timeLeft=Infinity}){
  if(!state||!['scheduled','waiting'].includes(state.status)||elapsed<state.dueAt||timeLeft<10)return null;
  const def=byId(state.id)?.stages[state.stage];if(!def)return null;
  const used=new Set(alarms.map(a=>a.gameId)),gameId=def.games.find(id=>!used.has(id));
  return gameId?{gameId,index:state.stage,title:def.label}:null;
}
export function activateIncident(state,alarmId){
  if(!state||!['scheduled','waiting'].includes(state.status)||!alarmId)return state;
  return {...state,status:'active',activeId:alarmId};
}
export function resolveIncident(state,alarmId,{success,assisted=false,shielded=false,elapsed=0}={}){
  if(!state||state.status!=='active'||state.activeId!==alarmId)return {state,bonus:0,changed:false};
  if(!success){
    if(shielded)return {state:{...state,status:'waiting',activeId:null,dueAt:elapsed+1.5},bonus:0,changed:true};
    return {state:{...state,status:'failed',activeId:null},bonus:0,changed:true};
  }
  const stage=state.stage+1,assists=state.assisted+(assisted?1:0);
  const complete=stage===byId(state.id).stages.length;
  const bonus=complete?1200-200*assists:0;
  return {state:{...state,stage,assisted:assists,activeId:null,status:complete?'complete':'waiting',dueAt:elapsed+1.5,bonus},bonus,changed:true};
}
export function incidentInfo(state){
  if(!state||state.status==='scheduled')return null;
  const def=byId(state.id);if(!def)return null;
  let text;
  if(state.status==='complete')text='事故結案 +'+state.bonus+' 分';
  else if(state.status==='failed')text='事故未結案';
  else text=(state.stage+1)+'/3 '+def.stages[state.stage]?.label+(state.status==='waiting'?' · 等待下一個 Alarm':'');
  return {title:def.title,text,status:state.status,stage:state.stage};
}
export function incidentDiary(state){
  const info=incidentInfo(state);if(!info)return null;
  const outcome=state.status==='complete'?info.text:state.status==='failed'?'事故未結案':'下哨前尚未結案 '+state.stage+'/3';
  return {incidentTitle:info.title,incidentResult:outcome};
}

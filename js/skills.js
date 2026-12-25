const pick=a=>a[Math.floor(Math.random()*a.length)];
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function board(ctx,desc,html){
 ctx.setDesc(desc);
 const b=document.createElement('div');b.className='workbench';b.innerHTML=html;ctx.stage.append(b);return b
}
function drag(ctx,el,start,move,end){
 let ptr=null;
 el.onpointerdown=e=>{if(ptr!==null||e.button!==0)return;e.preventDefault();ptr=e.pointerId;el.setPointerCapture(ptr);start(e)};
 el.onpointermove=e=>{if(e.pointerId===ptr)move(e)};
 el.onpointerup=e=>{if(e.pointerId===ptr){ptr=null;end(e)}};
 el.onlostpointercapture=el.onpointercancel=e=>{if(e.pointerId===ptr){ptr=null;end(e)}};
 ctx.addCleanup(()=>{ptr=null;el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=el.onlostpointercapture=null})
}
export const tasks={
 ipa(ctx){
  const b=board(ctx,'按住無塵布中央的方框擠 IPA，達到 70–85% 時放開。','<div class="cloth"><div class="dose"><i></i><b>按住擠壓</b></div></div><output>0%　目標 70–85%</output>');
  const zone=b.querySelector('.dose'),out=b.querySelector('output');const flow=pick([33,38,42,45]);let amount=0,last,raf;
  function update(){
   const now=performance.now(); amount+=Math.min(.1,(now-last)/1000)*flow;last=now;
   zone.firstChild.style.transform='scale('+Math.sqrt(amount/100)+')';
   zone.lastChild.textContent=amount>=70?'放開！':'擠壓中';
   out.textContent=Math.floor(amount)+'%　目標 70–85%';
   if(amount>=86){ctx.fail('IPA 過量','ipa');return}
   raf=requestAnimationFrame(update)
  }
  drag(ctx,zone,()=>{last=performance.now();update()},()=>{},()=>{cancelAnimationFrame(raf);if(amount>=70)ctx.pass();else zone.lastChild.textContent='繼續擠壓'});
  ctx.addCleanup(()=>cancelAnimationFrame(raf))
 },
 screw(ctx){
  const b=board(ctx,'沿圓盤順時針轉動，指針進入綠區就放開。超過 300° 會滑牙。','<div class="dial"><div class="nut"><i></i></div></div><output>0°　目標 245°–300°</output>');
  const dial=b.firstChild;let prev,degrees=pick([0,30,60,90]);
  dial.firstChild.style.transform='rotate('+degrees+'deg)';b.lastChild.textContent=degrees+'°　目標 245°–300°';
  const angle=e=>{const r=dial.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;return Math.hypot(x,y)<12?null:Math.atan2(y,x)*180/Math.PI};
  drag(ctx,dial,e=>prev=angle(e),e=>{
   const a=angle(e);if(a!==null&&prev!==null)degrees=Math.max(0,degrees+(a-prev+540)%360-180);
   prev=a;dial.firstChild.style.transform='rotate('+degrees+'deg)';
   b.lastChild.textContent=Math.floor(degrees)+'°　'+(degrees>=245?'放開！':'目標 245°–300°');
   if(degrees>300)ctx.fail('螺絲滑牙','screw')
  },()=>{if(degrees>=245&&degrees<=300)ctx.pass()})
 },
 defect(ctx){
  const shapes=['●','▲','■','✚'],target=pick(shapes),other=shapes.filter(x=>x!==target);
  const b=board(ctx,'找出晶圓上所有「'+target+'」形狀的 particle。','<div class="silicon"></div><output></output>');
  const cells=shuffle([target,target,target,...Array.from({length:18},()=>pick(other))]);let left=3;
  const count=()=>b.lastChild.textContent='DEFECT　'+target+'　剩餘 '+left+' 個';count();
  for(let y=0;y<5;y++)for(let x=0;x<5;x++){
   if((x===0||x===4)&&(y===0||y===4))continue;
   const btn=document.createElement('button'),v=cells.pop();btn.style.gridArea=(y+1)+'/'+(x+1);btn.textContent=v;
   btn.onclick=()=>{if(v!==target){ctx.penalize(.45);return}btn.disabled=true;btn.textContent='';left--;count();if(!left)ctx.pass()};
   b.firstChild.append(btn)
  }
 },
 chamber(ctx){
  const b=board(ctx,'按住並拖曳無塵布，擦掉 Chamber 內所有污漬。','<div class="chamber"><em></em></div><output></output>');
  const cup=b.firstChild,offset=Math.random()*6.28;let prev;
  const dirt=Array.from({length:10},(_,i)=>{
   const a=offset+i*2.4,r=.34*Math.sqrt((i+1)/10),x=.5+r*Math.cos(a),y=.5+r*Math.sin(a),spot=document.createElement('i');
   spot.style.cssText='left:'+x*100+'%;top:'+y*100+'%;rotate:'+a+'rad';cup.append(spot);return{x,y,spot}
  });
  const show=()=>b.lastChild.textContent='清潔度　'+(100-10*dirt.length)+'%';show();
  function wipe(e){
   const rect=cup.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height;
   cup.firstChild.style.cssText='display:block;left:'+x*100+'%;top:'+y*100+'%';
   const [a,b]=prev||[x,y],u=x-a,v=y-b;
   for(let j=dirt.length-1;j>=0;j--){
    const p=dirt[j],t=Math.max(0,Math.min(1,((p.x-a)*u+(p.y-b)*v)/(u*u+v*v||1)));
    if(Math.hypot(p.x-a-t*u,p.y-b-t*v)<.134){p.spot.remove();dirt.splice(j,1)}
   }
   prev=[x,y];show();if(!dirt.length)ctx.pass()
  }
  drag(ctx,cup,e=>{prev=null;wipe(e)},wipe,()=>cup.firstChild.style.display='none')
 },
 mail(ctx){
  const depts=[['設備部','曝光機馬達故障，請安排設備維修人員到場。'],['資訊部','值班電腦無法登入內網，請協助重設帳號密碼。'],['廠務部','無塵室中央空調停止運轉，請檢查廠區供應系統。'],['製程部','新產品曝光參數待確認，請審核製程配方。']];
  const [target,body]=pick(depts);
  const b=board(ctx,'讀取信件，選擇正確的收件部門後寄出。','<div class="mailbody">主旨　值班支援申請<hr>'+body+'</div><div class="addresses"></div><button disabled>寄出信件</button>');
  let selected;
  shuffle(depts).forEach(([dept])=>{const btn=document.createElement('button');btn.textContent=dept;btn.onclick=()=>{selected=dept;b.querySelectorAll(".inset").forEach(n=>n.classList.remove("inset"));btn.classList.add('inset');b.lastChild.disabled=false};b.children[1].append(btn)});
  b.lastChild.onclick=()=>selected===target?ctx.pass():ctx.fail('收件部門應為'+target)
 },
 lamps(ctx){
  const b=board(ctx,'比較三塊電路板，點選亮起紅燈（×）的那一塊。','<div class="boards"></div>');
  const bad=pick([0,1,2]),lamp=pick([0,1,2,3,4,5]);
  for(let i=0;i<3;i++){
   const btn=document.createElement('button');btn.innerHTML='<strong>PCB 0'+(i+1)+'</strong>'+Array.from({length:6},(_,j)=>i===bad&&j===lamp?'<i class="fault">×</i>':'<i></i>').join('');
   btn.onclick=()=>i===bad?ctx.pass():ctx.fail('選到正常板卡');b.firstChild.append(btn)
  }
 },
 leak(ctx){
  const b=board(ctx,'觀察管路，點選持續冒出氣泡的漏氣接頭。','<div class="pipes"></div>');
  const bad=pick([0,1,2,3,4,5]);
  for(let i=0;i<6;i++){
   const btn=document.createElement('button');btn.textContent='P'+(i+1);if(i===bad)btn.innerHTML+='<i></i><i></i><i></i>';
   btn.onclick=()=>i===bad?ctx.pass():ctx.penalize(.6);b.firstChild.append(btn)
  }
 }
,
 power(ctx){
  const ids=shuffle(['A1','A2','B1','B2','C1','C2']),target=pick(ids);
  const b=board(ctx,'找到 '+target+' 的 Breaker，先切 OFF，再切回 ON。','<output>'+target+'　→　OFF</output><div class="switches"></div>');
  for(const id of ids){
   const key=document.createElement('button');key.innerHTML=id+'<i>ON</i>';
   key.onclick=()=>{
    if(id!==target){ctx.fail('誤切 '+id+'，指定的是 '+target);return}
    if(key.classList.contains('off'))return ctx.pass();
    key.className='off';key.lastChild.textContent='OFF';b.firstChild.textContent=target+'　→　ON'
   };b.lastChild.append(key)
  }
 },
 hold(ctx){
  const b=board(ctx,'點選跑道、拖曳或按左右鍵，接住 3 片晶圓。','<div class="lotTrack"><i></i><b>HOLD</b></div><output></output>');
  const field=b.firstChild,wafer=field.firstChild,tray=field.lastChild;
  let lane=1,target=pick([0,2]),count=0,elapsed=0,last=performance.now(),raf;
  const set=n=>{lane=Math.max(0,Math.min(2,n));tray.style.left=(lane+.5)*100/3+'%'};
  function move(e){const r=field.getBoundingClientRect();set(Math.floor(3*(e.clientX-r.left)/r.width))}
  drag(ctx,field,move,move,()=>{});set(1);
  const key=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();set(lane+(e.key==='ArrowLeft'?-1:1))}};
  window.addEventListener('keydown',key);
  const drop=()=>{elapsed=0;wafer.style.left=(target+.5)*100/3+'%';wafer.style.top='0';b.lastChild.textContent='ISSUE LOT　'+count+' / 3'};
  drop();
  function frame(t){
   elapsed+=Math.max(0,Math.min(100,t-last));last=t;
   wafer.style.top=70*Math.min(1,elapsed/1600)+'%';
   if(elapsed>=1600){
    if(lane!==target)return ctx.fail('晶圓掉落，試著提早移到正下方。');
    if(++count===3)return ctx.pass();
    target=pick([0,1,2].filter(n=>n!==target));drop()
   }
   raf=requestAnimationFrame(frame)
  }
  raf=requestAnimationFrame(frame);ctx.addCleanup(()=>{cancelAnimationFrame(raf);window.removeEventListener('keydown',key)})
 },
 zone(ctx){
  const b=board(ctx,'從 1 開始依序點柱子拉紅龍，最後再點 1 封閉暫存區。','<div class="cordon"><strong>▣ ▣<br>物料</strong></div><output>起點　1</output>');
  const field=b.firstChild,start=pick([0,1,2,3]),dir=pick([1,-1]);
  let next=0;
  for(let i=0;i<4;i++){
   const j=(start+i*dir+4)%4,btn=document.createElement('button');
   btn.textContent=i+1;btn.className='post p'+j;
   btn.onclick=()=>{
    if(i!==next%4){ctx.penalize(.35);return}
    if(next){
     const tape=document.createElement('i');tape.className='belt edge'+(dir===1?(j+3)%4:j);field.append(tape)
    }
    btn.classList.add('inset');next++;
    if(next===5)return ctx.pass();
    b.lastChild.textContent=next===4?'回到 1 封口':'下一根　'+(next+1)
   };field.append(btn)
  }
 },
 brake(ctx){
  const b=board(ctx,'踩下每個工具箱顯示 RUN 的輪檔，全部變成 STOP。','<div class="carts"></div><output></output>');
  const free=shuffle([0,1,2,3,4,5]).slice(0,pick([3,4,5]));let left=free.length;
  const show=()=>b.lastChild.textContent='6S　未固定 '+left+' / 6';show();
  for(let i=0;i<3;i++){
   const cart=document.createElement('div');cart.innerHTML='<strong>TOOL 0'+(i+1)+'</strong>';b.firstChild.append(cart);
   for(let j=0;j<2;j++){
    const k=document.createElement('button');cart.append(k);
    const stop=()=>{k.disabled=true;k.textContent='STOP'};
    if(!free.includes(i*2+j))stop();else{k.textContent='RUN';k.onclick=()=>{stop();left--;show();if(!left)ctx.pass()}}
   }
  }
 }
};

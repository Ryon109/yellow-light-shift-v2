// First-session training: a safe short mock, no score or currency rewards.
export function openFabTutorial({onFinish=()=>{},onPractice=()=>{}}={}){
 if(document.getElementById('fab-first-guide'))return;
 const el=document.createElement('div');el.id='fab-first-guide';el.className='modal-backdrop fab-first-guide';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');document.body.append(el);let step=0;
 const pages=[
 ['歡迎來值班！','學長：新人先別急著動機台，這裡是虛構的值班遊戲。我帶你試幾個小操作，真正上班前還有新人認證。'],
 ['Alarm 來了！','看到機台警報，點紅色 Alarm 進小關卡。這裡先用一題練習，實際值班要在限時內處理。'],
 ['電話又來了','橫向拖開緊急來電，別讓它一直擋住畫面。先把下方的假電話往左或往右滑走。'],
 ['妥善率就是你的生命線','標準模式撐過 90 秒成功下哨。解關維持 AVL，失誤或逾時會惡化。每局幫手道具從零開始，可透過處理 Alarm 收集。'],
 ['下哨才有放風時間','成功下哨後可進完整辦公室，休息、拿飲料、翻抽屜。盲盒可以單獨從首頁展示架進入。無盡模式則挑戰更久，看你能撐到哪時候。']
 ];
 const quit=(practice=false)=>{el.remove();onFinish();if(practice)onPractice()};
 function render(){
  let [title,desc]=pages[step],extra=step===1?'<button id="fabGuideAlarm" class="fab-guide-alarm" type="button">🚨 練習 Alarm</button>':step===2?'<button id="fabGuidePhone" class="fab-guide-phone" type="button">📞 緊急來電　↔ 滑開</button><button id="fabGuidePhoneA11y" class="btn-ghost-ps1" type="button">以鍵盤略過練習</button>':'';
  el.innerHTML='<section class="modal-box fab-guide-card"><small>FAB 新人教學 '+(step+1)+' / '+pages.length+'</small><h2>'+title+'</h2><p>'+desc+'</p><div class="fab-guide-practice">'+extra+'</div><div class="row"><button id="fabGuideSkip" class="btn-ghost-ps1">跳過教學</button><button id="fabGuideNext" class="btn-primary-ps1">'+(step===4?'完成教學':'下一頁')+'</button>'+(step===4?'<button id="fabGuidePractice" class="btn-secondary-ps1">去新人認證</button>':'')+'</div></section>';
  const next=el.querySelector('#fabGuideNext');next.disabled=step===1||step===2;
  el.querySelector('#fabGuideSkip').onclick=()=>quit();
  next.onclick=()=>{if(step===4)quit();else{step++;render()}};
  const alarm=el.querySelector('#fabGuideAlarm');if(alarm)alarm.onclick=()=>{alarm.textContent='✓ 練習成功！';alarm.disabled=true;next.disabled=false};
  const phone=el.querySelector('#fabGuidePhone');
  if(phone){let x=null,id;const done=()=>{phone.textContent='✓ 已滑開來電';phone.style.transform='';phone.disabled=true;next.disabled=false};phone.onpointerdown=e=>{x=e.clientX;id=e.pointerId;phone.setPointerCapture(id)};phone.onpointermove=e=>{if(x===null||id!==e.pointerId)return;const dx=e.clientX-x;phone.style.transform='translateX('+Math.max(-70,Math.min(70,dx))+'px)';if(Math.abs(dx)>34){x=null;done()}};phone.onpointerup=phone.onpointercancel=()=>{x=null;phone.style.transform=''};el.querySelector('#fabGuidePhoneA11y').onclick=done;}
  el.querySelector('#fabGuidePractice')?.addEventListener('click',()=>quit(true));
 }
 render()
}

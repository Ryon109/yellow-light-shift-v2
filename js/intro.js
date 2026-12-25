import {buildCharacter3D} from './chars.js';
import {audio} from './audio.js';
export function playShiftIntro(scene, save, done){
 const overlay=document.createElement('div');overlay.className='shift-intro';overlay.innerHTML='<div class="intro-top">SHIFT CALL / 值班通知 <button type="button">跳過 ▸</button></div><div class="intro-phone">☎<small>值班手機</small></div><div class="intro-flash"></div><div class="intro-caption" aria-live="polite"></div><div class="intro-progress"><i></i></div>';document.body.append(overlay);
 const caption=overlay.querySelector('.intro-caption'),phone=overlay.querySelector('.intro-phone'),flash=overlay.querySelector('.intro-flash'),bar=overlay.querySelector('i');
 let raf=0,ended=false,phase=-1;const start=performance.now();
 const stages=['值班手機響了！','收到，馬上進 FAB！','AIR SHOWER · 進入風淋室','更換無塵服 · 風淋完成','抵達黃光區 · 準備接班'];
 const T=window.THREE;let handset=null;
 function dress(casual){scene.setCharacterMesh(buildCharacter3D({charId:save.selectedChar,suitId:save.selectedSuit,equippedAccs:casual?{}:save.equippedAccs,casual}));}
 function finish(){if(ended)return;ended=true;cancelAnimationFrame(raf);scene.introPose=null;dress(false);overlay.remove();done();}
 overlay.querySelector('button').onclick=finish;
 dress(true);scene.setMode('home');
 function tick(now){if(ended)return;const t=(now-start)/1000;if(t>=7.8){finish();return;}
 const p=t<1.5?0:t<2.5?1:t<4.1?2:t<5.7?3:4;
 if(p!==phase){phase=p;caption.textContent=stages[p];phone.hidden=p>1;
 if(p===0||p===1)audio.playSfx('phone');
 if(p===2){scene.setMode('wardrobe');audio.playSfx('swipe');}
 if(p===3){dress(false);flash.classList.remove('burst');void flash.offsetWidth;flash.classList.add('burst');audio.playSfx('success');}
 if(p===4){scene.setMode('home');audio.playSfx('click');}
 }
 scene.introPose=p<2?{x:0,z:1.35,yaw:0,phone:true,walk:false}:p===2?{x:0,z:2.7-(t-2.5)*.85,yaw:Math.PI,walk:true}:p===3?{x:0,z:1.35,yaw:(t-4.1)*2.5,walk:false}:{x:0,z:2.8-(t-5.7)*.75,yaw:Math.PI,walk:true};
 bar.style.width=(t/7.8*100)+'%';raf=requestAnimationFrame(tick);}
 raf=requestAnimationFrame(tick);
}

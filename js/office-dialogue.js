// Office NPC conversations: original, cosmetic workplace banter only.
// No rewards, no save writes, no game timers. One modal owns its listeners.
const line=(zh,en)=>({zh,en});
const option=(zh,en,replyZh,replyEn)=>({label:line(zh,en),reply:line(replyZh,replyEn)});
const talk=(zh,en,...choices)=>({prompt:line(zh,en),choices});
export const OFFICE_DIALOGUES={
 rookie:[
  talk('學長，第一次交接要講什麼？我剛剛把自己的名字也寫進異常紀錄了。','What should I say at my first handover? I put my own name in the incident log.',option('先深呼吸。','Take a deep breath.','好！吸氣……欸，交接是不是已經開始了？','Okay! Breathe in… Wait, has handover started?'),option('把重點寫下來。','Write down the essentials.','收到！「今天還活著」算重點嗎？','Got it! Does “still alive today” count?')),
  talk('我帶了三支筆來值班，現在只剩一支筆蓋。','I brought three pens to my shift. Now I only have one cap.',option('去工位找看看。','Check your desk.','有道理！我會記下來……啊，我沒有筆。','Good idea! I’ll note it… oh, I have no pen.'),option('請學長借一支。','Borrow one.','借筆也要交接嗎？我真的很認真喔！','Does borrowing a pen need a handover too? I’m very serious!'))],
 ahuang:[
  talk('我終於找到辦公室最安靜的位置：飲水機旁。直到有人問我機台好了沒。','I found the quietest spot by the water cooler, until someone asked about the tool.',option('裝作沒聽到。','Pretend you didn’t hear.','你懂我。無視雜訊，連續技！','You get me. Ignore noise: combo!'),option('直接說還在確認。','Say you’re checking.','這句話可以沿用到下一班耶。','That phrase works for the next shift too.')),
  talk('今天的 KPI 是準時下班。其他的先放在備註。','Today’s KPI is leaving on time. Everything else goes in the notes.',option('一起打卡。','Clock out together.','好啊！看到長官記得慢一點走。','Sure! Walk slowly if you see the supervisor.'),option('你還有事情嗎？','Any tasks left?','有，安排明天的自己處理。','Yes: arrange for tomorrow-me to handle them.'))],
 wang:[
  talk('我剛才說修完這顆就裝水，結果現在水瓶乾到可以當樂器。','I said I’d get water after this alarm. My bottle is now a musical instrument.',option('現在去喝水。','Get water now.','好啦，補充妥善率不只機台需要。','Okay, humans need availability too.'),option('再撐一顆？','One more alarm?','你這個語氣，怎麼跟我自己一樣！','You sound exactly like me!')),
  talk('今天很穩。穩定地沒坐到自己的椅子。','Today is stable. I’ve steadily never reached my own chair.',option('去休息一下。','Take a break.','收到，先把硬撐模式關掉五分鐘。','Roger. Tough-it-out mode off for five minutes.'),option('椅子幫你留了。','Saved your seat.','這就是跨部門支援！','Now that’s cross-team support!'))],
 rong:[
  talk('老闆又找我了，好煩喔。兩個孩子昨晚輪流醒，我今天的妥善率可能只有 30%。','The boss wants me again. So annoying. Both kids took turns waking up last night. My availability is about 30%.',option('先去喝杯咖啡。','Grab a coffee.','咖啡也救不了我啦，不然你幫我接電話？','Coffee can’t save me now. Want to answer my phone?'),option('你去休息，我幫你看。','Rest; I’ll cover.','欸，這才是麻吉。晚點請你喝飲料。','Now that’s a friend. Drinks on me later.')),
  talk('你覺得人生的意義是什麼？我目前想到的是兩個小孩都睡著的那十分鐘。','What is the meaning of life? For me it’s the ten minutes when both kids are asleep.',option('準時下班。','Clocking out on time.','有道理，但回到家還有下一班。','True, but my next shift starts at home.'),option('今天先把咖啡喝完。','Finish your coffee first.','很實際耶，人生果然不能想太遠。','Practical. Maybe don’t think too far ahead.')),
  talk('ㄟ你是不是在髂？我們不是麻吉嗎？你怎麼把這個 Action 排給我？','Hey, are you messing with me? Aren’t we buddies? Why did you assign me this action?',option('好啦，一起做。','Fine, let’s do it together.','這才對嘛！啊你不要做到一半去刷餐喔。','That’s better! Don’t disappear halfway to lunch.'),option('你是最可靠的爸爸。','You’re the most reliable dad.','少來！我今天連小孩的奶瓶都差點忘了洗。','Come on! I nearly forgot to wash the baby bottles today.'))],
 ayou:[
  talk('我剛才在查越南機票，頁面一切回來又看到 Alarm。心情起伏跟趨勢圖一樣。','I was checking flights to Vietnam, switched back and saw an alarm. Mood swings like a chart.',option('先把行李清單寫好。','Make your packing list.','已經寫好了，第一項：不要帶電腦！','Done. Item one: no laptop!'),option('再喝一杯咖啡？','More coffee?','好啊，喝完再救火，這叫戰術性補給。','Sure. Strategic refuelling before firefighting.')),
  talk('敲鍵盤的聲音超療癒。前提是不用一直回「收到」。','Typing sounds are soothing, unless every word is “received.”',option('收到。','Received.','……你故意的喔！','…You did that on purpose!'),option('下班去放風！','Let’s get out after work!','走啦！今天的氣都留在廠內。','Let’s go! Leave the stress at work.'))],
 acheng:[
  talk('我把事情都處理完了。現在最大的問題是餐廳今天有沒有素食。','Finished everything. Now the biggest question is whether the cafeteria has vegetarian food.',option('去看看菜單。','Check the menu.','衝啊！吃飯也要速通！','Let’s go! Speedrun lunch too!'),option('陪你吃素。','I’ll join you.','好耶，終於有素食隊友了！','Yes! A vegetarian teammate!')),
  talk('我早五分鐘到會議室，結果等長官二十分鐘。','I arrived five minutes early and waited twenty minutes for the supervisor.',option('慢下來休息。','Slow down and rest.','超速阿程今天正式限速。','Speedy A-Cheng is officially throttled today.'),option('趁機整理桌面。','Tidy the table.','可以！杯子排成一排就有成就感。','Yes! A neat line of mugs is satisfying.'))],
 adu:[
  talk('嘟！我剛剛找了一張靠近門口的椅子。衝去打卡效率增加百分之百！','Doop! I found a seat near the door. Clock-out efficiency +100%!',option('這也是策略？','That’s a strategy?','當然！會議室動線也是課題。','Of course! Room routing is a project too.'),option('走慢一點啦。','Walk slowly!','收到，從衝鋒改成散步型史嘟。','Roger. Switching charge mode to stroll mode.')),
  talk('有人說會議很長？史嘟，我可以把議程縮成三個重點。','Meeting too long? I can reduce the agenda to three points.',option('哪三個？','Which three?','開始、結束、回家！','Start, finish, go home!'),option('先別衝。','Hold your horses.','嘟嘟，正在煞車。','Doop doop, braking.'))],
 snorlax:[
  talk('對啊對啊，辦公室好舒服……我剛剛有在聽會議喔，眼睛只是省電。','Yeah, yeah, it’s cozy here… I was listening, just saving eye power.',option('醒來啦。','Wake up.','嗯嗯，好喔……重開本人中。','Mmh, okay… rebooting myself.'),option('放你五分鐘。','Take five minutes.','感謝，五分鐘就是我的最長工時。','Thanks. Five minutes is my longest working interval.')),
  talk('我把鬧鐘設成會議開始前五分鐘，然後夢到我準時抵達。','Set an alarm five minutes before the meeting, then dreamed I arrived on time.',option('夢裡也有交接？','Handover in dreams too?','有，但長官講話是白噪音。','Yes, but the supervisor sounds like white noise.'),option('先喝水。','Get water first.','對啊對啊……水在哪裡？','Yeah, yeah… where’s the water?'))],
 atu:[
  talk('這個會議桌我比它早進廠啦。欸，我的文件怎麼放到隔壁位了？','I’ve been here longer than this meeting table. Why are my papers on the next seat?',option('你剛剛自己放的。','You put them there.','阿塗沒有凸槌，是桌子換位置了。','I didn’t mess up. The table moved.'),option('先幫你拿回來。','I’ll get them back.','謝啦！年資很深，記憶體有點滿。','Thanks! Plenty of seniority, memory’s a bit full.')),
  talk('我整理了交接資料，檔名叫「最後版真的最後版」。','I organized the handover file, named it “Final_really_final.”',option('確定是最新版嗎？','Sure it’s the newest?','欸，還有一份叫「用這個」……','Oh, another one is named “use this”…'),option('我幫你對一下。','I’ll compare them.','學長有你這個同事，真的安心。','Having you as a teammate is reassuring.'))],
 dakoa:[
  talk('投影機沒顯示？這個叫 MAE 做。咖啡沒有了？……這個就叫我做。','Projector not displaying? Ask MAE. Coffee’s gone? …That one’s on me.',option('你先去喝咖啡。','Have your coffee first.','好，補給完再來當電話指揮中心。','Okay, refuel then return to phone command.'),option('一起找個插座。','Let’s find an outlet.','行，我負責拿延長線，你負責確認位置。','Okay. I’ll get the extension, you confirm the outlet.')),
  talk('我今天電話接太多，連下班跟家人講話都說「我確認一下」。','Too many calls today. Even with family I say “let me confirm.”',option('先設定勿擾。','Turn on do-not-disturb.','讚！我的專業是轉接，不是永動機。','Great! I’m a dispatcher, not perpetual motion.'),option('等等有事找你。','I may need you later.','可以，先約一下，我也是人力資源。','Sure, book me first; I’m a human resource too.'))],
 ada:[
  talk('學長！我準備了會議筆記，只有一個問題：會議是哪一間？','Senior! I prepared meeting notes. Just one question: which room?',option('跟我走。','Follow me.','太好了！這次一定不會走錯，應該。','Great! I definitely won’t get lost this time, probably.'),option('先看門牌。','Check the room sign.','對耶，我看了十次自己的工牌。','Right! I checked my own badge ten times.')),
  talk('我說只有最後一個問題，然後整理成了一整頁。','I said I had one last question, then wrote a whole page.',option('慢慢來，挑重點。','Take your time, pick the key points.','收到，先把「我不懂」圈起來。','Got it. First I’ll circle “I don’t understand.”'),option('先去吃飯。','Get some lunch.','好！吃飽再問最後最後一個問題。','Okay! One last-last question after lunch.'))],
 alin:[
  talk('我做了一份交接巨集，結果大家最喜歡的是自動加上的貓咪表情。','I made a handover macro. Everyone liked the automatic cat emoji best.',option('可以分享巨集嗎？','Share the macro?','當然！你先坐下，我教你一次。','Of course. Sit down, I’ll show you.'),option('貓咪才是重點。','The cat is the important part.','我就知道！效率加一點可愛才剛好。','I knew it! Efficiency with a little cuteness.')),
  talk('我幫你把待辦整理好了。最上面一項是記得喝水。','I organized your to-dos. Number one is drink water.',option('謝啦阿霖。','Thanks, A-Lin.','不客氣，你累了就休息，待辦跑不了。','You’re welcome. Rest; tasks won’t run away.'),option('你也要休息。','You need a break too.','好的，我們先一起坐五分鐘。','Okay, let’s sit together for five minutes.'))],
 ahan:[
  talk('齁阿翰你很誇張ㄝ！我現在扛的不是鍋，是整箱會議資料。','Come on, A-Han! Today I’m carrying a whole box of meeting files.',option('分我一點。','Let me carry some.','欸，這才叫同事！好啦，我們一人一半。','Now that’s a teammate! Half each.'),option('你要休息了。','You need a rest.','好啦，鍋先放下，去刷餐！','Okay, put it all down and get lunch!')),
  talk('長官說要找負責人，大家轉頭看我。我的肩膀是不是寫了名字？','The supervisor asked who’s responsible and everyone looked at me. Is my name on my shoulders?',option('事情大家一起做。','Teamwork!','感動！今天不用獨自背一整鍋。','I’m touched! No whole pot on my shoulders today.'),option('先分清楚 Action。','Clarify the action items.','對齁！人多不是理由，分工要明確啦。','Right! More people isn’t a reason; clear ownership matters.'))],
 yige:[
  talk('我跟你講齁，這個會議齁，昨天齁，我就說齁……忘記說什麼了。','I’m telling you, hoh, this meeting, hoh, yesterday, hoh… forgot the point.',option('喝口水再說。','Drink some water first.','齁，你這個安排很有道理齁！','Hoh, that’s a very sensible arrangement, hoh!'),option('下班吃麵啦！','Noodles after work!','齁！這件事情我記得最清楚。','Hoh! That’s the one thing I remember clearly.')),
  talk('齁，我剛坐下，長官就問有沒有空。你說這是不是一種感應？','Hoh, I just sat down and the supervisor asked if I’m free. Some kind of sensor?',option('座椅有感測器？','A sensor in the chair?','齁，難怪我椅子都坐不熱。','Hoh, no wonder my chair never warms up.'),option('先看行事曆。','Check the calendar first.','對齁，要不然連吃飯時間也沒了。','Right hoh, or even lunch disappears.'))],
 axuan:[
  talk('走啊刷餐！我已經把開會時間跟甜點出爐時間做成兩張表了。','Let’s get lunch! I made two schedules: meetings and desserts.',option('甜點有什麼？','What desserts?','這周有新的耶！機會難得，走走走。','Something new this week! Let’s go!'),option('先把事情收尾。','Wrap up the tasks first.','可以，速通完畢就去領甜點。','Okay. Speedrun, then dessert.')),
  talk('我找到一個坐著能看的報告，但現在想找一個躺著能看的。','Found a report I can read sitting down. Now seeking one I can read lying down.',option('休息一下比較好。','Better take a break.','讚，這也是一種資源最佳化。','Nice. Resource optimization.'),option('報告先整理完。','Finish the report first.','好啦，甜點在等我，不能拖延。','Okay, dessert is waiting; no delays.'))],
 asen:[
  talk('這顆 Alarm 處理完再下班。我的包包已經連續三次被我拿起又放下了。','I’ll leave after this alarm. Picked up and put down my bag three times already.',option('這班可以交接了。','Hand over to the next shift.','好，那我把重點寫清楚，再放心離開。','Okay, clear notes and then I can go.'),option('我幫你看一下。','I’ll help you check.','謝啦！兩個人有事互相照應。','Thanks! Teammates look out for each other.')),
  talk('我把雷射的待辦排好了，就是忘記排自己的晚餐。','Planned all laser tasks, forgot to plan my own dinner.',option('先去吃飯。','Dinner first.','有道理，吃飽才能照顧好事情。','Makes sense. A full stomach helps me handle things.'),option('休息完再回來。','Come back after a break.','嗯，我會把交接先寫好。','Okay, I’ll finish my handover notes first.'))],
 ayong:[
  talk('你看起來有點累。我幫你倒杯水，放心，沒有附上 Action。','You look tired. I poured you water. Don’t worry, no action item attached.',option('好貼心，謝謝。','That’s thoughtful, thanks.','不客氣啦，大家好好下班才最重要。','You’re welcome. Everyone getting home is what matters.'),option('一起坐一下吧。','Let’s sit for a bit.','好！今天不討論趨勢圖，只討論休息。','Sure! No charts today, only rest.')),
  talk('群組裡每個人都說「沒事」，我覺得每個人都需要休息。','Everyone in the chat says “I’m fine.” I think everyone needs a break.',option('你也要休息。','You too.','啊，被你抓到了。好，我先照顧自己。','Caught me! Okay, I’ll take care of myself too.'),option('分工一下就好。','Let’s split the work.','對，互相幫忙，不要一個人扛全部。','Right, help one another; no one carries everything.'))],
 awei:[
  talk('你看我工位上那個小廢物！不是亂買喔，這叫收藏空間利用率。','Look at that trinket on my desk! Not impulse shopping — collection space utilization.',option('好可愛！','So cute!','對吧！下一個系列出了我再來分享。','Right? I’ll show you the next series too.'),option('先清出桌面吧。','Clear your desk first.','好啦，空間利用率先降一點。','Okay, utilization down a little.')),
  talk('今天終於把一整套盲盒收齊。結果桌上的筆找不到了。','Finally completed a blind-box set. Now I can’t find my pen.',option('在展示櫃旁邊。','Beside the display cabinet.','有耶！差點要幫筆也建立圖鑑。','Found it! Almost made a pen collection catalogue.'),option('先去交接。','Handover first.','收到，收藏家切回值班模式！','Roger. Collector switching back to shift mode!'))]
};
const fallback=[talk('辛苦啦！先喝口水，等一下再忙。','Good work! Have some water before getting busy.',option('謝啦！','Thanks!','大家都要好好休息喔。','Everyone deserves a break.'),option('等等見。','See you later.','好，下班順利！','Hope you clock out smoothly!'))];
const previous=new Map();
const langIsEn=value=>{
 const v=typeof value==='function'?value():value;
 return v===true||String(v||'').toLowerCase().startsWith('en');
};
const portraitRoot=new URL('../assets/skill-cutin/portraits/',import.meta.url).href;
export function openOfficeDialogue({parent=document.body,npcId,npcName,language=()=>document.documentElement.lang==='en',onSpeak=()=>{},onClose=()=>{}}={}){
 const en=langIsEn(language), tx=(z,e)=>en?e:z, key=en?'en':'zh';let alive=true,step='choose';
 const pack=OFFICE_DIALOGUES[npcId]||fallback;
 const last=previous.get(npcId);let pick=Math.floor(Math.random()*pack.length);
 if(pack.length>1&&pick===last)pick=(pick+1)%pack.length;
 previous.set(npcId,pick);const scene=pack[pick];
 const oldFocus=document.activeElement;
 const root=document.createElement('section');root.className='office-dialogue';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label',tx('同事對話','Coworker dialogue'));
 const panel=document.createElement('div');panel.className='office-dialogue-panel';
 const head=document.createElement('header');head.className='office-dialogue-header';
 const portrait=document.createElement('img');portrait.className='office-dialogue-portrait';portrait.alt='';portrait.loading='lazy';portrait.draggable=false;
 if(Object.hasOwn(OFFICE_DIALOGUES,npcId)){portrait.src=portraitRoot+npcId+'.webp';portrait.onerror=()=>{portrait.hidden=true};}else portrait.hidden=true;
 const nameBlock=document.createElement('div');nameBlock.className='office-dialogue-name';
 const name=document.createElement('strong');name.textContent=npcName||tx('同事','Coworker');
 const sub=document.createElement('small');sub.textContent=tx('茶水間閒聊','Office chat');
 nameBlock.append(name,sub);
 const close=document.createElement('button');close.type='button';close.className='office-dialogue-close';close.textContent='×';close.setAttribute('aria-label',tx('結束對話','End conversation'));
 head.append(portrait,nameBlock,close);
 const speech=document.createElement('p');speech.className='office-dialogue-speech';speech.setAttribute('aria-live','polite');speech.setAttribute('aria-atomic','true');
 const choices=document.createElement('div');choices.className='office-dialogue-choices';
 panel.append(head,speech,choices);root.append(panel);
 const trap=e=>{
  if(!alive)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();end();return}
  if(e.key==='Tab'){
   const buttons=[...panel.querySelectorAll('button:not([disabled])')];if(!buttons.length)return;
   const first=buttons[0],last=buttons[buttons.length-1];
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  }
 };
 const destroy=()=>{
  if(!alive)return;alive=false;document.removeEventListener('keydown',trap,true);
  portrait.onerror=null;root.remove();if(oldFocus?.isConnected&&typeof oldFocus.focus==='function')oldFocus.focus({preventScroll:true});
 };
 const end=()=>{if(!alive)return;destroy();onClose();};
 const say=text=>{speech.textContent=text;onSpeak(text);};
 const addButton=(label,call,klass='')=>{const b=document.createElement('button');b.type='button';b.className='office-dialogue-option '+klass;b.textContent=label;b.onclick=call;choices.append(b);return b;};
 close.onclick=end;
 function choose(i){
  if(!alive||step!=='choose')return;step='answer';choices.replaceChildren();
  say(scene.choices[i].reply[key]);
  addButton(tx('結束聊天','Finish chatting'),end,'office-dialogue-finish').focus({preventScroll:true});
 }
 scene.choices.forEach((o,i)=>addButton(o.label[key],()=>choose(i)));
 parent.append(root);document.addEventListener('keydown',trap,true);
 say(scene.prompt[key]);choices.firstElementChild?.focus({preventScroll:true});
 return destroy;
}

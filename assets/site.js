/* Developed by Judge Dean LLC. Shared interactions for the static portfolio. */
(() => {
'use strict';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const saveData=Boolean(navigator.connection?.saveData);
// Preserve links shared before case studies received their own pages.
const legacy=new URL(location).searchParams.get('project');
if(legacy&&window.PORTFOLIO_PROJECTS?.some(p=>p.slug===legacy)){
 location.replace('work/'+encodeURIComponent(legacy)+'/');return;
}
// Deliberate anchor movement; ordinary scrolling remains native.
let cancelWorkScroll=null;
document.querySelectorAll('a[href^="#"]:not(.skip)').forEach(link=>link.addEventListener('click',event=>{
 if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||reduced.matches)return;
 const target=document.getElementById(link.hash.slice(1));
 if(!target)return;
 event.preventDefault();cancelWorkScroll?.();
 const root=document.documentElement,previousBehavior=root.style.scrollBehavior;
 const startY=scrollY,padding=(parseFloat(getComputedStyle(root).scrollPaddingTop)||0)+(parseFloat(getComputedStyle(target).scrollMarginTop)||0);
 const destination=Math.max(0,Math.min(startY+target.getBoundingClientRect().top-padding,root.scrollHeight-innerHeight));
 const distance=destination-startY,duration=1300;
 let frame=0,startTime=null;
 root.style.scrollBehavior='auto';
 if(location.hash!==link.hash)history.pushState(null,'',link.hash);
 const interrupts=['wheel','touchstart','pointerdown','keydown'];
 const cleanup=()=>{
  cancelAnimationFrame(frame);root.style.scrollBehavior=previousBehavior;
  interrupts.forEach(type=>removeEventListener(type,cancel));
  removeEventListener('pagehide',cancel);cancelWorkScroll=null;
 };
 const cancel=()=>cleanup();
 cancelWorkScroll=cancel;
 interrupts.forEach(type=>addEventListener(type,cancel,{passive:true}));
 addEventListener('pagehide',cancel,{once:true});
 function tick(now){
  if(startTime===null)startTime=now;
  const t=Math.min(1,(now-startTime)/duration);
  // Smootherstep: zero velocity and acceleration at both ends.
  const ease=t*t*t*(t*(t*6-15)+10);
  scrollTo(0,startY+distance*ease);
  if(t<1){frame=requestAnimationFrame(tick);return;}
  cleanup();
  const hadTabIndex=target.hasAttribute('tabindex');
  if(!hadTabIndex){target.setAttribute('tabindex','-1');target.addEventListener('blur',()=>target.removeAttribute('tabindex'),{once:true});}
  target.focus({preventScroll:true});
 }
 frame=requestAnimationFrame(tick);
}));
reduced.addEventListener('change',()=>{if(reduced.matches)cancelWorkScroll?.();});
// Editorial motion: masked headline lines, staggered entrances, and one-time
// reveals as work enters the viewport. The page never depends on animation to load.
const entranceAnimations=new Set(),motionAnimations=new Set(),revealed=new WeakSet();
const maskedText=new WeakSet(),rolledNumbers=new WeakSet(),activeRolls=new Set();
let scrollRevealObserver,numberObserver;
const motionSupported=Boolean(Element.prototype.animate)&&!reduced.matches&&!saveData;
const motionEase='cubic-bezier(.16,1,.3,1)';
const curtainEase='cubic-bezier(.65,0,.2,1)';
const textTargets='.case-opening h1,.case-tagline,.hero-note p,.case-brief,.chapter-heading h2,.interface-copy h3,.curated h2,.about h2,.contact h2,.archive-intro h1,.archive-intro>p';
function animateMotion(element,frames,options,entrance=false){
 const animation=element.animate(frames,{duration:1000,easing:motionEase,fill:'backwards',...options});
 motionAnimations.add(animation);
 if(entrance)entranceAnimations.add(animation);
 const release=()=>{motionAnimations.delete(animation);entranceAnimations.delete(animation);};
 animation.onfinish=release;animation.oncancel=release;
 return animation;
}
function finishEntrance(){entranceAnimations.forEach(a=>a.cancel());entranceAnimations.clear();}
function stopMotion(){motionAnimations.forEach(a=>a.cancel());motionAnimations.clear();activeRolls.forEach(restore=>restore());scrollRevealObserver?.disconnect();numberObserver?.disconnect();}
function revealText(element,delay=0,entrance=false){
 if(maskedText.has(element))return;
 maskedText.add(element);
 // Keep the real heading, italic elements, spaces, and line breaks intact.
 const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
 const nodes=[];
 while(walker.nextNode())if(walker.currentNode.textContent.trim()&&!walker.currentNode.parentElement.closest('svg'))nodes.push(walker.currentNode);
 const inks=[];
 nodes.forEach(node=>{
  const fragment=document.createDocumentFragment();
  node.textContent.split(/(\s+)/).forEach(word=>{
   if(!word.trim()){fragment.append(document.createTextNode(word));return;}
   const mask=document.createElement('span'),ink=document.createElement('span');
   mask.className='word-mask';ink.className='word-ink';ink.textContent=word;
   mask.append(ink);fragment.append(mask);inks.push(ink);
  });
  node.replaceWith(fragment);
 });
 inks.forEach((ink,i)=>animateMotion(ink,[{transform:'translateY(115%) rotate(3deg)'},{transform:'translateY(0) rotate(0)'}],{delay:delay+Math.min(i*38,342),duration:1150},entrance));
}
function rollNumber(element,delay=0,entrance=false){
 if(rolledNumbers.has(element)||!/[0-9]/.test(element.textContent))return;
 rolledNumbers.add(element);
 const value=element.textContent,host=document.createElement('span'),staticValue=document.createElement('span'),stage=document.createElement('span');
 host.className='roll-host';staticValue.className='roll-value';staticValue.textContent=value;
 stage.className='roll-stage';stage.setAttribute('aria-hidden','true');
 host.append(staticValue,stage);element.replaceChildren(host);
 const box=host.getBoundingClientRect(),range=document.createRange(),animations=[];
 let restored=false,digitIndex=0;
 const restore=()=>{if(restored)return;restored=true;if(host.parentNode)host.replaceWith(document.createTextNode(value));activeRolls.delete(restore);};
 activeRolls.add(restore);
 if(!box.height||!box.width){restore();return;}
 // Measure each glyph in the original text: kerning, suffixes, and decimal
 // points retain their exact positions, so rolling causes no layout shift.
 try{
  Array.from(value).forEach((character,i)=>{
   range.setStart(staticValue.firstChild,i);range.setEnd(staticValue.firstChild,i+1);
   const glyph=range.getBoundingClientRect(),slot=document.createElement('span');
   slot.className='roll-slot';slot.style.left=(glyph.left-box.left)+'px';slot.style.width=(glyph.width+1)+'px';slot.style.height=box.height+'px';slot.style.lineHeight=box.height+'px';
   stage.append(slot);
   if(!/\d/.test(character)){slot.textContent=character;return;}
   const strip=document.createElement('span'),steps=20+Number(character);
   strip.className='roll-strip';
   for(let n=0;n<=steps;n++){const row=document.createElement('span');row.textContent=String(n%10);row.style.height=box.height+'px';strip.append(row);}
   strip.style.transform=`translateY(${-steps*box.height}px)`;slot.append(strip);
   animations.push(animateMotion(strip,[{transform:'translateY(0)'},{transform:`translateY(${-steps*box.height}px)`}],{duration:1700+digitIndex*130,delay:delay+digitIndex++*65,easing:'cubic-bezier(.2,.65,.2,1)'},entrance));
  });
  staticValue.style.opacity='0';
  Promise.allSettled(animations.map(a=>a.finished)).then(restore);
 }catch{animations.forEach(a=>a.cancel());restore();}
}
function setupNumberRolls(){
 if(!motionSupported||!('IntersectionObserver' in window))return;
 numberObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
  if(!entry.isIntersecting||reduced.matches)return;
  numberObserver.unobserve(entry.target);
  if(entry.boundingClientRect.top>=0)rollNumber(entry.target);
 }),{threshold:.5});
 document.querySelectorAll('.campaign-proof strong,.recognition-metrics strong,.selection-number,.section-line>span:last-child,#archiveCount').forEach(element=>{
  const rect=element.getBoundingClientRect();
  if(rect.top>=0&&rect.bottom<=innerHeight&&!location.hash)rollNumber(element,850,true);
  else numberObserver.observe(element);
 });
}
function revealBlock(element,delay=0,entrance=false){
 if(revealed.has(element))return;
 revealed.add(element);
 const texts=[...(element.matches(textTargets)?[element]:[]),...element.querySelectorAll(textTargets)];
 texts.forEach(text=>revealText(text,delay+80,entrance));
 const distance=matchMedia('(max-width:650px)').matches?22:42;
 if(!element.matches(textTargets))animateMotion(element,[{opacity:0,transform:`translateY(${distance}px)`},{opacity:1,transform:'translateY(0)'}],{delay,duration:1100},entrance);
 const media=element.matches('.motion-stage')?element.querySelector('.motion-frame'):element.matches('.interface-image,.feature-image')?element:element.querySelector('.feature-image,.project-art,.interface-image,.film video,.campaign-key-visual img');
 if(media){
  animateMotion(media,[{clipPath:'inset(0 0 100% 0)'},{clipPath:'inset(0 0 0% 0)'}],{delay:delay+80,duration:1350,easing:curtainEase},entrance);
  const img=media.querySelector('img');
  if(img)animateMotion(img,[{transform:'scale(1.09)'},{transform:'scale(1)'}],{delay,duration:1800},entrance);
 }
}
function playEntrance(){
 const navigation=performance.getEntriesByType('navigation')[0];
 if(!motionSupported||document.hidden||location.hash||navigation?.type==='back_forward'||performance.now()>1800)return;
 document.querySelectorAll('.headline-ink').forEach((line,i)=>{
  animateMotion(line,[{transform:'translateY(118%) rotate(3deg)'},{transform:'translateY(0) rotate(0deg)'}],{delay:80+i*180,duration:1450,easing:curtainEase},true);
 });
 const sequence=[
  ['.header .wordmark, .header nav',0],
  ['.case-opening h1, .archive-intro h1',120],
  ['.case-tagline, .archive-intro>p',300],
  ['.hero-note>p:first-child, .case-brief',520],
  ['.hero-note .subline, .contribution-line',650],
  ['.hero-note .text-link',850],
  ['.selected>.section-line, .case-top, .archive-intro>.back-link',620],
  ['.campaign-feature>.feature-image, .campaign-summary, .primary-film, .motion-stage, .campaign-key-visual, .archive-page .filter-bar',700],
  ['.feature-wide',850],
  ['.archive-grid>article:nth-child(-n+3)',760],
 ];
 const targets=sequence.flatMap(([selector,delay])=>[...document.querySelectorAll(selector)].map(element=>({element,delay,rect:element.getBoundingClientRect()})));
 targets.forEach(({element,delay,rect})=>{
  if(rect.bottom>0&&rect.top<innerHeight&&rect.width&&rect.height)revealBlock(element,delay,true);
 });
}
function setupScrollReveals(){
 if(!motionSupported||!('IntersectionObserver' in window))return;
 const selectors='.feature:not(.campaign-feature), .campaign-feature>.feature-image, .campaign-summary, .interface-feature>*, .campaign-proof>div, .curated-card, .archive-heading, .about-photo, .about-copy, .contact, .chapter-heading, .work-chapter .film, .image-pair>figure, .recognition-metrics>div, .next-case, .case-colophon>div, .primary-film, .motion-stage, .campaign-key-visual, .archive-grid>article';
 scrollRevealObserver=new IntersectionObserver(entries=>{
  if(reduced.matches)return;
  let stagger=0;
  entries.forEach(entry=>{
   if(!entry.isIntersecting)return;
   scrollRevealObserver.unobserve(entry.target);
   // Fast scrolling and anchor jumps should never hide content already passed.
   if(entry.boundingClientRect.top<0){revealed.add(entry.target);return;}
   revealBlock(entry.target,Math.min(stagger++*80,160));
  });
 },{rootMargin:'0px 0px 60px 0px',threshold:0});
 document.querySelectorAll(selectors).forEach(element=>{
  const rect=element.getBoundingClientRect();
  if(revealed.has(element)||rect.top<innerHeight){revealed.add(element);return;}
  scrollRevealObserver.observe(element);
 });
}
playEntrance();setupScrollReveals();setupNumberRolls();
addEventListener('resize',()=>activeRolls.forEach(restore=>restore()),{passive:true});
// Keyboard/pointer intent takes precedence; scrolling stays native and uninterrupted.
['pointerdown','keydown','touchstart'].forEach(event=>addEventListener(event,finishEntrance,{once:true,passive:true}));
addEventListener('focusin',()=>{motionAnimations.forEach(a=>{if(a.effect?.target?.contains(document.activeElement))a.cancel();});});
addEventListener('pagehide',stopMotion);
reduced.addEventListener('change',()=>{if(reduced.matches)stopMotion();});
let preview=null,previewOwner=null,previewTimer;
function stopPreview(){
 clearTimeout(previewTimer);
 if(preview){preview.pause();preview.removeAttribute('src');preview.load();preview.remove();}
 preview=null;previewOwner=null;
}
const previewObserver=new IntersectionObserver(entries=>{
 entries.forEach(entry=>{if(!entry.isIntersecting&&entry.target===previewOwner)stopPreview();});
});
document.querySelectorAll('[data-preview]').forEach(owner=>{
 const start=()=>{
  if(reduced.matches||saveData||!matchMedia('(hover:hover) and (pointer:fine)').matches)return;
  stopPreview();previewOwner=owner;
  previewTimer=setTimeout(()=>{
   if(previewOwner!==owner)return;
   const clip=document.createElement('video');preview=clip;
   clip.className='preview-video';clip.muted=true;clip.loop=true;clip.playsInline=true;
   clip.setAttribute('aria-hidden','true');clip.src=owner.dataset.preview;owner.append(clip);
   clip.addEventListener('playing',()=>clip.classList.add('is-playing'),{once:true});
   clip.play().catch(()=>{if(preview===clip)stopPreview();});
  },180);
 };
 const stop=()=>{if(previewOwner===owner)stopPreview();};
 owner.addEventListener('pointerenter',start);owner.addEventListener('pointerleave',stop);
 const link=owner.closest('a');link?.addEventListener('focus',start);link?.addEventListener('blur',stop);
 previewObserver.observe(owner);
});
const stages=[...document.querySelectorAll('.motion-stage')];
function pauseStage(stage){stage.querySelector('video').pause();}
stages.forEach(stage=>{
 const clip=stage.querySelector('video'),button=stage.querySelector('.loop-control');
 button.hidden=false;
 const play=()=>{
  if(!clip.getAttribute('src')){clip.src=clip.dataset.src;clip.load();}
  clip.play().catch(()=>{button.textContent='Play preview';button.setAttribute('aria-label','Play motion preview');});
 };
 button.addEventListener('click',()=>{
  if(clip.paused){stage.dataset.userPaused='false';play();}
  else{stage.dataset.userPaused='true';clip.pause();}
 });
 clip.addEventListener('play',()=>{
  stage.classList.add('is-ready');button.textContent='Pause preview';button.setAttribute('aria-label','Pause motion preview');button.setAttribute('aria-pressed','true');
  document.querySelectorAll('video').forEach(other=>{if(other!==clip)other.pause();});
 });
 clip.addEventListener('pause',()=>{button.textContent='Play preview';button.setAttribute('aria-label','Play motion preview');button.setAttribute('aria-pressed','false');});
 clip.addEventListener('error',()=>{stage.classList.remove('is-ready');button.hidden=true;});
 new IntersectionObserver(entries=>entries.forEach(entry=>{
  if(entry.isIntersecting&&!reduced.matches&&!saveData&&stage.dataset.userPaused!=='true'&&!document.hidden)play();
  else if(!entry.isIntersecting)clip.pause();
 }),{threshold:.2}).observe(stage);
});
document.querySelectorAll('.film video').forEach(video=>{
 video.addEventListener('play',()=>{
  stopPreview();stages.forEach(stage=>{stage.dataset.userPaused='true';pauseStage(stage);});
  document.querySelectorAll('.film video').forEach(other=>{if(other!==video)other.pause();});
 });
 video.addEventListener('error',()=>{video.closest('.film').querySelector('.media-error').hidden=false;});
});
document.querySelectorAll('.additional-media').forEach(details=>details.addEventListener('toggle',()=>{
 if(!details.open)details.querySelectorAll('video').forEach(video=>video.pause());
}));
const chapterLinks=[...document.querySelectorAll('.chapter-nav a')];
if(chapterLinks.length){
 const nav=document.querySelector('.chapter-nav');
 const sections=chapterLinks.map(link=>document.querySelector(link.hash));
 let ticking=false;
 function updateChapter(){
  const navHeight=nav.getBoundingClientRect().height;
  document.documentElement.style.setProperty('--chapter-offset',(navHeight+24)+'px');
  let active=0;
  sections.forEach((section,i)=>{if(section.getBoundingClientRect().top<=navHeight+32)active=i;});
  chapterLinks.forEach((link,i)=>{if(i===active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');});
  ticking=false;
 }
 function scheduleUpdate(){if(!ticking){requestAnimationFrame(updateChapter);ticking=true;}}
 addEventListener('scroll',scheduleUpdate,{passive:true});
 addEventListener('resize',scheduleUpdate);
 new ResizeObserver(scheduleUpdate).observe(nav);
 updateChapter();
}
const archiveCards=[...document.querySelectorAll('[data-archive-category]')];
const filterButtons=[...document.querySelectorAll('[data-filter]')];
const filterAnimations=new Set();
function applyArchiveFilter(filter,animate=false){
 filterAnimations.forEach(a=>a.cancel());filterAnimations.clear();
 let visible=0;
 archiveCards.forEach(card=>{
  const personal=card.dataset.personal==='true';const show=filter==='personal'?personal:!personal&&(filter==='all'||card.dataset.archiveCategory.split(' ').includes(filter));
  card.hidden=!show;if(show)visible++;
 });
 filterButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
 document.getElementById('archiveCount').textContent=visible+(filter==='personal'?' experiments':' projects');stopPreview();
 if(animate&&motionSupported&&!reduced.matches){
  let stagger=0;
  archiveCards.filter(card=>!card.hidden).forEach(card=>{
   const rect=card.getBoundingClientRect();
   if(rect.bottom<=0||rect.top>=innerHeight)return;
   scrollRevealObserver?.unobserve(card);revealed.add(card);
   const a=animateMotion(card,[{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'translateY(0)'}],{duration:650,delay:Math.min(stagger++*45,135)});
   filterAnimations.add(a);a.finished.then(()=>filterAnimations.delete(a),()=>filterAnimations.delete(a));
  });
 }
}
filterButtons.forEach(button=>button.addEventListener('click',()=>{
 const filter=button.dataset.filter;applyArchiveFilter(filter,true);
 const url=new URL(location);
 if(filter==='all')url.searchParams.delete('filter');else url.searchParams.set('filter',filter);
 history.replaceState(null,'',url);
}));
if(filterButtons.length){
 const filter=new URL(location).searchParams.get('filter');
 if(filterButtons.some(button=>button.dataset.filter===filter))applyArchiveFilter(filter);
}
let copyReset;
document.getElementById('copyEmail')?.addEventListener('click',async event=>{
 const button=event.currentTarget;
 try{
  await navigator.clipboard.writeText('animagix@mac.com');document.getElementById('copyStatus').textContent='Email copied.';
  button.classList.add('is-copied');button.querySelector('span').textContent='Copied';
  clearTimeout(copyReset);copyReset=setTimeout(()=>{button.classList.remove('is-copied');button.querySelector('span').textContent='Copy email';document.getElementById('copyStatus').textContent='';},3000);
 }
 catch{document.getElementById('copyStatus').textContent='Email: animagix@mac.com';}
});
function pauseAll(){stopPreview();document.querySelectorAll('video').forEach(v=>v.pause());}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseAll();});addEventListener('pagehide',pauseAll);
reduced.addEventListener('change',()=>{if(reduced.matches){stages.forEach(stage=>{stage.dataset.userPaused='true';pauseStage(stage);});stopPreview();}});
})();

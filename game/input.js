/* SKYSTRIKE Courier — input: keyboard, pointer-drag steering, mouse-wheel throttle and touch buttons. */
'use strict';
const keys={};
let pointerSteer=null;
addEventListener('keydown',e=>{
const k=e.key.toLowerCase();
keys[k]=true; keys[e.key]=true;
if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();
if(k==='p'||k==='escape'){if(G.screen==='play')pauseGame();else if(G.screen==='pause')resumeGame();}
if(k==='m')toggleSound();
if(k==='c'&&G.screen==='play'){G.view=G.view==='cockpit'?'chase':'cockpit';banner(G.view==='cockpit'?'COCKPIT VIEW — C FOR CHASE CAM':'CHASE CAM — C FOR COCKPIT',1.6);}
if(k==='r'&&G.screen==='play')startRouteByObj(G.route);
if((k===' '||k==='j')&&G.screen==='play')tryAction();
if(k==='enter'){if(G.screen==='menu')openBrief(nextRouteIdx());else if(G.screen==='brief')startRouteByObj(G.route);}
});
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;keys[e.key]=false;});
const canvas=document.getElementById('game');
canvas.addEventListener('pointerdown',e=>{pointerSteer={x:e.clientX,y:e.clientY};});
addEventListener('pointermove',e=>{if(pointerSteer){pointerSteer.x=e.clientX;pointerSteer.y=e.clientY;}});
addEventListener('pointerup',()=>{pointerSteer=null;});
addEventListener('wheel',e=>{if(G.screen==='play'&&G.flight)G.flight.thr=clamp(G.flight.thr-Math.sign(e.deltaY)*0.05,0,1);},{passive:true});
function readInput(){
const inp={pitch:0,bank:0,thrDelta:0,thrSet:null};
if(keys['w']||keys['ArrowUp'])inp.pitch+=1;
if(keys['s']||keys['ArrowDown'])inp.pitch-=1;
if(keys['a']||keys['ArrowLeft'])inp.bank-=1;
if(keys['d']||keys['ArrowRight'])inp.bank+=1;
if(keys['shift']||keys['e'])inp.thrDelta+=1;
if(keys['control']||keys['q'])inp.thrDelta-=1;
if(pointerSteer&&G.screen==='play'){
const cx=innerWidth/2, cy=innerHeight*0.55;
inp.bank=clamp((pointerSteer.x-cx)/220,-1,1);
inp.pitch=clamp((cy-pointerSteer.y)/200,-1,1);
}
return inp;
}
function bindHold(id,down,up){const el=document.getElementById(id);el.addEventListener('pointerdown',e=>{e.preventDefault();down();});el.addEventListener('pointerup',()=>up&&up());el.addEventListener('pointerleave',()=>up&&up());}
bindHold('dropBtn',()=>{if(G.screen==='play')tryAction();});
bindHold('thrUpBtn',()=>{keys['e']=true;},()=>{keys['e']=false;});
bindHold('thrDownBtn',()=>{keys['q']=true;},()=>{keys['q']=false;});

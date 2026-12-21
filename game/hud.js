/* SKYSTRIKE Courier — instruments: HUD panels for score, objective, heading tape, airspeed, altitude, fuel, wind and cargo CG trim, plus screenshot caption bars. */
'use strict';
function hudPanelFrame(x,y,w,h){
ctx.fillStyle='rgba(0,0,0,0.3)';
ctx.beginPath(); ctx.roundRect(x,y+3,w,h,10); ctx.fill();
ctx.fillStyle='rgba(10,18,38,0.6)'; ctx.beginPath(); ctx.roundRect(x,y,w,h,10); ctx.fill();
ctx.fillStyle='rgba(120,170,240,0.07)'; ctx.beginPath(); ctx.roundRect(x,y,w,Math.min(14,h*0.3),10); ctx.fill();
ctx.strokeStyle='rgba(255,255,255,0.26)'; ctx.lineWidth=1; ctx.stroke();
ctx.strokeStyle='rgba(255,255,255,0.16)';
ctx.beginPath(); ctx.moveTo(x+8,y+1.5); ctx.lineTo(x+w-8,y+1.5); ctx.stroke();
}
function drawFlightInstruments(){
if(G.screen==='menu'||G.screen==='brief'||G.screen==='hangar'||G.screen==='ach')return;
const f=G.flight, r=G.route;
ctx.textAlign='left'; ctx.textBaseline='alphabetic';
hudPanelFrame(12,12,196,64);
ctx.fillStyle='#9fc6ee'; ctx.font='700 11px system-ui'; ctx.fillText('SCORE',22,30);
ctx.fillStyle='#fff'; ctx.font='800 26px system-ui'; ctx.fillText(fmtN(G.score),22,58);
if(G.combo>0){
ctx.fillStyle='#ffd166'; ctx.font='800 15px system-ui';
ctx.fillText('COMBO ×'+(1+Math.min(G.combo,8)*0.25).toFixed(2).replace(/\.?0+$/,''),120,34);
ctx.fillStyle='rgba(255,209,102,0.85)'; ctx.fillRect(120,42,76*clamp(G.comboT/6,0,1),5);
}
const obj=currentObjective();
hudPanelFrame(W-252,12,240,64);
ctx.fillStyle='#9fc6ee'; ctx.font='700 11px system-ui'; ctx.fillText('OBJECTIVE',W-242,30);
ctx.fillStyle='#fff'; ctx.font='800 16px system-ui';
if(obj){
const dleft=Math.max(0,obj.d-f.dist);
ctx.fillText(obj.label,W-242,50);
ctx.fillStyle='#ffd166'; ctx.font='700 13px system-ui';
ctx.fillText(dleft>=1000?(dleft/1000).toFixed(1)+' km':Math.round(dleft)+' m',W-242,68);
}
const cw=300, cx=W/2-cw/2;
hudPanelFrame(cx,12,cw,34);
ctx.save(); ctx.beginPath(); ctx.rect(cx+4,14,cw-8,30); ctx.clip();
ctx.fillStyle='#fff'; ctx.font='700 12px system-ui'; ctx.textAlign='center';
for(let d=-60;d<=60;d+=15){
const hdg=((Math.round(f.heading)+d)%360+360)%360;
const x=W/2+d*2.4;
if(hdg%45===0)ctx.fillText(hdg===0?'N':hdg===90?'E':hdg===180?'S':hdg===270?'W':String(hdg),x,36);
else ctx.fillRect(x,32,1.5,7);
}
ctx.restore(); ctx.textAlign='left';
ctx.fillStyle='#ffd166'; ctx.beginPath(); ctx.moveTo(W/2-6,12); ctx.lineTo(W/2+6,12); ctx.lineTo(W/2,20); ctx.closePath(); ctx.fill();
hudPanelFrame(W/2-36,48,72,21); ctx.fillStyle='#fff'; ctx.font='800 14px system-ui'; ctx.textAlign='center';
ctx.fillText('HDG '+String(Math.round(f.heading)).padStart(3,'0')+'°',W/2,63); ctx.textAlign='left';
ctx.save(); if(G.shot)ctx.translate(0,-40);
hudPanelFrame(12,H-216,150,204);
ctx.fillStyle='#9fc6ee'; ctx.font='700 11px system-ui'; ctx.fillText('AIRSPEED KT',22,H-196);
ctx.fillStyle=f.speed<stallSpeed()+8?'#ff6b6b':'#fff'; ctx.font='800 30px system-ui'; ctx.fillText(String(Math.round(f.speed)),22,H-164);
ctx.fillStyle='#9fc6ee'; ctx.font='700 11px system-ui'; ctx.fillText(G.engineOut?'ENGINE OUT':'THROTTLE',22,H-144);
ctx.fillStyle='rgba(255,255,255,0.15)'; ctx.fillRect(22,H-138,126,10);
ctx.fillStyle=G.engineOut?'#ff5964':'#ffd166'; ctx.fillRect(22,H-138,126*f.thr,10);
ctx.fillStyle='#9fc6ee'; ctx.fillText('FUEL',22,H-112);
ctx.fillStyle='rgba(255,255,255,0.15)'; ctx.fillRect(22,H-106,126,10);
ctx.fillStyle=G.fuel<18?'#ff6b6b':'#2ee66b'; ctx.fillRect(22,H-106,126*clamp(G.fuel/100,0,1),10);
ctx.fillStyle='#9fc6ee'; ctx.fillText('WIND',22,H-80);
const wind=windAt();
ctx.fillStyle='#fff'; ctx.font='800 16px system-ui';
ctx.fillText(Math.abs(Math.round(wind*1.94))+' kt '+(wind>0.4?'→':wind<-0.4?'←':'·'),22,H-58);
ctx.fillStyle='#9fc6ee'; ctx.font='700 11px system-ui';
ctx.fillText(G.cargo.length?'CARGO '+cargoAboardKg()+' kg ×'+G.cargo.length:(G.passenger?'SURVIVOR ABOARD':'CARGO CLEAR'),22,H-40);
const trim=cargoTrim();
ctx.fillText('CG TRIM',22,H-24);
ctx.fillStyle='rgba(255,255,255,0.15)'; ctx.fillRect(72,H-30,76,7);
ctx.fillStyle='#fff'; ctx.fillRect(72+38-1,H-31,2,9);
ctx.fillStyle=Math.abs(trim.bank)>1.2?'#ffd166':'#2ee66b';
ctx.beginPath(); ctx.arc(72+38+clamp(trim.bank/3.4,-1,1)*36,H-26.5,4,0,7); ctx.fill();
hudPanelFrame(W-162,H-216,150,204);
ctx.fillStyle='#9fc6ee'; ctx.font='700 11px system-ui'; ctx.fillText('ALTITUDE FT',W-152,H-196);
ctx.fillStyle='#fff'; ctx.font='800 30px system-ui'; ctx.fillText(fmtN(f.alt),W-152,H-164);
ctx.fillStyle='#9fc6ee'; ctx.font='700 11px system-ui'; ctx.fillText('VERT SPEED',W-152,H-144);
ctx.fillStyle=f.vs<-700?'#ff6b6b':'#fff'; ctx.font='800 20px system-ui';
ctx.fillText((f.vs>=0?'▲ ':'▼ ')+fmtN(Math.abs(f.vs)),W-152,H-120);
ctx.fillStyle='#9fc6ee'; ctx.font='700 11px system-ui'; ctx.fillText('WEATHER',W-152,H-96);
ctx.fillStyle='#fff'; ctx.font='800 16px system-ui'; ctx.fillText(G.weather.label.toUpperCase(),W-152,H-74);
ctx.fillStyle='#9fc6ee'; ctx.font='700 11px system-ui'; ctx.fillText('TIME',W-152,H-52);
ctx.fillStyle='#fff'; ctx.font='800 16px system-ui';
ctx.fillText(fmtTime(G.elapsed)+' / par '+fmtTime(r.par),W-152,H-34);
if(G.liftNow>60){ctx.fillStyle='#2ee66b';ctx.font='800 13px system-ui';ctx.fillText('▲ LIFT +'+Math.round(G.liftNow),W-152,H-16);}
else if(G.ghostDelta!=null&&r.type==='race'){ctx.fillStyle=G.ghostDelta<0?'#2ee66b':'#ff5964';ctx.font='800 13px system-ui';ctx.fillText('GHOST '+(G.ghostDelta<0?'−':'+')+Math.abs(G.ghostDelta).toFixed(1)+'s',W-152,H-16);}
if(!G.shot){const pw=Math.min(560,W-360), px=W/2-pw/2, py=H-34;
hudPanelFrame(px-8,py-16,pw+16,42);
ctx.fillStyle='rgba(255,255,255,0.18)'; ctx.fillRect(px,py,pw,5);
ctx.fillStyle='#ffd166'; ctx.fillRect(px,py,pw*clamp(f.dist/r.length,0,1),5);
const kindCol={ring:'#4cc9f0',gate:'#ffb703',drop:'#ff5964',rescue:'#ff8c42',pad:'#2ee66b',photo:'#4cc9f0',formation:'#06d6a0',front:'#90a4ae'};
for(const o of G.objectives){
const x=px+pw*o.d/r.length;
ctx.fillStyle=o.state==='hit'||o.state==='done'?'#2ee66b':(o.state==='missed'||o.state==='skipped')?'#8a93a3':(kindCol[o.kind]||'#fff');
ctx.beginPath(); ctx.arc(x,py+2.5,4,0,7); ctx.fill();
}
ctx.fillStyle='#fff'; ctx.fillRect(px+pw*r.rwStart/r.length-1,py-5,3,15);
ctx.fillStyle='#fff'; ctx.beginPath(); ctx.moveTo(px+pw*clamp(f.dist/r.length,0,1),py-7); ctx.lineTo(px+pw*clamp(f.dist/r.length,0,1)-5,py-14); ctx.lineTo(px+pw*clamp(f.dist/r.length,0,1)+5,py-14); ctx.closePath(); ctx.fill();}
ctx.restore();
if(obj&&G.screen==='play'){
const dD=obj.d-f.dist;
if(dD>40){
const p=proj(dD,obj.lat-f.lat,((obj.alt||0)-f.alt)/FT);
if(p.x<40||p.x>W-40||p.y<60||p.y>H-60){
const ax=clamp(p.x,44,W-44), ay=clamp(p.y,70,H-70);
ctx.fillStyle='#ffd166'; ctx.save(); ctx.translate(ax,ay); ctx.rotate(Math.atan2(p.y-ay,p.x-ax));
ctx.beginPath(); ctx.moveTo(14,0); ctx.lineTo(-8,-8); ctx.lineTo(-8,8); ctx.closePath(); ctx.fill(); ctx.restore();
}
}
}
const cur=G.objectives[G.objIdx];
ctx.textAlign='center';
if(G.screen==='play'&&cur){
if(cur.kind==='drop'&&G.cargo.length>0&&!G.crates.some(c=>!c.landed)){
const pred=predictImpact();
const err=Math.hypot(pred.dist-cur.d,pred.lat-cur.lat);
const ready=err<=cur.r;
ctx.fillStyle=ready?'rgba(46,230,107,0.92)':'rgba(8,14,30,0.6)';
ctx.beginPath(); ctx.roundRect(W/2-150,H*0.2,300,40,12); ctx.fill();
ctx.fillStyle=ready?'#0c2b16':'#fff'; ctx.font='800 17px system-ui';
ctx.fillText(ready?'SPACE — DROP NOW!':'SPACE TO DROP · AIM THE ✕',W/2,H*0.2+27);
}else if(cur.kind==='rescue'){
ctx.fillStyle='rgba(8,14,30,0.6)';
ctx.beginPath(); ctx.roundRect(W/2-170,H*0.2,340,46,12); ctx.fill();
ctx.fillStyle='#fff'; ctx.font='800 15px system-ui';
ctx.fillText('LOW & SLOW OVER THE SURVIVOR — WINCH',W/2,H*0.2+20);
ctx.fillStyle='rgba(255,255,255,0.2)'; ctx.fillRect(W/2-140,H*0.2+28,280,9);
ctx.fillStyle='#2ee66b'; ctx.fillRect(W/2-140,H*0.2+28,280*G.winch,9);
}else if(cur.kind==='pad'){
ctx.fillStyle='rgba(8,14,30,0.6)';
ctx.beginPath(); ctx.roundRect(W/2-170,H*0.2,340,40,12); ctx.fill();
ctx.fillStyle='#fff'; ctx.font='800 16px system-ui';
ctx.fillText('SET THE SURVIVOR DOWN ON THE PAD',W/2,H*0.2+27);
}else if(cur.kind==='formation'&&G.lead&&G.lead.active){
const L=G.lead, dD=L.dist-f.dist;
ctx.fillStyle='rgba(8,14,30,0.6)';
ctx.beginPath(); ctx.roundRect(W/2-150,H*0.2,300,40,12); ctx.fill();
ctx.fillStyle='#06d6a0'; ctx.font='800 16px system-ui';
ctx.fillText('FORMATION '+Math.round(G.formationSecs)+'s · '+(dD>240?'CLOSE UP':dD<30?'BACK OFF':'HOLD STATION'),W/2,H*0.2+27);
}else if(cur.kind==='front'){
ctx.fillStyle='rgba(8,14,30,0.6)';
ctx.beginPath(); ctx.roundRect(W/2-170,H*0.2,340,40,12); ctx.fill();
ctx.fillStyle='#ffd166'; ctx.font='800 16px system-ui';
ctx.fillText('STORM FRONT — AIM FOR THE GAP',W/2,H*0.2+27);
}
}
ctx.textAlign='left';
if(G.phase==='landing'&&G.screen==='play'){
const rwStart=r.rwStart, d0=rwStart-f.dist;
const rwLat=r.landing==='deck'?G.deckLat:r.runwayLat;
if(d0>-100&&d0<3200){
const aim=r.landing==='deck'?110:r.rwLen*0.24;
const idealAltFt=(d0+aim)*0.0524*FT;
const devAlt=clamp((f.alt-idealAltFt)/220,-1,1);
const devLat=clamp((f.lat-rwLat)/90,-1,1);
const gx=W/2+170, gy=H*0.52;
hudPanelFrame(gx-16,gy-64,32,128);
ctx.fillStyle='#fff'; ctx.fillRect(gx-8,gy-1,16,2);
ctx.fillStyle=Math.abs(devAlt)<0.25?'#2ee66b':'#ffd166';
ctx.beginPath(); ctx.moveTo(gx,gy-devAlt*52-7); ctx.lineTo(gx+7,gy-devAlt*52); ctx.lineTo(gx,gy-devAlt*52+7); ctx.lineTo(gx-7,gy-devAlt*52); ctx.closePath(); ctx.fill();
ctx.fillStyle='#9fc6ee'; ctx.font='700 9px system-ui'; ctx.textAlign='center'; ctx.fillText('GLIDE',gx,gy+76);
const lx=W/2, ly=H*0.52+86;
hudPanelFrame(lx-64,ly-16,128,32);
ctx.fillStyle='#fff'; ctx.fillRect(lx-1,ly-8,2,16);
ctx.fillStyle=Math.abs(devLat)<0.25?'#2ee66b':'#ffd166';
ctx.beginPath(); ctx.arc(lx-devLat*52,ly,6,0,7); ctx.fill();
ctx.fillStyle='#9fc6ee'; ctx.fillText('CENTERLINE',lx,ly+28); ctx.textAlign='left';
if(f.gear){ctx.fillStyle='#2ee66b';ctx.font='800 13px system-ui';ctx.textAlign='center';ctx.fillText('GEAR DOWN',W/2,H*0.52+128);ctx.textAlign='left';}
}
}
ctx.textAlign='center';
if(G.bannerT>0){
ctx.globalAlpha=clamp(G.bannerT,0,1);
ctx.fillStyle='rgba(8,14,30,0.55)';
ctx.beginPath(); ctx.roundRect(W/2-280,H*0.13,560,44,12); ctx.fill();
ctx.fillStyle='#ffd166'; ctx.font='800 18px system-ui';
ctx.fillText(G.banner,W/2,H*0.13+29);
ctx.globalAlpha=1;
}
if(G.warnT>0){
ctx.fillStyle=(Math.floor(G.t*4)%2)?'#ff5964':'#ffd166'; ctx.font='900 24px system-ui';
ctx.fillText(G.warn,W/2,H*0.3);
}
ctx.textAlign='left';
if(!window.__db)window.__db=document.getElementById('dropBtn');
if(window.__db){const o=G.objectives[G.objIdx];const lbl=o&&o.kind==='photo'?'📷':'DROP';if(window.__db.textContent!==lbl)window.__db.textContent=lbl;}
}
const CAPTIONS={cover:'CHASE VIEW — bank through the rings over the coast, cargo aboard',
winch:'WINCH RESCUE — hover-lift survivors from the sea, ferry them to the hospital pad',
canyon:'CANYON RUN — thread golden arches below the ceiling line',
carrier:'DECK LANDING — night carrier approach, arrestor zone, pitching deck',
map:'CAMPAIGN MAP — 6 regions · 72 routes · 216 stars · daily challenge',
photo:'PHOTO RECON — frame the landmark inside the window',
debrief:'GRADED LANDING — sink, centerline and touchdown zone decide S/A/B/C/D',
cockpit:'COCKPIT VIEW — PAPI glidepath lights, gear greens and a graded touchdown ahead'};
CAPTIONS.rescue=CAPTIONS.winch; CAPTIONS.menu=CAPTIONS.map;
function drawCaption(){
if(!G.shot||!CAPTIONS[G.shot])return;
const txt=CAPTIONS[G.shot];
ctx.fillStyle='rgba(5,10,24,0.85)'; ctx.fillRect(0,H-36,W,36);
ctx.fillStyle='#ffd166'; ctx.fillRect(0,H-36,W,2);
ctx.fillStyle='#fff'; ctx.textAlign='center';
let fs=16; ctx.font='700 '+fs+'px system-ui';
while(ctx.measureText(txt).width>W-40&&fs>10){fs--;ctx.font='700 '+fs+'px system-ui';}
ctx.fillText(txt,W/2,H-13); ctx.textAlign='left';
}

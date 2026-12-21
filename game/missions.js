/* SKYSTRIKE Courier — mission objectives: rings, canyon arches, cargo drops with impact prediction, winch rescue, photo framing, formation and storm-front logic, route finish and particles. */
'use strict';
function stepMissionObjectives(dt){
const f=G.flight;
G.actionCooldown=Math.max(0,G.actionCooldown-dt);
G.photoFlash=Math.max(0,G.photoFlash-dt*2.4);
if(G.phase==='objectives'){
const o=G.objectives[G.objIdx];
if(o){
if(o.kind==='ring'){
if(f.dist>=o.d){
const dLat=f.lat-o.lat, dAlt=f.alt-o.alt;
const rad=o.race?86:112, radA=o.race?165:215;
const q=(dLat/rad)*(dLat/rad)+(dAlt/radA)*(dAlt/radA);
if(q<=1){
o.state='hit'; o.flash=1; G.ringsHit++; bumpStat('rings');
const center=q<0.16;
addScore(center?150:100,center?'CENTER RING!':'CHECKPOINT!','ring');
bumpCombo(); center?SFX.ringCenter():SFX.ring();
spawnParticle('ringburst',o);
if(G.ghost&&o.race!==false&&G.route.type==='race'){
const gt=G.ghost.ringTimes[G.ringsHit-1];
if(gt!=null){G.ghostDelta=G.elapsed-gt; banner((G.ghostDelta<0?'AHEAD OF GHOST ':'BEHIND GHOST ')+Math.abs(G.ghostDelta).toFixed(1)+'s',1.6);}
}
}else{o.state='missed';G.missed++;breakCombo();SFX.miss();banner('CHECKPOINT MISSED',1.8);}
nextObjective();
}
}else if(o.kind==='gate'){
if(f.dist>=o.d){
const c=canyonCenter(o.d);
const inGate=Math.abs(f.lat-c)<95&&f.alt<o.ceil&&f.alt>o.alt-300;
if(inGate){
o.state='hit'; o.flash=1; G.ringsHit++; bumpStat('gates');
const center=Math.abs(f.lat-c)<34&&Math.abs(f.alt-o.alt)<90;
addScore(center?180:120,center?'DEAD CENTER ARCH!':'ARCH CLEARED!','gate');
bumpCombo(); SFX.gate(); spawnParticle('ringburst',{d:o.d,lat:c,alt:o.alt});
}else{o.state='missed';G.missed++;breakCombo();SFX.miss();banner(f.alt>=o.ceil?'TOO HIGH — ARCH MISSED':'ARCH MISSED',1.8);}
nextObjective();
}
}else if(o.kind==='drop'){
if(o.state==='pending'&&f.dist>o.d+700&&!G.crates.some(c=>!c.landed)){
o.state='skipped'; o.result={dist:null,pts:0}; G.missed++;
G.cargo.shift(); breakCombo();
banner('DROP ZONE PASSED — CARGO UNDELIVERED',2.2);
nextObjective();
}
}else if(o.kind==='rescue'){
const dd=Math.hypot(f.dist-o.d,f.lat-o.lat);
const agl=f.alt-terrainHeightFt(f.dist,f.lat);
const inEnv=dd<280&&agl<360&&agl>-10&&f.speed<106;
if(inEnv){G.winch=Math.min(1,G.winch+dt/1.8); if(Math.floor(G.t*3)!==Math.floor((G.t-dt)*3))SFX.winch();}
else G.winch=Math.max(0,G.winch-dt*0.25);
if(G.winch>=1){
o.state='done'; o.result={pts:350}; G.passenger=true; G.winch=0;
bumpStat('rescues');
addScore(350,'SURVIVOR ABOARD!','rescue'); bumpCombo(); SFX.rescue();
spawnParticle('confetti',{dist:o.d,lat:o.lat,altM:6});
nextObjective();
}else if(f.dist>o.d+900){
o.state='missed'; G.missed++; G.winch=0; breakCombo();
banner('SURVIVOR LEFT BEHIND',2.2); SFX.miss();
const nxt=G.objectives[G.objIdx+1];
if(nxt&&nxt.kind==='pad'){nxt.state='skipped';G.objIdx++;}
nextObjective();
}
}else if(o.kind==='pad'){
const dd=Math.hypot(f.dist-o.d,f.lat-o.lat);
const agl=f.alt-terrainHeightFt(f.dist,f.lat);
if(dd<230&&agl<200&&agl>-10&&f.speed<96){
o.state='done';
const smooth=clamp(1-Math.abs(f.vs)/700,0,1);
const pts=Math.round(150+smooth*100);
o.result={pts};
G.passenger=false;
addScore(pts,smooth>0.7?'GENTLE SET-DOWN!':'SURVIVOR DELIVERED','rescue');
bumpCombo(); SFX.rescue(); spawnParticle('confetti',{dist:o.d,lat:o.lat,altM:4});
nextObjective();
}else if(f.dist>o.d+900){
o.state='missed'; G.missed++; breakCombo();
banner('PAD PASSED — SURVIVOR STILL ABOARD',2.2);
nextObjective();
}
}else if(o.kind==='photo'){
if(f.dist>o.d+160){
o.state='missed'; G.missed++; breakCombo(); SFX.miss();
banner('PHOTO OPPORTUNITY MISSED',1.8);
nextObjective();
}
}else if(o.kind==='formation'){
const L=G.lead;
if(L&&L.active&&!L.done){
const dD=L.dist-f.dist, dLat=Math.abs(f.lat-L.lat), dAlt=Math.abs(f.alt-L.alt);
if(dD>30&&dD<240&&dLat<58&&dAlt<75){
const quality=1-clamp((Math.abs(dD-120)/120+dLat/58+dAlt/75)/3,0,1);
G.formationSecs+=dt;
G._formAcc=(G._formAcc||0)+dt*(6+quality*14);
if(G._formAcc>=10){addScore(Math.round(G._formAcc),null,'formation');G._formAcc=0;}
if(Math.floor(G.formationSecs)!==Math.floor(G.formationSecs-dt))bumpCombo();
}
if(f.dist>o.endD||L.done){
o.state='done'; o.result={secs:Math.round(G.formationSecs)};
bumpStat('formationSecs',Math.round(G.formationSecs));
banner('FORMATION LEG COMPLETE — '+Math.round(G.formationSecs)+'s IN STATION',2.4);
SFX.delivered();
nextObjective();
}
}else if(f.dist>o.endD+600){o.state='missed';G.missed++;nextObjective();}
}else if(o.kind==='front'){
const fs=G.frontState;
if(fs&&!fs.crossed&&f.dist>=fs.d){
fs.crossed=true;
const inGap=Math.abs(f.lat-fs.gapLat)<fs.gapHalf;
if(inGap){o.state='done';o.result={gap:true,pts:250};bumpStat('frontGaps');addScore(250,'THROUGH THE GAP!','front');bumpCombo();SFX.delivered();}
else{o.state='done';o.result={gap:false,pts:80};addScore(80,'PUNCHED THROUGH THE FRONT','front');breakCombo();G.shake=1;SFX.thunder();}
nextObjective();
}
}
}
}
if(G.frontState&&!G.frontState.crossed){
G.frontState.gapLat+=G.frontState.drift*dt;
if(Math.abs(G.frontState.gapLat)>1100)G.frontState.drift*=-1;
G.frontState.gapLat=clamp(G.frontState.gapLat,-1150,1150);
}
for(const c of G.crates){
if(c.landed)continue;
c.age+=dt;
const wind=windAt();
if(c.age>0.8){
c.vAlt=lerp(c.vAlt,-6,dt*2.4);
c.vFwd=lerp(c.vFwd,wind*0.4,dt*0.7);
c.vLat=lerp(c.vLat,wind,dt*0.8);
}else{c.vAlt-=9.8*dt; c.vLat=lerp(c.vLat,wind,dt*0.25);}
c.altM+=c.vAlt*dt; c.dist+=c.vFwd*dt; c.lat+=c.vLat*dt;
const terrM=terrainHeightFt(c.dist,c.lat)/FT;
if(c.altM<=terrM){c.landed=true;c.altM=terrM;spawnParticle(terrM<=0.5?'splash':'dust',c);scoreDrop(c);}
}
}
function predictImpact(){
const f=G.flight;
let altM=f.alt/FT, dist=f.dist, lat=f.lat, vAlt=f.vs/60/FT, vFwd=f.speed*KTMS, vLat=f.latVel, age=0;
const wind=windAt(), dt=0.05;
for(let i=0;i<900;i++){
age+=dt;
if(age>0.8){vAlt=lerp(vAlt,-6,dt*2.4);vFwd=lerp(vFwd,wind*0.4,dt*0.7);vLat=lerp(vLat,wind,dt*0.8);}
else{vAlt-=9.8*dt;vLat=lerp(vLat,wind,dt*0.25);}
altM+=vAlt*dt; dist+=vFwd*dt; lat+=vLat*dt;
if(altM<=terrainHeightFt(dist,lat)/FT)break;
}
return{dist,lat};
}
function tryAction(){
if(G.screen!=='play'||G.actionCooldown>0||G.flight.onGround)return;
const o=G.objectives[G.objIdx];
if(!o)return;
if(o.kind==='drop')tryDrop(o);
else if(o.kind==='photo')tryPhoto(o);
}
function tryDrop(o){
if(G.cargo.length<=0||G.crates.some(c=>!c.landed))return;
const f=G.flight;
const crate=G.cargo.shift();
G.crates.push({dist:f.dist,lat:f.lat,altM:f.alt/FT,vAlt:f.vs/60/FT,vFwd:f.speed*KTMS,vLat:f.latVel,age:0,landed:false,kg:crate.kg});
G.actionCooldown=1.2; SFX.drop();
banner('CARGO AWAY! ('+crate.kg+' kg)',1.4);
}
function scoreDrop(crate){
const o=G.objectives[G.objIdx];
if(!o||o.kind!=='drop'||o.state!=='pending')return;
const dd=Math.hypot(crate.dist-o.d,crate.lat-o.lat);
let pts,label;
if(dd<=25){pts=500;label='BULLSEYE!';bumpStat('bullseyes');SFX.bullseye();spawnParticle('confetti',crate);}
else if(dd<=60){pts=350;label='DIRECT HIT!';SFX.delivered();}
else if(dd<=o.r){pts=200;label='DELIVERED';SFX.delivered();}
else if(dd<=o.r+90){pts=80;label='DELIVERED — OFF TARGET';SFX.thud();}
else{pts=20;label='CARGO LOST IN THE ROUGH';SFX.thud();}
o.state='done'; o.result={dist:Math.round(dd),pts};
addScore(pts,label+' ('+Math.round(dd)+'m)','drop');
if(pts>=200)bumpCombo(); else breakCombo();
nextObjective();
}
function photoFraming(o){
const f=G.flight;
const dD=o.d-f.dist, dLat=o.lat-f.lat;
const inRange=dD>110&&dD<1150;
const inAlt=f.alt>=o.altMin&&f.alt<=o.altMax;
const align=Math.abs(dLat)<dD*0.34+70;
const valid=inRange&&inAlt&&align;
let quality=0;
if(valid){
const centerQ=1-clamp(Math.abs(dLat)/(dD*0.34+70),0,1);
const rangeQ=1-clamp(Math.abs(dD-470)/680,0,1);
const altQ=1-clamp(Math.abs(f.alt-(o.altMin+o.altMax)/2)/((o.altMax-o.altMin)/2),0,1);
quality=clamp(centerQ*0.5+rangeQ*0.3+altQ*0.2,0,1);
}
return{valid,quality,dD,dLat,inRange,inAlt,align};
}
function tryPhoto(o){
const fr=photoFraming(o);
G.photoFlash=1; SFX.shutter();
if(!fr.valid){
banner(!fr.inAlt?'OUT OF ALTITUDE BAND':!fr.inRange?'OUT OF RANGE':'TARGET NOT IN FRAME',1.4);
return;
}
const pts=Math.round(180+fr.quality*270);
o.state='done'; o.result={pts,quality:Math.round(fr.quality*100)};
bumpStat('photos');
addScore(pts,fr.quality>0.8?'PERFECT SHOT!':fr.quality>0.5?'GREAT PHOTO!':'PHOTO TAKEN','photo');
bumpCombo();
nextObjective();
}
function finishRoute(landed){
if(G.results)return;
const r=G.route;
const timeBonus=landed?clamp(Math.round((r.par-G.elapsed)*5),0,300):0;
const fuelBonus=landed?clamp(Math.round(G.fuel*2),0,200):0;
let ghostBonus=0, ghostBeat=false;
if(landed&&r.type==='race'&&G.ghost){
ghostBeat=G.elapsed<G.ghost.time;
if(ghostBeat){ghostBonus=300;bumpStat('ghostWins');}
}
if(landed)G.score+=timeBonus+fuelBonus+ghostBonus;
if(landed&&G.engineOut)bumpStat('deadstick');
if(G.thermalGain>=305)unlockAch('thermal');
const frac=G.score/G.maxScore;
const stars=landed?(frac>=0.72?3:frac>=0.48?2:1):0;
const grade=!landed?'✕':(G.landGrade==='S'&&frac>=0.7?'S':frac>=0.62?'A':frac>=0.45?'B':frac>=0.3?'C':'D');
if(landed&&stars===3&&G.missed===0)unlockAch('perfect');
G.results={landed,grade,stars,timeBonus,fuelBonus,ghostBonus,ghostBeat,total:G.score,frac,
objectives:G.objectives.map(o=>({kind:o.kind,state:o.state,result:o.result})),
landGrade:G.landGrade,landInfo:G.landInfo,bestCombo:G.bestCombo,
elapsed:Math.round(G.elapsed),fuelLeft:Math.round(G.fuel),crashReason:G.crashed,
formationSecs:Math.round(G.formationSecs),thermalGain:Math.round(G.thermalGain*FT),newAchs:[...G.newAchs]};
if(landed){
const key=routeKey(r);
if(r.daily){
if(G.score>(save.daily[key]||0))save.daily[key]=G.score;
}else{
if(stars>(save.stars[key]||0))save.stars[key]=stars;
if(G.score>(save.best[key]||0))save.best[key]=G.score;
}
if(r.type==='race'){
const prev=save.ghosts[key];
if(!prev||G.elapsed<prev.time){
const ringTimes=[]; let t=0;
for(const o of G.objectives){if(o.kind==='ring'){const s=G.ghostRec.find(s=>s[1]>=o.d);ringTimes.push(s?s[0]:null);}}
save.ghosts[key]={time:Math.round(G.elapsed*10)/10,samples:G.ghostRec.slice(0,900),ringTimes};
}
}
persist();
}
checkCampaignAchievements(); persist();
G.screen='debrief';
showDebrief();
}
function spawnParticle(kind,src){
const f=G.flight;
if(kind==='trail'){G.particles.push({kind,x:f.dist,y:f.lat+(Math.random()<0.5?-14:14),alt:f.alt-6,vx:-6,vy:0,va:-30,life:1.1,max:1.1});}
else if(kind==='dust'){const p=src||f;for(let i=0;i<16;i++)G.particles.push({kind,x:(p.dist||f.dist),y:(p.lat||f.lat)+(Math.random()-0.5)*30,alt:4,vx:(Math.random()-0.5)*14,vy:(Math.random()-0.5)*14,va:20+Math.random()*30,life:0.9,max:0.9});}
else if(kind==='splash'){const p=src||f;for(let i=0;i<20;i++)G.particles.push({kind,x:(p.dist||f.dist),y:(p.lat||f.lat)+(Math.random()-0.5)*24,alt:3,vx:(Math.random()-0.5)*10,vy:(Math.random()-0.5)*10,va:60+Math.random()*80,life:0.8,max:0.8});}
else if(kind==='confetti'){const p=src||f;for(let i=0;i<36;i++)G.particles.push({kind,x:(p.dist||f.dist),y:(p.lat||f.lat)+(Math.random()-0.5)*60,alt:(p.altM?p.altM*FT:(p.alt||f.alt))+20,vx:(Math.random()-0.5)*20,vy:(Math.random()-0.5)*20,va:40+Math.random()*60,life:1.6,max:1.6,c:['#ffd166','#06d6a0','#4cc9f0','#ef476f'][i%4]});}
else if(kind==='ringburst'){for(let i=0;i<18;i++){const a=i/18*Math.PI*2;G.particles.push({kind:'spark',x:src.d,y:src.lat+Math.cos(a)*80,alt:src.alt+Math.sin(a)*160,vx:0,vy:Math.cos(a)*8,va:Math.sin(a)*60,life:0.7,max:0.7});}}
if(G.particles.length>460)G.particles.splice(0,G.particles.length-460);
}
function stepParticles(dt){
for(const p of G.particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.alt+=p.va*dt;if(p.kind==='confetti')p.va-=55*dt;if(p.kind==='dust')p.va-=20*dt;}
G.particles=G.particles.filter(p=>p.life>0);
for(const o of G.objectives)if(o.flash>0)o.flash=Math.max(0,o.flash-dt*1.4);
const f=G.flight;
for(const c of G.clouds){c.d-=dt*2;if(c.d<f.dist-600){c.d=f.dist+3200+Math.random()*1200;c.lat=f.lat+(Math.random()-0.5)*2800;}}
if(G.route&&G.route.weather==='storm'){
G.lightningT-=dt;
if(G.lightningT<=0){G.lightning=1;G.lightningT=2.5+Math.random()*5;SFX.thunder();}
G.lightning=Math.max(0,G.lightning-dt*5);
}
}
function stepSim(inp,dt){
G.t+=dt;
if(G.screen==='play')G.elapsed+=dt;
G.bannerT=Math.max(0,G.bannerT-dt); G.warnT=Math.max(0,G.warnT-dt);
if(G.comboT>0){G.comboT-=dt;if(G.comboT<=0)G.combo=0;}
G.endFade=Math.max(0,G.endFade-dt*1.6);
stepFlightModel(inp,dt);
stepMissionObjectives(dt);
stepParticles(dt);
}

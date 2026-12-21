/* SKYSTRIKE Courier — flight model: game state, per-region terrain heights, route setup and scoring, throttle/stall/bank physics, wind and thermals, graded touchdown and crash handling. */
'use strict';
const G={
screen:'menu', routeIdx:0, regionIdx:0, route:null, weather:null, seed:1,
t:0, elapsed:0, frozen:false, autopilot:false, shot:null, view:'chase',
flight:null, objectives:[], objIdx:0, crates:[], particles:[], clouds:[],
phase:'objectives', score:0, combo:0, comboT:0, bestCombo:0,
fuel:100, cargo:[], passenger:false, banner:'', bannerT:0, warn:'', warnT:0,
results:null, goArounds:0, landed:false, crashed:null, actionCooldown:0,
lightning:0, lightningT:3, shake:0, menuFly:true, endFade:0,
engineOut:false, inThermal:false, thermalGain:0, frontState:null,
lead:null, ghost:null, ghostRec:[], ghostDelta:null, formationSecs:0,
winch:0, photoFlash:0, newAchs:[], missed:0, deckLat:0, liftNow:0,
};
function newFlightState(){return{dist:0,lat:0,alt:900,speed:120,vs:0,bank:0,pitch:2,thr:0.62,heading:90,latVel:0,stall:0,gear:false,onGround:false,roll:0};}
function paint(){return PAINTS[save.upg.paint]||PAINTS[0];}
function cargoAboardKg(){return G.cargo.reduce((a,c)=>a+c.kg,0)+(G.passenger?80:0);}
function cargoTrim(){
const aboard=G.cargo;
const tot=aboard.reduce((a,c)=>a+c.kg,0);
if(!tot)return{pitch:0,bank:0};
const bay=aboard.reduce((a,c)=>a+c.kg*c.bay,0)/tot;
const side=aboard.reduce((a,c)=>a+c.kg*c.side,0)/tot;
const damp=1/(1+save.upg.bay*0.9);
return{pitch:bay*2.6*damp,bank:side*3.4*damp};
}
function coastLat(d){return -700+520*Math.sin(d*0.00033)+300*Math.sin(d*0.0011+2.1);}
function canyonCenter(d){const r=G.route;return 320*Math.sin(d*0.00045+(r?r.canyonPhase:0))+140*Math.sin(d*0.0012+(r?r.canyonPhase*2:0));}
function terrainHeightFt(d,lat){
const r=G.route; if(!r)return 0;
const rwStart=r.rwStart;
const deckLatNow=r.landing==='deck'?G.deckLat:r.runwayLat;
if(d>rwStart-3400){const flat=1-clamp(Math.abs(lat-deckLatNow)/650,0,1);const t=clamp((d-(rwStart-3400))/1500,0,1);if(flat>0&&t>0.55)return 0;}
switch(r.terrain){
case 'canyon':{
const c=canyonCenter(d), halfW=250;
const open=clamp((rwStart-2400-d)/1600,0,1);
const wallH=(950+320*Math.sin(d*0.0013+r.canyonPhase))*open;
const beyond=Math.abs(lat-c)-halfW;
const floor=36+26*Math.max(0,Math.sin(d*0.0018+lat*0.002));
if(beyond<=0)return floor;
return floor+wallH*clamp(beyond/260,0,1);
}
case 'snow':{
return 60+150*Math.max(0,Math.sin(d*0.0011+lat*0.0016))+110*Math.max(0,Math.sin(d*0.0006-lat*0.0011+2.2));
}
case 'isles':{
const h=Math.sin(d*0.0009+r.islandPhase)*Math.sin(lat*0.0013+1.1)+0.6*Math.sin(d*0.0021-lat*0.0007);
if(h<0.28)return 0;
return (h-0.28)*260;
}
case 'desert':{
return 24+55*Math.max(0,Math.sin(d*0.0014+lat*0.0019))+40*Math.max(0,Math.sin(d*0.0005-lat*0.0009+0.8));
}
default:{
const c=coastLat(d);
if(lat<c)return 0;
const inland=clamp((lat-c)/900,0,1);
return inland*(50+120*Math.max(0,Math.sin(d*0.0016+lat*0.002))+90*Math.max(0,Math.sin(d*0.0007-lat*0.0013+1.7)));
}
}
}
function isWater(d,lat){return terrainHeightFt(d,lat)<=1&&(G.route.terrain==='bay'||G.route.terrain==='nightport'||G.route.terrain==='isles');}
function startRouteByObj(route,opts){
opts=opts||{};
G.route=route; G.weather=WEATHER[route.weather];
G.routeIdx=route.daily?-1:route.region*12+route.idx;
G.regionIdx=route.region;
G.seed=opts.seed==null?route.seed:opts.seed;
const rng=mulberry32(G.seed^0x9e37);
G.flight=newFlightState();
if(route.type==='deadstick')G.flight.alt=1950;
G.objectives=route.objectives.map(o=>Object.assign({},o,{state:'pending',flash:0,result:null,
lat:o.lat!=null?o.lat+(o.kind==='ring'?(rng()-0.5)*24:0):o.lat,
alt:o.alt!=null?o.alt+(o.kind==='ring'?(rng()-0.5)*60:0):o.alt}));
G.objIdx=0; G.crates=[]; G.particles=[];
G.phase='objectives';
G.score=0; G.combo=0; G.comboT=0; G.bestCombo=0; G.missed=0;
G.fuel=route.fuel+save.upg.tank*15;
G.cargo=route.manifest.map(m=>Object.assign({},m));
G.passenger=false; G.winch=0; G.photoFlash=0;
G.elapsed=0; G.banner=''; G.bannerT=0; G.warn=''; G.warnT=0;
G.results=null; G.goArounds=0; G.landed=false; G.crashed=null; G.actionCooldown=0;
G.lightning=0; G.lightningT=2+rng()*3; G.shake=0; G.endFade=0;
G.engineOut=false; G.inThermal=false; G.thermalGain=0; G.liftNow=0;
G.formationSecs=0; G.newAchs=[]; G.ghostDelta=null;
G.frontState=route.front?{d:route.front.d,gapLat:route.front.gapLat,gapHalf:route.front.gapHalf,drift:route.front.drift,crossed:false}:null;
G.deckLat=route.runwayLat;
G.ghost=null; G.ghostRec=[];
if(route.type==='race'){
const g=save.ghosts[routeKey(route)];
if(g&&g.samples&&g.samples.length>4)G.ghost={samples:g.samples,time:g.time,ringTimes:g.ringTimes||[]};
}
G.lead=null;
const fo=G.objectives.find(o=>o.kind==='formation');
if(fo)G.lead={dist:fo.d-140,lat:0,alt:1300,speed:117,phase:rng()*6.28,active:false,done:false};
G.clouds=[]; for(let i=0;i<46;i++)G.clouds.push({d:rng()*4000,lat:(rng()-0.5)*2600,alt:1500+rng()*1600,s:0.6+rng()*1.4,a:0.35+rng()*0.4});
G.objPts={}; G.ringsHit=0; G.ringsTotal=G.objectives.filter(o=>o.kind==='ring'||o.kind==='gate').length;
G.landGrade=null; G.landInfo=null; G.landPts=0;
G.maxScore=computeMaxScore();
if(!opts.keepScreen)G.screen='play';
showPanel(null);
}
function computeMaxScore(){
let m=600+500;
for(const o of G.objectives){
if(o.kind==='ring')m+=o.race?120:150;
else if(o.kind==='drop')m+=500;
else if(o.kind==='rescue')m+=350;
else if(o.kind==='pad')m+=250;
else if(o.kind==='photo')m+=450;
else if(o.kind==='gate')m+=180;
else if(o.kind==='formation')m+=420;
else if(o.kind==='front')m+=250;
}
if(G.route.type==='race'&&G.ghost)m+=300;
if(G.route.type==='deadstick')m+=200;
return m;
}
function startRoute(idx,opts){
if(idx<0){startRouteByObj(dailyRoute(),opts);return;}
startRouteByObj(ROUTES[idx],opts);
}
function banner(txt,secs){G.banner=txt;G.bannerT=secs||2.2;}
function warn(txt,secs){G.warn=txt;G.warnT=secs||1.6;}
function addScore(pts,label,kind){
const mult=1+Math.min(G.combo,8)*0.25;
const total=Math.round(pts*mult);
G.score+=total;
if(kind)G.objPts[kind]=(G.objPts[kind]||0)+total;
if(label)banner(label+'  +'+fmtN(total));
return total;
}
function bumpCombo(){G.combo++;G.comboT=6;if(G.combo>G.bestCombo)G.bestCombo=G.combo;}
function breakCombo(){G.combo=0;G.comboT=0;}
function currentObjective(){
if(G.phase==='landing')return{type:'runway',d:G.route.rwStart,lat:G.route.landing==='deck'?G.deckLat:G.route.runwayLat,alt:0,label:G.route.landing==='deck'?'CARRIER DECK':'RUNWAY'};
const o=G.objectives[G.objIdx]; if(!o)return null;
const labels={ring:'CHECKPOINT',drop:'DROP ZONE',rescue:'SURVIVOR',pad:'HOSPITAL PAD',photo:'PHOTO TARGET',gate:'CANYON ARCH',formation:'FORMATION',front:'STORM FRONT'};
return{type:o.kind,d:o.d,lat:o.kind==='gate'?canyonCenter(o.d):o.lat,alt:o.alt||0,label:(labels[o.kind]||'OBJECTIVE')};
}
function nextObjective(){
G.objIdx++;
if(G.objIdx>=G.objectives.length){G.phase='landing';banner(G.route.landing==='deck'?'FINAL — LINE UP ON THE DECK':'FINAL APPROACH — LINE UP ON THE RUNWAY',2.6);}
}
function windAt(){
const r=G.route; if(!r)return 0;
const g=r.gust*(Math.sin(G.t*0.9)*0.6+Math.sin(G.t*2.3+1.7)*0.4);
let w=r.wind+g*3.2;
if(G.frontState&&Math.abs(G.flight.dist-G.frontState.d)<420)w+=Math.sin(G.t*4.1)*4.5;
return w;
}
function stallSpeed(){return 52+cargoAboardKg()*0.085;}
function thermalLift(){
const f=G.flight; let lift=0;
for(const th of G.route.thermals){
const dd=Math.hypot(f.dist-th.d,f.lat-th.lat);
if(dd<th.r)lift=Math.max(lift,th.strength*(1-dd/th.r*0.55));
}
return lift;
}
function stepFlightModel(inp,dt){
const f=G.flight, w=G.weather, r=G.route;
if(r.landing==='deck')G.deckLat=r.runwayLat+Math.sin(G.t*0.22)*26;
if(f.onGround){
f.speed=Math.max(0,f.speed-(r.landing==='deck'?150:38)*dt); f.dist+=f.speed*KTMS*dt;
f.lat+=f.latVel*dt; f.latVel*=Math.max(0,1-2.2*dt);
f.bank=lerp(f.bank,0,dt*4); f.pitch=lerp(f.pitch,0,dt*4);
if(f.speed<8&&!G.results&&!G.crashed)finishRoute(true);
return;
}
if(r.engineOutAt&&!G.engineOut&&f.dist>=r.engineOutAt){
G.engineOut=true; SFX.engineOut(); banner('ENGINE FAILURE — GLIDE! RIDE THE THERMALS',3.2); G.shake=0.8;
}
const kg=cargoAboardKg();
const weight=1+kg*0.0016/(1+save.upg.bay*0.5);
const trim=cargoTrim();
f.thr=clamp(f.thr+inp.thrDelta*0.55*dt,0,1);
if(inp.thrSet!=null)f.thr=clamp(inp.thrSet,0,1);
if(G.fuel<=0||G.engineOut)f.thr=0;
const bankTarget=inp.bank*46+trim.bank;
f.bank=lerp(f.bank,bankTarget,dt*(2.6/weight));
f.heading=(f.heading+f.bank*0.55*dt+360)%360;
let turb=w.turb;
if(G.frontState&&Math.abs(f.dist-G.frontState.d)<420)turb=Math.min(1.15,turb*2.2);
const turbPitch=turb*(Math.sin(G.t*3.1)*14+Math.sin(G.t*5.7+2)*9);
const pitchTarget=inp.pitch*13+turbPitch*0.14+trim.pitch;
f.pitch=lerp(f.pitch,pitchTarget,dt*(2.2/weight));
const eq=58+f.thr*(128+save.upg.engine*9);
f.speed+=(eq-f.speed)*dt*0.35 - f.pitch*dt*1.15;
f.speed=clamp(f.speed,28,215);
const stallKt=stallSpeed()+Math.abs(f.bank)*0.12;
const stalling=f.speed<stallKt;
if(stalling){f.stall+=dt; if(f.stall>0.25&&Math.floor(G.t*2)!==Math.floor((G.t-dt)*2))SFX.warn();}
else f.stall=Math.max(0,f.stall-dt*2);
let vsTarget=f.pitch*150+(f.speed-105)*2.2;
if(stalling)vsTarget=-1500-Math.min(f.stall,2)*500;
const lift=thermalLift();
G.liftNow=lift;
const wasThermal=G.inThermal;
G.inThermal=lift>60;
if(G.inThermal&&f.vs>0)G.thermalGain+=f.vs/60*dt;
if(G.inThermal&&!wasThermal)SFX.vario();
vsTarget+=lift;
f.vs=lerp(f.vs,vsTarget,dt*1.7);
f.alt+=f.vs/60*dt;
const wind=windAt();
f.latVel=lerp(f.latVel,Math.sin(f.bank*Math.PI/180)*f.speed*KTMS*0.7+wind,dt*1.9);
f.lat+=f.latVel*dt;
f.dist+=f.speed*KTMS*dt;
f.lat=clamp(f.lat,-2800,2800);
f.alt=Math.min(f.alt,6500);
if(!G.engineOut){
G.fuel=Math.max(0,G.fuel-(0.12+f.thr*0.42)*dt*(r.fuel/100));
if(G.fuel<18&&G.fuel>0&&Math.floor(G.t*1.5)!==Math.floor((G.t-dt)*1.5))warn('LOW FUEL',1.2);
if(G.fuel<=0&&!G.engineOut){G.engineOut=true;warn('ENGINE OUT — GLIDE TO THE RUNWAY',1.6);}
}
if(stalling)warn('STALL',0.5);
const rwStart=r.rwStart, rwEnd=rwStart+r.rwLen;
const rwLat=r.landing==='deck'?G.deckLat:r.runwayLat;
f.gear=G.phase==='landing'&&f.dist>rwStart-2600;
const terr=terrainHeightFt(f.dist,f.lat);
const onRunway=G.phase==='landing'&&f.dist>=rwStart&&f.dist<=rwEnd&&Math.abs(f.lat-rwLat)<(r.landing==='deck'?46:70);
if(f.alt<=terr+2){
if(onRunway&&f.alt<=3)gradeTouchdown();
else if(G.phase==='landing'&&f.dist>=rwStart-40&&Math.abs(f.lat-rwLat)<70&&f.alt<=3)gradeTouchdown();
else crash(isWater(f.dist,f.lat)?'DITCHED IN THE SEA':(r.terrain==='canyon'&&terr>300?'CANYON WALL IMPACT':'TERRAIN IMPACT'));
}
if(G.phase==='landing'&&f.dist>rwEnd+60&&!f.onGround){
G.goArounds++; SFX.goAround(); banner('GO AROUND — REPOSITIONING FOR ANOTHER APPROACH',2.6);
f.dist=rwStart-2400; f.alt=820; f.speed=112; f.vs=0; f.thr=0.55; f.lat=rwLat+40; f.latVel=0;
G.endFade=1;
}
if(Math.abs(f.bank)>30&&Math.random()<0.5)spawnParticle('trail');
G.shake=lerp(G.shake,stalling?0.5:turb*0.22,dt*3);
if(r.type==='race'&&G.screen==='play'){
if(!G._recT||G.elapsed-G._recT>=0.2){G._recT=G.elapsed;G.ghostRec.push([Math.round(G.elapsed*10)/10,Math.round(f.dist),Math.round(f.lat),Math.round(f.alt),Math.round(f.bank)]);}
}
if(G.lead&&!G.lead.done){
const L=G.lead;
const fo=G.objectives.find(o=>o.kind==='formation');
if(f.dist>fo.d-700)L.active=true;
if(L.active){
L.speed=117+Math.sin(G.t*0.13+L.phase)*6;
L.dist+=L.speed*KTMS*dt;
L.lat=Math.sin(L.dist*0.0009+L.phase)*260;
L.alt=1300+Math.sin(L.dist*0.0013+L.phase*2)*240;
if(L.dist>fo.endD+400)L.done=true;
}
}
}
function gradeTouchdown(){
const f=G.flight, r=G.route, rwStart=r.rwStart;
const rwLat=r.landing==='deck'?G.deckLat:r.runwayLat;
const sink=-f.vs, offset=Math.abs(f.lat-rwLat), past=f.dist-rwStart;
f.onGround=true; f.alt=0; f.vs=0;
spawnParticle('dust'); SFX.squeak();
const maxOff=r.landing==='deck'?44:68, maxSink=r.landing==='deck'?780:980, maxSpd=r.landing==='deck'?118:142;
if(sink>maxSink||offset>maxOff||f.speed>maxSpd){crash(sink>maxSink?'HARD LANDING — GEAR COLLAPSED':offset>maxOff?'RUNWAY EXCURSION':'TOUCHED DOWN TOO FAST');return;}
if(past<-30){crash('UNDERSHOOT — SHORT OF THE RUNWAY');return;}
const zoneAim=r.landing==='deck'?110:r.rwLen*0.24;
let pts=0;
pts+=clamp(300-sink*0.32,0,300);
pts+=clamp(180-offset*3.2,0,180);
pts+=clamp(120-Math.abs(past-zoneAim)*0.22,0,120);
pts+=clamp(60-Math.max(0,f.speed-100)*2.4,0,60);
const grade=pts>=560?'S':pts>=440?'A':pts>=320?'B':pts>=190?'C':'D';
const gradePts={S:600,A:450,B:300,C:150,D:50}[grade];
G.landGrade=grade; G.landInfo={sink:Math.round(sink),offset:Math.round(offset),past:Math.round(past),speed:Math.round(f.speed)};
G.landPts=addScore(gradePts,'TOUCHDOWN — GRADE '+grade,'landing');
if(grade==='S'){bumpStat('sLandings');spawnParticle('confetti');}
if(r.landing==='deck')bumpStat('deckLandings');
if(grade==='S'||grade==='A')bumpCombo(); else breakCombo();
banner('TOUCHDOWN! SINK '+Math.round(sink)+' FPM · GRADE '+grade,3);
if(r.landing==='deck')SFX.arrestor();
}
function crash(reason){
if(G.crashed||G.results)return;
G.crashed=reason; SFX.crash(); G.shake=1.4; spawnParticle('splash');
banner('CRASH — '+reason,3.4);
setTimeout(()=>{if(!G.results)finishRoute(false);},1400);
}

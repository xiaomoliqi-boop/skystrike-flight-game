/* SKYSTRIKE Courier — autopilot pilot used for the menu backdrop, tests and screenshot staging, plus the staged screenshot scenes (?shot=). */
'use strict';
function autopilotPilotInput(){
const f=G.flight, r=G.route;
const inp={pitch:0,bank:0,thrDelta:0,thrSet:0.62};
let tLat=0,tAlt=1250,tSpd=125;
if(G.engineOut&&G.phase==='objectives'){
const aim=r.rwStart+(r.landing==='deck'?110:r.rwLen*0.24);
const needAlt=(aim-f.dist)*0.0524*FT*0.6;
if(f.alt<needAlt+160){G.phase='landing';banner('GLIDING HOME — OBJECTIVES ABANDONED',2.2);}
}
const o=G.objectives[G.objIdx];
if(G.phase==='objectives'&&o){
const nxt=G.objectives[G.objIdx+1];
let eff=o;
if(nxt&&(o.kind==='ring'||o.kind==='gate')){
const curLat=o.kind==='gate'?canyonCenter(o.d):o.lat;
const aligned=Math.abs(f.lat-curLat)<46&&Math.abs(f.alt-o.alt)<95;
if(aligned&&o.d-f.dist<620)eff=nxt;
}
if(eff.kind==='ring'){tLat=eff.lat;tAlt=eff.alt;}
else if(eff.kind==='gate'){tLat=canyonCenter(eff.d);tAlt=eff.alt;}
else if(eff.kind==='rescue'||eff.kind==='pad'){
tLat=eff.lat; tSpd=80;
const base=terrainHeightFt(eff.d,eff.lat)+(eff.kind==='rescue'?130:110);
const dd=Math.hypot(eff.d-f.dist,eff.lat-f.lat);
const terrAhead=Math.max(terrainHeightFt(f.dist+300,f.lat),terrainHeightFt(f.dist+700,(f.lat+eff.lat)/2));
tAlt=dd>520?Math.max(base,terrAhead+170):base;
}
else if(eff.kind==='photo'){tLat=eff.lat;tAlt=(eff.altMin+eff.altMax)/2;tSpd=112;}
else if(eff.kind==='front'){tLat=G.frontState?G.frontState.gapLat:0;tAlt=1250;}
if(o.kind==='drop'){
tAlt=Math.max(640,terrainHeightFt(o.d,o.lat)+320); tSpd=102;
const pred=predictImpact();
tLat=clamp(f.lat+(o.lat-pred.lat),o.lat-380,o.lat+380);
const err=Math.hypot(pred.dist-o.d,pred.lat-o.lat);
if(err<48&&G.cargo.length>0)tryAction();
if(G.crates.some(c=>!c.landed)&&nxt){
if(nxt.kind==='photo'){tAlt=(nxt.altMin+nxt.altMax)/2;tLat=nxt.lat;tSpd=112;}
else if(nxt.kind==='rescue'){tAlt=120;tLat=nxt.lat;tSpd=80;}
else if(nxt.kind==='ring'){tAlt=nxt.alt;tLat=nxt.lat;}
}
}else if(o.kind==='photo'){
if(photoFraming(o).valid)tryAction();
}else if(o.kind==='formation'){
const L=G.lead;
if(L&&L.active){
tLat=L.lat+Math.cos(L.dist*0.0009+L.phase)*30;
tAlt=L.alt+Math.cos(L.dist*0.0013+L.phase*2)*36;
tSpd=clamp(L.speed+(L.dist-f.dist-120)*0.09,84,155);
}
else{tLat=0;tAlt=1300;}
}
}else if(G.phase==='landing'){
const rwLat=r.landing==='deck'?G.deckLat:r.runwayLat;
const deckGA=(G.goArounds||0)>=2;
const aim=r.rwStart+(r.landing==='deck'?(deckGA?40:70):r.rwLen*0.24);
const dAim=aim-f.dist;
tLat=rwLat;
const terrAhead=Math.max(terrainHeightFt(f.dist+300,f.lat),terrainHeightFt(f.dist+750,(f.lat+rwLat)/2),terrainHeightFt(f.dist+1200,rwLat));
if(G.engineOut){
const glideAlt=dAim*0.075*FT;
tAlt=clamp(glideAlt,0,2800);
tSpd=66;
if(f.alt<glideAlt+160){
const th=r.thermals.filter(t=>t.d>f.dist-100&&t.d<aim-600).sort((a,b)=>a.d-b.d)[0];
if(th&&Math.abs(th.lat-f.lat)<560){tLat=th.lat;tAlt=Math.min(glideAlt+520,2800);}
}
if(dAim<0)tAlt=0;
}else{
const prof=r.landing==='deck'?((G.goArounds||0)>=2?0.115:0.088):0.0524;
tAlt=clamp(dAim*prof*FT+Math.abs(f.lat-rwLat)*1.15,0,1500);
if(dAim>650)tAlt=Math.max(tAlt,terrAhead+330);
tSpd=r.landing==='deck'?(dAim<1000?82:98):(f.alt<60?88:100);
if(dAim<0)tAlt=0;
}
}
if(G.engineOut&&G.phase==='objectives'){
tSpd=66;
const th=r.thermals.filter(t=>t.d>f.dist-100).sort((a,b)=>a.d-b.d)[0];
if(th&&f.alt<1700&&Math.abs(th.lat-f.lat)<520&&(!o||o.kind==='ring'))tLat=th.lat;
}
const desLatVel=clamp((tLat-f.lat)*(G.phase==='landing'?0.55:0.3),-34,34);
inp.bank=clamp((desLatVel-f.latVel)*0.06,-1,1);
const curKind=o?o.kind:'';
const urgent=(curKind==='rescue'||curKind==='pad'||curKind==='drop');
let desVs=clamp((tAlt-f.alt)*(urgent?4.5:2.4),urgent?-2300:-1600,1500);
if(G.phase==='landing'){
const glideSink=-f.speed*KTMS*0.0524*FT*60;
desVs=clamp(glideSink+(tAlt-f.alt)*2.6,G.engineOut?-950:-1700,900);
if(f.alt<35)desVs=-170;
if(r.landing==='deck'&&f.alt<42&&f.dist>r.rwStart-30)desVs=-150;
}
const trim=cargoTrim();
let pitchDeg=(desVs-(f.speed-105)*2.2-G.liftNow)/150-trim.pitch;
if(G.engineOut&&f.speed<72)pitchDeg=Math.min(pitchDeg,-2.6);
else if(f.speed<stallSpeed()+9)pitchDeg=Math.min(pitchDeg,-1.5);
inp.pitch=clamp(pitchDeg/13+(desVs-f.vs)*0.0008,-1,1);
inp.bank=clamp(inp.bank-trim.bank/46,-1,1);
const thrFloor=urgent?0.04:0.15;
inp.thrSet=G.engineOut?0:clamp((tSpd-58)/(128+save.upg.engine*9)+(tSpd-f.speed)*0.008,thrFloor,0.95);
return inp;
}
function stepAutopilot(seconds){
const n=Math.floor(seconds*60);
for(let i=0;i<n;i++){
if(G.screen==='debrief'||G.results)break;
stepSim(autopilotPilotInput(),1/60);
}
if(G.crashed&&!G.results)finishRoute(false);
}
function stageShot(name,seed){
G.shot=name; G.autopilot=false;
if(name==='cover'){
const ri=ROUTES.findIndex(r=>r.region===0&&r.type==='delivery'&&r.landing!=='deck');
startRouteByObj(Object.assign({},ROUTES[ri],{weather:'dusk'}),{seed}); G.screen='play';
let guard=0;
while(guard++<60*240){stepSim(autopilotPilotInput(),1/60);if(G.objIdx>=2&&G.score>0)break;if(G.results)break;}
let ring=null,ringIdx=-1,bestGap=1e9;
G.objectives.forEach((o,i)=>{if(o.kind==='ring'){const gap=Math.abs((G.route.rwStart-o.d)-1500);if(gap<bestGap){bestGap=gap;ring=o;ringIdx=i;}}});
G.objectives.forEach((o,i)=>{o.state=i<ringIdx?(o.kind==='ring'?'hit':'done'):'pending';});
G.objIdx=ringIdx; G.phase='objectives'; G.results=null; G.crashed=null;
if(G.cargo.length===0&&G.route.manifest.length){const m=G.route.manifest[0];G.cargo=[{kg:m.kg,bay:m.bay,side:m.side}];}
G.flight.dist=ring.d-480; G.flight.lat=ring.lat+(G.route.runwayLat-ring.lat)*0.45-30; G.flight.alt=ring.alt-130; G.flight.bank=24; G.flight.pitch=-8; G.flight.speed=131; G.flight.vs=160; G.flight.thr=0.72; G.flight.gear=false; G.flight.onGround=false;
G.combo=Math.max(G.combo,3); G.comboT=5;
G.screen='play';showPanel(null);
G.banner=''; G.bannerT=0; G.warnT=0;
}else if(name==='map'||name==='menu'){
G.regionIdx=0;
for(let k=0;k<4;k++){startRouteByObj(ROUTES[k],{seed}); G.screen='play';stepAutopilot(400);if(!G.results||!G.results.landed)break;}
startRouteByObj(ROUTES[0],{seed,keepScreen:true}); G.screen='menu'; G.menuFly=true;
stepAutopilot(7);
G.flight.bank=16; G.flight.pitch=-6; G.banner=''; G.bannerT=0;
document.body.classList.add('shotmap');
buildCampaignMenu(); showPanel('menu');
}else if(name==='rescue'){
const ri=ROUTES.findIndex(r=>r.type==='rescue');
startRouteByObj(ROUTES[ri],{seed}); G.screen='play';
let guard=0;
while(guard++<60*240){
stepSim(autopilotPilotInput(),1/60);
const o=G.objectives[G.objIdx];
if(o&&o.kind==='rescue'&&G.winch>0.3&&(o.d-G.flight.dist)<175)break;
if(G.results)break;
}
G.banner='WINCHING THE SURVIVOR ABOARD'; G.bannerT=99; G.warnT=0;
}else if(name==='winch'){
const ri=ROUTES.findIndex(r=>r.type==='rescue');
startRouteByObj(ROUTES[ri],{seed}); G.screen='play';
let guard=0;
while(guard++<60*240){
stepSim(autopilotPilotInput(),1/60);
const o=G.objectives[G.objIdx];
if(o&&o.kind==='rescue'&&G.winch>=0.4)break;
if(G.results)break;
}
const o=G.objectives[G.objIdx];
if(o&&o.kind==='rescue'){o.lat=coastLat(o.d)-270; G.flight.dist=o.d-124; G.flight.lat=o.lat-44; G.flight.alt=152; G.flight.bank=13; G.flight.pitch=-3; G.flight.speed=84; G.flight.vs=-60;}
G.winch=0.62; G.combo=Math.max(G.combo,2); G.comboT=5; G.screen='play'; showPanel(null);
G.banner='WINCHING THE SURVIVOR ABOARD'; G.bannerT=99; G.warnT=0;
}else if(name==='carrier'){
startRouteByObj(Object.assign({},ROUTES[44],{weather:'night'}),{seed}); G.screen='play';
let guard=0;
while(guard++<60*300){
stepSim(autopilotPilotInput(),1/60);
if(G.phase==='landing')break;
if(G.results||G.flight.onGround)break;
}
G.flight.dist=G.route.rwStart-330; G.flight.lat=G.deckLat+8;
G.flight.alt=150; G.flight.speed=88; G.flight.vs=-420; G.flight.bank=4; G.flight.pitch=3; G.flight.gear=true;
G.screen='play'; showPanel(null);
G.banner=''; G.bannerT=0; G.warnT=0;
}else if(name==='canyon'){
const ri=ROUTES.findIndex(r=>r.region===1&&r.idx===3);
startRouteByObj(ROUTES[ri],{seed}); G.screen='play';
let guard=0;
while(guard++<60*180){
stepSim(autopilotPilotInput(),1/60);
const o=G.objectives[G.objIdx];
if(o&&o.kind==='gate'&&o.d-G.flight.dist<560)break;
if(G.results)break;
}
G.flight.bank=16; G.banner=''; G.bannerT=0; G.warnT=0;
}else if(name==='photo'){
const ri=ROUTES.findIndex(r=>r.type==='photo');
startRouteByObj(ROUTES[ri],{seed}); G.screen='play';
let guard=0;
while(guard++<60*240){
stepSim(autopilotPilotInput(),1/60);
const o=G.objectives[G.objIdx];
if(o&&o.kind==='photo'&&photoFraming(o).valid)break;
if(G.results)break;
}
G.banner=''; G.bannerT=0; G.warnT=0;
}else if(name==='cockpit'){
const ri=ROUTES.findIndex(r=>r.region===0&&r.landing!=='deck');
startRouteByObj(Object.assign({},ROUTES[ri],{weather:'dusk'}),{seed}); G.screen='play';
let guard=0;
while(guard++<60*300){
stepSim(autopilotPilotInput(),1/60);
if(G.phase==='landing')break;
if(G.results||G.flight.onGround)break;
}
G.flight.dist=G.route.rwStart-435; G.flight.lat=G.route.runwayLat+12;
G.flight.alt=180; G.flight.speed=95; G.flight.vs=-350; G.flight.bank=3; G.flight.pitch=2; G.flight.gear=true;
G.view='cockpit';
G.screen='play'; showPanel(null);
G.banner=''; G.bannerT=0; G.warnT=0;
}else if(name==='debrief'||name==='end'||name==='landing'){
startRouteByObj(ROUTES[0],{seed}); G.screen='play';
stepAutopilot(400);
if(!G.results){
G.ringsHit=G.ringsTotal; G.landGrade='S'; G.landPts=600;
G.landInfo={sink:110,offset:6,past:430,speed:92}; G.score=2380; G.bestCombo=6; G.fuel=38; G.elapsed=158;
G.objectives.forEach(o=>{o.state='done';if(o.kind==='drop')o.result={dist:14,pts:500};});
G.flight.onGround=true; G.flight.speed=0; G.flight.alt=0;
G.flight.dist=G.route.rwStart+420; G.flight.lat=G.route.runwayLat;
finishRoute(true);
}
}
const te=document.getElementById('toast');if(te)te.classList.remove('show');
G.frozen=true;
render();
window.__shotReady=true;
}

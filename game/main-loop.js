/* SKYSTRIKE Courier — main loop: fixed-step simulation driver, page init and the window.SKY test hooks. */
'use strict';
let lastT=performance.now(), acc=0;
function frame(now){
requestAnimationFrame(frame);
let dt=(now-lastT)/1000; lastT=now;
dt=Math.min(dt,0.1);
if(!G.frozen){
acc+=dt;
const step=1/60;
let n=0;
while(acc>=step&&n<5){
if(G.screen==='play')stepSim(G.autopilot?autopilotPilotInput():readInput(),step);
else if(G.screen==='menu'||G.screen==='brief'||G.screen==='hangar'||G.screen==='ach')stepSim(autopilotPilotInput(),step);
else if(G.screen==='debrief'){G.t+=step;stepParticles(step);if(G.flight&&G.flight.onGround)stepFlightModel(readInput(),step);}
acc-=step; n++;
}
if(n===5)acc=0;
}
render();
updateAudio();
}
function init(){
const q=new URLSearchParams(location.search);
const seed=q.get('seed')?parseInt(q.get('seed'),10):1;
const shot=q.get('shot');
if(shot){stageShot(shot,seed);requestAnimationFrame(frame);return;}
if(q.has('end')){stageShot('debrief',seed);requestAnimationFrame(frame);return;}
G.regionIdx=0;
startRouteByObj(ROUTES[0],{seed,keepScreen:true});
G.screen='menu'; G.menuFly=true;
buildCampaignMenu(); showPanel('menu');
requestAnimationFrame(frame);
}
window.SKY={
G, ROUTES, startRoute:(i)=>{startRoute(i);},
startRouteObj:(r)=>{startRouteByObj(r);},
setAutopilot:v=>{G.autopilot=!!v;},
stepAutopilot:(s)=>{G.screen='play';stepAutopilot(s);return G.results;},
results:()=>G.results,
state:()=>({screen:G.screen,phase:G.phase,score:G.score,objIdx:G.objIdx,dist:G.flight?Math.round(G.flight.dist):0,alt:G.flight?Math.round(G.flight.alt):0,fuel:Math.round(G.fuel),crashed:G.crashed}),
};
init();

/* SKYSTRIKE Courier — campaign data: weather table, 6 regions, seeded generation of all 72 routes (objectives, thermals, storm fronts, cargo manifests), achievements, hangar refits and save persistence. */
'use strict';
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,t)=>a+(b-a)*t;
const FT=3.28084, KTMS=0.514444;
function mulberry32(seed){let a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hashStr(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
const fmtN=n=>Math.round(n).toLocaleString('en-US');
const fmtTime=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const WEATHER={
clear:   {label:'Clear',    sky:['#3a7bd5','#7ec8f7','#dff4ff'], sun:1,   fog:0.04, rain:0,    turb:0.05, dark:0,    cloud:0.25, stars:0, snow:0},
overcast:{label:'Overcast', sky:['#5a6b7d','#8fa3b5','#cfd9e2'], sun:0.25,fog:0.16, rain:0,    turb:0.12, dark:0.15, cloud:0.9,  stars:0, snow:0},
rain:    {label:'Rain',     sky:['#44586e','#6e879e','#aebfcf'], sun:0.1, fog:0.3,  rain:0.75, turb:0.3,  dark:0.3,  cloud:1,    stars:0, snow:0},
fog:     {label:'Fog',      sky:['#6d7d8c','#9db0c0','#ccd8e2'], sun:0.2, fog:0.62, rain:0,    turb:0.08, dark:0.2,  cloud:0.8,  stars:0, snow:0},
dusk:    {label:'Dusk',     sky:['#2c3e70','#b05c7a','#ffb36b'], sun:0.7, fog:0.1,  rain:0,    turb:0.22, dark:0.35, cloud:0.5,  stars:0.3, snow:0},
night:   {label:'Night',    sky:['#050a1e','#0d1b3e','#1d3260'], sun:0,   fog:0.12, rain:0,    turb:0.15, dark:0.85, cloud:0.35, stars:1, snow:0},
storm:   {label:'Storm',    sky:['#232f42','#46586e','#7d92a8'], sun:0.05,fog:0.38, rain:1,    turb:0.65, dark:0.5,  cloud:1,    stars:0, snow:0},
snow:    {label:'Snow',     sky:['#5d6f85','#93a9bf','#d7e5f2'], sun:0.15,fog:0.34, rain:0,    turb:0.28, dark:0.25, cloud:0.95, stars:0, snow:1},
};
const REGIONS=[
{id:'bay',   name:'Harbor Bay',      tag:'Coastal mail country — gentle seas, first lessons', terrain:'bay',
weathers:['clear','clear','overcast','rain','dusk','overcast'],
namesA:['Harbor','Gullwing','Bay','Tide','Anchor','Lantern'], namesB:['Run','Post','Loop','Circuit','Crossing','Shuttle']},
{id:'canyon',name:'Vermilion Canyon',tag:'Red walls, golden arches, dust devils on the thermals', terrain:'canyon',
weathers:['clear','dusk','clear','overcast','dusk','clear'],
namesA:['Vermilion','Copper','Echo','Sundown','Mesa','Coyote'], namesB:['Run','Thread','Passage','Gauntlet','Serpent','Cut']},
{id:'snow',  name:'Snowfield',       tag:'White-outs, frozen lakes and ridge lift', terrain:'snow',
weathers:['snow','overcast','fog','snow','clear','snow'],
namesA:['Whiteout','Frost','Aurora','Glacier','Pine','Drift'], namesB:['Run','Line','Crossing','Watch','Trail','Haul']},
{id:'isles', name:'Archipelago',     tag:'Island hops, sea rescues and carrier decks', terrain:'isles',
weathers:['clear','overcast','rain','clear','dusk','storm'],
namesA:['Coral','Atoll','Trade','Monsoon','Pearl','Lagoon'], namesB:['Hop','Run','Ferry','Circuit','Reach','Passage']},
{id:'desert',name:'Dust Desert',     tag:'Heat thermals, photo ruins and long empty miles', terrain:'desert',
weathers:['clear','clear','dusk','overcast','clear','dusk'],
namesA:['Dust','Mirage','Sirocco','Oasis','Ember','Nomad'], namesB:['Run','Survey','Crossing','Line','Drift','Caravan']},
{id:'night', name:'Night Port',      tag:'City lights, weather fronts and the last flights home', terrain:'nightport',
weathers:['night','night','dusk','rain','night','storm'],
namesA:['Midnight','Neon','Harbor','Velvet','Star','Lantern'], namesB:['Run','Freight','Watch','Line','Circuit','Express']},
];
const TYPE_SLOTS={
bay:   ['delivery','delivery','photo','rescue','delivery','race','mixed','photo','rescue','formation','deadstick','mixed'],
canyon:['canyon','canyon','delivery','canyon','photo','canyon','race','canyon','deadstick','canyon','mixed','canyon'],
snow:  ['delivery','photo','deadstick','delivery','rescue','race','photo','deadstick','mixed','formation','rescue','mixed'],
isles: ['delivery','rescue','delivery','photo','rescue','race','mixed','rescue','deck','photo','deadstick','mixed'],
desert:['photo','delivery','photo','deadstick','delivery','race','photo','mixed','deadstick','formation','photo','mixed'],
night: ['delivery','race','photo','front','delivery','rescue','front','race','mixed','front','deadstick','mixed'],
};
const TYPE_INFO={
delivery:{label:'DELIVERY', color:'#ffb703', blurb:'Checkpoint rings, cargo drops, graded landing'},
rescue:  {label:'RESCUE',   color:'#ff5964', blurb:'Winch survivors up, set them down at the pad'},
photo:   {label:'PHOTO',    color:'#4cc9f0', blurb:'Photograph landmarks inside the frame window'},
canyon:  {label:'CANYON',   color:'#f4845f', blurb:'Golden arches inside the walls, under the ceiling'},
race:    {label:'GHOST RACE',color:'#b388ff',blurb:'Ring course against your own best ghost'},
deadstick:{label:'DEAD STICK',color:'#ffd166',blurb:'Engine dies — glide home on thermals'},
formation:{label:'FORMATION',color:'#06d6a0',blurb:'Hold station on the lead plane'},
front:   {label:'STORM FRONT',color:'#90a4ae',blurb:'Cross the moving weather wall — find the gap'},
deck:    {label:'DECK',     color:'#64b5f6', blurb:'Carrier-deck landing on a short moving deck'},
mixed:   {label:'MIXED OPS',color:'#e0aaff', blurb:'A bit of everything, back to back'},
};
const LANDMARKS=['lighthouse','ship','tower','ruin','bridge','windmill'];
function generateSeededRoute(regionIdx, idx){
const reg=REGIONS[regionIdx];
const seed=7000+regionIdx*131+idx*17+11;
const rng=mulberry32(seed);
const tier=Math.floor(idx/2);
const type=TYPE_SLOTS[reg.id][idx];
const weather=reg.weathers[Math.floor(rng()*reg.weathers.length)];
const length=type==='deadstick'?9600+Math.floor(rng()*1200):9000+Math.floor(rng()*3500)+tier*500;
const runwayLat=Math.round((rng()-0.5)*440);
const wind=Math.round(((rng()-0.5)*2*(2+tier*1.3))*10)/10;
const gust=clamp(0.12+tier*0.14+rng()*0.15,0,1);
const name=reg.namesA[Math.floor(rng()*reg.namesA.length)]+' '+reg.namesB[Math.floor(rng()*reg.namesB.length)];
const route={region:regionIdx, idx, seed, name, type, weather, wind, gust,
length, runwayLat, tier, terrain:reg.terrain,
par:Math.round(length/52+40+tier*6), fuel:100, objectives:[], thermals:[],
landing:'normal', engineOutAt:0, front:null, canyonPhase:rng()*6.28, islandPhase:rng()*6.28,
brief:''};
if(type==='deck'||(reg.id==='isles'&&idx>=8&&rng()<0.5))route.landing='deck';
else if(tier>=3&&rng()<0.35)route.landing='short';
route.rwLen=route.landing==='deck'?420:route.landing==='short'?950:1800;
const rwStart=length-route.rwLen;
route.rwStart=rwStart;
const usable=rwStart-1400;
const objs=[];
let cursor=1200, prevLat=0;
const gap=()=>1000+rng()*450;
const swingLat=(max)=>{prevLat=Math.round(clamp(prevLat+(rng()-0.5)*max,-330,330));return prevLat;};
const addRing=(altBase)=>{objs.push({kind:'ring',d:Math.round(cursor),lat:swingLat(440),alt:Math.round((altBase||1250)+(rng()-0.5)*380)});cursor+=gap();};
const addRings=n=>{for(let i=0;i<n;i++)addRing();};
const addDrop=()=>{objs.push({kind:'drop',d:Math.round(cursor+400),lat:swingLat(380),r:Math.round(130-tier*6)});cursor+=gap()+400;};
const addRescue=()=>{cursor+=900;objs.push({kind:'rescue',d:Math.round(cursor+300),lat:swingLat(420)});cursor+=gap()+500;
objs.push({kind:'pad',d:Math.round(cursor+300),lat:swingLat(340)});cursor+=gap()+400;};
const addPhoto=()=>{cursor+=550;const base=900+tier*80;objs.push({kind:'photo',d:Math.round(cursor+500),lat:swingLat(420),altMin:base,altMax:base+620,landmark:LANDMARKS[Math.floor(rng()*LANDMARKS.length)]});cursor+=gap()+500;};
const addGate=()=>{objs.push({kind:'gate',d:Math.round(cursor),alt:Math.round(520+rng()*420),ceil:Math.round(1150+rng()*250)});cursor+=gap();};
const addThermal=(d,lat)=>{route.thermals.push({d:Math.round(d),lat:Math.round(lat),r:190+Math.round(rng()*90),strength:520+Math.round(rng()*520)});};
const nRings=3+Math.floor(rng()*3)+Math.min(tier,2);
switch(type){
case 'delivery': addRings(nRings); addDrop(); if(tier>=2)addDrop(); if(tier>=4)addDrop(); break;
case 'rescue': addRings(2); addRescue(); if(tier>=3){addRings(1);addRescue();} break;
case 'photo': addRings(2); addPhoto(); if(tier>=2)addPhoto(); if(tier>=4)addPhoto(); break;
case 'canyon': {const n=4+Math.min(tier+1,4); for(let i=0;i<n;i++)addGate(); if(tier>=3)addDrop(); break;}
case 'race': {const n=6+Math.min(tier+1,4); for(let i=0;i<n;i++){objs.push({kind:'ring',d:Math.round(cursor),lat:swingLat(400),alt:Math.round(1200+(rng()-0.5)*520),race:true});cursor+=920+rng()*320;} break;}
case 'deadstick': cursor=1800; addRing(2150); addRing(2250); route.engineOutAt=Math.round(cursor); {let td=cursor+700; while(td<rwStart-1200){route.thermals.push({d:Math.round(td),lat:Math.round((rng()-0.5)*320),r:230,strength:760+Math.round(rng()*340)}); td+=1150+rng()*450;}} break;
case 'formation': objs.push({kind:'formation',d:Math.round(cursor),endD:Math.round(Math.min(cursor+5200+tier*400,usable))}); cursor=objs[objs.length-1].endD+600; addDrop(); break;
case 'front': addRings(3); route.front={d:Math.round(cursor+400),gapLat:Math.round((rng()-0.5)*700),gapHalf:210-tier*12,drift:(rng()<0.5?-1:1)*(6+tier*2)}; objs.push({kind:'front',d:route.front.d}); cursor+=2300; addDrop(); break;
case 'deck': addRings(3); addDrop(); break;
case 'mixed': addRings(2); addDrop(); addPhoto(); if(tier>=2)addRescue(); if(tier>=4)addDrop(); break;
}
if(reg.id==='desert'||reg.id==='canyon'||type==='deadstick'){
if(type!=='deadstick'){const n=2+Math.floor(rng()*3);for(let i=0;i<n;i++)addThermal(1600+rng()*(usable-2200),(rng()-0.5)*600);}
}
route.objectives=objs.filter(o=>o.d<usable).sort((a,b)=>a.d-b.d);
for(let i=0;i<route.objectives.length;i++){
const o=route.objectives[i];
if(o.kind==='rescue'&&(!route.objectives[i+1]||route.objectives[i+1].kind!=='pad')){
const padD=Math.min(o.d+1900,usable-250);
if(padD>o.d+700)route.objectives.splice(i+1,0,{kind:'pad',d:Math.round(padD),lat:o.lat});
else route.objectives.splice(i,1);
}
}
if(route.objectives.length===0)route.objectives=[{kind:'ring',d:1800,lat:0,alt:1200},{kind:'drop',d:3400,lat:60,r:120}];
const nDrops=route.objectives.filter(o=>o.kind==='drop').length;
route.manifest=[];
for(let i=0;i<nDrops;i++){
route.manifest.push({kg:30+Math.round(rng()*50)+tier*8, bay:[-1,0,1][Math.floor(rng()*3)], side:[-1,0,1][Math.floor(rng()*3)]});
}
route.fuel=type==='deadstick'?26:Math.round(100-tier*2);
route.par=Math.round(route.length/54+45+route.objectives.length*4);
route.brief=routeBriefingText(route,reg);
return route;
}
function routeBriefingText(r,reg){
const t=TYPE_INFO[r.type];
const counts={}; r.objectives.forEach(o=>counts[o.kind]=(counts[o.kind]||0)+1);
const parts=[];
if(counts.ring)parts.push(counts.ring+' checkpoint ring'+(counts.ring>1?'s':''));
if(counts.drop)parts.push(counts.drop+' cargo drop'+(counts.drop>1?'s':''));
if(counts.rescue)parts.push(counts.rescue+' sea rescue'+(counts.rescue>1?'s':''));
if(counts.photo)parts.push(counts.photo+' photo target'+(counts.photo>1?'s':''));
if(counts.gate)parts.push(counts.gate+' canyon arch'+(counts.gate>1?'es':''));
if(counts.formation)parts.push('a formation leg behind the lead plane');
if(counts.front)parts.push('a moving storm front to cross');
let s=t.blurb+'. '+reg.name+' route '+(r.idx+1)+' of 12: '+parts.join(', ')+', then land';
s+=r.landing==='deck'?' on the carrier deck — short, swaying, arrestor wires ready.':r.landing==='short'?' on a short strip — float long and you will run out of runway.':' on the runway, graded on sink, centerline and gradeTouchdown zone.';
if(r.type==='deadstick')s+=' Your engine will quit mid-route: trade altitude for speed and ride the thermals home.';
if(r.thermals.length)s+=' Thermals are marked by spiralling dust and circling birds — fly through them to climb for free.';
if(r.manifest.length>1)s+=' Mind the cargo trim: each crate shifts your center of gravity until it is dropped.';
return s;
}
const ROUTES=[];
for(let r=0;r<6;r++)for(let i=0;i<12;i++)ROUTES.push(generateSeededRoute(r,i));
function routeKey(r){return r.daily?('daily-'+r.dailyDate):('r'+r.region+'-'+r.idx);}
function dailyRoute(){
const now=new Date();
const ds=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
const h=hashStr('skystrike-daily-'+ds);
const region=h%6, idx=4+(h>>3)%6;
const r=generateSeededRoute(region,idx);
r.daily=true; r.dailyDate=ds; r.name='Daily — '+r.name;
return r;
}
const ACHIEVEMENTS=[
{id:'first',   name:'First Delivery',   desc:'Complete any route'},
{id:'bull5',   name:'Sharpshooter',     desc:'Score 5 bullseye drops'},
{id:'sland',   name:'Greaser',          desc:'Land with an S grade'},
{id:'sland5',  name:'Silk Hands',       desc:'Land 5 S grades'},
{id:'rescue1', name:'Rescue Hero',      desc:'Complete a sea rescue'},
{id:'rescue5', name:'Lifeguard',        desc:'Complete 5 rescues'},
{id:'photo1',  name:'Shutterbug',       desc:'Take a photo in frame'},
{id:'photo10', name:'Photo Pro',        desc:'Take 10 photos in frame'},
{id:'canyon',  name:'Canyon Runner',    desc:'Clear 12 canyon arches'},
{id:'ghost',   name:'Ghost Buster',     desc:'Beat your own ghost'},
{id:'dead',    name:'Dead Stick Survivor',desc:'Glide home with a dead engine'},
{id:'form',    name:'Wingman',          desc:'Hold formation for 30 seconds total'},
{id:'front',   name:'Front Runner',     desc:'Cross a storm front through the gap'},
{id:'deck',    name:'Deck Master',      desc:'Land on a carrier deck'},
{id:'rings100',name:'Century Club',     desc:'Fly through 100 rings'},
{id:'routes25',name:'Route Regular',    desc:'Complete 25 routes'},
{id:'routes72',name:'Grand Courier',    desc:'Complete all 72 routes'},
{id:'stars100',name:'Star Collector',   desc:'Earn 100 stars'},
{id:'perfect', name:'Flawless',         desc:'3 stars with no missed objective'},
{id:'thermal', name:'Thermal Surfer',   desc:'Gain 1,000 ft in thermals on one route'},
];
const UPGRADES=[
{id:'engine', name:'Engine Tuning', max:2, costs:[10,25], desc:'+8 kt cruise per level — reach the far villages sooner'},
{id:'tank',   name:'Long-Range Tank',max:2, costs:[8,20],  desc:'+15 fuel per level — margin for go-arounds'},
{id:'bay',    name:'Trimmed Cargo Bay',max:2, costs:[8,20], desc:'Halves cargo trim and handling penalties per level'},
];
const PAINTS=[
{id:0,name:'Courier Red', cost:0,  main:'#ef5964', dark:'#a52a3a', accent:'#ffd166'},
{id:1,name:'Ocean Teal',  cost:15, main:'#12b5a5', dark:'#0a6e63', accent:'#e0fbfc'},
{id:2,name:'Sunset Gold', cost:30, main:'#f4a259', dark:'#bc6c25', accent:'#5b8e7d'},
{id:3,name:'Night Ops',   cost:50, main:'#5b6abf', dark:'#2e3565', accent:'#ffd166'},
];
const SAVE_KEY='skystrike-courier-v2';
let save={stars:{},best:{},ach:{},stats:{},upg:{engine:0,tank:0,bay:0,paint:0,paints:[0]},ghosts:{},daily:{}};
try{const s=JSON.parse(localStorage.getItem(SAVE_KEY));if(s&&s.stars)save=Object.assign(save,s);}catch(e){}
function persist(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(save));}catch(e){}}
function totalStars(){return Object.values(save.stars).reduce((a,b)=>a+b,0);}
function routesDone(){return Object.keys(save.stars).filter(k=>save.stars[k]>0).length;}
function regionStars(r){let n=0;for(let i=0;i<12;i++)n+=save.stars['r'+r+'-'+i]||0;return n;}
function regionUnlocked(r){return r===0||regionStars(r-1)>=10;}
function routeUnlocked(r,i){return regionUnlocked(r)&&(i===0||(save.stars['r'+r+'-'+(i-1)]||0)>0);}
function stat(k){return save.stats[k]||0;}
function bumpStat(k,n){save.stats[k]=stat(k)+(n||1);}
const ACH_BY_ID={}; ACHIEVEMENTS.forEach(a=>ACH_BY_ID[a.id]=a);
let toastTimer=null;
function unlockAch(id){
if(save.ach[id])return;
save.ach[id]=true; persist();
const a=ACH_BY_ID[id];
const el=document.getElementById('toast');
el.innerHTML='🏆 ACHIEVEMENT — <b>'+a.name+'</b><br>'+a.desc;
el.classList.add('show');
clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),3400);
if(typeof SFX!=='undefined')SFX.achieve();
if(G&&G.newAchs)G.newAchs.push(a.name);
}
function checkCampaignAchievements(){
if(routesDone()>=1)unlockAch('first');
if(stat('bullseyes')>=5)unlockAch('bull5');
if(stat('sLandings')>=1)unlockAch('sland');
if(stat('sLandings')>=5)unlockAch('sland5');
if(stat('rescues')>=1)unlockAch('rescue1');
if(stat('rescues')>=5)unlockAch('rescue5');
if(stat('photos')>=1)unlockAch('photo1');
if(stat('photos')>=10)unlockAch('photo10');
if(stat('gates')>=12)unlockAch('canyon');
if(stat('ghostWins')>=1)unlockAch('ghost');
if(stat('deadstick')>=1)unlockAch('dead');
if(stat('formationSecs')>=30)unlockAch('form');
if(stat('frontGaps')>=1)unlockAch('front');
if(stat('deckLandings')>=1)unlockAch('deck');
if(stat('rings')>=100)unlockAch('rings100');
if(routesDone()>=25)unlockAch('routes25');
if(routesDone()>=72)unlockAch('routes72');
if(totalStars()>=100)unlockAch('stars100');
}

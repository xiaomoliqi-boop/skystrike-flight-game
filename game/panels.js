/* SKYSTRIKE Courier — screens and flow: campaign menu with region tabs and route cards, hangar, achievements, mission brief, pause and graded-landing debrief. */
'use strict';
const $=id=>document.getElementById(id);
function showPanel(id){
for(const p of['menu','briefPanel','pauseOverlay','debrief','hangarPanel','achPanel'])$(p).classList.toggle('hidden',p!==id);
}
function starStr(n){let s='';for(let i=0;i<3;i++)s+='<span class="'+(i<n?'':'off')+'">★</span>';return s;}
function nextRouteIdx(){for(let i=0;i<72;i++){const r=ROUTES[i];if(routeUnlocked(r.region,r.idx)&&!(save.stars[routeKey(r)]>0))return i;}return 0;}
function buildCampaignMenu(){
const tabs=$('regionTabs'); tabs.innerHTML='';
REGIONS.forEach((reg,r)=>{
const un=regionUnlocked(r);
const b=document.createElement('button');
b.className='tab'+(r===G.regionIdx?' on':'')+(un?'':' locked');
b.innerHTML=(un?'':'🔒 ')+reg.name+' <span class="ts">'+regionStars(r)+'/36★</span>';
if(un)b.addEventListener('click',()=>{initAudio();SFX.click();G.regionIdx=r;buildCampaignMenu();});
tabs.appendChild(b);
});
const reg=REGIONS[G.regionIdx];
$('regionLine').textContent=reg.tag+(regionUnlocked(G.regionIdx)?'':' — earn 10 stars in '+REGIONS[G.regionIdx-1].name+' to unlock');
const grid=$('routeGrid'); grid.innerHTML='';
for(let i=0;i<12;i++){
const r=ROUTES[G.regionIdx*12+i];
const key=routeKey(r);
const locked=!routeUnlocked(r.region,i);
const stars=save.stars[key]||0;
const div=document.createElement('div');
div.className='route'+(locked?' locked':'');
const ti=TYPE_INFO[r.type];
div.innerHTML='<div class="rn">'+(locked?'🔒 ':'')+(i+1)+'. '+r.name+'</div>'+
'<span class="chip" style="background:'+ti.color+'">'+ti.label+'</span>'+
(r.landing==='deck'?'<span class="chip" style="background:#64b5f6">DECK</span>':r.landing==='short'?'<span class="chip" style="background:#a5d6a7">SHORT STRIP</span>':'')+
'<div class="rd">'+WEATHER[r.weather].label+' · '+(r.length/1000).toFixed(1)+' km · par '+fmtTime(r.par)+'</div>'+
'<div class="stars">'+starStr(stars)+'</div>'+
(save.best[key]?'<div class="rd">Best '+fmtN(save.best[key])+'</div>':'');
if(!locked)div.addEventListener('click',()=>{initAudio();SFX.click();openBrief(r);});
grid.appendChild(div);
}
$('campaignLine').textContent='Campaign: '+totalStars()+' / 216 stars · '+routesDone()+' / 72 routes · '+Object.keys(save.ach).length+' / 20 achievements'+(routesDone()===72?' · ★ GRAND COURIER ★':'');
const dr=dailyRoute();
$('dailyBtn').textContent='DAILY CHALLENGE — '+dr.name.replace('Daily — ','')+' ('+REGIONS[dr.region].name+')'+(save.daily[routeKey(dr)]?' · best '+fmtN(save.daily[routeKey(dr)]):'');
}
function buildHangar(){
$('hangarLine').textContent='You have '+totalStars()+' stars to spend. Upgrades apply to every route.';
const grid=$('shopGrid'); grid.innerHTML='';
for(const up of UPGRADES){
const lvl=save.upg[up.id];
const div=document.createElement('div'); div.className='item';
let btn='';
if(lvl<up.max){const cost=up.costs[lvl];btn='<button class="btn small" data-up="'+up.id+'" '+(totalStars()>=cost?'':'disabled')+'>UPGRADE — '+cost+'★</button>';}
else btn='<span class="rd">MAX LEVEL</span>';
div.innerHTML='<div class="in">'+up.name+' '+'●'.repeat(lvl)+'○'.repeat(up.max-lvl)+'</div><div class="id">'+up.desc+'</div>'+btn;
grid.appendChild(div);
}
for(const p of PAINTS){
const owned=save.upg.paints.includes(p.id);
const active=save.upg.paint===p.id;
const div=document.createElement('div'); div.className='item';
div.innerHTML='<div class="in"><span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:'+p.main+';vertical-align:-2px"></span> '+p.name+'</div>'+
'<div class="id">'+(active?'Currently flying this livery':owned?'Owned — tap to apply':'Paint scheme · '+p.cost+'★')+'</div>'+
(active?'<span class="rd">ACTIVE</span>':'<button class="btn small" data-paint="'+p.id+'" '+(owned||totalStars()>=p.cost?'':'disabled')+'>'+(owned?'APPLY':'BUY — '+p.cost+'★')+'</button>');
grid.appendChild(div);
}
grid.querySelectorAll('[data-up]').forEach(b=>b.addEventListener('click',()=>{
const up=UPGRADES.find(u=>u.id===b.dataset.up);
const lvl=save.upg[up.id];
if(lvl<up.max&&totalStars()>=up.costs[lvl]){save.upg[up.id]++;persist();SFX.achieve();buildHangar();}
}));
grid.querySelectorAll('[data-paint]').forEach(b=>b.addEventListener('click',()=>{
const p=PAINTS[Number(b.dataset.paint)];
if(save.upg.paints.includes(p.id)){save.upg.paint=p.id;persist();SFX.click();buildHangar();}
else if(totalStars()>=p.cost){save.upg.paints.push(p.id);save.upg.paint=p.id;persist();SFX.achieve();buildHangar();}
}));
}
function buildAch(){
$('achLine').textContent=Object.keys(save.ach).length+' of 20 unlocked';
const grid=$('achGrid'); grid.innerHTML='';
for(const a of ACHIEVEMENTS){
const got=!!save.ach[a.id];
const div=document.createElement('div'); div.className='ach'+(got?' got':'');
div.innerHTML='<div class="an">'+(got?'🏆 ':'🔒 ')+a.name+'</div><div class="ad">'+a.desc+'</div>';
grid.appendChild(div);
}
}
function openBrief(route){
G.route=route; G.routeIdx=route.daily?-1:route.region*12+route.idx; G.regionIdx=route.region;
const r=route, reg=REGIONS[r.region];
$('briefTitle').textContent=(r.daily?'':'ROUTE '+(r.idx+1)+' — ')+r.name.toUpperCase();
$('briefSub').textContent=reg.name+' · '+TYPE_INFO[r.type].label;
const windTxt=Math.abs(Math.round(r.wind*1.94))+' kt '+(r.wind>0.4?'from the left (pushes right)':r.wind<-0.4?'from the right (pushes left)':'calm');
const counts={}; r.objectives.forEach(o=>counts[o.kind]=(counts[o.kind]||0)+1);
const objLines=[];
if(counts.ring)objLines.push(counts.ring+' checkpoint rings');
if(counts.gate)objLines.push(counts.gate+' canyon arches (stay under the dashed ceiling)');
if(counts.drop)objLines.push(counts.drop+' cargo drops');
if(counts.rescue)objLines.push(counts.rescue+' rescues (low & slow to winch, then the H pad)');
if(counts.photo)objLines.push(counts.photo+' photo targets (SPACE inside the frame window)');
if(counts.formation)objLines.push('formation leg behind the teal lead plane');
if(counts.front)objLines.push('one moving storm front — thread the lit gap');
const manifest=r.manifest.length?r.manifest.map((m,i)=>'Crate '+(i+1)+': '+m.kg+' kg, '+(m.bay<0?'FORWARD':m.bay>0?'AFT':'MID')+(m.side<0?'-LEFT':m.side>0?'-RIGHT':'')).join('<br>'):'No cargo this route';
const ghost=save.ghosts[routeKey(r)];
$('briefBody').innerHTML='<b>MISSION BRIEF</b> — '+r.brief+
'<table>'+
'<tr><td>Objectives</td><td>'+objLines.join(' · ')+'</td></tr>'+
'<tr><td>Weather</td><td>'+WEATHER[r.weather].label+' · wind '+windTxt+'</td></tr>'+
'<tr><td>Cargo manifest</td><td>'+manifest+'</td></tr>'+
(r.thermals.length?'<tr><td>Thermals</td><td>'+r.thermals.length+' lift columns (spirals & birds)</td></tr>':'')+
(r.type==='race'?'<tr><td>Ghost</td><td>'+(ghost?'Your best: '+fmtTime(ghost.time)+' — beat it for +300':'No ghost yet — set one!')+'</td></tr>':'')+
'<tr><td>Distance</td><td>'+(r.length/1000).toFixed(1)+' km · par '+fmtTime(r.par)+'</td></tr>'+
'<tr><td>Landing</td><td>'+(r.landing==='deck'?'Carrier deck, 420 m, swaying — catch the wires':r.landing==='short'?'Short strip, 950 m':'Runway, 1,800 m')+' — graded S–D</td></tr>'+
'</table>';
G.screen='brief';
showPanel('briefPanel');
}
function showDebrief(){
const res=G.results; if(!res)return;
const r=G.route;
const g=$('grade');
g.textContent=res.grade;
g.className='grade'+(res.landed?'':' bad');
$('debriefStars').innerHTML=res.landed?starStr(res.stars):'';
$('debriefTitle').textContent=res.landed?r.name.toUpperCase()+' COMPLETE':'ROUTE FAILED';
$('debriefNote').textContent=res.landed?
(res.landGrade==='S'?'A greaser. The whole region sends its thanks, courier.':res.landGrade==='A'?'Smooth work — mission accomplished.':res.landGrade==='B'?'Done and down in one piece.':'Down, done, and mostly in one piece.'):
(res.crashReason||'The route got the better of you this time.')+' The mail will keep — fly it again.';
let rows='';
const P=G.objPts;
if(P.ring)rows+='<div class="row"><span>Checkpoint rings '+G.ringsHit+'/'+G.ringsTotal+'</span><span class="pts">'+fmtN(P.ring)+'</span></div>';
if(P.gate)rows+='<div class="row"><span>Canyon arches</span><span class="pts">'+fmtN(P.gate)+'</span></div>';
res.objectives.filter(o=>o.kind==='drop').forEach((o,i)=>{rows+='<div class="row"><span>Drop '+(i+1)+(o.result&&o.result.dist!=null?' — '+o.result.dist+' m from center':' — undelivered')+'</span><span class="pts">'+fmtN(o.result?o.result.pts:0)+'</span></div>';});
if(P.rescue)rows+='<div class="row"><span>Rescue operations</span><span class="pts">'+fmtN(P.rescue)+'</span></div>';
res.objectives.filter(o=>o.kind==='photo').forEach((o,i)=>{rows+='<div class="row"><span>Photo '+(i+1)+(o.result?' — framing '+o.result.quality+'%':' — missed')+'</span><span class="pts">'+fmtN(o.result?o.result.pts:0)+'</span></div>';});
if(P.formation)rows+='<div class="row"><span>Formation ('+res.formationSecs+'s in station)</span><span class="pts">'+fmtN(P.formation)+'</span></div>';
if(P.front)rows+='<div class="row"><span>Storm front crossing</span><span class="pts">'+fmtN(P.front)+'</span></div>';
if(res.landed&&res.landInfo)rows+='<div class="row"><span>Landing grade '+res.landGrade+' (sink '+res.landInfo.sink+' fpm, '+res.landInfo.offset+' m off line)</span><span class="pts">'+fmtN(G.landPts)+'</span></div>';
if(res.ghostBonus)rows+='<div class="row"><span>Ghost beaten!</span><span class="pts">'+fmtN(res.ghostBonus)+'</span></div>';
if(res.thermalGain>60)rows+='<div class="row"><span>Thermal climb</span><span class="pts">'+fmtN(res.thermalGain)+' ft</span></div>';
rows+='<div class="row"><span>Best combo ×'+(1+Math.min(res.bestCombo,8)*0.25).toFixed(2).replace(/\.?0+$/,'')+'</span><span class="pts">—</span></div>';
if(res.landed){
rows+='<div class="row"><span>Time bonus ('+fmtTime(res.elapsed)+')</span><span class="pts">'+fmtN(res.timeBonus)+'</span></div>';
rows+='<div class="row"><span>Fuel bonus ('+res.fuelLeft+'% left)</span><span class="pts">'+fmtN(res.fuelBonus)+'</span></div>';
}
if(res.newAchs&&res.newAchs.length)rows+='<div class="row"><span>🏆 '+res.newAchs.join(' · ')+'</span><span class="pts">NEW</span></div>';
rows+='<div class="row total"><span>TOTAL</span><span class="pts">'+fmtN(res.total)+'</span></div>';
$('breakdown').innerHTML=rows;
const nextIdx=r.daily?-1:(r.region*12+r.idx+1);
const hasNext=res.landed&&!r.daily&&r.idx<11;
$('nextBtn').classList.toggle('hidden',!hasNext);
if(hasNext)$('nextBtn').textContent='NEXT ROUTE: '+ROUTES[nextIdx].name.toUpperCase();
showPanel('debrief');
}
function pauseGame(){if(G.screen!=='play')return;G.screen='pause';showPanel('pauseOverlay');}
function resumeGame(){if(G.screen!=='pause')return;G.screen='play';showPanel(null);}
function toMenu(){G.screen='menu';G.menuFly=true;startRouteByObj(ROUTES[G.regionIdx*12],{keepScreen:true});G.screen='menu';buildCampaignMenu();showPanel('menu');}
$('flyBtn').addEventListener('click',()=>{initAudio();SFX.click();startRouteByObj(G.route);});
$('briefBackBtn').addEventListener('click',()=>{SFX.click();toMenu();});
$('resumeBtn').addEventListener('click',()=>{SFX.click();resumeGame();});
$('pauseRestartBtn').addEventListener('click',()=>{SFX.click();startRouteByObj(G.route);});
$('pauseMenuBtn').addEventListener('click',()=>{SFX.click();toMenu();});
$('retryBtn').addEventListener('click',()=>{SFX.click();startRouteByObj(G.route);});
$('nextBtn').addEventListener('click',()=>{SFX.click();openBrief(ROUTES[G.route.region*12+G.route.idx+1]);});
$('debriefMenuBtn').addEventListener('click',()=>{SFX.click();toMenu();});
$('pauseBtn').addEventListener('click',()=>{initAudio();if(G.screen==='play')pauseGame();else if(G.screen==='pause')resumeGame();});
$('soundBtn').addEventListener('click',()=>{initAudio();toggleSound();});
$('dailyBtn').addEventListener('click',()=>{initAudio();SFX.click();openBrief(dailyRoute());});
$('hangarBtn').addEventListener('click',()=>{initAudio();SFX.click();G.screen='hangar';buildHangar();showPanel('hangarPanel');});
$('achBtn').addEventListener('click',()=>{initAudio();SFX.click();G.screen='ach';buildAch();showPanel('achPanel');});
$('hangarBackBtn').addEventListener('click',()=>{SFX.click();toMenu();});
$('achBackBtn').addEventListener('click',()=>{SFX.click();toMenu();});
addEventListener('pointerdown',()=>initAudio(),{once:true});

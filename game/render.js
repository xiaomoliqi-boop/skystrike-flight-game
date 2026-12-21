/* SKYSTRIKE Courier — rendering: sky and sun, procedural terrain and sea, runway and carrier deck, objective markers, chase-view aircraft, cockpit frame, weather overlays and frame composition. */
'use strict';
const ctx=canvas.getContext('2d');
let W=0,H=0,DPR=1;
let vignetteGrad=null, skyGradCache={};
function resize(){
DPR=clamp(devicePixelRatio||1,1.5,2);
W=innerWidth; H=innerHeight;
canvas.width=Math.round(W*DPR); canvas.height=Math.round(H*DPR);
ctx.setTransform(DPR,0,0,DPR,0,0);
ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='low';
vignetteGrad=ctx.createRadialGradient(W/2,H*0.52,Math.min(W,H)*0.42,W/2,H*0.52,Math.max(W,H)*0.78);
vignetteGrad.addColorStop(0,'rgba(4,8,18,0)'); vignetteGrad.addColorStop(1,'rgba(4,8,18,0.34)');
skyGradCache={};
}
addEventListener('resize',resize); resize();
function drawSky(){
const w=G.weather, f=G.flight;
ctx.drawImage(skyCanvas(),0,0,W,H*0.66);
const {x:sx,y:sy,horizonY}=sunPos();
if(w.stars>0){
const rng=mulberry32(42);
for(let i=0;i<170;i++){
const x=rng()*W, y=rng()*horizonY*0.94, ph=rng()*6.28, big=rng()<0.1;
const tw=0.55+0.45*Math.sin(G.t*1.7+ph);
ctx.fillStyle='rgba(255,255,255,'+(0.85*w.stars*tw)+')';
const r=big?1.7:0.95;
ctx.beginPath(); ctx.arc(x,y,r,0,7); ctx.fill();
if(big){ctx.strokeStyle='rgba(255,255,255,'+(0.35*w.stars*tw)+')';ctx.lineWidth=1;
ctx.beginPath();ctx.moveTo(x-4,y);ctx.lineTo(x+4,y);ctx.moveTo(x,y-4);ctx.lineTo(x,y+4);ctx.stroke();}
}
}
if(w.sun>0.05){
const warm=w.dark>0.2;
ctx.save(); ctx.globalCompositeOperation='lighter';
ctx.globalAlpha=0.8*w.sun; ctx.drawImage(softDot,sx-H*0.1,sy-H*0.1,H*0.2,H*0.2);
ctx.restore();
const fl=ctx.createLinearGradient(sx-H*0.3,sy,sx+H*0.3,sy);
fl.addColorStop(0,'rgba(255,230,170,0)'); fl.addColorStop(0.5,'rgba(255,230,170,'+(0.35*w.sun)+')'); fl.addColorStop(1,'rgba(255,230,170,0)');
ctx.fillStyle=fl; ctx.fillRect(sx-H*0.3,sy-2,H*0.6,4);
ctx.save(); ctx.globalCompositeOperation='lighter';
for(const [t,r,a] of [[0.35,26,0.10],[0.6,14,0.08],[0.85,40,0.05]]){
const gx=sx+(W/2-sx)*t*1.5, gy=sy+(H*0.5-sy)*t*1.5;
ctx.globalAlpha=a*w.sun;
ctx.drawImage(softDot,gx-r,gy-r,r*2,r*2);
}
ctx.restore();
const disc=ctx.createRadialGradient(sx,sy,1,sx,sy,H*0.034);
disc.addColorStop(0,'#fffdf4'); disc.addColorStop(0.8,warm?'#ffd9a0':'#fff3c8'); disc.addColorStop(1,'rgba(255,230,170,0)');
ctx.fillStyle=disc; ctx.beginPath(); ctx.arc(sx,sy,H*0.034,0,7); ctx.fill();
}else if(w.stars>0.3){
ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=0.5;
ctx.drawImage(softDot,sx-H*0.09,sy-H*0.09,H*0.18,H*0.18); ctx.restore();
const mg=ctx.createRadialGradient(sx-H*0.008,sy-H*0.008,1,sx,sy,H*0.027);
mg.addColorStop(0,'#ffffff'); mg.addColorStop(1,'#c9d6ee');
ctx.fillStyle=mg; ctx.beginPath(); ctx.arc(sx,sy,H*0.026,0,7); ctx.fill();
ctx.fillStyle='rgba(190,205,230,0.5)';
ctx.beginPath(); ctx.arc(sx+H*0.007,sy+H*0.004,H*0.005,0,7); ctx.fill();
ctx.beginPath(); ctx.arc(sx-H*0.009,sy+H*0.01,H*0.0035,0,7); ctx.fill();
ctx.fillStyle=w.sky[1]; ctx.globalAlpha=0.92;
ctx.beginPath(); ctx.arc(sx+H*0.015,sy-H*0.007,H*0.022,0,7); ctx.fill(); ctx.globalAlpha=1;
}
drawMountains(horizonY);
if(G.lightning>0.4){ctx.fillStyle='rgba(230,238,255,'+(G.lightning*0.35)+')';ctx.fillRect(0,0,W,H*0.6);}
}
function drawGround(){
const f=G.flight, w=G.weather;
const altM=f.alt/FT;
const horizonY=H*0.44+f.pitch*3.2;
ctx.fillStyle=shadeColor(surfaceAt(f.dist+30,f.lat),0.5,fogAlpha(80));
ctx.fillRect(0,horizonY,W,H-horizonY);
const strips=76, cols=46;
for(let i=0;i<strips;i++){
const t0=i/strips, t1=(i+1)/strips;
const zFar=4200*Math.pow(1-t0,2.2)+8, zNear=4200*Math.pow(1-t1,2.2)+8;
const yFar=horizonY+altM*(H*1.06)/zFar, yNear=horizonY+altM*(H*1.06)/zNear;
if(yNear<H*0.2)continue;
const y0=Math.min(yFar,H), hh=Math.min(yNear,H)-y0+1;
if(hh<=0)continue;
const dFar=f.dist+zFar;
const fogT=fogAlpha(zFar);
for(let c=0;c<cols;c++){
const fx0=c/cols, fx1=(c+1)/cols;
const latMid=f.lat+((fx0+fx1)/2-0.5)*2*zFar/1.06*0.62;
ctx.fillStyle=groundShade(dFar,latMid,fogT,zFar);
ctx.fillRect(fx0*W,y0,(fx1-fx0)*W+1,hh);
if(zFar<520&&hh>5){
const h1=noiseSample(dFar*0.9,latMid*0.9), h2=noiseSample(dFar*1.7+9,latMid*1.7);
ctx.fillStyle=h1>0.5?'rgba(255,255,255,0.07)':'rgba(0,0,0,0.09)';
ctx.fillRect(fx0*W+h1*(fx1-fx0)*W*0.7,y0+h2*hh*0.7,Math.max(2,(fx1-fx0)*W*0.22),Math.max(1.5,hh*0.22));
ctx.fillStyle=h2>0.5?'rgba(0,0,0,0.07)':'rgba(255,255,255,0.06)';
ctx.fillRect(fx0*W+h2*(fx1-fx0)*W*0.75,y0+h1*hh*0.75,Math.max(2,(fx1-fx0)*W*0.18),Math.max(1.5,hh*0.18));
}
}
}
if(G.route.terrain==='canyon')drawCanyonWalls();
if(G.route.terrain==='nightport'&&w.dark>0.3)drawCityLights();
drawGroundDetails(horizonY);
}
function drawRunway(){
const f=G.flight, r=G.route, rwStart=r.rwStart, rwEnd=rwStart+r.rwLen;
const rwLat=r.landing==='deck'?G.deckLat:r.runwayLat;
const d0=rwStart-f.dist, d1=rwEnd-f.dist;
if(d1<10||d0>4600)return;
const altM=f.alt/FT, halfW=r.landing==='deck'?26:32;
const P=(dd,ll)=>proj(Math.max(dd,4),ll-f.lat,-altM);
const p0=P(d0,rwLat-halfW), p1=P(d0,rwLat+halfW), p2=P(d1,rwLat+halfW), p3=P(d1,rwLat-halfW);
if(r.landing==='deck'){
ctx.fillStyle='#37445a';
ctx.beginPath(); ctx.moveTo(p0.x-16,p0.y+10); ctx.lineTo(p1.x+16,p1.y+10); ctx.lineTo(p2.x+7,p2.y+5); ctx.lineTo(p3.x-7,p3.y+5); ctx.closePath(); ctx.fill();
ctx.fillStyle='rgba(255,255,255,0.35)';
ctx.beginPath(); ctx.moveTo(p0.x-30,p0.y+16); ctx.lineTo(p1.x+30,p1.y+16); ctx.lineTo(p1.x+10,p1.y+9); ctx.lineTo(p0.x-10,p0.y+9); ctx.closePath(); ctx.fill();
ctx.fillStyle='#55667e'; ctx.fillRect(p3.x-5,p3.y-28,11,28);
ctx.fillStyle='#39465a'; ctx.fillRect(p3.x+2,p3.y-28,4,28);
ctx.fillStyle='rgba(255,90,90,'+(0.5+0.5*Math.sin(G.t*5))+')';
ctx.beginPath(); ctx.arc(p3.x,p3.y-30,2.4,0,7); ctx.fill();
}
const dk=G.weather.dark;
ctx.fillStyle=dk>0.4?'#333c4a':'#525e6f';
ctx.beginPath(); ctx.moveTo(p0.x,p0.y); ctx.lineTo(p1.x,p1.y); ctx.lineTo(p2.x,p2.y); ctx.lineTo(p3.x,p3.y); ctx.closePath(); ctx.fill();
ctx.save();
ctx.beginPath(); ctx.moveTo(p0.x,p0.y); ctx.lineTo(p1.x,p1.y); ctx.lineTo(p2.x,p2.y); ctx.lineTo(p3.x,p3.y); ctx.closePath(); ctx.clip();
for(let i=0;i<90;i++){
const dd=rwStart+terrainHash2(i,31)*r.rwLen;
const ll=rwLat+(terrainHash2(i,47)*2-1)*halfW*0.94;
const p=P(dd-f.dist,ll);
ctx.fillStyle=terrainHash2(i,53)>0.5?'rgba(255,255,255,0.07)':'rgba(0,0,0,0.13)';
const s=clamp(p.s*3.2,0.8,3.4);
ctx.fillRect(p.x,p.y,s,s*0.6);
}
for(const off of[-7,7]){
const a=P(d0+60,rwLat+off-2.4), b=P(d0+60,rwLat+off+2.4), c=P(d0+520,rwLat+off+1.6), e=P(d0+520,rwLat+off-1.6);
ctx.fillStyle='rgba(10,12,16,0.3)';
ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineTo(c.x,c.y); ctx.lineTo(e.x,e.y); ctx.closePath(); ctx.fill();
}
ctx.restore();
ctx.strokeStyle='rgba(242,246,251,0.9)'; ctx.lineWidth=2;
ctx.beginPath(); ctx.moveTo(p0.x,p0.y); ctx.lineTo(p3.x,p3.y); ctx.moveTo(p1.x,p1.y); ctx.lineTo(p2.x,p2.y); ctx.stroke();
ctx.fillStyle='#f2f6fb';
for(let i=0;i<6;i++){
const ll=rwLat-halfW+6+i*(halfW*2-12)/5;
const a=P(d0,ll), b=P(d0+60,ll);
ctx.fillRect(a.x-1.5,a.y,3,Math.max(1,b.y-a.y));
}
for(const td of[150,270]){
for(const off of[-11,11]){
const a=P(d0+td,rwLat+off), b=P(d0+td+64,rwLat+off);
ctx.fillRect(a.x-2,a.y,4,Math.max(1,b.y-a.y));
}
}
for(let d=420;d<r.rwLen-60;d+=160){
const a=P(d0+d,rwLat), b=P(d0+d+70,rwLat);
ctx.fillRect(a.x-1.5,a.y,3,Math.max(1,b.y-a.y));
}
if(r.landing==='deck'){
ctx.strokeStyle='rgba(255,209,102,0.9)'; ctx.lineWidth=2;
for(const wd of[90,150,210]){
const a=P(d0+wd,rwLat-halfW), b=P(d0+wd,rwLat+halfW);
ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke();
}
}
const dark=G.weather.dark>0.25;
if(dark){
for(let d=0;d<=r.rwLen;d+=150){
for(const side of[-(halfW+4),halfW+4]){
const p=P(d0+d,rwLat+side);
ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=0.75;
const rr=clamp(p.s*9,4,16);
ctx.drawImage(softDot,p.x-rr,p.y-rr,rr*2,rr*2); ctx.restore();
ctx.fillStyle='rgba(255,232,160,0.98)'; ctx.beginPath(); ctx.arc(p.x,p.y,clamp(p.s*1.5,1,3.4),0,7); ctx.fill();
}
}
for(let i=0;i<7;i++){
const dd=d0-120-i*130;
if(dd<8)continue;
const p=P(dd,rwLat);
const seq=(Math.floor(G.t*6)%7)===i;
ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=seq?0.95:0.3;
const rr=clamp(p.s*11,4,18);
ctx.drawImage(softDot,p.x-rr,p.y-rr,rr*2,rr*2); ctx.restore();
ctx.fillStyle=seq?'#ffffff':'rgba(255,240,200,0.7)';
ctx.beginPath(); ctx.arc(p.x,p.y,clamp(p.s*1.7,1,3.6),0,7); ctx.fill();
}
}
if(G.phase==='landing'&&d0>60){
const aim=r.landing==='deck'?70:r.rwLen*0.24;
const idealAltFt=(d0+aim)*(r.landing==='deck'?0.088:0.0524)*FT;
const dev=f.alt-idealAltFt;
const whites=dev>90?4:dev>25?3:dev>-25?2:dev>-90?1:0;
for(let i=0;i<4;i++){
const p=proj(d0,rwLat-halfW-26+i*9-f.lat,-altM+1.2);
const on=i<whites;
ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=0.85;
const rr=clamp(p.s*12,5,20);
ctx.drawImage(softDot,p.x-rr,p.y-rr,rr*2,rr*2); ctx.restore();
ctx.fillStyle=on?'#ffffff':'#ff3b30';
ctx.beginPath(); ctx.arc(p.x,p.y,clamp(p.s*2.2,2,6),0,7); ctx.fill();
ctx.fillStyle='#1c2430'; ctx.fillRect(p.x-1,p.y+2,2,4);
}
}
}
function drawRing(o,isNext){
const f=G.flight, dD=o.d-f.dist;
if(dD<-30||dD>4600)return;
const p=proj(Math.max(dD,3),o.lat-f.lat,(o.alt-f.alt)/FT);
const rx=(o.race?86:95)*p.s, ry=(o.race?165:190)/FT*p.s;
const fog=1-fogAlpha(dD)*0.7;
ctx.save(); ctx.globalAlpha=clamp(fog,0.15,1);
const col=o.state==='hit'?'#2ee66b':o.state==='missed'?'#8a93a3':isNext?'#ffd166':'#4cc9f0';
if(isNext&&o.state==='pending'){
const pulse=1+0.14*Math.sin(G.t*3.2);
ctx.strokeStyle='rgba(255,209,102,0.35)'; ctx.lineWidth=2;
ctx.beginPath(); ctx.ellipse(p.x,p.y,Math.max(rx*pulse+6,4),Math.max(ry*pulse+4,3),0,0,7); ctx.stroke();
}
ctx.strokeStyle=col; ctx.globalAlpha*=0.32; ctx.lineWidth=clamp(p.s*13,4,18);
ctx.beginPath(); ctx.ellipse(p.x,p.y,Math.max(rx,3),Math.max(ry,3),0,0,7); ctx.stroke();
ctx.globalAlpha=clamp(fog,0.15,1);
ctx.lineWidth=clamp(p.s*7,2,10);
ctx.beginPath(); ctx.ellipse(p.x,p.y,Math.max(rx,3),Math.max(ry,3),0,0,7); ctx.stroke();
ctx.strokeStyle='rgba(255,255,255,0.9)'; ctx.lineWidth=clamp(p.s*2.4,1,3.2);
ctx.setLineDash([Math.max(rx*0.7,8),Math.max(rx*1.5,14)]);
ctx.lineDashOffset=-G.t*46;
ctx.beginPath(); ctx.ellipse(p.x,p.y,Math.max(rx*0.97,2),Math.max(ry*0.97,2),0,0,7); ctx.stroke();
ctx.setLineDash([]);
ctx.strokeStyle='rgba(255,255,255,0.4)'; ctx.lineWidth=clamp(p.s*1.6,1,2.4);
ctx.beginPath(); ctx.ellipse(p.x,p.y,Math.max(rx*0.84,2),Math.max(ry*0.84,2),0,0,7); ctx.stroke();
if(isNext){ctx.fillStyle='#ffd166';ctx.beginPath();ctx.arc(p.x,p.y,clamp(p.s*3,2,5),0,7);ctx.fill();}
ctx.restore();
}
function drawChasePlane(px,py,scale,bank,colors,alpha,gear,cargo,thr){
ctx.save();ctx.translate(px,py);ctx.rotate(bank*Math.PI/180*0.9);ctx.globalAlpha=alpha;
ctx.scale(scale,scale*0.8);
const w=G.weather,dark=w.dark>0.5;
if(gear&&dark){ctx.fillStyle='rgba(255,244,190,0.14)';ctx.beginPath();ctx.moveTo(-8,-40);ctx.lineTo(8,-40);ctx.lineTo(90,240);ctx.lineTo(-90,240);ctx.closePath();ctx.fill();}
const wing=(dir)=>{ctx.fillStyle=colors.main;ctx.beginPath();ctx.moveTo(dir*15,-14);ctx.lineTo(dir*150,-28);ctx.lineTo(dir*154,-10);ctx.lineTo(dir*17,12);ctx.closePath();ctx.fill();ctx.fillStyle=colors.dark;ctx.beginPath();ctx.moveTo(dir*150,-28);ctx.lineTo(dir*154,-10);ctx.lineTo(dir*114,-4);ctx.lineTo(dir*108,-22);ctx.closePath();ctx.fill();ctx.fillStyle='rgba(255,255,255,0.20)';ctx.beginPath();ctx.moveTo(dir*15,-14);ctx.lineTo(dir*150,-28);ctx.lineTo(dir*148,-21);ctx.lineTo(dir*17,-6);ctx.closePath();ctx.fill();ctx.strokeStyle='rgba(0,0,0,0.25)';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(dir*22,4);ctx.lineTo(dir*142,-10);ctx.moveTo(dir*94,-19);ctx.lineTo(dir*96,-2);ctx.stroke();ctx.fillStyle='rgba(255,255,255,0.9)';ctx.fillRect(dir>0?136:-154,-26,18,12);};
wing(-1);wing(1);
ctx.fillStyle=colors.main;ctx.beginPath();ctx.moveTo(-58,40);ctx.lineTo(-10,33);ctx.lineTo(10,33);ctx.lineTo(58,40);ctx.lineTo(56,51);ctx.lineTo(-56,51);ctx.closePath();ctx.fill();
ctx.fillStyle=colors.dark;ctx.fillRect(-58,40,16,11);ctx.fillRect(42,40,16,11);
const fg=ctx.createLinearGradient(-21,0,21,0);fg.addColorStop(0,dark?'#8fa2ba':'#c9d6e8');fg.addColorStop(0.42,dark?'#c3d2e6':'#f4f8fd');fg.addColorStop(0.58,dark?'#aebfd6':'#e6eef8');fg.addColorStop(1,dark?'#6d7f9c':'#9db2cc');
ctx.fillStyle=fg;ctx.beginPath();ctx.moveTo(0,-52);ctx.quadraticCurveTo(17,-42,19,-18);ctx.quadraticCurveTo(20,4,13,26);ctx.quadraticCurveTo(9,40,5.5,51);ctx.lineTo(-5.5,51);ctx.quadraticCurveTo(-9,40,-13,26);ctx.quadraticCurveTo(-20,4,-19,-18);ctx.quadraticCurveTo(-17,-42,0,-52);ctx.closePath();ctx.fill();
ctx.strokeStyle='rgba(60,80,110,0.45)';ctx.lineWidth=1.3;ctx.stroke();
ctx.fillStyle=colors.accent;ctx.fillRect(-18,2,36,7);
ctx.fillStyle='rgba(255,255,255,0.5)';ctx.fillRect(-3,-47,4,78);
ctx.fillStyle=colors.main;ctx.beginPath();ctx.moveTo(-3.5,51);ctx.lineTo(-3,20);ctx.lineTo(3,20);ctx.lineTo(3.5,51);ctx.closePath();ctx.fill();
ctx.fillStyle=colors.dark;ctx.fillRect(0.5,24,3,27);
ctx.fillStyle='#39424f';ctx.beginPath();ctx.ellipse(0,51,5,3.2,0,0,7);ctx.fill();
ctx.fillStyle=dark?'#2c4a6e':'#6fb7ec';ctx.beginPath();ctx.ellipse(0,-25,11,14,0,0,7);ctx.fill();
ctx.fillStyle=dark?'rgba(120,170,220,0.55)':'rgba(225,246,255,0.6)';ctx.beginPath();ctx.ellipse(-3,-30,6.4,8.4,-0.25,0,7);ctx.fill();
ctx.strokeStyle='rgba(30,50,80,0.65)';ctx.lineWidth=1.3;ctx.beginPath();ctx.ellipse(0,-25,11,14,0,0,7);ctx.stroke();
if(cargo){const cg=ctx.createLinearGradient(-10,0,10,0);cg.addColorStop(0,'#a8733a');cg.addColorStop(0.5,'#e2b06a');cg.addColorStop(1,'#a8733a');ctx.fillStyle=cg;ctx.fillRect(-10,11,20,14);ctx.strokeStyle='#7c5324';ctx.lineWidth=1.3;ctx.strokeRect(-10,11,20,14);ctx.beginPath();ctx.moveTo(-10,18);ctx.lineTo(10,18);ctx.stroke();}
ctx.save();ctx.globalAlpha=0.30+thr*0.3;ctx.drawImage(softDot,-52,-62,104,14);ctx.restore();
ctx.strokeStyle='rgba(240,246,255,'+(0.3+thr*0.3)+')';ctx.lineWidth=1.9;ctx.beginPath();ctx.ellipse(0,-55,49,6.8,0,0,7);ctx.stroke();
const pa=G.t*(26+thr*30);ctx.strokeStyle='rgba(240,246,255,0.55)';ctx.lineWidth=2.7;
for(let b=0;b<2;b++){const a=pa+b*Math.PI/2;ctx.beginPath();ctx.moveTo(Math.cos(a)*-46,-55+Math.sin(a)*5.8);ctx.lineTo(Math.cos(a)*46,-55-Math.sin(a)*5.8);ctx.stroke();}
ctx.fillStyle='#39424f';ctx.beginPath();ctx.arc(0,-55,5.4,0,7);ctx.fill();
ctx.fillStyle='rgba(255,255,255,0.55)';ctx.beginPath();ctx.arc(-1.6,-57,1.8,0,7);ctx.fill();
if(gear){ctx.strokeStyle='#22262e';ctx.lineWidth=3.6;ctx.beginPath();ctx.moveTo(-25,6);ctx.lineTo(-28,20);ctx.moveTo(25,6);ctx.lineTo(28,20);ctx.stroke();ctx.fillStyle='#1c2027';ctx.beginPath();ctx.arc(-28,24,6.6,0,7);ctx.fill();ctx.beginPath();ctx.arc(28,24,6.6,0,7);ctx.fill();ctx.fillStyle='rgba(255,255,255,0.35)';ctx.beginPath();ctx.arc(-30,21.6,2,0,7);ctx.fill();ctx.beginPath();ctx.arc(26,21.6,2,0,7);ctx.fill();}
const lightGlow=(x,y,rgb,a)=>{ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=a;ctx.drawImage(softDot,x-10,y-10,20,20);ctx.restore();ctx.fillStyle=rgb;ctx.beginPath();ctx.arc(x,y,4.2,0,7);ctx.fill();};
lightGlow(-152,-19,'#ff3b30',dark?0.95:0.6);
lightGlow(152,-19,'#2ee66b',dark?0.95:0.6);
const st=G.t%1.4;if(st<0.06||(st>0.16&&st<0.22))lightGlow(0,53,'#ffffff',1);
ctx.restore();
}
function drawCockpit(){
const f=G.flight; if(!f)return;
const vib=Math.sin(G.t*47)*(0.6+f.thr*1.1)+(G.shake?Math.sin(G.t*61)*G.shake*4:0);
ctx.save(); ctx.translate(0,vib*0.4);
const dashY=H*0.735, cx=W/2;
const pr=H*0.30, py=H*0.705;
ctx.save();
ctx.globalAlpha=0.10+f.thr*0.10;
ctx.beginPath(); ctx.ellipse(cx,py,pr,pr*0.96,0,0,7); ctx.fillStyle='#dfe9f5'; ctx.fill();
ctx.globalAlpha=0.35+f.thr*0.3; ctx.strokeStyle='#eef4fc'; ctx.lineWidth=3;
ctx.beginPath(); ctx.ellipse(cx,py,pr,pr*0.96,0,0,7); ctx.stroke();
const pa=G.t*(30+f.thr*46);
ctx.lineWidth=5; ctx.globalAlpha=0.28+f.thr*0.25;
for(let b=0;b<2;b++){const a=pa+b*Math.PI/2;
ctx.beginPath(); ctx.moveTo(cx-Math.cos(a)*pr,py-Math.sin(a)*pr*0.96); ctx.lineTo(cx+Math.cos(a)*pr,py+Math.sin(a)*pr*0.96); ctx.stroke();}
ctx.restore();
ctx.fillStyle='#10161f';
ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(W*0.085,0); ctx.lineTo(W*0.155,dashY+6); ctx.lineTo(0,H*0.84); ctx.closePath(); ctx.fill();
ctx.beginPath(); ctx.moveTo(W,0); ctx.lineTo(W*0.915,0); ctx.lineTo(W*0.845,dashY+6); ctx.lineTo(W,H*0.84); ctx.closePath(); ctx.fill();
ctx.fillRect(0,0,W,H*0.042);
ctx.fillRect(cx-3,0,6,dashY-H*0.10);
ctx.fillStyle='rgba(160,190,230,0.10)';
ctx.beginPath(); ctx.moveTo(W*0.085,0); ctx.lineTo(W*0.115,0); ctx.lineTo(W*0.18,dashY); ctx.lineTo(W*0.155,dashY+6); ctx.closePath(); ctx.fill();
const pg=ctx.createLinearGradient(0,dashY,0,H);
pg.addColorStop(0,'#26303f'); pg.addColorStop(0.18,'#1a2230'); pg.addColorStop(1,'#0d1219');
ctx.fillStyle=pg;
ctx.beginPath();
ctx.moveTo(0,H); ctx.lineTo(0,H*0.80);
ctx.quadraticCurveTo(W*0.22,dashY+4,cx-W*0.10,dashY-2);
ctx.quadraticCurveTo(cx,dashY-H*0.035,cx+W*0.10,dashY-2);
ctx.quadraticCurveTo(W*0.78,dashY+4,W,H*0.80);
ctx.lineTo(W,H); ctx.closePath(); ctx.fill();
ctx.strokeStyle='rgba(255,209,102,0.35)'; ctx.lineWidth=1.6;
ctx.beginPath(); ctx.moveTo(0,H*0.80);
ctx.quadraticCurveTo(W*0.22,dashY+4,cx-W*0.10,dashY-2);
ctx.quadraticCurveTo(cx,dashY-H*0.035,cx+W*0.10,dashY-2);
ctx.quadraticCurveTo(W*0.78,dashY+4,W,H*0.80); ctx.stroke();
const col=paint();
ctx.fillStyle=col.dark;
ctx.beginPath(); ctx.ellipse(cx,dashY+H*0.012,W*0.085,H*0.030,0,Math.PI,0); ctx.fill();
ctx.fillStyle=col.main;
ctx.beginPath(); ctx.ellipse(cx,dashY+H*0.010,W*0.075,H*0.026,0,Math.PI,0); ctx.fill();
ctx.fillStyle='#39424f'; ctx.beginPath(); ctx.arc(cx,py,7,0,7); ctx.fill();
const hy=dashY+H*0.028, hw=W*0.20;
ctx.fillStyle='#0b0f16'; ctx.fillRect(cx-hw/2,hy-9,hw,18);
ctx.strokeStyle='#3a4658'; ctx.strokeRect(cx-hw/2,hy-9,hw,18);
ctx.fillStyle='#ffd166'; ctx.beginPath(); ctx.moveTo(cx-4,hy-13); ctx.lineTo(cx+4,hy-13); ctx.lineTo(cx,hy-7); ctx.closePath(); ctx.fill();
ctx.font='700 10px system-ui'; ctx.textAlign='center';
for(let d=-40;d<=40;d+=10){
const hdg=((Math.round(f.heading)+d)%360+360)%360;
const x=cx+d*(hw/90);
if(x<cx-hw/2+8||x>cx+hw/2-8)continue;
ctx.fillStyle=hdg%30===0?'#fff':'rgba(255,255,255,0.45)';
ctx.fillText(hdg%30===0?String(hdg/10).padStart(2,'0'):'|',x,hy+3.5);
}
const gy=H*0.875, gr=H*0.052;
const gauge=(x,label)=>{ctx.fillStyle='#0b0f16';ctx.beginPath();ctx.arc(x,gy,gr+5,0,7);ctx.fill();
ctx.strokeStyle='#46536a';ctx.lineWidth=2;ctx.stroke();
ctx.fillStyle='rgba(255,255,255,0.55)';ctx.font='700 9px system-ui';ctx.textAlign='center';ctx.fillText(label,x,gy+gr+16);};
const needle=(x,frac,colr)=>{const a=Math.PI*0.75+clamp(frac,0,1)*Math.PI*1.5;
ctx.strokeStyle=colr;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,gy);ctx.lineTo(x+Math.cos(a)*gr*0.82,gy+Math.sin(a)*gr*0.82);ctx.stroke();
ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,gy,3,0,7);ctx.fill();};
const ax=W*0.315; gauge(ax,'ATTITUDE');
ctx.save(); ctx.beginPath(); ctx.arc(ax,gy,gr,0,7); ctx.clip();
ctx.translate(ax,gy); ctx.rotate(-f.bank*Math.PI/180); ctx.translate(0,clamp(f.pitch*1.1,-gr,gr));
ctx.fillStyle='#3a7bd5'; ctx.fillRect(-gr*1.6,-gr*1.6,gr*3.2,gr*1.6);
ctx.fillStyle='#7a5a36'; ctx.fillRect(-gr*1.6,0,gr*3.2,gr*1.6);
ctx.fillStyle='#fff'; ctx.fillRect(-gr*1.6,-1,gr*3.2,2);
ctx.restore();
ctx.strokeStyle='#ffd166'; ctx.lineWidth=3;
ctx.beginPath(); ctx.moveTo(ax-gr*0.55,gy); ctx.lineTo(ax-gr*0.18,gy); ctx.lineTo(ax-gr*0.18,gy+4); ctx.moveTo(ax+gr*0.55,gy); ctx.lineTo(ax+gr*0.18,gy); ctx.lineTo(ax+gr*0.18,gy+4); ctx.stroke();
ctx.fillStyle='#ffd166'; ctx.beginPath(); ctx.arc(ax,gy,2.6,0,7); ctx.fill();
const sx=W*0.425; gauge(sx,'AIRSPEED KT');
ctx.fillStyle='#10161f'; ctx.beginPath(); ctx.arc(sx,gy,gr,0,7); ctx.fill();
ctx.font='700 8px system-ui';
for(let v=0;v<=200;v+=40){const a=Math.PI*0.75+(v/200)*Math.PI*1.5;
ctx.fillStyle=v<70?'#ff8a80':'#cfe7ff'; ctx.fillText(String(v),sx+Math.cos(a)*gr*0.68,gy+Math.sin(a)*gr*0.68+3);}
needle(sx,f.speed/200,'#ff7043');
const lx=W*0.575; gauge(lx,'ALTITUDE FT');
ctx.fillStyle='#10161f'; ctx.beginPath(); ctx.arc(lx,gy,gr,0,7); ctx.fill();
ctx.font='700 8px system-ui';
for(let v=0;v<10;v++){const a=-Math.PI/2+v*Math.PI/5;
ctx.fillStyle='#cfe7ff'; ctx.fillText(String(v),lx+Math.cos(a)*gr*0.68,gy+Math.sin(a)*gr*0.68+3);}
const altA=-Math.PI/2+((f.alt%1000)/1000)*Math.PI*2;
ctx.strokeStyle='#fff'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(lx,gy); ctx.lineTo(lx+Math.cos(altA)*gr*0.8,gy+Math.sin(altA)*gr*0.8); ctx.stroke();
ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(lx,gy,3,0,7); ctx.fill();
ctx.font='800 10px system-ui'; ctx.fillText(Math.round(f.alt).toLocaleString('en-US'),lx,gy+gr*0.52);
const vx=W*0.685; gauge(vx,'VERT SPEED');
ctx.fillStyle='#10161f'; ctx.beginPath(); ctx.arc(vx,gy,gr,0,7); ctx.fill();
needle(vx,(clamp(f.vs,-2000,2000)+2000)/4000,'#7ec8f7');
ctx.font='700 8px system-ui'; ctx.fillStyle='#cfe7ff';
ctx.fillText('UP',vx,gy-gr*0.55); ctx.fillText('DN',vx,gy+gr*0.72);
const gearX=W*0.775;
ctx.fillStyle='rgba(255,255,255,0.55)'; ctx.font='700 9px system-ui'; ctx.fillText('GEAR',gearX,gy-gr*0.72);
for(let i=0;i<3;i++){const x=gearX-16+i*16;
ctx.fillStyle=f.gear?'#2ee66b':'#26303f'; ctx.beginPath(); ctx.arc(x,gy-gr*0.42,5,0,7); ctx.fill();
if(f.gear){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=0.5;ctx.drawImage(softDot,x-9,gy-gr*0.42-9,18,18);ctx.restore();}}
const stallOn=f.stall>0.15&&(G.t%0.5<0.3);
ctx.fillStyle=stallOn?'#ff3b30':'#26303f'; ctx.fillRect(gearX-22,gy-gr*0.05,44,15);
ctx.fillStyle=stallOn?'#fff':'rgba(255,255,255,0.4)'; ctx.font='800 9px system-ui'; ctx.fillText('STALL',gearX,gy-gr*0.05+11);
const tx=W*0.840, tTop=gy-gr*0.85, tBot=gy+gr*0.95;
ctx.fillStyle='#0b0f16'; ctx.fillRect(tx-7,tTop,14,tBot-tTop);
ctx.strokeStyle='#46536a'; ctx.strokeRect(tx-7,tTop,14,tBot-tTop);
const levY=tBot-f.thr*(tBot-tTop);
ctx.fillStyle='#ffd166'; ctx.fillRect(tx-13,levY-4,26,8);
ctx.fillStyle='rgba(255,255,255,0.55)'; ctx.font='700 9px system-ui'; ctx.fillText('THR',tx,tBot+14);
ctx.fillStyle='#0d1219';
ctx.beginPath(); ctx.ellipse(cx,H*1.01,W*0.075,H*0.075,0,Math.PI,0); ctx.fill();
ctx.strokeStyle='#39465a'; ctx.lineWidth=3; ctx.stroke();
ctx.textAlign='left';
ctx.restore();
}
function render(){
ctx.save();
if(G.shake>0.02)ctx.translate(Math.round((Math.random()-0.5)*G.shake*7*DPR)/DPR,Math.round((Math.random()-0.5)*G.shake*7*DPR)/DPR);
drawSky();
drawGround();
drawThermals();
drawFront();
drawRunway();
G.objectives.forEach((o,i)=>{
const isNext=G.phase==='objectives'&&i===G.objIdx;
if(o.kind==='ring')drawRing(o,isNext);
else if(o.kind==='gate')drawGate(o,isNext);
else if(o.kind==='drop')drawDropZone(o,isNext);
else if(o.kind==='rescue')drawSurvivor(o,isNext);
else if(o.kind==='pad')drawPad(o,isNext);
else if(o.kind==='photo')drawLandmark(o,isNext);
});
drawClouds();
drawParticles();
drawOtherPlanes();
drawPlane();
for(const c of G.crates)drawCrate(c);
ctx.restore();
drawWeatherOverlay();
drawPostFX();
if(G.view==='cockpit'&&(G.screen==='play'||G.shot))drawCockpit();
drawFlightInstruments();
drawCaption();
}
function terrainHash2(x,y){let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;}
function vnoise(x,y){
const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi;
const u=xf*xf*(3-2*xf), v=yf*yf*(3-2*yf);
return lerp(lerp(terrainHash2(xi,yi),terrainHash2(xi+1,yi),u),lerp(terrainHash2(xi,yi+1),terrainHash2(xi+1,yi+1),u),v);
}
function terrainFbm(x,y){return vnoise(x,y)*0.55+vnoise(x*2.13+7.3,y*2.13+3.1)*0.3+vnoise(x*4.71+13.7,y*4.71+9.2)*0.15;}
const NT=256, noiseTile=new Float32Array(NT*NT);
for(let ty=0;ty<NT;ty++)for(let tx=0;tx<NT;tx++)noiseTile[ty*NT+tx]=terrainFbm(tx*0.045,ty*0.045);
function noiseSample(u,v){
const x=((u%NT)+NT)%NT, y=((v%NT)+NT)%NT;
const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi;
const x1=(xi+1)%NT, y1=(yi+1)%NT;
return lerp(lerp(noiseTile[yi*NT+xi],noiseTile[yi*NT+x1],xf),lerp(noiseTile[y1*NT+xi],noiseTile[y1*NT+x1],xf),yf);
}
function makeSoftDot(size,stops){
const c=document.createElement('canvas'); c.width=c.height=size;
const g=c.getContext('2d'); const gr=g.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
for(const [o,col] of stops)gr.addColorStop(o,col);
g.fillStyle=gr; g.fillRect(0,0,size,size); return c;
}
const softDot=makeSoftDot(64,[[0,'rgba(255,255,255,1)'],[0.4,'rgba(255,255,255,0.55)'],[1,'rgba(255,255,255,0)']]);
const shadowDot=makeSoftDot(128,[[0,'rgba(6,10,16,0.85)'],[0.55,'rgba(6,10,16,0.45)'],[1,'rgba(6,10,16,0)']]);
function makeCloudSprite(seed){
const c=document.createElement('canvas'); c.width=384; c.height=192;
const g=c.getContext('2d'); const rng=mulberry32(seed);
const blobs=[];
for(let i=0;i<34;i++){
const t=rng();
blobs.push({x:52+t*280+(rng()-0.5)*46, y:96-Math.sin(t*Math.PI)*35+(rng()-0.5)*27, r:20+rng()*40});
}
const pass=(dy,rgb,a0)=>{
for(const b of blobs){
const gr=g.createRadialGradient(b.x,b.y+dy-b.r*0.25,2,b.x,b.y+dy,b.r);
gr.addColorStop(0,'rgba('+rgb+','+a0+')'); gr.addColorStop(0.7,'rgba('+rgb+','+(a0*0.45)+')'); gr.addColorStop(1,'rgba('+rgb+',0)');
g.fillStyle=gr; g.beginPath(); g.arc(b.x,b.y+dy,b.r,0,7); g.fill();
}
};
pass(14,'148,164,188',0.5);
pass(0,'226,234,244',0.62);
pass(-13,'255,250,238',0.75);
g.globalCompositeOperation='lighter';
for(let i=0;i<10;i++){
const b=blobs[Math.floor(rng()*blobs.length)];
const gr=g.createRadialGradient(b.x-b.r*0.3,b.y-b.r*0.55,1,b.x-b.r*0.3,b.y-b.r*0.55,b.r*0.55);
gr.addColorStop(0,'rgba(255,252,240,0.5)'); gr.addColorStop(1,'rgba(255,252,240,0)');
g.fillStyle=gr; g.beginPath(); g.arc(b.x-b.r*0.3,b.y-b.r*0.55,b.r*0.55,0,7); g.fill();
}
g.globalCompositeOperation='source-over';
return c;
}
const cloudSprites=[makeCloudSprite(11),makeCloudSprite(47),makeCloudSprite(83)];
const cloudSprite=cloudSprites[0];
function tintedCopy(src,mult){
const c=document.createElement('canvas'); c.width=src.width; c.height=src.height;
const g=c.getContext('2d'); g.drawImage(src,0,0);
g.globalCompositeOperation='source-atop';
g.fillStyle='rgba(16,24,44,'+mult+')'; g.fillRect(0,0,c.width,c.height);
return c;
}
const cloudSpritesDark=cloudSprites.map(sp=>tintedCopy(sp,0.55));
function proj(dD,dL,dA){
const f=G.flight;
const horizonY=H*0.44+f.pitch*3.2;
const z=Math.max(dD,2);
const s=(H*1.06)/z;
return{x:W/2+dL*s,y:horizonY-dA*s,s,z};
}
function fogAlpha(z){return clamp(z/4200,0,1)*(0.25+G.weather.fog*1.5);}
function sunPos(){
const f=G.flight, w=G.weather;
const horizonY=H*0.44+f.pitch*3.2;
const sx=W*0.78-f.lat*0.012;
const sy=horizonY-H*clamp(0.27-w.dark*0.5,0.03,0.27);
return{x:sx,y:sy,horizonY};
}
function skyCanvas(){
const w=G.weather, key='sky|'+w.label+'|'+canvas.width+'x'+canvas.height;
if(skyGradCache[key])return skyGradCache[key];
const c=document.createElement('canvas'); c.width=canvas.width; c.height=Math.ceil(canvas.height*0.66);
const g=c.getContext('2d');
const gr=g.createLinearGradient(0,0,0,c.height);
gr.addColorStop(0,w.sky[0]);
gr.addColorStop(0.38,w.sky[1]);
gr.addColorStop(0.72,w.sky[2]);
gr.addColorStop(1,w.dark>0.5?'#23355c':(w.sun>0.4?'#ffe9c4':'#e6eef6'));
g.fillStyle=gr; g.fillRect(0,0,c.width,c.height);
if(w.sun>0.05){
const sx=c.width*0.78, sy=c.height*(0.44-clamp(0.27-w.dark*0.5,0.03,0.27))/0.66;
const halo=g.createRadialGradient(sx,sy,2,sx,sy,c.height*0.62);
halo.addColorStop(0,'rgba(255,244,200,'+(0.95*w.sun)+')');
halo.addColorStop(0.12,'rgba(255,222,140,'+(0.55*w.sun)+')');
halo.addColorStop(0.4,'rgba(255,196,110,'+(0.2*w.sun)+')');
halo.addColorStop(1,'rgba(255,196,110,0)');
g.fillStyle=halo; g.fillRect(sx-c.height*0.62,sy-c.height*0.62,c.height*1.24,c.height*1.24);
}
skyGradCache[key]=c; return c;
}
function hazeStrip(){
const w=G.weather, key='haze|'+w.label+'|'+canvas.width;
if(skyGradCache[key])return skyGradCache[key];
const c=document.createElement('canvas'); c.width=canvas.width; c.height=Math.ceil(canvas.height*0.14);
const g=c.getContext('2d');
const hazeCol=w.dark>0.5?'rgba(70,100,150,':'rgba(214,230,245,';
const gr=g.createLinearGradient(0,0,0,c.height);
gr.addColorStop(0,hazeCol+'0)'); gr.addColorStop(0.68,hazeCol+(0.16+w.fog*0.4)+')'); gr.addColorStop(1,hazeCol+'0)');
g.fillStyle=gr; g.fillRect(0,0,c.width,c.height);
if(w.sun>0.05){
const sx=c.width*0.78, sy=c.height*0.44/0.66-Math.min(c.height*0.27/0.66,Math.max(c.height*0.03/0.66,c.height*(0.27-w.dark*0.5)/0.66));
const halo=g.createRadialGradient(sx,sy,2,sx,sy,c.height*0.64);
halo.addColorStop(0,'rgba(255,244,200,'+(0.95*w.sun)+')');
halo.addColorStop(0.12,'rgba(255,222,140,'+(0.55*w.sun)+')');
halo.addColorStop(0.4,'rgba(255,196,110,'+(0.2*w.sun)+')');
halo.addColorStop(1,'rgba(255,196,110,0)');
g.fillStyle=halo; g.fillRect(sx-c.height*0.64,sy-c.height*0.64,c.height*1.28,c.height*1.28);
}
skyGradCache[key]=c; return c;
}

function mountainStrip(){
const w=G.weather, key='mnt|'+w.label+'|'+canvas.width;
if(skyGradCache[key])return skyGradCache[key];
const SW=canvas.width*2, SH=Math.ceil(84*DPR);
const c=document.createElement('canvas'); c.width=SW; c.height=SH;
const g=c.getContext('2d');
const skg=g.createLinearGradient(0,0,0,SH);
const mixC=(a,b,t)=>{const pa=parseInt(a.slice(1),16),pb=parseInt(b.slice(1),16);const r=Math.round(((pa>>16)&255)*(1-t)+((pb>>16)&255)*t),g2=Math.round(((pa>>8)&255)*(1-t)+((pb>>8)&255)*t),b2=Math.round((pa&255)*(1-t)+(pb&255)*t);return 'rgb('+r+','+g2+','+b2+')';};
skg.addColorStop(0,mixC(w.sky[1],w.sky[2],0.55)); skg.addColorStop(1,w.dark>0.5?'#23355c':(w.sun>0.4?'#ffe9c4':'#e6eef6'));
g.fillStyle=skg; g.fillRect(0,0,SW,SH);
const layers=[
{amp:0.62,base:w.dark>0.5?[26,40,68]:[124,152,186],top:w.dark>0.5?[48,70,112]:[172,196,222],ph:0.7,snow:0.8},
{amp:0.42,base:w.dark>0.5?[14,22,42]:[52,78,112],top:w.dark>0.5?[30,46,78]:[96,126,164],ph:2.9,snow:0.62}
];
for(const L of layers){
const amp=SH*L.amp;
const ridgeY=x=>{
const u=x/SW*Math.PI*2;
return SH-amp*(0.55+0.45*Math.sin(u*3+L.ph)*Math.sin(u*7+L.ph*2.3)+0.18*Math.sin(u*13+L.ph*5)+0.07*Math.sin(u*29+L.ph*9));
};
const gr=g.createLinearGradient(0,SH-amp,0,SH);
gr.addColorStop(0,'rgb('+L.top[0]+','+L.top[1]+','+L.top[2]+')');
gr.addColorStop(1,'rgb('+L.base[0]+','+L.base[1]+','+L.base[2]+')');
g.fillStyle=gr; g.beginPath(); g.moveTo(0,SH);
for(let x=0;x<=SW;x+=8)g.lineTo(x,ridgeY(x));
g.lineTo(SW,SH); g.closePath(); g.fill();
g.fillStyle='rgba(10,18,34,0.3)'; g.beginPath();
for(let x=0;x<=SW;x+=8){
const y=ridgeY(x), y2=ridgeY(x+8);
if(y2>y){ g.moveTo(x,y); g.lineTo(x+8,y2); g.lineTo(x+8,SH); g.lineTo(x,SH); }
}
g.closePath(); g.fill();
g.fillStyle=w.dark>0.5?'rgba(190,208,235,0.8)':'rgba(240,248,255,0.92)';
g.beginPath();
for(let x=0;x<=SW;x+=8){
const y=ridgeY(x);
if(y<SH-amp*L.snow){ g.moveTo(x,y); g.lineTo(x+8,ridgeY(x+8)); g.lineTo(x+8,ridgeY(x+8)+4); g.lineTo(x,y+4); }
}
g.closePath(); g.fill();
}
const hazeCol=w.dark>0.5?'rgba(70,100,150,':'rgba(214,230,245,';
const hz=g.createLinearGradient(0,SH*0.45,0,SH);
hz.addColorStop(0,hazeCol+'0)'); hz.addColorStop(1,hazeCol+(0.14+w.fog*0.35)+')');
g.fillStyle=hz; g.fillRect(0,SH*0.45,SW,SH*0.55);
skyGradCache[key]=c; return c;
}
function drawMountains(horizonY){
const f=G.flight;
const strip=mountainStrip();
const SW=strip.width, SH=strip.height;
const off=f.lat*0.6+f.dist*0.07;
let sx=((off*DPR/2.2+canvas.width/2)%(SW/2)+(SW/2))%(SW/2);
ctx.drawImage(strip,sx,0,canvas.width,SH,0,horizonY+4-SH/DPR,W,SH/DPR);
}
const PAL={
grass:[[44,102,50],[92,168,74]], field:[[150,128,66],[205,172,96]],
water:[[18,96,160],[52,162,216]], sand:[[205,172,110],[240,220,166]],
snow:[[208,226,242],[255,255,255]], ice:[[150,198,228],[210,238,250]],
desert:[[196,148,78],[242,205,138]], canyonFloor:[[192,132,66],[226,170,96]],
canyonBase:[[158,84,28],[196,112,40]], canyonRock:[[112,56,28],[150,82,42]],
forest:[[26,74,38],[52,120,60]],
};
const palCache={};
function shadeColor(key,t,fogT){
const lvl=Math.round(clamp(t,0,1)*28);
const fl=Math.round(clamp(fogT||0,0,1)*7);
const ck=key+'|'+lvl+'|'+fl+'|'+(G.weather.dark>0.55?2:G.weather.dark>0.25?1:0);
if(palCache[ck])return palCache[ck];
const [a,b]=PAL[key], u=lvl/28;
let r=lerp(a[0],b[0],u), g=lerp(a[1],b[1],u), bl=lerp(a[2],b[2],u);
const dk=G.weather.dark;
if(dk>0.03){const m=1-dk*0.62; r=r*m+8*dk; g=g*m+12*dk; bl=bl*m+26*dk;}
if(fl>0){const fm=fl/7*0.55; const fr=dk>0.5?58:198, fg=dk>0.5?84:220, fb=dk>0.5?130:242;
r=lerp(r,fr,fm); g=lerp(g,fg,fm); bl=lerp(bl,fb,fm);}
const s='rgb('+(r|0)+','+(g|0)+','+(bl|0)+')';
palCache[ck]=s; return s;
}
function surfaceAt(d,lat){
const terr=G.route.terrain;
if(terr==='canyon'){
const cc=canyonCenter(d), beyond=Math.abs(lat-cc)-250;
if(beyond>60)return'canyonRock';
if(beyond>-40)return'canyonBase';
return'canyonFloor';
}
if(terr==='snow'){
return Math.sin(d*0.0007+lat*0.0011)>0.72?'ice':'snow';
}
if(terr==='desert')return'desert';
if(terr==='isles'){
const h=terrainHeightFt(d,lat);
if(h<=1)return'water';
if(h<26)return'sand';
return noiseSample(d*0.09,lat*0.09)>0.62?'forest':'grass';
}
const coast=coastLat(d);
if(lat<coast-160)return'water';
if(lat<coast+160)return'sand';
const field=noiseSample(d*0.05+31,lat*0.05+7);
if(field>0.66)return'field';
return noiseSample(d*0.09,lat*0.09)>0.6?'forest':'grass';
}
function groundShade(d,lat,fogT,zFar){
const key=surfaceAt(d,lat);
if(zFar>1500)return shadeColor(key,0.5,fogT);
let t=noiseSample(d*0.028,lat*0.028)*0.7+noiseSample(d*0.11+40,lat*0.11+17)*0.3;
if(key==='desert')t=clamp(t+Math.sin(d*0.004+lat*0.0016)*0.14,0,1);
if(key==='water')t=clamp(0.35+noiseSample(d*0.017+3,lat*0.034)*0.5,0,1);
return shadeColor(key,t,fogT);
}

function drawGroundDetails(horizonY){
const f=G.flight, w=G.weather, altM=f.alt/FT;
const terr=G.route.terrain;
if(w.sun>0.12){
let shN=0;
for(const c of G.clouds){
if(shN>=6)break;
const dD=c.d-f.dist; if(dD<40||dD>3200)continue;
shN++;
const p=proj(dD,c.lat-f.lat+60,-altM);
const cw=300*c.s*p.s;
ctx.save(); ctx.globalAlpha=0.16*(1-fogAlpha(dD)*0.6);
ctx.drawImage(shadowDot,p.x-cw/2,p.y-cw*0.14,cw,cw*0.28); ctx.restore();
}
}
const hasWater=(terr==='bay'||terr==='isles'||terr==='nightport');
if(hasWater&&w.sun>0.12){
const gx=W*0.78-f.lat*0.012;
ctx.fillStyle='rgba(255,240,190,'+(0.09*w.sun)+')';
ctx.beginPath(); ctx.moveTo(gx-16,horizonY+4); ctx.lineTo(gx+16,horizonY+4); ctx.lineTo(gx+120,H); ctx.lineTo(gx-120,H); ctx.closePath(); ctx.fill();
ctx.fillStyle='rgba(255,250,220,0.9)';
for(let i=0;i<90;i++){
const d=f.dist+((i*613.7)%3900)+40;
const lat=f.lat+((terrainHash2(i,7)*2-1)*1700);
if(surfaceAt(d,lat)!=='water')continue;
const p=proj(d-f.dist,lat-f.lat,-altM);
if(p.y<horizonY+2||p.y>H)continue;
const tw=0.35+0.65*Math.abs(Math.sin(G.t*2.6+i*1.7));
const nearSun=1-clamp(Math.abs(p.x-gx)/(W*0.3),0,1);
ctx.globalAlpha=tw*(0.25+0.75*nearSun)*w.sun;
const len=clamp(p.s*7,1.5,7);
ctx.fillRect(p.x-len/2,p.y,len,1.3);
}
ctx.globalAlpha=1;
if(terr!=='isles'){
ctx.strokeStyle='rgba(255,255,255,0.55)'; ctx.lineWidth=2;
ctx.beginPath(); let started=false;
for(let z=3600;z>=80;z-=160){
const d=f.dist+z;
const lat=coastLat(d)-150+Math.sin(G.t*1.6+d*0.01)*14;
const p=proj(z,lat-f.lat,-altM);
if(!started){ctx.moveTo(p.x,p.y);started=true;}else ctx.lineTo(p.x,p.y);
}
ctx.stroke();
}
}
if(terr==='snow'&&w.sun>0.1){
ctx.fillStyle='rgba(255,255,255,0.95)';
for(let i=0;i<50;i++){
const d=f.dist+((i*521.3)%3200)+40;
const lat=f.lat+((terrainHash2(i,19)*2-1)*1500);
const p=proj(d-f.dist,lat-f.lat,-altM);
if(p.y<horizonY+2||p.y>H)continue;
ctx.globalAlpha=Math.abs(Math.sin(G.t*3+i*2.3))*0.8*w.sun;
ctx.fillRect(p.x,p.y,1.6,1.6);
}
ctx.globalAlpha=1;
}
}
function drawCanyonWalls(){
const f=G.flight, altM=f.alt/FT;
for(const side of[-1,1]){
const topPts=[], botPts=[];
for(let z=4200;z>=60;z-=92){
const d=f.dist+z;
const lat=canyonCenter(d)+side*250;
const wallFt=terrainHeightFt(d,lat+side*120);
topPts.push(proj(z,lat-f.lat,wallFt/FT-altM));
botPts.push(proj(z,lat-f.lat,-altM));
}
const wg=ctx.createLinearGradient(0,H*0.40,0,H);
if(side<0){wg.addColorStop(0,'#a55e2c');wg.addColorStop(0.55,'#8f4f24');wg.addColorStop(1,'#5e3214');}
else{wg.addColorStop(0,'#7d4520');wg.addColorStop(0.55,'#6e3a18');wg.addColorStop(1,'#472410');}
ctx.fillStyle=wg; ctx.beginPath();
ctx.moveTo(topPts[0].x,topPts[0].y);
for(const p of topPts)ctx.lineTo(p.x,p.y);
for(let i=botPts.length-1;i>=0;i--)ctx.lineTo(botPts[i].x,botPts[i].y);
ctx.closePath(); ctx.fill();
ctx.fillStyle=side<0?'rgba(70,38,16,0.55)':'rgba(50,26,10,0.6)';
ctx.beginPath();
for(let i=0;i<topPts.length;i++){
const mx=topPts[i].x, my=topPts[i].y+(botPts[i].y-topPts[i].y)*0.62;
if(i===0)ctx.moveTo(mx,my);else ctx.lineTo(mx,my);
}
for(let i=botPts.length-1;i>=0;i--)ctx.lineTo(botPts[i].x,botPts[i].y);
ctx.closePath(); ctx.fill();
for(let b=0;b<5;b++){
const hf=0.16+b*0.19;
ctx.strokeStyle='rgba(255,196,130,'+(0.13+((b*37)%10)/90)+')';
ctx.lineWidth=1.6+b*0.4;
ctx.beginPath();
for(let z=4200;z>=80;z-=180){
const d=f.dist+z, lat=canyonCenter(d)+side*250;
const wallFt=terrainHeightFt(d,lat+side*120);
const p=proj(z,lat-f.lat,wallFt*hf/FT-altM);
const yy=p.y+Math.sin(d*0.01+b*2)*2;
if(z===4200)ctx.moveTo(p.x,yy);else ctx.lineTo(p.x,yy);
}
ctx.stroke();
}
for(let i=0;i<46;i++){
const z=90+((i*337)%3900);
const d=f.dist+z, lat=canyonCenter(d)+side*250;
const wallFt=terrainHeightFt(d,lat+side*120);
const hf=0.12+terrainHash2(i,side<0?61:67)*0.8;
const p=proj(z,lat-f.lat,wallFt*hf/FT-altM);
if(p.y<0||p.y>H)continue;
const s=clamp(p.s*(3+terrainHash2(i,71)*7),1,9);
ctx.fillStyle=terrainHash2(i,73)>0.5?'rgba(40,20,8,0.28)':'rgba(255,205,150,0.16)';
ctx.fillRect(p.x,p.y,s,s*0.55);
}
ctx.strokeStyle=side<0?'rgba(255,214,150,0.75)':'rgba(255,190,120,0.4)';
ctx.lineWidth=2.4; ctx.beginPath();
ctx.moveTo(topPts[0].x,topPts[0].y);
for(const p of topPts)ctx.lineTo(p.x,p.y);
ctx.stroke();
}
}
function drawCityLights(){
const f=G.flight, altM=f.alt/FT;
const rng=mulberry32(777);
ctx.save(); ctx.globalCompositeOperation='lighter';
const warm=[], cool=[];
for(let i=0;i<260;i++){
const d=f.dist+((i*173)%3800)+60;
const lat=coastLat(d)+200+rng()*1600;
const p=proj(d-f.dist,lat-f.lat,-altM);
if(p.y<H*0.44||p.y>H)continue;
const gr=clamp(p.s*7,3,13);
if(gr>6.5){ctx.globalAlpha=0.3+0.08*Math.sin(G.t*0.7+i*1.3);ctx.drawImage(softDot,p.x-gr,p.y-gr,gr*2,gr*2);}
(rng()<0.72?warm:cool).push([p.x,p.y,clamp(p.s*1.6,0.8,2.6)]);
}
ctx.restore();
for(const [pts,col] of [[warm,'rgba(255,206,120,0.95)'],[cool,'rgba(200,226,255,0.95)']]){
ctx.fillStyle=col; ctx.beginPath();
for(const q of pts){ctx.moveTo(q[0]+q[2],q[1]);ctx.arc(q[0],q[1],q[2],0,7);}
ctx.fill();
}
}


function drawGate(o,isNext){
const f=G.flight, dD=o.d-f.dist;
if(dD<-30||dD>4600)return;
const c=canyonCenter(o.d), altM=f.alt/FT;
const pL=proj(Math.max(dD,3),c-95-f.lat,-altM), pR=proj(Math.max(dD,3),c+95-f.lat,-altM);
const pT=proj(Math.max(dD,3),c-f.lat,o.ceil/FT-altM);
const pC=proj(Math.max(dD,3),c-f.lat,(o.alt-f.alt)/FT);
const col=o.state==='hit'?'#2ee66b':o.state==='missed'?'#8a93a3':'#ffb703';
ctx.save();
ctx.strokeStyle='rgba(60,36,18,0.9)'; ctx.lineWidth=clamp(pC.s*5,2,7);
ctx.beginPath(); ctx.moveTo(pL.x,pL.y); ctx.lineTo(pL.x,pT.y+6); ctx.moveTo(pR.x,pR.y); ctx.lineTo(pR.x,pT.y+6); ctx.stroke();
ctx.strokeStyle=col; ctx.globalAlpha=0.3; ctx.lineWidth=clamp(pC.s*15,5,20);
ctx.beginPath(); ctx.moveTo(pL.x,pL.y); ctx.quadraticCurveTo(pC.x,pT.y-(pC.y-pT.y)*0.25,pR.x,pR.y); ctx.stroke();
ctx.globalAlpha=1; ctx.lineWidth=clamp(pC.s*8,3,12);
ctx.beginPath(); ctx.moveTo(pL.x,pL.y); ctx.quadraticCurveTo(pC.x,pT.y-(pC.y-pT.y)*0.25,pR.x,pR.y); ctx.stroke();
ctx.strokeStyle='rgba(255,255,255,0.85)'; ctx.lineWidth=clamp(pC.s*2.2,1,3);
ctx.setLineDash([10,14]); ctx.lineDashOffset=-G.t*52;
ctx.beginPath(); ctx.moveTo(pL.x,pL.y); ctx.quadraticCurveTo(pC.x,pT.y-(pC.y-pT.y)*0.25,pR.x,pR.y); ctx.stroke();
ctx.setLineDash([]);
ctx.strokeStyle='rgba(255,255,255,0.55)'; ctx.lineWidth=2; ctx.setLineDash([8,7]);
ctx.beginPath(); ctx.moveTo(pL.x,pT.y); ctx.lineTo(pR.x,pT.y); ctx.stroke(); ctx.setLineDash([]);
ctx.fillStyle='rgba(255,255,255,0.75)';
for(let i=0;i<5;i++){
const fx=((i/5+G.t*0.12)%1);
const x=lerp(pL.x,pR.x,fx);
ctx.beginPath(); ctx.moveTo(x-4,pT.y-6); ctx.lineTo(x,pT.y-1); ctx.lineTo(x+4,pT.y-6); ctx.closePath(); ctx.fill();
}
if(isNext){ctx.fillStyle='#ffd166';ctx.beginPath();ctx.arc(pC.x,pC.y,clamp(pC.s*3.4,2,6),0,7);ctx.fill();}
ctx.restore();
}
const pillarSprites={};
function pillarSprite(rgb){
if(pillarSprites[rgb])return pillarSprites[rgb];
const c=document.createElement('canvas'); c.width=128; c.height=256;
const g=c.getContext('2d');
const gr=g.createLinearGradient(0,0,0,256);
gr.addColorStop(0,'rgba('+rgb+',0)'); gr.addColorStop(0.75,'rgba('+rgb+',0.22)'); gr.addColorStop(1,'rgba('+rgb+',0.5)');
g.fillStyle=gr;
g.beginPath(); g.moveTo(38,0); g.lineTo(90,0); g.lineTo(128,256); g.lineTo(0,256); g.closePath(); g.fill();
pillarSprites[rgb]=c; return c;
}
function lightPillar(p,topY,halfW,rgb){
ctx.drawImage(pillarSprite(rgb),p.x-halfW,topY,halfW*2,p.y-topY);
ctx.fillStyle='rgba('+rgb+',0.85)';
for(let i=0;i<7;i++){
const t=((G.t*0.35+i/7)%1);
const yy=p.y-(p.y-topY)*t;
const xx=p.x+Math.sin(G.t*2+i*2.4)*halfW*(0.25+t*0.4);
ctx.globalAlpha=(1-t)*0.8;
ctx.beginPath(); ctx.arc(xx,yy,1.8,0,7); ctx.fill();
}
ctx.globalAlpha=1;
}
function drawDropZone(o,isNext){
const f=G.flight, dD=o.d-f.dist;
if(dD<-400||dD>4600)return;
const altM=f.alt/FT;
const p=proj(Math.max(dD,3),o.lat-f.lat,-altM);
const rx=o.r*p.s, ry=o.r*p.s*0.24;
const col=o.state==='done'?'#2ee66b':o.state==='skipped'?'#8a93a3':isNext?'#ff5964':'#ffb3ab';
ctx.save();
if(isNext&&o.state==='pending'){
const top=proj(Math.max(dD,3),o.lat-f.lat,-altM+300/FT);
lightPillar(p,top.y,Math.max(rx*0.5,4),'255,89,100');
}
const pulse=isNext?1+0.05*Math.sin(G.t*4):1;
for(const [rr,cc] of [[1,col],[0.62,'#ffffff'],[0.3,col]]){
ctx.strokeStyle=cc; ctx.lineWidth=clamp(p.s*5,2,7);
ctx.beginPath(); ctx.ellipse(p.x,p.y,Math.max(rx*rr*pulse,3),Math.max(ry*rr*pulse,2),0,0,7); ctx.stroke();
}
ctx.fillStyle=col; ctx.beginPath(); ctx.arc(p.x,p.y,clamp(p.s*3.4,2,5),0,7); ctx.fill();
ctx.restore();
if(isNext&&o.state==='pending'&&G.cargo.length>0&&dD<2600&&dD>-200&&!G.crates.some(c=>!c.landed)){
const pred=predictImpact();
const pd=pred.dist-f.dist;
if(pd>0){
const pp=proj(pd,pred.lat-f.lat,-altM);
const err=Math.hypot(pred.dist-o.d,pred.lat-o.lat);
const good=err<=o.r, great=err<=40;
ctx.strokeStyle=great?'#2ee66b':good?'#ffd166':'#ffffff';
ctx.lineWidth=3;
const m=clamp(pp.s*14,8,20);
ctx.beginPath();
ctx.moveTo(pp.x-m,pp.y-m*0.4); ctx.lineTo(pp.x+m,pp.y+m*0.4);
ctx.moveTo(pp.x+m,pp.y-m*0.4); ctx.lineTo(pp.x-m,pp.y+m*0.4);
ctx.stroke();
ctx.beginPath(); ctx.ellipse(pp.x,pp.y,m*1.5,m*0.5,0,0,7); ctx.stroke();
}
}
}
function drawSurvivor(o,isNext){
const f=G.flight,dD=o.d-f.dist;
if(dD<-300||dD>4600)return;
const altM=f.alt/FT;
const p=proj(Math.max(dD,3),o.lat-f.lat,-altM);
const s=clamp(p.s*13,7,42);
ctx.save();
if(isNext&&o.state==='pending'){
const top=proj(Math.max(dD,3),o.lat-f.lat,-altM+340/FT);
lightPillar(p,top.y,Math.max(s*0.8,5),'255,140,66');
for(let i=0;i<8;i++){const t=((G.t*0.22+i/8)%1);const yy=p.y-(p.y-top.y)*t*0.75;const xx=p.x-s*0.9+Math.sin(G.t*2.2+t*8+i)*s*0.32;const rr=s*(0.34+t*0.95);ctx.save();ctx.globalAlpha=(1-t)*0.32;ctx.drawImage(softDot,xx-rr,yy-rr,rr*2,rr*2);ctx.restore();}
ctx.strokeStyle=G.winch>0?'#2ee66b':'rgba(255,209,102,0.85)';ctx.lineWidth=3.4;ctx.setLineDash([12,9]);ctx.lineDashOffset=-G.t*30;
ctx.beginPath();ctx.ellipse(p.x,p.y,230*p.s,230*p.s*0.24,0,0,7);ctx.stroke();ctx.setLineDash([]);
}
// life raft: bright orange ring, big enough to read at thumbnail size
ctx.fillStyle='#e86a1e';ctx.beginPath();ctx.ellipse(p.x,p.y,s*1.55,s*0.58,0,0,7);ctx.fill();
ctx.fillStyle='#f58a3c';ctx.beginPath();ctx.ellipse(p.x,p.y-s*0.1,s*1.3,s*0.42,0,0,7);ctx.fill();
ctx.fillStyle='#c9540f';ctx.beginPath();ctx.ellipse(p.x,p.y-s*0.06,s*0.72,s*0.2,0,0,7);ctx.fill();
ctx.fillStyle='rgba(255,220,170,0.8)';ctx.beginPath();ctx.ellipse(p.x-s*0.4,p.y-s*0.3,s*0.62,s*0.14,-0.15,0,7);ctx.fill();
// survivor in the raft, waving
ctx.fillStyle='#ff8c42';ctx.fillRect(p.x-s*0.2,p.y-s*0.95,s*0.4,s*0.72);
ctx.fillStyle='#ffd9a0';ctx.beginPath();ctx.arc(p.x,p.y-s*1.12,s*0.24,0,7);ctx.fill();
ctx.fillStyle='#ff5964';ctx.beginPath();ctx.arc(p.x,p.y-s*1.24,s*0.24,Math.PI,0);ctx.fill();
ctx.strokeStyle='#ff8c42';ctx.lineWidth=Math.max(s*0.13,2.4);ctx.lineCap='round';
const wave=Math.sin(G.t*6)*s*0.3;
ctx.beginPath();ctx.moveTo(p.x+s*0.16,p.y-s*0.85);ctx.lineTo(p.x+s*0.85,p.y-s*1.5+wave);ctx.stroke();ctx.lineCap='butt';
ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=0.5+0.4*Math.sin(G.t*9);ctx.drawImage(softDot,p.x-s*1.7,p.y-s*0.9,s*1.3,s*1.3);ctx.restore();
if(isNext&&G.winch>0.02){
const px=W/2+f.bank*1.1,py=H*0.69-f.pitch*2.4+30;
const hx=p.x+(px-p.x)*G.winch*0.82,hy=p.y+(py-p.y)*G.winch*0.82;
ctx.strokeStyle='rgba(15,25,45,0.65)';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(hx,hy);ctx.stroke();
ctx.strokeStyle='rgba(250,250,250,0.98)';ctx.lineWidth=3.6;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(hx,hy);ctx.stroke();
ctx.fillStyle='#ff8c42';ctx.fillRect(hx-s*0.3,hy,s*0.6,s*0.85);
ctx.fillStyle='#ffd9a0';ctx.beginPath();ctx.arc(hx,hy-s*0.22,Math.max(s*0.4,5),0,7);ctx.fill();
ctx.fillStyle='#ff5964';ctx.beginPath();ctx.arc(hx,hy-s*0.36,Math.max(s*0.4,5),Math.PI,0);ctx.fill();
ctx.strokeStyle='rgba(15,25,45,0.8)';ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(hx-s*0.3,hy+s*0.1);ctx.lineTo(hx+s*0.3,hy+s*0.1);ctx.stroke();
}
ctx.fillStyle='#ff7a3c';ctx.beginPath();ctx.arc(p.x-s*1.1,p.y-s*0.35,s*0.24,0,7);ctx.fill();
ctx.restore();
}
function drawPad(o,isNext){
const f=G.flight, dD=o.d-f.dist;
if(dD<-300||dD>4600)return;
const altM=f.alt/FT;
const p=proj(Math.max(dD,3),o.lat-f.lat,-altM);
const rx=120*p.s, ry=rx*0.26;
ctx.save();
ctx.fillStyle=o.state==='done'?'rgba(46,230,107,0.45)':'rgba(36,64,110,0.85)';
ctx.beginPath(); ctx.ellipse(p.x,p.y,Math.max(rx,6),Math.max(ry,3),0,0,7); ctx.fill();
ctx.strokeStyle='#ffffff'; ctx.lineWidth=clamp(p.s*4,2,6);
ctx.beginPath(); ctx.ellipse(p.x,p.y,Math.max(rx,6),Math.max(ry,3),0,0,7); ctx.stroke();
ctx.fillStyle='#ff5964'; ctx.font='900 '+clamp(p.s*26,8,30)+'px system-ui'; ctx.textAlign='center';
ctx.fillText('H',p.x,p.y+clamp(p.s*9,3,10)); ctx.textAlign='left';
if(G.weather.dark>0.3){
for(let i=0;i<8;i++){
const a=i/8*Math.PI*2;
const lx=p.x+Math.cos(a)*rx, ly=p.y+Math.sin(a)*ry;
ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=0.7;
const rr=clamp(p.s*8,3,12);
ctx.drawImage(softDot,lx-rr,ly-rr,rr*2,rr*2); ctx.restore();
}
}
if(isNext){ctx.strokeStyle='#2ee66b';ctx.lineWidth=3;ctx.setLineDash([10,8]);ctx.lineDashOffset=-G.t*30;
ctx.beginPath();ctx.ellipse(p.x,p.y,230*p.s,230*p.s*0.24,0,0,7);ctx.stroke();ctx.setLineDash([]);}
ctx.restore();
}
function drawLandmark(o,isNext){
const f=G.flight, dD=o.d-f.dist;
if(dD<-200||dD>4600)return;
const altM=f.alt/FT;
const p=proj(Math.max(dD,3),o.lat-f.lat,-altM);
const s=clamp(p.s*11,4,40);
ctx.save();
if(isNext&&o.state==='pending'){
const top=proj(Math.max(dD,3),o.lat-f.lat,-altM+320/FT);
lightPillar(p,top.y,Math.max(s*0.7,4),'76,201,240');
}
ctx.save(); ctx.globalAlpha=0.3;
ctx.drawImage(shadowDot,p.x-s*1.4,p.y-s*0.24,s*2.8,s*0.48); ctx.restore();
ctx.translate(p.x,p.y);
const dark=G.weather.dark>0.5;
if(o.landmark==='lighthouse'){
const lg=ctx.createLinearGradient(-s*0.32,0,s*0.32,0);
lg.addColorStop(0,dark?'#aebccf':'#ffffff'); lg.addColorStop(1,dark?'#7e8ea6':'#cfdceC'.toLowerCase());
ctx.fillStyle=lg; ctx.beginPath(); ctx.moveTo(-s*0.32,0); ctx.lineTo(-s*0.2,-s*2.6); ctx.lineTo(s*0.2,-s*2.6); ctx.lineTo(s*0.32,0); ctx.closePath(); ctx.fill();
ctx.fillStyle='#ef5964'; ctx.fillRect(-s*0.27,-s*1.1,s*0.54,s*0.42); ctx.fillRect(-s*0.23,-s*2.05,s*0.46,s*0.36);
ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=dark?0.9:0.4;
ctx.drawImage(softDot,-s*0.7,-s*3.45,s*1.4,s*1.4); ctx.restore();
ctx.fillStyle='#ffd166'; ctx.beginPath(); ctx.arc(0,-s*2.75,s*0.2,0,7); ctx.fill();
if(dark){const a=G.t*1.4;const bg=ctx.createLinearGradient(0,-s*2.75,Math.cos(a)*s*7,-s*2.75+Math.sin(a)*s*1.6);
bg.addColorStop(0,'rgba(255,230,150,0.4)'); bg.addColorStop(1,'rgba(255,230,150,0)');
ctx.fillStyle=bg;ctx.beginPath();ctx.moveTo(0,-s*2.75);ctx.lineTo(Math.cos(a)*s*7,-s*2.75+Math.sin(a)*s*1.6);ctx.lineTo(Math.cos(a)*s*7,-s*2.75+Math.sin(a)*s*1.6+s*0.7);ctx.closePath();ctx.fill();}
}else if(o.landmark==='ship'){
const sg=ctx.createLinearGradient(0,-s*0.5,0,0);
sg.addColorStop(0,'#6d7f99'); sg.addColorStop(1,'#39465a');
ctx.fillStyle=sg; ctx.beginPath(); ctx.moveTo(-s*1.5,0); ctx.lineTo(-s*1.2,-s*0.5); ctx.lineTo(s*1.2,-s*0.5); ctx.lineTo(s*1.5,0); ctx.closePath(); ctx.fill();
ctx.fillStyle='rgba(255,255,255,0.35)';
ctx.beginPath(); ctx.moveTo(-s*1.7,s*0.14); ctx.lineTo(s*1.7,s*0.14); ctx.lineTo(s*1.2,s*0.02); ctx.lineTo(-s*1.2,s*0.02); ctx.closePath(); ctx.fill();
ctx.fillStyle='#e8eef6'; ctx.fillRect(-s*0.4,-s*1.1,s*0.8,s*0.6);
ctx.fillStyle='#ef5964'; ctx.fillRect(s*0.5,-s*1.3,s*0.22,s*0.8);
}else if(o.landmark==='tower'){
const tg=ctx.createLinearGradient(-s*0.2,0,s*0.2,0);
tg.addColorStop(0,dark?'#a7b4c8':'#e6edf7'); tg.addColorStop(1,dark?'#6d7c92':'#aebdd2');
ctx.fillStyle=tg; ctx.fillRect(-s*0.2,-s*2.8,s*0.4,s*2.8);
ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=0.6+0.4*Math.sin(G.t*4);
ctx.drawImage(softDot,-s*0.5,-s*3.4,s,s); ctx.restore();
ctx.fillStyle='#ffd166'; ctx.beginPath(); ctx.arc(0,-s*2.9,s*0.16,0,7); ctx.fill();
ctx.strokeStyle='rgba(255,255,255,0.6)'; ctx.lineWidth=1.5;
ctx.beginPath(); ctx.moveTo(-s*0.5,-s*2.2); ctx.lineTo(s*0.5,-s*2.2); ctx.stroke();
}else if(o.landmark==='ruin'){
const rg=ctx.createLinearGradient(0,-s*2,0,0);
rg.addColorStop(0,'#e2cda6'); rg.addColorStop(1,'#a98f63');
ctx.fillStyle=rg;
ctx.fillRect(-s*0.9,-s*1.4,s*0.34,s*1.4); ctx.fillRect(-s*0.2,-s*1.9,s*0.34,s*1.9); ctx.fillRect(s*0.55,-s*1.1,s*0.34,s*1.1);
ctx.fillRect(-s*1.05,-s*2.05,s*2.1,s*0.28);
ctx.fillStyle='rgba(90,70,40,0.35)';
ctx.fillRect(-s*0.9,-s*0.5,s*0.34,2); ctx.fillRect(-s*0.2,-s*1.2,s*0.34,2);
}else if(o.landmark==='bridge'){
ctx.strokeStyle=dark?'#9db0c4':'#dbe4f0'; ctx.lineWidth=Math.max(2,s*0.14);
ctx.beginPath(); ctx.moveTo(-s*2.2,-s*0.2); ctx.quadraticCurveTo(0,-s*1.5,s*2.2,-s*0.2); ctx.stroke();
ctx.lineWidth=Math.max(1.2,s*0.07);
for(let i=-3;i<=3;i++){
const x=i*s*0.55, y=-s*0.2-Math.cos(i/3.4)*s*0.62;
ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,y); ctx.stroke();
}
}else{
const wg=ctx.createLinearGradient(-s*0.3,0,s*0.3,0);
wg.addColorStop(0,dark?'#c2cedd':'#ffffff'); wg.addColorStop(1,dark?'#8595ac':'#c9d6e6');
ctx.fillStyle=wg; ctx.beginPath(); ctx.moveTo(-s*0.3,0); ctx.lineTo(0,-s*2.2); ctx.lineTo(s*0.3,0); ctx.closePath(); ctx.fill();
ctx.strokeStyle='#ffd166'; ctx.lineWidth=Math.max(2,s*0.12);
const a=G.t*1.8;
for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(0,-s*2.2);ctx.lineTo(Math.cos(a+i*Math.PI/2)*s*0.95,-s*2.2+Math.sin(a+i*Math.PI/2)*s*0.95);ctx.stroke();}
}
ctx.restore();
if(isNext&&o.state==='pending'&&dD>0&&dD<1600){
const fr=photoFraming(o);
const bp=proj(Math.max(dD,3),o.lat-f.lat,(120-f.alt)/FT);
const bw=clamp(bp.s*90,26,120), bh=bw*0.62;
ctx.strokeStyle=fr.valid?'#2ee66b':'rgba(255,255,255,0.75)'; ctx.lineWidth=3;
const cx=bp.x, cy=bp.y;
for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
ctx.beginPath();
ctx.moveTo(cx+sx*bw,cy+sy*bh-sy*16); ctx.lineTo(cx+sx*bw,cy+sy*bh); ctx.lineTo(cx+sx*bw-sx*16,cy+sy*bh);
ctx.stroke();
}
ctx.fillStyle=fr.valid?'#2ee66b':'#fff'; ctx.font='800 13px system-ui'; ctx.textAlign='center';
ctx.fillText(fr.valid?'IN FRAME — SPACE!':(!fr.inAlt?'ALT '+o.altMin+'–'+o.altMax+' FT':!fr.inRange?'GET CLOSER':'CENTER THE TARGET'),cx,cy-bh-10);
ctx.textAlign='left';
}
}
function drawThermals(){
const f=G.flight, altM=f.alt/FT;
for(const th of G.route.thermals){
const dD=th.d-f.dist;
if(dD<-200||dD>3600)continue;
const p=proj(Math.max(dD,3),th.lat-f.lat,-altM);
const top=proj(Math.max(dD,3),th.lat-f.lat,-altM+260);
const wdt=th.r*p.s;
const desert=G.route.terrain==='desert';
for(let b=0;b<7;b++){
const t0=b/7, t1=(b+1)/7;
const y0=p.y-(p.y-top.y)*t0, y1=p.y-(p.y-top.y)*t1;
const w0=wdt*(0.3+t0*0.7), w1=wdt*(0.3+t1*0.7);
const off0=Math.sin(G.t*2.2+t0*8)*wdt*0.12, off1=Math.sin(G.t*2.2+t1*8)*wdt*0.12;
ctx.fillStyle=desert?'rgba(222,184,120,'+(0.16*(1-t0)+0.03)+')':'rgba(255,242,205,'+(0.14*(1-t0)+0.03)+')';
ctx.beginPath();
ctx.moveTo(p.x-w0+off0,y0); ctx.lineTo(p.x+w0+off0,y0);
ctx.lineTo(p.x+w1+off1,y1); ctx.lineTo(p.x-w1+off1,y1); ctx.closePath(); ctx.fill();
}
ctx.fillStyle=desert?'rgba(210,170,105,0.9)':'rgba(255,250,230,0.9)';
for(let i=0;i<9;i++){
const t=((G.t*0.3+i/9)%1);
const yy=p.y-(p.y-top.y)*t;
const xx=p.x+Math.sin(G.t*2.6+t*11+i*1.7)*wdt*(0.15+t*0.55);
ctx.globalAlpha=(1-t)*0.85;
ctx.beginPath(); ctx.arc(xx,yy,1.7,0,7); ctx.fill();
}
ctx.globalAlpha=1;
ctx.strokeStyle=desert?'rgba(190,150,90,0.75)':'rgba(255,255,255,0.65)'; ctx.lineWidth=2;
ctx.beginPath();
for(let i=0;i<=14;i++){
const t=i/14, yy=p.y-(p.y-top.y)*t;
const xx=p.x+Math.sin(G.t*2.4+t*9)*wdt*(0.2+t*0.5);
if(i===0)ctx.moveTo(xx,yy); else ctx.lineTo(xx,yy);
}
ctx.stroke();
ctx.strokeStyle='rgba(20,30,50,0.8)'; ctx.lineWidth=1.6;
for(let b=0;b<3;b++){
const a=G.t*(0.9+b*0.22)+b*2.1;
const bx=p.x+Math.cos(a)*wdt*0.55, by=p.y-(p.y-top.y)*(0.45+b*0.16)+Math.sin(a)*6;
const flap=Math.sin(G.t*9+b*2)*2.4;
ctx.beginPath(); ctx.moveTo(bx-5,by+flap); ctx.quadraticCurveTo(bx,by-3-flap,bx+5,by+flap); ctx.stroke();
}
}
}
function frontStrip(){
const key='front|'+canvas.width;
if(skyGradCache[key])return skyGradCache[key];
const c=document.createElement('canvas'); c.width=canvas.width; c.height=Math.ceil(canvas.height*0.62);
const g=c.getContext('2d');
const gr=g.createLinearGradient(0,0,0,c.height);
gr.addColorStop(0,'rgba(26,36,54,0.55)'); gr.addColorStop(0.35,'rgba(30,40,58,0.85)'); gr.addColorStop(1,'rgba(52,68,90,0.92)');
g.fillStyle=gr; g.fillRect(0,c.height*0.12,c.width,c.height*0.88);
const rng=mulberry32(777);
for(let i=0;i<34;i++){
const x=(i/33)*c.width+(rng()-0.5)*60;
const cw=(300+rng()*180), ch=cw*0.4;
g.globalAlpha=0.95; g.drawImage(cloudSprites[i%3],x-cw/2,c.height*0.1-ch*0.4,cw,ch);
g.globalAlpha=0.55; g.drawImage(cloudSprites[(i+1)%3],x-cw*0.42,c.height*0.1+ch*0.25,cw*0.84,ch*0.84);
g.globalAlpha=0.4; g.drawImage(cloudSprites[(i+2)%3],x-cw*0.3,c.height*0.55,cw*0.7,ch*0.7);
}
g.globalAlpha=1;
skyGradCache[key]=c; return c;
}
function drawFront(){
const fs=G.frontState; if(!fs||fs.crossed)return;
const f=G.flight, dD=fs.d-f.dist;
if(dD<-200||dD>4600)return;
const altM=f.alt/FT;
const pL=proj(Math.max(dD,3),-2400-f.lat,300-altM), pR=proj(Math.max(dD,3),2400-f.lat,300-altM);
const pB=proj(Math.max(dD,3),0,-altM);
ctx.save();
const gapP=proj(Math.max(dD,3),fs.gapLat-f.lat,-altM);
const gapW=fs.gapHalf*gapP.s*2;
const strip=frontStrip();
const wallH=Math.min((pB.y-pL.y)*1.18,strip.height/DPR), wallY=pB.y+6-wallH;
const srcH=strip.height, srcY=srcH-wallH*DPR, gapL=Math.max(gapP.x-gapW/2,0), gapR=gapP.x+gapW/2;
if(gapL>0)ctx.drawImage(strip,0,srcY,gapL*DPR,wallH*DPR,0,wallY,gapL,wallH);
if(gapR<W)ctx.drawImage(strip,gapR*DPR,srcY,(W-gapR)*DPR,wallH*DPR,gapR,wallY,W-gapR,wallH);
ctx.strokeStyle='rgba(190,220,255,0.4)'; ctx.lineWidth=1.4;
ctx.beginPath();
for(let i=0;i<36;i++){
const x=((i*97.3+G.t*700)%W), y=pB.y-((i*61.7+G.t*900)%(pB.y-pL.y+40));
if(Math.abs(x-gapP.x)<gapW/2)continue;
ctx.moveTo(x,y); ctx.lineTo(x+8,y+18);
}
ctx.stroke();
ctx.fillStyle='rgba(255,240,190,0.2)'; ctx.fillRect(gapP.x-gapW/2,pL.y,gapW,pB.y-pL.y);
ctx.fillStyle='#ffd166'; ctx.font='800 13px system-ui'; ctx.textAlign='center';
ctx.fillText('▼ GAP ▼',gapP.x,pL.y+18); ctx.textAlign='left';
if(Math.random()<0.014){
let bx=gapP.x+(Math.random()<0.5?-1:1)*(gapW/2+60+Math.random()*220), by=pL.y+10;
const bolt=[[bx,by]];
while(by<pB.y-8){bx+=(Math.random()-0.5)*36; by+=22+Math.random()*30; bolt.push([bx,by]);}
ctx.strokeStyle='rgba(160,195,255,0.4)'; ctx.lineWidth=6;
ctx.beginPath(); ctx.moveTo(bolt[0][0],bolt[0][1]); for(const q of bolt)ctx.lineTo(q[0],q[1]); ctx.stroke();
ctx.strokeStyle='rgba(240,246,255,0.95)'; ctx.lineWidth=2.2;
ctx.beginPath(); ctx.moveTo(bolt[0][0],bolt[0][1]); for(const q of bolt)ctx.lineTo(q[0],q[1]); ctx.stroke();
ctx.fillStyle='rgba(230,238,255,0.28)';ctx.fillRect(0,pL.y,W,pB.y-pL.y);SFX.thunder();
}
ctx.restore();
}
function drawCrate(c){
const f=G.flight, dD=c.dist-f.dist;
if(dD<-60||dD>3000)return;
const p=proj(Math.max(dD,3),c.lat-f.lat,c.altM-f.alt/FT);
const s=clamp(p.s*14,8,46);
if(!c.landed){
const sh=proj(Math.max(dD,3),c.lat-f.lat,-f.alt/FT);
const hgt=clamp(c.altM/220,0,1);
ctx.save(); ctx.globalAlpha=0.34*(1-hgt*0.55);
ctx.drawImage(shadowDot,sh.x-s*(0.8+hgt*0.7),sh.y-s*0.26,s*2*(0.8+hgt*0.7),s*0.52); ctx.restore();
}
ctx.save(); ctx.translate(p.x,p.y);
if(!c.landed)ctx.rotate(Math.sin(G.t*2.1+c.age*1.4)*0.09);
if(c.age>0.8&&!c.landed){
ctx.fillStyle='#f0525c';
ctx.beginPath(); ctx.arc(0,-s*1.15,s*1.05,Math.PI,0); ctx.closePath(); ctx.fill();
ctx.fillStyle='rgba(255,255,255,0.92)';
ctx.beginPath(); ctx.arc(0,-s*1.15,s*0.55,Math.PI,0); ctx.closePath(); ctx.fill();
ctx.strokeStyle='rgba(120,20,30,0.5)'; ctx.lineWidth=1;
for(const fx of[-0.7,-0.35,0.35,0.7]){
ctx.beginPath(); ctx.moveTo(fx*s*1.05,-s*1.15); ctx.quadraticCurveTo(fx*s*0.6,-s*1.7,0,-s*2.18); ctx.stroke();
}
ctx.strokeStyle='rgba(255,255,255,0.85)'; ctx.lineWidth=1;
ctx.beginPath(); ctx.moveTo(-s*0.9,-s*1.1); ctx.lineTo(-s*0.3,-s*0.2); ctx.moveTo(s*0.9,-s*1.1); ctx.lineTo(s*0.3,-s*0.2); ctx.stroke();
}
ctx.fillStyle='#c98d4b'; ctx.fillRect(-s*0.42,-s*0.3,s*0.84,s*0.62);
ctx.fillStyle='rgba(255,230,190,0.35)'; ctx.fillRect(-s*0.42,-s*0.3,s*0.3,s*0.62);
ctx.strokeStyle='#7c5324'; ctx.lineWidth=1.4; ctx.strokeRect(-s*0.42,-s*0.3,s*0.84,s*0.62);
ctx.beginPath(); ctx.moveTo(-s*0.42,0); ctx.lineTo(s*0.42,0); ctx.stroke();
ctx.restore();
}
function drawClouds(){
const f=G.flight, w=G.weather;
const sorted=[...G.clouds].sort((a,b)=>b.d-a.d);
let drawn=0;
for(const c of sorted){
if(drawn>=8)break;
const dD=c.d-f.dist; if(dD<20||dD>4200)continue;
const p=proj(dD,c.lat-f.lat,(c.alt-f.alt)/FT);
const cw=Math.min(340*c.s*p.s,480), ch=cw*0.42;
if(cw<26)continue;
drawn++;
const spr=(w.dark>0.4?cloudSpritesDark:cloudSprites)[Math.abs(Math.round(c.d+c.lat))%3];
ctx.save();
ctx.globalAlpha=c.a*(0.35+w.cloud*0.65)*(1-fogAlpha(dD)*0.5);
ctx.drawImage(spr,p.x-cw/2,p.y-ch/2,cw,ch);
if(w.dark>0.15&&w.dark<0.55&&w.sun>0.3){
ctx.globalCompositeOperation='lighter'; ctx.globalAlpha*=0.35;
ctx.drawImage(spr,p.x-cw/2+cw*0.06,p.y-ch/2-ch*0.05,cw,ch);
}
ctx.restore();
}
}
function drawParticles(){
const f=G.flight;
for(const p of G.particles){
const dD=p.x-f.dist; if(dD<-40||dD>2600)continue;
const s=proj(Math.max(dD,3),p.y-f.lat,(p.alt-f.alt)/FT);
const a=clamp(p.life/p.max,0,1);
const age=1-a;
if(p.kind==='trail'){
ctx.save(); ctx.globalAlpha=0.3*a;
const r=clamp(s.s*7,2,16)*(0.6+age);
ctx.drawImage(softDot,s.x-r,s.y-r,r*2,r*2); ctx.restore();
}
else if(p.kind==='dust'){
ctx.save(); ctx.globalAlpha=0.42*a;
const r=clamp(s.s*13,3,26)*(0.5+age*1.5);
ctx.drawImage(softDot,s.x-r,s.y-r*0.7,r*2,r*1.4); ctx.restore();
}
else if(p.kind==='splash'){
ctx.save(); ctx.globalAlpha=0.75*a;
const r=clamp(s.s*8,2,14);
ctx.drawImage(softDot,s.x-r,s.y-r,r*2,r*2); ctx.restore();
ctx.strokeStyle='rgba(200,235,255,'+(0.6*a)+')'; ctx.lineWidth=1.4;
ctx.beginPath(); ctx.ellipse(s.x,s.y+2,r*0.8,r*0.3,0,0,7); ctx.stroke();
}
else if(p.kind==='spark'){
ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=a;
const r=clamp(s.s*6,2,9);
ctx.drawImage(softDot,s.x-r,s.y-r,r*2,r*2); ctx.restore();
ctx.fillStyle='rgba(255,220,140,'+a+')'; ctx.fillRect(s.x-1.4,s.y-1.4,2.8,2.8);
}
else if(p.kind==='confetti'){
ctx.save(); ctx.translate(s.x,s.y); ctx.rotate(G.t*7+p.x);
ctx.globalAlpha=a; ctx.fillStyle=p.c; ctx.fillRect(-3,-2,6,4); ctx.restore();
}
}
}

function drawPlane(){
const f=G.flight;
const px=W/2+f.bank*1.1,py=H*0.69-f.pitch*2.4+(G.shake?Math.sin(G.t*47)*G.shake*3:0);
const altM=f.alt/FT;
const altT=clamp(f.alt/2400,0,1);
ctx.save();
ctx.globalAlpha=clamp(0.42-altT*0.24,0.1,0.42);
ctx.fillStyle='#0a1a30';
const sw=H*0.36*(1-altT*0.32),sx=px-W*0.028*(0.5+altT),sy=py+H*(0.145+altT*0.04);
ctx.beginPath();ctx.ellipse(sx,sy,sw*0.5,sw*0.055,0,0,7);ctx.fill();
ctx.beginPath();ctx.ellipse(sx,sy+sw*0.02,sw*0.055,sw*0.11,0,0,7);ctx.fill();
ctx.beginPath();ctx.ellipse(sx,sy+sw*0.10,sw*0.19,sw*0.035,0,0,7);ctx.fill();
ctx.restore();
if(f.gear&&G.weather.dark>0.4&&f.alt<420){const lp=proj(120,0,-altM);ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=0.32*(1-f.alt/420);ctx.drawImage(softDot,lp.x-H*0.07,lp.y-H*0.02,H*0.14,H*0.05);ctx.restore();}
if(G.view==='cockpit')return;
drawChasePlane(px,py,H*0.00155,f.bank,paint(),1,f.gear,G.cargo.length>0,f.thr);
if(G.passenger){ctx.save();ctx.translate(px,py);ctx.scale(H*0.00155,H*0.00155);ctx.fillStyle='#ff8c42';ctx.beginPath();ctx.arc(0,20,7,0,7);ctx.fill();ctx.fillStyle='#ffd166';ctx.beginPath();ctx.arc(0,11,4.4,0,7);ctx.fill();ctx.restore();}
}

function drawOtherPlanes(){
const f=G.flight;
if(G.ghost&&G.route.type==='race'&&G.screen==='play'){
const smp=G.ghost.samples;
let s=smp[smp.length-1];
for(let i=0;i<smp.length;i++){if(smp[i][0]>=G.elapsed){s=smp[i];break;}}
const dD=s[1]-f.dist;
if(dD>-160&&dD<2400){
const p=proj(Math.max(dD,3),s[2]-f.lat,(s[3]-f.alt)/FT);
drawChasePlane(p.x,p.y,clamp(p.s*0.115,0.12,0.85),s[4],{main:'#b388ff',dark:'#7e57c2',accent:'#e1bee7'},0.42,false,false,0.6);
ctx.fillStyle='rgba(179,136,255,0.9)'; ctx.font='800 11px system-ui'; ctx.textAlign='center';
ctx.fillText('GHOST',p.x,p.y-34); ctx.textAlign='left';
}
}
if(G.lead&&G.lead.active&&!G.lead.done){
const L=G.lead, dD=L.dist-f.dist;
if(dD>-80&&dD<2400){
const p=proj(Math.max(dD,3),L.lat-f.lat,(L.alt-f.alt)/FT);
const leadBank=clamp((Math.cos(L.dist*0.0009+L.phase)*260*0.0009*L.speed*KTMS)*2.2,-30,30);
drawChasePlane(p.x,p.y,clamp(p.s*0.115,0.12,0.85),leadBank,{main:'#12b5a5',dark:'#0a6e63',accent:'#ffd166'},1,false,false,0.62);
ctx.fillStyle='#06d6a0'; ctx.font='800 11px system-ui'; ctx.textAlign='center';
ctx.fillText('LEAD',p.x,p.y-34); ctx.textAlign='left';
ctx.strokeStyle='rgba(6,214,160,0.55)'; ctx.lineWidth=2; ctx.setLineDash([6,5]);
ctx.beginPath(); ctx.ellipse(p.x,p.y+16,clamp(p.s*26,10,44),clamp(p.s*10,4,18),0,0,7); ctx.stroke(); ctx.setLineDash([]);
}
}
}
function drawWeatherOverlay(){
const w=G.weather, f=G.flight;
if(w.rain>0){
const slant=windAt()*1.6+f.speed*0.02;
ctx.strokeStyle='rgba(190,220,255,'+(0.18*w.rain)+')'; ctx.lineWidth=1;
ctx.beginPath();
const n1=Math.floor(36*w.rain);
for(let i=0;i<n1;i++){
const x=((i*137.5+G.t*430)%(W+80))-40, y=((i*89.3+G.t*680)%(H+60))-30;
ctx.moveTo(x,y); ctx.lineTo(x+slant*0.6,y+11+w.rain*6);
}
ctx.stroke();
ctx.strokeStyle='rgba(210,232,255,'+(0.42*w.rain)+')'; ctx.lineWidth=1.7;
ctx.beginPath();
const n2=Math.floor(24*w.rain);
for(let i=0;i<n2;i++){
const x=((i*211.7+G.t*820)%(W+90))-45, y=((i*151.9+G.t*1250)%(H+70))-35;
ctx.moveTo(x,y); ctx.lineTo(x+slant*1.3,y+22+w.rain*14);
}
ctx.stroke();
}
if(w.snow>0){
for(const [n,spd,r0,a0] of [[110,90,1.1,0.55],[70,170,2.1,0.9]]){
ctx.fillStyle='rgba(255,255,255,'+a0+')';
ctx.beginPath();
for(let i=0;i<n;i++){
const x=((i*113.7+G.t*(spd*0.3+windAt()*9)+Math.sin(G.t*1.4+i)*14)%(W+40))-20;
const y=((i*71.3+G.t*spd)%(H+30))-15;
const r=r0+((i*7)%3)*0.5;
ctx.moveTo(x+r,y); ctx.arc(x,y,r,0,7);
}
ctx.fill();
}
}
if(w.fog>0.08){
const fk='fog|'+canvas.width;
if(!skyGradCache[fk]){
const c=document.createElement('canvas'); c.width=canvas.width; c.height=Math.ceil(canvas.height*0.32);
const g=c.getContext('2d');
const fg=g.createLinearGradient(0,0,0,c.height);
fg.addColorStop(0,'rgba(210,222,235,0.55)'); fg.addColorStop(1,'rgba(210,222,235,0)');
g.fillStyle=fg; g.fillRect(0,0,c.width,c.height);
skyGradCache[fk]=c;
}
ctx.save(); ctx.globalAlpha=w.fog;
ctx.drawImage(skyGradCache[fk],0,H*0.32,W,H*0.32); ctx.restore();
for(let i=0;i<3;i++){
const bx=((i*W*0.37+G.t*(14+windAt()*7))%(W*1.5))-W*0.25;
const by=H*(0.46+i*0.1);
ctx.save(); ctx.globalAlpha=w.fog*0.3;
ctx.drawImage(softDot,bx-W*0.22,by-H*0.05,W*0.44,H*0.1); ctx.restore();
}
}
if(G.lightning>0.55){ctx.fillStyle='rgba(235,242,255,'+((G.lightning-0.55)*0.5)+')';ctx.fillRect(0,0,W,H);}
if(G.photoFlash>0){ctx.fillStyle='rgba(255,255,255,'+(G.photoFlash*0.55)+')';ctx.fillRect(0,0,W,H);}
if(G.endFade>0){ctx.fillStyle='rgba(6,10,20,'+G.endFade+')';ctx.fillRect(0,0,W,H);}
}
const postFXCache={};
function postFXCanvas(){
const label=G.weather.label;
const key=label+'|'+canvas.width+'x'+canvas.height;
if(postFXCache[key])return postFXCache[key];
const c=document.createElement('canvas'); c.width=canvas.width; c.height=canvas.height;
const g=c.getContext('2d');
if(label==='Dusk'){
const gr=g.createLinearGradient(0,0,0,c.height);
gr.addColorStop(0,'rgba(255,150,80,0.10)'); gr.addColorStop(0.6,'rgba(255,170,90,0.05)'); gr.addColorStop(1,'rgba(60,30,60,0.10)');
g.fillStyle=gr; g.fillRect(0,0,c.width,c.height);
}else if(label==='Rain'||label==='Storm'){
g.fillStyle='rgba(70,100,140,0.08)'; g.fillRect(0,0,c.width,c.height);
}else if(label==='Night'){
const gr=g.createLinearGradient(0,0,0,c.height);
gr.addColorStop(0,'rgba(20,40,90,0.10)'); gr.addColorStop(1,'rgba(4,8,24,0.16)');
g.fillStyle=gr; g.fillRect(0,0,c.width,c.height);
}else if(label==='Snow'||label==='Fog'){
g.fillStyle='rgba(200,220,240,0.05)'; g.fillRect(0,0,c.width,c.height);
}
const vg=g.createRadialGradient(c.width/2,c.height*0.52,Math.min(c.width,c.height)*0.42,c.width/2,c.height*0.52,Math.max(c.width,c.height)*0.78);
vg.addColorStop(0,'rgba(4,8,18,0)'); vg.addColorStop(1,'rgba(4,8,18,0.34)');
g.fillStyle=vg; g.fillRect(0,0,c.width,c.height);
postFXCache[key]=c; return c;
}
function drawPostFX(){
ctx.drawImage(postFXCanvas(),0,0,W,H);
}


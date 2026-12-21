/* SKYSTRIKE Courier — audio: fully synthesized WebAudio engine/wind loops and the SFX table (no audio files). */
'use strict';
let AC=null, masterGain=null, engOsc=null, engGain=null, windSrc=null, windGain=null, muted=false;
function initAudio(){
if(AC)return;
try{
AC=new (window.AudioContext||window.webkitAudioContext)();
masterGain=AC.createGain(); masterGain.gain.value=muted?0:0.5; masterGain.connect(AC.destination);
engOsc=AC.createOscillator(); engOsc.type='sawtooth'; engOsc.frequency.value=55;
const engFilter=AC.createBiquadFilter(); engFilter.type='lowpass'; engFilter.frequency.value=420;
engGain=AC.createGain(); engGain.gain.value=0;
engOsc.connect(engFilter); engFilter.connect(engGain); engGain.connect(masterGain); engOsc.start();
const len=AC.sampleRate*2, buf=AC.createBuffer(1,len,AC.sampleRate), ch=buf.getChannelData(0);
for(let i=0;i<len;i++)ch[i]=Math.random()*2-1;
windSrc=AC.createBufferSource(); windSrc.buffer=buf; windSrc.loop=true;
const wf=AC.createBiquadFilter(); wf.type='bandpass'; wf.frequency.value=800; wf.Q.value=0.6;
windGain=AC.createGain(); windGain.gain.value=0;
windSrc.connect(wf); wf.connect(windGain); windGain.connect(masterGain); windSrc.start();
}catch(e){AC=null;}
}
function beep(freq,dur,type,vol,slideTo){
if(!AC||muted)return;
const o=AC.createOscillator(), g=AC.createGain();
o.type=type||'sine'; o.frequency.setValueAtTime(freq,AC.currentTime);
if(slideTo)o.frequency.exponentialRampToValueAtTime(slideTo,AC.currentTime+dur);
g.gain.setValueAtTime(vol||0.16,AC.currentTime);
g.gain.exponentialRampToValueAtTime(0.001,AC.currentTime+dur);
o.connect(g); g.connect(masterGain); o.start(); o.stop(AC.currentTime+dur+0.02);
}
function noiseBurst(dur,vol,freq){
if(!AC||muted)return;
const len=Math.floor(AC.sampleRate*dur), buf=AC.createBuffer(1,len,AC.sampleRate), ch=buf.getChannelData(0);
for(let i=0;i<len;i++)ch[i]=(Math.random()*2-1)*(1-i/len);
const s=AC.createBufferSource(); s.buffer=buf;
const f=AC.createBiquadFilter(); f.type='lowpass'; f.frequency.value=freq||900;
const g=AC.createGain(); g.gain.value=vol||0.25;
s.connect(f); f.connect(g); g.connect(masterGain); s.start();
}
const SFX={
ring(){beep(880,0.12,'sine',0.14);setTimeout(()=>beep(1318,0.16,'sine',0.12),70);},
ringCenter(){beep(1046,0.1,'sine',0.15);setTimeout(()=>beep(1568,0.2,'sine',0.14),60);},
gate(){beep(740,0.12,'triangle',0.15);setTimeout(()=>beep(1108,0.18,'triangle',0.13),70);},
miss(){beep(220,0.2,'triangle',0.12,160);},
drop(){noiseBurst(0.35,0.2,600);beep(300,0.3,'sine',0.08,90);},
bullseye(){[523,659,784,1046].forEach((f,i)=>setTimeout(()=>beep(f,0.22,'triangle',0.16),i*90));},
delivered(){[440,587,880].forEach((f,i)=>setTimeout(()=>beep(f,0.18,'triangle',0.13),i*80));},
thud(){noiseBurst(0.18,0.3,300);},
squeak(){noiseBurst(0.25,0.16,2400);beep(90,0.2,'sine',0.2,55);},
crash(){noiseBurst(0.7,0.4,500);beep(70,0.6,'sawtooth',0.2,35);},
warn(){beep(1175,0.09,'square',0.07);},
thunder(){noiseBurst(1.1,0.22,240);},
click(){beep(660,0.06,'sine',0.08);},
goAround(){beep(392,0.15,'triangle',0.12);setTimeout(()=>beep(392,0.15,'triangle',0.12),180);},
shutter(){noiseBurst(0.05,0.3,3200);setTimeout(()=>noiseBurst(0.05,0.22,2400),70);},
winch(){beep(520,0.07,'square',0.05,640);},
rescue(){[392,523,659,784].forEach((f,i)=>setTimeout(()=>beep(f,0.2,'triangle',0.15),i*100));},
vario(){beep(980,0.09,'sine',0.1,1240);},
engineOut(){beep(180,0.5,'sawtooth',0.18,60);noiseBurst(0.4,0.2,400);},
arrestor(){noiseBurst(0.3,0.3,1200);beep(140,0.3,'square',0.14,70);},
achieve(){[659,784,988,1318].forEach((f,i)=>setTimeout(()=>beep(f,0.24,'triangle',0.15),i*110));},
};
function toggleSound(){muted=!muted;if(masterGain)masterGain.gain.value=muted?0:0.5;document.getElementById('soundBtn').textContent=muted?'✕':'♪';}
function updateAudio(){
if(!AC)return;
const f=G.flight;
const flying=(G.screen==='play'||G.screen==='menu')&&f&&!f.onGround;
engGain.gain.value=flying&&!G.engineOut?0.028+f.thr*0.05:0;
engOsc.frequency.value=48+f.thr*46+(f.speed-100)*0.05;
windGain.gain.value=flying?clamp((f.speed-70)/500,0,0.16):0;
}

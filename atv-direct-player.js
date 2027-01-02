/* Aayush TV direct-player UI: same overlay for every direct <video>
   (Serials, Channels, Latent). Movies has its own copy in movies.html.
   Seek/play/±10/volume/captions/quality/language/speed/fullscreen,
   small "Aayush TV" centred just above the seek bar, controls +
   brand auto-hide after 2s while playing. Pause shows a little
   detail card (title/meta/synopsis where the page has it). */
(function(){"use strict";
var CSS=".atv-wrap{position:relative;background:#000;line-height:0}"
+".atv-wrap video{width:100%!important;height:100%!important;display:block}"
+".atv-ctl{position:absolute;left:0;right:0;bottom:0;z-index:15;padding:22px 10px calc(8px + env(safe-area-inset-bottom));background:linear-gradient(180deg,rgba(0,0,0,0),rgba(0,0,0,.55) 45%,rgba(0,0,0,.88));color:#fff;opacity:1;transition:opacity .25s ease;font-family:inherit;line-height:normal}"
+".atv-ctl.atv-hide{opacity:0;pointer-events:none}"
+".atv-pause{position:absolute;left:22px;bottom:118px;z-index:14;max-width:min(560px,86%);padding:16px 18px;border-radius:16px;background:linear-gradient(90deg,rgba(0,0,0,.78),rgba(0,0,0,.45) 75%,rgba(0,0,0,0));color:#fff;pointer-events:none;opacity:0;transform:translateY(8px);transition:opacity .25s ease,transform .25s ease;line-height:normal}"
+".atv-pause.atv-pause-show{opacity:1;transform:none}"
+".atv-pause-kicker{font-size:11px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;color:rgba(255,255,255,.65);margin-bottom:4px}"
+".atv-pause-title{font-size:28px;font-weight:900;line-height:1.12;text-shadow:0 2px 14px rgba(0,0,0,.8)}"
+".atv-pause-meta{margin-top:6px;font-size:13.5px;font-weight:700;color:rgba(255,255,255,.88)}"
+".atv-pause-ov{margin-top:8px;font-size:13.5px;line-height:1.5;color:rgba(255,255,255,.86);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;max-width:520px}"
+".atv-brand{text-align:center;font-size:12px;font-weight:800;letter-spacing:2px;color:rgba(255,255,255,.85);text-shadow:0 1px 6px rgba(0,0,0,.9);margin:0 0 2px;pointer-events:none}"
+".atv-seekrow{display:flex;align-items:center;gap:8px}"
+".atv-seek{flex:1 1 auto;min-width:0;height:22px;margin:0;accent-color:#ff3b3b;cursor:pointer}"
+".atv-time{flex:0 0 auto;font-size:12px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;text-shadow:0 1px 4px rgba(0,0,0,.8)}"
+".atv-row{display:flex;align-items:center;gap:2px;flex-wrap:nowrap}"
+".atv-btn{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;gap:4px;min-width:42px;min-height:42px;padding:6px 8px;border:0;border-radius:10px;background:transparent;color:#fff;font-size:12.5px;font-weight:800;cursor:pointer;line-height:1}"
+".atv-btn:hover,.atv-btn:focus-visible{background:rgba(255,255,255,.16);outline:none}"
+".atv-btn svg{width:22px;height:22px}.atv-btn.atv-on{color:#ffb3b3}"
+".atv-spacer{flex:1 1 auto;min-width:4px}"
+".atv-vol{flex:0 1 76px;min-width:44px;height:22px;margin:0 2px;accent-color:#fff;cursor:pointer}"
+".atv-menu{position:absolute;right:10px;bottom:calc(100% + 2px);z-index:16;min-width:190px;max-width:min(78vw,280px);max-height:min(52dvh,340px);overflow-y:auto;padding:8px;border-radius:14px;background:rgba(14,14,20,.96);border:1px solid rgba(255,255,255,.16);box-shadow:0 18px 50px rgba(0,0,0,.65)}"
+".atv-menu[hidden]{display:none!important}"
+".atv-cues{position:absolute;left:50%;transform:translateX(-50%);bottom:104px;z-index:14;max-width:92%;text-align:center;pointer-events:none;font-size:clamp(15px,2.2vw,24px);font-weight:700;line-height:1.35;color:#fff;text-shadow:0 2px 8px #000;white-space:pre-line}.atv-cues span{background:rgba(0,0,0,.72);padding:2px 10px;border-radius:6px}.atv-cues:empty{display:none}"
+".atv-menu h4{margin:4px 8px 6px;font-size:11px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:rgba(255,255,255,.6)}"
+".atv-opt{display:flex;align-items:center;gap:8px;width:100%;min-height:42px;padding:8px 10px;border:0;border-radius:9px;background:transparent;color:#fff;font-size:14px;font-weight:650;text-align:left;cursor:pointer}"
+".atv-opt:hover{background:rgba(255,255,255,.12)}.atv-opt .atv-check{flex:0 0 16px;text-align:center;color:#ff5c5c;font-weight:900}"
+".atv-opt[disabled]{opacity:.55;cursor:default}"
+"@media(max-width:640px){.atv-ctl{padding:18px 4px calc(4px + env(safe-area-inset-bottom))}.atv-btn{min-width:38px;padding:6px 5px;font-size:11.5px}.atv-btn svg{width:20px;height:20px}.atv-vol{flex-basis:52px;min-width:36px}.atv-time{font-size:11px}.atv-hide-sm{display:none!important}.atv-brand{font-size:11px}.atv-pause{left:10px;bottom:104px;max-width:92%;padding:12px 14px}.atv-pause-title{font-size:20px}.atv-pause-ov{-webkit-line-clamp:2;font-size:12.5px}}"
+"@media(max-width:400px){.atv-vol{flex-basis:40px;min-width:30px}.atv-btn .atv-blab{display:none}.atv-btn.atv-keep-lab .atv-blab{display:inline}}";
var st=document.createElement("style");st.textContent=CSS;document.head.appendChild(st);
var I={
play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
pause:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
back:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 5V1L6 7l6 6V9a5 5 0 1 1-5 5H5a7 7 0 1 0 7-9z"/></svg>',
fwd:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 5V1l6 6-6 6V9a5 5 0 1 0 5 5h2a7 7 0 1 1-7-9z"/></svg>',
vol:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a3.5 3.5 0 0 0-2-3.15v6.3a3.5 3.5 0 0 0 2-3.15z"/></svg>',
mute:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9H4zm14.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4L15.8 12l-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4L18.6 12z"/></svg>',
cc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.5 10.2a2.3 2.3 0 1 0 0 3.6M17.5 10.2a2.3 2.3 0 1 0 0 3.6"/></svg>',
globe:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg>',
gear:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.4 13a7.6 7.6 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-1.7-1L14.9 3h-4l-.4 2.6a7.6 7.6 0 0 0-1.7 1l-2.4-1-2 3.4L6.4 11a7.6 7.6 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 1.7 1l.4 2.6h4l.4-2.6a7.6 7.6 0 0 0 1.7-1l2.4 1 2-3.4-2-1.6zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/></svg>',
fs:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 9V4h5v2H6v3H4zm11-5h5v5h-2V6h-3V4zM4 15h2v3h3v2H4v-5zm14 0h2v5h-5v-2h3v-3z"/></svg>'};
function el(t,c,h){var n=document.createElement(t);if(c)n.className=c;if(h!=null)n.innerHTML=h;return n;}
function fmt(t){if(!isFinite(t)||t<0)t=0;t=Math.floor(t);var h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;return (h?h+":":"")+((h&&m<10?"0":"")+m)+":"+(s<10?"0":"")+s;}
function hlsFor(v){var h=window.__atvHls;return h&&h.media===v?h:(v._atvHls||null);}
function trackLabel(t,i,fallback){return t.label||t.name||t.lang||t.language||(fallback+" "+(i+1));}
function enhance(v){
 if(!v||v._atvEnhanced)return;v._atvEnhanced=true;
 var wrap=el("div","atv-wrap");
 /* preserve the video's own sizing box on the wrapper */
 var cs=getComputedStyle(v);
 wrap.style.width=cs.width;wrap.style.maxWidth="100%";wrap.style.marginInline="auto";
 if(cs.aspectRatio&&cs.aspectRatio!=="auto")wrap.style.aspectRatio=cs.aspectRatio;
 v.parentNode.insertBefore(wrap,v);wrap.appendChild(v);
 v.controls=false;v.setAttribute("playsinline","");
 var pauseCard=el("div","atv-pause");pauseCard.setAttribute("aria-hidden","true");
 pauseCard.innerHTML='<div class="atv-pause-kicker">Paused</div><div class="atv-pause-title"></div><div class="atv-pause-meta"></div><div class="atv-pause-ov"></div>';
 wrap.appendChild(pauseCard);
 var ctl=el("div","atv-ctl");ctl.setAttribute("role","group");ctl.setAttribute("aria-label","Player controls");
 ctl.appendChild(el("div","atv-brand","Aayush TV"));
 var seekRow=el("div","atv-seekrow");
 var seek=el("input","atv-seek");seek.type="range";seek.min="0";seek.max="1000";seek.value="0";seek.setAttribute("aria-label","Seek");
 var time=el("span","atv-time","0:00 / 0:00");
 seekRow.appendChild(seek);seekRow.appendChild(time);ctl.appendChild(seekRow);
 var row=el("div","atv-row");
 function btn(cls,icon,label,title){var b=el("button","atv-btn "+cls,icon+(label?'<span class="atv-blab">'+label+"</span>":""));b.type="button";b.title=title;b.setAttribute("aria-label",title);return b;}
 var play=btn("atv-play",I.play,"","Play or pause"),
     back=btn("atv-back atv-hide-sm",I.back,"10","Back 10 seconds"),
     fwd=btn("atv-fwd atv-hide-sm",I.fwd,"10","Forward 10 seconds"),
     mute=btn("atv-mute",I.vol,"","Mute or unmute"),
     vol=el("input","atv-vol"),spacer=el("span","atv-spacer"),
     cc=btn("atv-cc",I.cc,"","Captions"),
     lang=btn("atv-lang",I.globe,"","Language"),
     qual=btn("atv-qual atv-keep-lab","","<span class=\"atv-qlab\">Auto</span>","Quality"),
     gear=btn("atv-gear",I.gear,"","Settings: speed"),
     fs=btn("atv-fs",I.fs,"","Fullscreen");
 vol.type="range";vol.min="0";vol.max="100";vol.value="100";vol.setAttribute("aria-label","Volume");
 [play,back,fwd,mute,vol,spacer,cc,lang,qual,gear,fs].forEach(function(n){row.appendChild(n);});
 ctl.appendChild(row);
 var menu=el("div","atv-menu");menu.hidden=true;ctl.appendChild(menu);
 var cueBox=el("div","atv-cues");wrap.appendChild(cueBox);wrap.appendChild(ctl);
 var cueList=[],cueUrl="",cueCache={};
 function parseCues(text){var out=[];String(text||"").replace(/\r/g,"").split(/\n\n+/).forEach(function(b){var lines=b.split("\n").filter(function(l){return l.trim();});var ti=lines.findIndex(function(l){return l.indexOf("-->")>=0;});if(ti<0)return;var m=lines[ti].match(/(\d+):(\d\d):(\d\d)[.,](\d+)\s*-->\s*(\d+):(\d\d):(\d\d)[.,](\d+)/);if(!m)return;var txt=lines.slice(ti+1).join("\n").replace(/<[^>]+>/g,"").trim();if(txt)out.push({a:(+m[1])*3600+(+m[2])*60+(+m[3])+(+m[4])/1000,b:(+m[5])*3600+(+m[6])*60+(+m[7])+(+m[8])/1000,t:txt});});return out;}
 function syncCues(){var txt="";for(var i=0;i<cueList.length;i++){if(v.currentTime>=cueList[i].a&&v.currentTime<=cueList[i].b){txt=cueList[i].t;break;}if(cueList[i].a>v.currentTime)break;}cueBox.innerHTML=txt?"<span></span>":"";if(txt)cueBox.firstChild.textContent=txt;}
 function clearCues(){cueList=[];cueUrl="";cueBox.innerHTML="";}
 function loadCues(idx){var t=v.textTracks[idx];if(!t)return;var els=[].filter.call(v.querySelectorAll("track"),function(e){return e.kind==="subtitles"||e.kind==="captions";});var e=els.find(function(x){return x.label===t.label;})||els[idx];var url=e&&e.src;if(!url||url===cueUrl)return;cueUrl=url;cueList=cueCache[url]||[];if(cueList.length){syncCues();return;}fetch(url).then(function(r){return r.ok?r.text():"";}).then(function(txt){if(cueUrl!==url)return;cueList=parseCues(txt);cueCache[url]=cueList;syncCues();}).catch(function(){});}
 v.addEventListener("timeupdate",syncCues);
 var openMenu=null,hideTimer=null,seeking=false;
 function poke(){ctl.classList.remove("atv-hide");if(hideTimer)clearTimeout(hideTimer);
   hideTimer=setTimeout(function(){if(!v.paused&&!openMenu&&!seeking)ctl.classList.add("atv-hide");},2000);}
 function closeMenu(){openMenu=null;menu.hidden=true;}
 function opt(label,checked,fn,disabled){var b=el("button","atv-opt",'<span class="atv-check">'+(checked?"✓":"")+"</span><span></span>");b.type="button";b.children[1].textContent=label;if(disabled)b.disabled=true;
   b.addEventListener("click",function(){if(fn)fn();renderMenu();sync();poke();});return b;}
 function qualityList(){var h=hlsFor(v),list=[];
   if(h&&h.levels&&h.levels.length){var by={};
     h.levels.forEach(function(l,i){var lab=l.height?l.height+"p":(l.name||"Level "+(i+1));
       if(by[lab]==null||(l.bitrate||0)>(h.levels[by[lab]].bitrate||0))by[lab]=i;});
     Object.keys(by).sort(function(a,b){return (h.levels[by[b]].bitrate||0)-(h.levels[by[a]].bitrate||0);})
       .forEach(function(lab){list.push({v:by[lab],label:lab});});
     return {list:list,cur:h.autoLevelEnabled?"auto":h.currentLevel,
       btn:(h.autoLevelEnabled?"Auto · ":"")+((h.levels[h.currentLevel]||{}).height?h.levels[h.currentLevel].height+"p":(list[0]?list[0].label:""))};}
   var hh=v.videoHeight||0;
   return {list:[{v:"auto",label:hh?hh+"p":"Auto",disabled:true}],cur:"auto",btn:hh?hh+"p":"Auto"};}
 function renderMenu(){if(!openMenu)return;menu.innerHTML="";var h=hlsFor(v);
   if(openMenu==="quality"){var q=qualityList();menu.appendChild(el("h4",null,"Quality"));
     if(h&&h.levels&&h.levels.length>1)menu.appendChild(opt("Auto (highest)",q.cur==="auto",function(){try{h.nextLevel=-1;}catch(e){}}));
     q.list.forEach(function(o){menu.appendChild(opt(o.label,q.cur===o.v,function(){if(h&&o.v!=="auto")try{h.nextLevel=o.v;}catch(e){}},o.disabled));});
   }else if(openMenu==="cc"){menu.appendChild(el("h4",null,"Captions"));
     var subs=[];if(h&&h.subtitleTracks)h.subtitleTracks.forEach(function(t,i){subs.push({v:"h:"+i,label:trackLabel(t,i,"Subtitle")});});
     [].forEach.call(v.textTracks,function(t,i){if(t.kind==="subtitles"||t.kind==="captions")subs.push({v:"t:"+i,label:t.label||"Subtitles"});});
     if(!subs.length)menu.appendChild(opt("No captions on this server",false,null,true));
     var cur="off";if(h&&h.subtitleTracks&&h.subtitleTrack>=0)cur="h:"+h.subtitleTrack;
     else for(var i=0;i<v.textTracks.length;i++){var t=v.textTracks[i];if((t.kind==="subtitles"||t.kind==="captions")&&t.mode==="showing"){cur="t:"+i;break;}}
     menu.appendChild(opt("Off",cur==="off",function(){clearCues();if(h)try{h.subtitleTrack=-1;}catch(e){}
       [].forEach.call(v.textTracks,function(t){if(t.kind==="subtitles"||t.kind==="captions")t.mode="disabled";});}));
     subs.forEach(function(o){menu.appendChild(opt(o.label,cur===o.v,function(){var p=o.v.split(":"),n=+p[1];
       if(p[0]==="h"&&h){clearCues();try{h.subtitleDisplay=true;h.subtitleTrack=n;}catch(e){}}
       else{[].forEach.call(v.textTracks,function(t,i){if(t.kind==="subtitles"||t.kind==="captions")t.mode=i===n?"hidden":"disabled";});loadCues(n);}}));});
   }else if(openMenu==="lang"){menu.appendChild(el("h4",null,"Language"));var aud=[];
     if(h&&h.audioTracks&&h.audioTracks.length)aud=h.audioTracks.map(function(t,i){return{v:"h:"+i,label:trackLabel(t,i,"Language"),cur:h.audioTrack===i};}).sort(function(x,y){var r=function(l){l=String(l).toLowerCase();return /hindi/.test(l)?0:/english/.test(l)?1:2;};return r(x.label)-r(y.label);});
     else if(v.audioTracks&&v.audioTracks.length)aud=[].map.call(v.audioTracks,function(t,i){return{v:"n:"+i,label:trackLabel(t,i,"Language"),cur:!!t.enabled};});
     if(aud.length<2){menu.appendChild(opt(aud.length?aud[0].label:"Original",true,null,true));menu.appendChild(opt("Only language on this server — try another server",false,null,true));}
     if(aud.length>1)aud.forEach(function(o){menu.appendChild(opt(o.label,o.cur,function(){var p=o.v.split(":"),n=+p[1];
       if(p[0]==="h"&&h){try{h.nextAudioTrack=n;}catch(e){try{h.audioTrack=n;}catch(e2){}}}
       else if(v.audioTracks)[].forEach.call(v.audioTracks,function(t,i){t.enabled=i===n;});try{localStorage.setItem("atv-lang-pref",o.label.replace(/\s*\(.*$/,""));}catch(e){}}));});
   }else{menu.appendChild(el("h4",null,"Speed"));
     [0.5,0.75,1,1.25,1.5,2].forEach(function(x){menu.appendChild(opt(x===1?"Normal":x+"x",Math.abs((v.playbackRate||1)-x)<0.01,function(){v.playbackRate=x;}));});}
   menu.style.maxHeight=Math.max(140,wrap.clientHeight-112)+"px";menu.hidden=false;}
 function toggleMenu(w){if(openMenu===w){closeMenu();return;}openMenu=w;renderMenu();}

 function pauseMeta(){
   var title=(v.dataset&&v.dataset.title)||"";
   if(!title){var tEl=document.getElementById("playerTitle")||document.getElementById("ep-title");
     if(tEl)title=tEl.textContent.trim();}
   if(!title){var np=document.querySelector("#now-playing b");if(np)title=np.textContent.trim();}
   if(!title&&v.title)title=String(v.title).replace(/^Watch\s+/i,"").trim();
   if(!title)title=String(document.title||"").replace(/\s*[—-]\s*Aayush TV\s*$/i,"").trim();
   if(/^(episode|episode video|tv serials|channels|india's got latent)$/i.test(title))title="";
   var parts=[];
   if(v.dataset){
     if(v.dataset.episode)parts.push(v.dataset.episode);
     if(v.dataset.year)parts.push(v.dataset.year);
     if(v.dataset.rating)parts.push("★ "+v.dataset.rating);
     if(v.dataset.meta)parts.push(v.dataset.meta);
   }
   if(isFinite(v.duration)&&v.duration>60)parts.push(fmt(v.duration));
   else if(v.duration===Infinity)parts.push("● LIVE");
   var ov=(v.dataset&&(v.dataset.synopsis||v.dataset.overview||v.dataset.description))||"";
   if(!ov){var oEl=document.getElementById("playerDesc")||document.querySelector(".ep-desc,.player-desc");
     if(oEl)ov=oEl.textContent.trim();}
   ov=String(ov||"").replace(/\s+/g," ").trim();
   if(ov.length>260){var cut=ov.slice(0,260),sp=cut.lastIndexOf(" ");ov=(sp>120?cut.slice(0,sp):cut)+"…";}
   return {title:title,meta:parts.join("  ·  "),ov:ov};
 }
 function syncPause(){
   var show=!!(v.paused&&!v.ended&&(v.duration>0||v.duration===Infinity)&&
     !v.hidden&&v.style.display!=="none");
   if(!show){pauseCard.classList.remove("atv-pause-show");return;}
   var m=pauseMeta();
   if(!m.title){pauseCard.classList.remove("atv-pause-show");return;}
   pauseCard.querySelector(".atv-pause-title").textContent=m.title;
   var mEl=pauseCard.querySelector(".atv-pause-meta");
   mEl.textContent=m.meta;mEl.style.display=m.meta?"":"none";
   var oo=pauseCard.querySelector(".atv-pause-ov");
   oo.textContent=m.ov;oo.style.display=m.ov?"":"none";
   pauseCard.classList.add("atv-pause-show");
 }
 function sync(){play.innerHTML=v.paused?I.play:I.pause;
   mute.innerHTML=(v.muted||!v.volume)?I.mute:I.vol;
   if(document.activeElement!==vol)vol.value=String(Math.round((v.muted?0:v.volume)*100));
   var dur=isFinite(v.duration)?v.duration:0;
   if(!seeking){seek.value=dur?String(Math.round(v.currentTime/dur*1000)):"0";
     time.textContent=fmt(v.currentTime)+" / "+fmt(dur);}
   var q=qualityList(),ql=qual.querySelector(".atv-qlab");if(ql)ql.textContent=q.btn||"Auto";
   ctl.style.display=(v.hidden||v.style.display==="none")?"none":"";syncPause();}
 function togglePlay(){if(v.paused){var p=v.play();if(p&&p.catch)p.catch(function(){});}else v.pause();sync();}
 play.addEventListener("click",function(){togglePlay();poke();});
 back.addEventListener("click",function(){v.currentTime=Math.max(0,v.currentTime-10);poke();});
 fwd.addEventListener("click",function(){if(isFinite(v.duration))v.currentTime=Math.min(v.duration,v.currentTime+10);poke();});
 mute.addEventListener("click",function(){v.muted=!v.muted;if(!v.muted&&!v.volume)v.volume=1;sync();poke();});
 vol.addEventListener("input",function(){v.volume=+vol.value/100;v.muted=+vol.value===0;sync();poke();});
 seek.addEventListener("pointerdown",function(){seeking=true;});
 seek.addEventListener("input",function(){seeking=true;
   if(isFinite(v.duration)&&v.duration>0)time.textContent=fmt(+seek.value/1000*v.duration)+" / "+fmt(v.duration);poke();});
 seek.addEventListener("change",function(){if(isFinite(v.duration)&&v.duration>0)v.currentTime=+seek.value/1000*v.duration;seeking=false;poke();});
 cc.addEventListener("click",function(){toggleMenu("cc");poke();});
 lang.addEventListener("click",function(){toggleMenu("lang");poke();});
 qual.addEventListener("click",function(){toggleMenu("quality");poke();});
 gear.addEventListener("click",function(){toggleMenu("settings");poke();});
 fs.addEventListener("click",function(){poke();
   try{if(document.fullscreenElement){document.exitFullscreen();return;}
     if(wrap.requestFullscreen){var p=wrap.requestFullscreen();if(p&&p.catch)p.catch(function(){});return;}}catch(e){}
   if(v.webkitEnterFullscreen){v.controls=true;v.webkitEnterFullscreen();}});
 ctl.addEventListener("pointerdown",function(e){e.stopPropagation();poke();});
 ctl.addEventListener("click",function(e){e.stopPropagation();});
 wrap.addEventListener("pointermove",poke);
 wrap.addEventListener("pointerdown",function(e){poke();
   if(e.target===v)togglePlay();else if(openMenu&&!ctl.contains(e.target))closeMenu();});
 ["play","pause","timeupdate","durationchange","volumechange","loadedmetadata","ratechange","ended"]
   .forEach(function(ev){v.addEventListener(ev,sync);});
 v.addEventListener("play",poke);
 setInterval(sync,700);sync();poke();
}
function scan(){document.querySelectorAll("video#player,video#latent-video,video[data-atv-direct]")
  .forEach(enhance);}
window.atvDirectScan=scan;
setInterval(scan,600);
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",scan);else scan();
})();

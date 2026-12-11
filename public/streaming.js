/* OnlyMusic.party radio integration: AzuraCast public now-playing API */
(()=>{
"use strict";
const audio=new Audio();audio.preload="none";audio.volume=.7;
const $=id=>document.getElementById(id);
const state={config:null,station:null,request:0,timer:null,playing:false,feed:null};
const msg=text=>{if(typeof showToast==="function")showToast(text)};
function validHttps(value){try{const u=new URL(value);return u.protocol==="https:"&&!!u.hostname}catch{return false}}
function configured(){return !!state.config&&validHttps(state.config.baseUrl)}
function stationShortcode(s){return state.config?.stations?.[s?.id]||null}
function refreshButton(){
 const v=audio.paused?"▶":"❚❚";
 const label=audio.paused?"Play":"Pause";
 const buttons=[$("play"),$("jpop-play"),...document.querySelectorAll(".genre-play")];
 buttons.forEach(b=>{if(!b)return;const span=b.querySelector(".control-text");if(span){b.replaceChildren(document.createTextNode(v+" "));const l=document.createElement("span");l.className="control-text";l.textContent=label;b.append(l)}else b.textContent=v;b.setAttribute("aria-label",label+" radio")});
}
function showCover(container,artwork,fallback){
 if(!container)return;
 container.replaceChildren();
 if(validHttps(artwork)){const img=document.createElement("img");img.src=artwork;img.alt="Current song cover";img.style.cssText="width:100%;height:100%;object-fit:cover";img.onerror=()=>{container.textContent=fallback};container.append(img)}
 else container.textContent=fallback;
}
function updateMetadata(data){
 const s=state.station;
 if(!s)return;
 const now=data?.now_playing?.song;
 const title=(now?.title||"").trim(),artist=(now?.artist||"").trim();
 const album=(now?.album||"").trim(),artwork=now?.art||"";
 const playable=!!data?.is_online;
 const formatted=title&&artist?{title,artist,artwork:validHttps(artwork)?artwork:""}:null;
 if(typeof setCurrentSong==="function")setCurrentSong(formatted);
 $("current-name").textContent=formatted?title:s.name+" Radio";
 $("current-detail").textContent=formatted?artist:playable?"Live station • Waiting for metadata":"Stream offline or metadata unavailable";
 showCover($("cover"),formatted?.artwork,s.icon);
 const screen=$(s.id+"-screen");if(screen){
 const name=screen.querySelector(".station-meta h3"),by=screen.querySelector(".station-meta p"),cover=screen.querySelector(".station-cover");
 if(name)name.textContent=formatted?title:"No track information yet";
 if(by)by.textContent=formatted?(album?artist+" · "+album:artist):playable?"Tune in to listen":"Radio stream offline";
 showCover(cover,formatted?.artwork,s.icon);
 }
 const status=document.querySelector(".player-right .pill");if(status)status.textContent=playable?"LIVE RADIO":"OFFLINE";
 const endpoint=data?.station?.listen_url;
 if(validHttps(endpoint)){state.feed=endpoint}
 else if(!playable){state.feed=null}
}
async function getNowPlaying(id,number){
 if(!configured())return;
 const code=stationShortcode(state.station);
 if(!code)return;
 try{
 const base=state.config.baseUrl.replace(/\/+$/,"");
 const response=await fetch(base+"/api/nowplaying/"+encodeURIComponent(code),{cache:"no-store"});
 if(!response.ok)throw Error("Metadata HTTP "+response.status);
 const data=await response.json();
 if(number!==state.request||id!==state.station?.id)return;
 updateMetadata(data);
 }catch(e){if(number===state.request)console.warn("Radio metadata unavailable:",e.message)}
}
function stop(){audio.pause();audio.removeAttribute("src");audio.load();state.feed=null;state.playing=false;refreshButton();if(state.timer)clearInterval(state.timer);state.timer=null}
function choose(s){
 if(!s)return;
 if(s.id!==state.station?.id)stop();
 state.station=s;const number=++state.request;
 if(!configured()){
 $("current-detail").textContent="Radio server not connected yet";
 const pill=document.querySelector(".player-right .pill");if(pill)pill.textContent="SETUP NEEDED";
 return;
 }
 if(!stationShortcode(s)){msg("This station has not been configured.");return}
 getNowPlaying(s.id,number);
 state.timer=setInterval(()=>getNowPlaying(s.id,number),15000);
}
async function toggle(){
 if(!state.station){msg("Choose a radio station first.");return}
 if(!configured()){msg("Streaming is ready for setup. Add your AzuraCast HTTPS address to radio-config.json.");return}
 if(!audio.paused){audio.pause();refreshButton();return}
 if(!state.feed){await getNowPlaying(state.station.id,state.request)}
 if(!state.feed){msg("No active HTTPS stream URL was reported for this station.");return}
 try{if(audio.src!==state.feed){audio.src=state.feed}audio.volume=Number($("volume")?.value||70)/100;await audio.play();refreshButton()}
 catch(e){msg("Could not start radio playback. Check the stream URL and HTTPS settings.");console.warn(e)}
}
document.querySelectorAll('#volume,#jpop-volume,.genre-volume').forEach(slider=>{
 slider.addEventListener('input',e=>{audio.volume=Number(e.target.value)/100});
});
audio.addEventListener("play",refreshButton);audio.addEventListener("pause",refreshButton);
audio.addEventListener("error",()=>{refreshButton();if(audio.src)msg("Stream playback failed. Check station status and SSL.")});
window.OMP={choose,toggle,stop,nowPlaying:()=>getNowPlaying(state.station?.id,state.request)};
(async()=>{
 try{const r=await fetch("/radio-config.json",{cache:"no-store"});if(!r.ok)throw Error("Missing radio config");state.config=await r.json();
 if(configured()&&state.station)choose(state.station)}
 catch(e){console.warn("Radio not configured:",e.message)}
})();
})();

// The real lamp on top of the printed lighthouse. It lives on the home network and only speaks plain http, so it is asked the one way
// an https page on this iPad is allowed to ask: as if for a picture. No picture comes back, but the lamp hears the question.
const KEY='real-lamp',HOME='lighthouse.local',ok=h=>/^[a-z0-9.-]{1,60}(:\d{1,5})?$/i.test(h);
let set={host:HOME,eve:false};try{Object.assign(set,JSON.parse(localStorage.getItem(KEY)||'{}'));}catch{}if(!ok(set.host))set.host=HOME;
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(set));}catch{}};
const asked=[];
const app=window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.lamp?window.webkit.messageHandlers:null;   // inside the iPad app, which can speak to the lamp properly
export const lampHost=()=>set.host;
export function realLamp(on){if(app){app.lamp.postMessage({on:!!on,host:set.host});return;}const go=()=>{const i=new Image();asked.push(i);if(asked.length>6)asked.shift();i.src='http://'+set.host+'/set?on='+(on?1:0)+'&t='+Date.now();};go();setTimeout(go,1500);}   // twice, in case the first is lost: asking again does no harm
export const evenings=()=>set.eve;
export function lampPanel(order,say){const box=document.querySelector('#lamp');if(!box)return;const at=box.closest('.grid'),mk=(t,x,a={})=>{const e=document.createElement(t);if(x)e.textContent=x;Object.assign(e,a);return e;};
  const h=mk('h2','The real lamp'),g=mk('div','',{className:'grid'}),a=mk('button','Turn it on',{type:'button',id:'realon'}),b=mk('button','Turn it off',{type:'button',id:'realoff'}),e=mk('button','',{type:'button',id:'realeve'}),f=mk('form'),i=mk('input','',{id:'realhost',value:set.host,maxLength:64,autocomplete:'off',spellcheck:false}),s=mk('button','Save',{className:'main'});
  e.style.gridColumn='1/-1';f.style.cssText='display:flex;gap:8px;margin-top:8px';i.setAttribute('aria-label','Address of the lamp');i.setAttribute('autocapitalize','none');i.style.cssText='flex:1;min-width:0;min-height:44px;border:2px solid #cdb68c;border-radius:14px;background:#fff;color:#33261a;font:500 16px/1.2 inherit;font-family:inherit;padding:0 12px';
  const show=()=>{e.textContent=set.eve?'Light it at his dusk too: yes':'Light it at his dusk too: no';e.setAttribute('aria-pressed',set.eve);};show();
  a.onclick=()=>{order(1);say('He is off to light the real lamp');};b.onclick=()=>{order(0);say('He is off to put the real lamp out');};
  e.onclick=()=>{set.eve=!set.eve;keep();show();say(set.eve?'The real lamp will follow his evenings':'Only when you ask him');};
  f.onsubmit=q=>{q.preventDefault();const v=i.value.trim().replace(/^https?:\/\//,'').replace(/\/.*$/,'');if(!ok(v)){say('That does not look like an address');return;}set.host=i.value=v;keep();i.blur();say('Saved');};
  g.append(a,b,e);f.append(i,s);at.after(h,g,f);if(app&&app.ears){const v=mk('h2','Hey Francis'),d=mk('div','',{className:'grid'}),c=mk('button','Voice and hearing test',{type:'button',id:'ears'});c.style.gridColumn='1/-1';c.onclick=()=>app.ears.postMessage({});d.append(c);f.after(v,d);}}

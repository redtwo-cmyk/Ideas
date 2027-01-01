// What the days add up to: food in the kitchen, how Francis and Basil are doing, what is growing, and remembering it all.
export const SLOW=.445;   // how fast they get hungry and things need doing, now that the day is longer
const {min,max,exp,random}=Math,cl=(x,a=0,b=1)=>min(b,max(a,x));
export const CAP=12,ILL=150,DARK=50;   // seconds in bed at the least, and seconds of dark that make it a dark night
import {clean} from './letters.js';
export function makeGame(){
  const g={v:1,day:1,fish:2,veg:2,food:.5,energy:.9,mood:.7,bfood:.5,bmood:.7,bowl:0,wet:.2,plants:[1,1,.8,1,.55,1],phase:'day',t:0,lit:false,oil:5,timber:3,goods:0,boat:1,broken:0,season:'auto',sky:'clear',skyset:'auto',sound:true,begun:false,end:28,part:false,nFish:0,nVeg:0,nLamp:0,nMend:0,nDark:0,run:0,dark:0,late:0,faint:0,ill:0,nIll:0,music:true,jDay:0,tF:0,tV:0,log:[],btl:0,btlDay:2,nNote:0,mail:[],unread:0,letDay:1,pics:[],nPic:0,joyDay:0,joyN:0,snow:0,feast:0,trick:3,trim:0,bed:1,dishes:0,dust1:.5,dust2:.4,dust3:.3,dry1:.5,dry3:.4,ship:0,ships:0,gym:0,star:0,errs:0,pinch:0,bmade:0},fresh=JSON.stringify(g);
  const rec={},cheer={},told={},once=(k,on,m,s)=>{if(!on)told[k]=false;else if(!told[k]){told[k]=true;if(G.say)G.say(m,s||8);}};let loaded=false,dirtyT=0,db=null,doc=null,dbReady=false,busy=false;
  const G={g,rec,doing:'',more:[],
    ripe:()=>g.plants.filter(p=>p>=1).length,
    // a lift from something nice; the same thing over and over counts for less
    lift(id,a){const c=cheer[id]||0;cheer[id]=c+1;g.mood=cl(g.mood+a*.75/(1+c*.8));},
    did(id){rec[id]=0;},
    // ---- the journal: what happened, day by day, in his own words
    head:()=>G.season?`${G.season.name()}, day ${G.season.forced==='auto'?8-G.season.left():g.day}`:'Day '+g.day,
    note(t,w=0){const h=G.head(),l=g.log[g.log.length-1];if(l&&l.h===h&&l.t===t)return;g.log.push({h,t,w});if(g.log.length>70)g.log.splice(0,g.log.length-70);if(w)G.fresh=true;},
    tally(){const f=g.nFish-g.tF,v=g.nVeg-g.tV,n=(k,o,m)=>k===1?'one '+o:k+' '+m;g.tF=g.nFish;g.tV=g.nVeg;return f>0&&v>0?`Caught ${n(f,'fish','fish')} and picked ${n(v,'cabbage','cabbages')}.`:f>0?`Caught ${n(f,'fish','fish')}.`:v>0?`Picked ${n(v,'cabbage','cabbages')}.`:'';},
    wrote(){g.jDay=g.day;const S=G.sky||{},se=G.season?G.season.i:0,o=[];
      if(g.oil<1.6)o.push('Down to the last of the oil. I will not sleep well until the boat comes.','I keep listening for the boat. We need oil.');if(g.food<.35)o.push('Went to the desk hungry tonight. Must do better by the kitchen.');if(g.stock<3)o.push('The larder looks thin.');
      if(g.mood<.35)o.push('A long day. Tomorrow will be kinder.','Low spirits tonight. The light helps.');if(g.bmood<.35)o.push('Basil is sulking. I owe him a fuss.');
      if(S.storm||S.kind==='storm')o.push('The whole tower hums in this wind.','Wrote this with one eye on the glass. Quite a blow.');else if(S.kind==='rain')o.push('Rain on the windows all evening. Good for the cabbages.');else if(S.kind==='fog')o.push('Fog so thick I could hear the gulls but not see them.');
      if(!o.length||random()<.45)o.push(...[['New leaves on the oak.','The evenings are getting longer.'],['Warm enough to leave the window open tonight.','Bees in the lavender until dusk.'],['The oak is turning. Best get the jobs done before winter.','A smell of leaves and salt today.'],['Ice on the rain barrel. The lamp has a long shift ahead.','Snow on the sill. Two blankets tonight.']][se],
        'Basil sat on the page twice while I wrote this.','A quiet day. I like the quiet ones.','Tea went cold while I was watching the sea.','The lamp is lit and the kettle is on. That will do.','Counted the stairs again. Still the same number.','Basil has decided this chair is his.');
      const past=g.log.slice(-24).map(q=>q.t),q=o.filter(t=>!past.includes(t)),l=G.tally();if(l)G.note(l);G.note((q.length?q:o)[random()*(q.length||o.length)|0],1);if(G.say)G.say('Francis has written up the day in his journal',7);},
    stock:()=>g.fish+g.veg,
    add(k,n){const b=g[k];g[k]=min(CAP,b+n);return g[k]-b;},
    newDay(){const l=G.tally();if(l)G.note(l);g.day++;for(const k in cheer)cheer[k]*=.3;},
    tick(dt,asleep,lampWrong,rain=0,burning=false){
      if(!(dt>0))return;dt*=SLOW;{const k=G.sky&&G.sky.kind,s=G.season?G.season.i:0;if(!G.was)G.was={k,s,goods:g.goods};if(k!==G.was.k){if(k==='storm')G.note('Storm coming in. Everything tied down that can be.');G.was.k=k;}if(s!==G.was.s){G.was.s=s;G.note(['Spring is here. The garden can wake up.','First day of summer.','Autumn. The oak has started to turn.','Winter now. Nothing new will grow until spring.'][s]);}if(g.goods===3&&G.was.goods!==3)G.note('The supply boat came in with oil and timber.');G.was.goods=g.goods;}
      if(burning){const o=g.oil;g.oil=max(0,o-dt/100);if(o>1.5&&g.oil<=1.5)g.boat=min(g.boat,g.late?g.boat:g.day+1);}
      G.stakes(dt,asleep,burning);for(const k in rec)rec[k]+=dt;
      g.food=cl(g.food-dt/(asleep?1400:740));g.energy=cl(g.energy+(asleep?dt/55:-dt/1000));g.bfood=cl(g.bfood-dt/(asleep?1300:760));
      const want=.07+.32*cl(g.food/.45)+.22*cl(g.energy/.4)+.13*g.bmood+(lampWrong?0:.12);g.mood+=(want-g.mood)*dt/95;
      const bw=.2+.55*cl(g.bfood/.4);g.bmood+=(bw-g.bmood)*dt/200;
      g.wet=cl(g.wet-dt/260+rain*dt/40);const r=dt/(g.wet>.02?520:1100);const se=G.season?G.season.i:1;g.plants=g.plants.map((p,i)=>se>1&&p<=0?0:min(1,p+r*[1.2,1,.8,.7][se]*(.85+.06*((i*7)%6))));  // in autumn and winter a crop can finish, but a picked bed stays bare until spring
    },
    // the pull of each job right now; the highest wins
    want(phase){const S=G.sky||{},low=G.stock()<4||g.fish<1,out=low&&!S.storm&&(phase==='day'||!G.stock()),s={
        cook:G.stock()?1.75*(1-g.food)-.42:-1,out:out?.62+(G.stock()<2||(!g.fish&&g.bfood<.4)?.5:0):-1,feed:g.bfood<.5&&g.fish>0&&!g.bowl?1.45-g.bfood:-1,
        pet:.40+(.6-g.bmood)*.8+(.5-g.mood)*.3,nap:g.energy<.3?.95-g.energy:-1,press:g.oil<1.6&&g.fish>=2?.92:-1,read:.34,potter:.12,
        makebed:g.bed?1.25:-1,dishes:g.dishes?1.05:-1,sweep:(d=>d>.6?.25+.6*d:-1)(max(g.dust1,g.dust2,g.dust3)),water:(d=>d>.65?.20+.6*d:-1)(max(g.dry1,g.dry3)),play:.62+(.6-g.bmood)*.7,scope:.56,tea:.56,ship:.56,map:.44,exercise:g.gym!==g.day&&G.phase&&(G.phase()==='dawn'||G.phase()==='day')?.98:-1};
      if(S.wetOut){s.shelter=.5;s.read=.52;s.out-=.3;}
      if(phase==='dusk'||phase==='night'){s.nap=s.press=s.out=-1;s.pet-=.1;s.potter=.1;s.makebed=s.exercise=-1;s.play-=.08;s.sweep=min(s.sweep,.5);if(phase==='night'){s.scope=g.star!==g.day?1.12:-1;s.tea=s.ship=s.map=s.water=s.sweep=s.potter=s.read=s.pet=s.play=-1;s.sleep=.9;}s.cook=G.stock()&&g.food<.65?1:-1;s.sleep=phase==='night'?.8:.3;s.read=phase==='night'?.3:.6;if(g.jDay!==g.day&&!(G.lit&&!G.lit()&&g.oil>0))s.journal=1.02;}
      if(!G.stock()&&g.food<.45&&!S.storm)s.out=1.3;if(G.stock()&&g.food<.26)s.cook=4;
      for(const k in s)if(rec[k]!==undefined&&k!=='sleep')s[k]-=k==='makebed'||k==='dishes'?0:(k==='cook'||k==='feed'?.1:.42)*exp(-rec[k]/(['play','scope','tea','ship','map','read'].includes(k)?230:90));
      let b='potter',m=-9;for(const k in s){const v=s[k]+random()*.14;if(v>m){m=v;b=k;}}return b;},
    // Going without food or oil has a price, always with a warning first and always with a way back.
    stakes(dt,asleep,burning){const ph=G.phase?G.phase():'day',tap=G.touch?'Tap':'Click';
      once('oil',g.oil<=1.5,g.oil>.05?`The lamp oil is running low. ${tap} the oil cans by the stairs to boil fish into more`:'There is no lamp oil left',9);
      once('dry',burning&&g.oil<=0,'The oil has run out and the lamp has gone dark. Two fish will boil down into a can of oil',10);
      once('hungry',g.food<.22&&!asleep&&!g.ill,G.stock()?`Francis is hungry. ${tap} the stove and he will cook`:'Francis is hungry and the kitchen is empty. He needs fish or cabbages soon',9);
      once('weak',g.food<=.03&&!asleep&&!g.ill,'Francis is weak with hunger. He will fall ill if he does not eat',9);
      if(ph==='night'&&!(burning&&g.oil>0))g.dark+=dt;
      if(!g.ill){g.faint=g.food<=.03&&!asleep?g.faint+dt:max(0,g.faint-dt*2);if(g.faint>50&&!(G.eating&&G.eating())){g.faint=0;G.note('Too weak to stand. I should have eaten. Taking to my bed.');g.ill=ILL;g.nIll++;g.mood=cl(g.mood-.25);if(G.say)G.say('Francis has gone too long without food. He is ill, and has taken to his bed',11);}}
      else{g.ill=max(.01,g.ill-dt);if(g.ill<=.01&&(ph==='day'||ph==='dawn')){g.ill=0;g.food=max(g.food,.38);g.energy=max(g.energy,.7);if(G.say)G.say('Francis is back on his feet after a rest and some broth. He could do with a proper meal',9);}}},
    // the morning after: was there a light to steer by?
    morning(mend){const d=g.dark;g.dark=0;if(d<DARK){g.nLamp++;g.run++;return;}
      g.nDark++;G.note('The lamp was dark last night. That must not happen again.');g.run=0;g.mood=cl(g.mood-.2);const i=[0,1].find(k=>!mend.broken(k)),l=!g.late&&!(G.boat&&G.boat.near());if(i!==undefined)mend.snap(i,true);if(l){g.late=1;g.boat=max(g.boat,g.day+1);}
      if(G.say)G.say((i!==undefined?'With no light to steer by, a boat hit the jetty in the night':'It was a dark night, and boats kept well away')+(l?'. The supply boat will be late':''),11);},
    // the rest of a skipped night still burns oil, or stays dark
    skipped(sec,lit){const n=sec/100,u=lit&&!(g.ill&&!G.lit())?min(g.oil,n):0;g.oil-=u;g.dark+=(n-u)*100;g.food=cl(g.food-sec/1000);if(g.ill)g.ill=max(.01,g.ill-sec);},
    pack:()=>JSON.stringify({...g,at:Date.now()}),
    // Saved beside the page, and in the browser as well in case one of the two isn't there.
    apply(o,day){if(!o||o.v!==1)return false;
      if(o.begun===undefined){o.begun=true;o.part=true;o.end=28*Math.ceil((o.day||1)/28);}   // an island from before there was an ending
      for(const k in g){const a=g[k],n=o[k];if(k==='v')continue;if(k==='log'){if(Array.isArray(n))g.log=n.filter(q=>q&&typeof q.h==='string'&&typeof q.t==='string').slice(-70).map(q=>({h:q.h.slice(0,40),t:q.t.slice(0,240),w:q.w?1:0}));}else if(k==='mail')g.mail=clean(n);else if(k==='pics')g.pics=Array.isArray(n)?n.filter(q=>q&&/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(q.u)&&q.u.length<24000&&typeof q.t==='string'&&typeof q.d==='string').slice(-6).map(q=>({u:q.u,t:q.t.slice(0,60),d:q.d.slice(0,40),w:Number.isInteger(q.w)&&q.w>=0&&q.w<3?q.w:-1})):[];else if(k==='plants'){if(Array.isArray(n)&&n.length===6&&n.every(Number.isFinite))g.plants=n.map(q=>cl(q));}else if(typeof a==='number'&&Number.isFinite(n))g[k]=n;else if(typeof a===typeof n)g[k]=n;}
      for(const k of['food','energy','mood','bfood','bmood','wet'])g[k]=cl(g[k]);g.fish=cl(Math.round(g.fish),0,CAP);g.veg=cl(Math.round(g.veg),0,CAP);g.oil=cl(g.oil,0,CAP);g.timber=cl(Math.round(g.timber),0,CAP);g.goods&=3;g.oil=cl(g.oil,0,CAP);g.broken&=0x1ffff;g.boat=min(g.boat,g.day+2);if(['day','dusk','night','dawn'].includes(g.phase)){day.go(g.phase);day.t=max(0,g.t);day.lit=!!g.lit;}if(G.onload)G.onload();return true;},
    reset(day){const s=g.sound,mu=g.music;for(const k in rec)delete rec[k];for(const k in cheer)delete cheer[k];G.apply({...JSON.parse(fresh),sound:s,music:mu,begun:true},day);G.save(day);},
    async load(day){let best=null;try{best=JSON.parse(localStorage.getItem('lighthouse-screen'));}catch{}
      if(best)G.apply(best,day);loaded=true;
      try{return;doc=db.doc('save/main');const s=await doc.get();if(s.metadata&&s.metadata.fromCache&&!s.exists)return;dbReady=true;const o=s.exists?JSON.parse(s.data().state):null;if(o&&(!best||o.at>best.at)&&dirtyT<40)G.apply(o,day);}catch(e){dbReady=false;}},
    save(day){if(!loaded)return;g.phase=day.phase;g.t=Math.round(day.t);g.lit=day.lit;const s=G.pack();try{localStorage.setItem('lighthouse-screen',s);}catch{}
      if(dbReady&&!busy){busy=true;doc.set({state:s}).catch(()=>{}).finally(()=>{busy=false;});}},
    clock(dt,day){dirtyT+=dt;G.cd=(G.cd??20)-dt;if(G.cd<0){G.cd=20;G.save(day);}}};
  return G;
}
// The little card in the corner: the day, what Francis is up to, and one line if something wants doing. The rest is in the journal.
export function makeCard(G){
  const $=s=>document.querySelector(s),g=G.g,last={},set=(k,v,fn)=>{if(last[k]!==v){last[k]=v;fn(v);}};
  G.due=()=>{const d=g.boat-g.day;return g.goods?'Unloading':G.boat&&G.boat.near()?'Here now':d<=0?(['day','dawn'].includes(G.phase?G.phase():'day')?'Due today':'Due tomorrow'):d===1?'Due tomorrow':'Due in '+d+' days';};
  const need=()=>{const n=G.mend?G.mend.list.filter((_,i)=>G.mend.broken(i)).length:0,o=[];if(g.ill)o.push('Francis is ill');else if(g.food<.22)o.push('Francis is hungry');if(g.bfood<.15)o.push('Basil is hungry');if(g.oil<=0)o.push('No lamp oil left');else if(g.oil<1.6)o.push('Lamp oil is low');if(n)o.push(n+(n===1?' thing':' things')+' to mend');return o.slice(0,2).join('. ');};
  return()=>{set('day',(G.season?G.season.forced==='auto'?`${G.season.name()}, day ${8-G.season.left()} of 7`:G.season.name():'Day '+g.day)+(G.sky?' · '+G.sky.name():''),v=>$('#day').textContent=v);set('do',G.doing,v=>$('#doing').textContent=v);set('need',need(),v=>{$('#need').textContent=v;$('#need').hidden=!v;});};
}

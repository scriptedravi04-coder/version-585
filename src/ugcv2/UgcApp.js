
import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { html, ADP } from './ugcRuntime';
import * as A from './ugcAdapter';
import * as X from './ugcExtras'; // v589
import { uploadShown } from '../lib/uploadPill';
import HelpStep, { FolderSheet, linkOk } from './UgcHelpStep'; // v589: voice, a video you like, brand files
/** Opens the phone's file picker inside the tap (so mobile browsers allow it). */
function pickFiles({accept='image/*',multiple=false}={}){return new Promise(res=>{const i=document.createElement('input');i.type='file';i.accept=accept;i.multiple=multiple;i.style.display='none';
 i.onchange=()=>{res(Array.from(i.files||[]));i.remove()};document.body.appendChild(i);i.click();setTimeout(()=>{if(!i.files||!i.files.length)i.remove()},120000)})}
const sizeTxt=n=>n>1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';

/* ---------- icons ---------- */
const P={zap:'M13 2L3 14h9l-1 8 10-12h-9z',compass:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3z',nhome:'M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',nchat:'M7.9 20A9 9 0 1 0 4 16.1L2 22Z',nuser:'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',back:'M15 18l-6-6 6-6',mail:'M4 6h16v12H4zM4 7l8 6 8-6',image:'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.5h.01',check:'M5 12.5l4.5 4.5L19 7.5',plus:'M12 5v14M5 12h14',minus:'M5 12h14',x:'M6 6l12 12M18 6L6 18',chev:'M9 6l6 6-6 6',down:'M6 9l6 6 6-6',
mic:'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM19 11a7 7 0 0 1-14 0M12 18v3',play:'M8 5v14l11-7z',pause:'M7 5h4v14H7zM13 5h4v14h-4z',
info:'M12 16v-4M12 8h.01M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',lock:'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',shield:'M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z',
up:'M12 16V4M7 9l5-5 5 5M5 20h14',edit:'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',alert:'M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6A2 2 0 0 0 22 18L13.7 3.9a2 2 0 0 0-3.4 0z',
trash:'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',link:'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1',
pin:'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4-4',spark:'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
film:'M4 4h16v16H4zM8 4v16M16 4v16M4 8h4M4 16h4M16 8h4M16 16h4',tag:'M3 12V4h8l10 10-8 8zM7 8h.01',user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
grid:'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',chat:'M4 5h16v11H8l-4 4z',layers:'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',home:'M4 11l8-7 8 7v9H4z',star:'M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 6c-2.5 4.5-9.5 9-9.5 9z',save:'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',clock:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2'};
const I=(n,s=18,c='currentColor',w=2.2)=>html`<svg width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke=${c} stroke-width=${w} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${P[n]}/></svg>`;
const IF=(n,s=18,c='currentColor')=>html`<svg width=${s} height=${s} viewBox="0 0 24 24" fill=${c} aria-hidden="true"><path d=${P[n]}/></svg>`;

/* ---------- data ---------- */
/** UGC v2: Admin → Fees → UGC fees sets these (real rate + offer price). */
export function applyPlanPrices(price,mrp){PLANS.forEach(p=>{if(price&&price[p.id])p.sample=price[p.id];if(mrp&&mrp[p.id])p.mrp=mrp[p.id]})}
const PLANS=[{id:'basic',name:'Basic',who:'Any followers',d:'UGC creator',sh:'UGC creator',sample:999,mrp:2399,tag:null,ic:'film'},
{id:'pro',name:'Pro',who:'10K+ followers',d:'Micro influencer',sh:'Micro influencer',sample:2799,mrp:5000,tag:'Most picked',ic:'user'},
{id:'premium',name:'Premium',who:'100K+ followers',d:'Big influencer',sh:'Macro influencer',sample:5499,mrp:10000,tag:null,ic:'star'}];
const IG=html`<svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="igg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#FEDA75"/><stop offset=".35" stop-color="#FA7E1E"/><stop offset=".65" stop-color="#D62976"/><stop offset="1" stop-color="#4F5BD5"/></linearGradient></defs><rect x="1" y="1" width="22" height="22" rx="6.5" fill="url(#igg)"/><circle cx="12" cy="12" r="5" fill="none" stroke="#fff" stroke-width="2.2"/><circle cx="17.6" cy="6.4" r="1.4" fill="#fff"/></svg>`;
const YT=html`<svg width="17" height="12" viewBox="0 0 28 20" aria-hidden="true"><rect width="28" height="20" rx="5.5" fill="#FF0000"/><path d="M11 5.5v9l8-4.5z" fill="#fff"/></svg>`;
const EDITS=[{id:'edited',n:'Edited video',s:'Ready to post: cuts, captions, music',ic:'film'},{id:'raw',n:'Raw footage',s:'Unedited clips, your team edits',ic:'layers'},{id:'both',n:'Edited + raw',s:'Edited video + all raw clips',ic:'grid',extra:500}];
const LENS=['15','30','60','90'];
const LANGS=['Hinglish','Hindi','English'];
const REGIONAL=['Bengali','Telugu','Marathi','Tamil','Gujarati','Kannada','Malayalam','Punjabi','Odia','Bhojpuri'];
const WHERE=[{id:'home',n:'At home',s:'Bedroom, kitchen',img:'/ugc/ugc-where/home.jpg',ic:'home',op:'60% 50%'},
{id:'out',n:'Outdoor',s:'Street, park, café',img:'/ugc/ugc-where/outdoor.jpg',ic:'pin',op:'50% 45%'},
{id:'shop',n:'Office or shop',s:'Store, desk, counter',img:'/ugc/ugc-where/shop.jpg',ic:'grid',op:'55% 40%'},
{id:'green',n:'Green screen',s:'Own background later',img:'/ugc/ugc-where/green.jpg',ic:'user',green:true,op:'50% 45%'},
{id:'any',n:'Any place',s:'Creator decides · fastest to get claimed',ic:'pin',op:'50% 45%',wide:true}];
const DELIV=[{d:24,n:'24 hours',s:'Express',extra:500},{d:48,n:'48 hours',s:'Standard',extra:0},{d:72,n:'72 hours',s:'Relaxed',extra:0}];
const CATS={"Fashion":["Streetwear","Luxury","Ethnic Wear","Sustainable","Mens Fashion","Womens Fashion","Kids"],"Beauty":["Makeup","Skincare","Haircare","Fragrance","Nails","K-Beauty"],"Technology":["Smartphones","Laptops","Gaming","Gadgets","Coding","AI"],"Food":["Recipes","Restaurants","Street Food","Healthy","Baking","Beverages"],"Travel":["Budget","Luxury","Adventure","Solo","International","Domestic","Backpacking"],"Fitness & Health":["Gym","Yoga","Calisthenics","Running","CrossFit","Pilates"],"Comedy":["Standup","Skits","Memes","Parody","Reactions"],"Lifestyle":["Daily Vlogs","Minimalism","Productivity","Home Decor"],"Finance & Investing":["Stocks","Crypto","Personal Finance","Startups","Real Estate"],"Education":["UPSC","JEE/NEET","Coding","English Speaking","Languages"],"Music":["Singing","Instrumental","Hip-Hop","Classical","Independent"],"Art & Design":["Painting","Digital Art","Photography","Crafts","Calligraphy"],"Parenting":["Newborn","Toddler","Teen","Mom Vlogs"],"Sports":["Cricket","Football","Esports","Athletics","Combat"],"Gaming":["BGMI","Free Fire","Valorant","Minecraft","Game Dev"],"Spiritual & Wellness":["Yoga","Meditation","Devotional","Astrology","Mental Health","Nutrition","Sleep","Self-care"],"Automotive":["Cars","Bikes","EVs","Reviews"],"Books":["Fiction","Self-help","Reviews","Poetry"],"Real Estate":["Commercial","Residential","Rentals"],"Business & Startups":["Entrepreneurship","Marketing","SaaS","E-commerce"],"Dance":["Hip-hop","Classical","Contemporary","Choreography"]};
const CATCOUNT={"Fashion":1840,"Beauty":2210,"Technology":960,"Food":1430,"Lifestyle":1720,"Fitness & Health":880,"Travel":740,"Comedy":1120,"Parenting":410,"Education":520};
const AGES=['18–24','25–34','35–45','45+'];
const WEAR=[{id:'smart',n:'Smart casual'},{id:'formal',n:'Formal'},{id:'ethnic',n:'Ethnic'},{id:'gym',n:'Gym wear'},{id:'home',n:'Home wear'},{id:'any',n:'Their choice'}];
const COLORS=[['White','#FFFFFF'],['Black','#111111'],['Beige','#E8D7B9'],['Pastel','#F9C5D5'],['Red','#DC2626'],['Blue','#2563EB'],['Green','#16A34A'],['Yellow','#FACC15']];
const CITIES=['Anywhere in India','Delhi NCR','Mumbai','Bengaluru','Jaipur','Hyderabad','Pune','Kolkata','Chennai','Ahmedabad','Lucknow','Chandigarh'];
const LOGOPOS=[{id:'tl',n:'Top left'},{id:'tr',n:'Top right'},{id:'c',n:'Center'},{id:'end',n:'End card only'},{id:'none',n:'No logo'}];
const DOS=['Show the label clearly','Use the product on camera','Natural daylight','Say the price'];
const DONTS=['No other brands in frame','No heavy filters','No music with copyright','Don\'t film in the dark'];
const REASONS=['Blurry / low quality','Logo missing','Wrong dressing','Product not shown','Script missed','Bad sound'];
const STEPN=['Video','Product','Brand','Creator','Pay'];
const blankVid=()=>({plan:null,edit:'edited',collab:false,len:'30',lang:'Hinglish',shape:'portrait',where:null,deliv:48});

const init=()=>({screen:'home',dir:'f',count:1,same:true,split:null,vi:0,briefs:[],av:0,vids:[blankVid()],
 product:{type:'physical',name:'',cat:null,price:'',photos:[],voice:null,get:null,link:'',benefits:[]},
 brand:{logo:null,files:[],pos:'tr',voice:null,lines:[],dos:[],donts:[],ref:''},
 creator:{people:1,gender:null,ages:[],wear:null,colors:{},city:'Anywhere in India'},
 coupon:'',couponOk:null,tried:{},fromReview:false,
 up:{file:null,phase:'idle',checks:[],ticks:{},sent:false},
 ship:{addr:false,shipped:false,got:false,courier:'Delhivery',awb:''},
 rv:{rounds:3,asked:null,approved:false,playing:false}});

const SAMPLE=s=>({...s,count:2,same:true,vids:[{plan:'pro',edit:'edited',collab:true,len:'30',lang:'Hinglish',shape:'portrait',where:'home',deliv:48},{plan:'pro',edit:'edited',collab:true,len:'30',lang:'Hinglish',shape:'portrait',where:'home',deliv:48}],
 product:{type:'physical',name:'Glow Vitamin C Serum',cat:'Beauty › Skincare',price:'799',photos:[1,2],voice:{dur:2},get:'ship',link:'glowbotanics.in/serum',benefits:['Brighter skin in 7 days','Light, not sticky','Made in India']},
 brand:{logo:{name:'glow-logo.png'},files:[],pos:'tr',voice:null,lines:['Use code GLOW10 for 10% off'],dos:['Show the label clearly'],donts:['No other brands in frame'],ref:''},
 creator:{people:1,gender:'female',ages:['18–24','25–34'],wear:'smart',colors:{Pastel:'wear',Black:'avoid'},city:'Anywhere in India'}});

/* ---------- money ---------- */
const inr=n=>'₹'+Math.round(n).toLocaleString('en-IN');
function quote(s){
 const vids=s.same?Array.from({length:s.count},()=>s.vids[0]):s.vids;
 let videos=0,mrp=0,extraP=0,fast=0,raw=0;
 vids.forEach(v=>{const p=PLANS.find(x=>x.id===v.plan);videos+=p?p.sample:0;mrp+=p?p.mrp:0;extraP+=(s.creator.people-1)*1000;if(v.deliv===24)fast+=500;if(v.edit==='both')raw+=500});
 const pp=s.product.get==='buy'&&s.product.type==='physical'?Math.max(0,Math.min(50000,parseInt(String(s.product.price||'').replace(/[^0-9]/g,''),10)||0)):0;
 const prod=pp*vids.length; // Ravi 21 Dec: creator buys it → brand pays the product price now, passed to the creator in full (no fee)
 const sub=videos+extraP+fast+raw, fee=0, gst=0; // same as the server quote: no GST until Admin turns it on
 const credit=0, coup=s.couponOk?100:0;
 return {vids,videos,mrp,extraP,fast,sub,fee,gst,credit,coup,total:Math.max(0,sub+fee+gst-credit-coup)+prod,anyFast:fast>0,raw,prod,pp};
}

/* ---------- validation ---------- */
function clarity(s){const p=s.product,b=s.brand,c=s.creator;const items=[
 [p.photos.length>=2,'Add a 2nd product photo',2],[!!p.voice,'Record how to say the product name',2],[p.benefits.length>=2,'Add one more point the video should say',2],[!!p.link,'Add a website or Amazon link',2],
 [!!b.logo,'Upload your logo',3],[b.lines.length>0,'Add a line the creator must say',3],[b.dos.length>0,"Add a do",3],[b.donts.length>0,"Add a don't",3],[!!b.ref,'Share a video you like',3],
 [!!c.wear,'Pick what they should wear',4],[Object.keys(c.colors).length>0,'Pick colours to wear or avoid',4]];
 const done=items.filter(x=>x[0]).length;const pct=Math.round(40+60*done/items.length);const left=items.filter(x=>!x[0]);const tip=(left[0]||[0,null])[1];return{pct,tip,left}}
function vidMissing(v){const m=[];if(!v.plan)m.push(['plan','Pick a plan']);if(!v.len)m.push(['len','Pick the length']);if(!v.lang)m.push(['lang','Pick the language']);if(!v.shape)m.push(['shape','Pick the video shape']);if(!v.where)m.push(['where','Pick where to shoot']);if(!v.deliv)m.push(['deliv','Pick delivery time']);return m}
function missing(s,step){
 if(step===1){const list=s.same?[s.vids[0]]:s.vids;for(let i=0;i<list.length;i++){const m=vidMissing(list[i]);if(m.length)return m.map(x=>({key:x[0],label:x[1],vid:i}))}return[]}
 const m=[];
 if(step===2){const p=s.product;if(!p.name.trim())m.push({key:'pname',label:'Add the product name'});if(!p.cat)m.push({key:'pcat',label:'Pick a category'});
  if(p.type==='physical'&&!p.price)m.push({key:'pprice',label:'Add the price'});if(!p.photos.length)m.push({key:'pphotos',label:'Add at least 1 product photo'});
  if(p.type==='physical'&&!p.get)m.push({key:'pget',label:'Choose how the creator gets it'});if(!p.benefits.length)m.push({key:'pben',label:'Add at least 1 thing the video should say'})}
 if(step===3){if(!s.brand.logo)m.push({key:'logo',label:'Upload your brand logo'})}
 if(step===4){const c=s.creator;if(!c.gender)m.push({key:'gender',label:'Pick gender'});if(!c.ages.length)m.push({key:'age',label:'Pick at least 1 age group'});if(!c.wear)m.push({key:'wear',label:'Pick what they should wear'})}
 return m;
}

/* ---------- small components ---------- */
function Seg({opts,val,on}){
 const i=Math.max(0,opts.findIndex(o=>o[0]===val));const has=opts.some(o=>o[0]===val);
 return html`<div class="seg" role="radiogroup">${has&&html`<div class="knob" style=${`left:calc(4px + ${i} * (100% - 8px) / ${opts.length});width:calc((100% - 8px) / ${opts.length})`}></div>`}
 ${opts.map(o=>html`<button type="button" role="radio" aria-checked=${val===o[0]} class=${val===o[0]?'on':''} onClick=${()=>on(o[0])}>${o[1]}</button>`)}</div>`;
}
function Stepper({val,min=1,max=10,on,label}){
 return html`<div class="stepper"><button type="button" aria-label=${'Fewer '+label} disabled=${val<=min} onClick=${()=>on(val-1)}>${I('minus',18)}</button><span key=${val} style="animation:ybw-pop .25s">${val}</span><button type="button" aria-label=${'More '+label} disabled=${val>=max} onClick=${()=>on(val+1)}>${I('plus',18)}</button></div>`;
}
function Card({k,title,req,opt,done,err,shakeK,children,sub}){
 return html`<section class=${'card'+(err?' err':'')+(shakeK===k?' shake':'')} data-k=${k}>
 <div class="lbl"><div><b style="display:flex;align-items:center;gap:8px">${title}</b>${sub&&html`<div class="psub" style="margin-top:2px">${sub}</div>`}</div>${done?html`<span class="sec-ok">${I('check',12,'#fff',3.5)}</span>`:req?html`<span class="req">Required</span>`:opt?html`<span class="opt">Optional</span>`:null}</div>
 ${children}${err&&html`<div class="errt">${I('alert',15)} ${err}</div>`}</section>`;
}
function Voice({val,on,what}){
 const [st,setSt]=useState(val?'done':'idle');const [t,setT]=useState(0);const [play,setPlay]=useState(false);
 useEffect(()=>{if(st!=='rec')return;setT(0);const iv=setInterval(()=>setT(x=>x+1),1000);const to=setTimeout(()=>{setSt('done');on({dur:3})},3200);return()=>{clearInterval(iv);clearTimeout(to)}},[st]);
 useEffect(()=>{if(!play)return;const to=setTimeout(()=>setPlay(false),2200);return()=>clearTimeout(to)},[play]);
 const bars=Array.from({length:22},(_,i)=>html`<i style=${`animation-delay:${(i%7)*.09}s;--h:${6+((i*37)%18)}px`}></i>`);
 if(st==='rec')return html`<div class="mic"><button type="button" class="micb rec" aria-label="Stop" onClick=${()=>{setSt('done');on({dur:Math.max(1,t)})}}>${IF('pause',18,'#fff')}</button><div class="wave rec">${bars}</div><b style="font:700 14px 'DM Sans';color:#EF4444">0:0${t}</b></div>`;
 if(st==='done'&&val)return html`<div class="mic"><button type="button" class="micb" aria-label=${play?'Pause':'Play'} onClick=${()=>setPlay(!play)}>${play?IF('pause',18,'#fff'):IF('play',18,'#fff')}</button><div class=${'wave'+(play?'':' still')}>${bars}</div><span style="font:600 13px 'DM Sans';color:var(--mut)">0:0${val.dur}</span><button type="button" class="icbtn" style="width:34px;height:34px;box-shadow:none;background:#F2F2F7" aria-label="Record again" onClick=${()=>{on(null);setSt('rec')}}>${I('mic',16)}</button></div>`;
 return html`<div class="mic"><button type="button" class="micb" aria-label=${'Record '+what} onClick=${()=>setSt('rec')}>${I('mic',20,'#fff')}</button><div><b style="display:block;font:700 14px 'DM Sans'">Tap and say ${what}</b><span style="font:500 12.5px 'DM Sans';color:var(--mut)">So creators say it the right way</span></div></div>`;
}
function ListAdd({items,on,ph,sug,icon,tone}){
 const [v,setV]=useState('');const add=t=>{t=(t||'').trim();if(!t||items.includes(t))return;on([...items,t]);setV('')};
 return html`<div class=${tone?'tone-'+tone:''}>${items.map((it,i)=>html`<div class="list-item" key=${it}>${icon}<span class="t">${it}</span><button type="button" aria-label="Remove" onClick=${()=>on(items.filter((_,j)=>j!==i))}>${I('x',16,'#9CA3AF')}</button></div>`)}
 <div class="addrow"><input class="inp" value=${v} placeholder=${ph} onInput=${e=>setV(e.target.value)} onKeyDown=${e=>{if(e.key==='Enter')add(v)}}/><button type="button" class="addbtn" onClick=${()=>add(v)}>${tone?I('plus',16,'currentColor',2.6):null}Add</button></div>
 ${sug&&html`<div class="chips" style="margin-top:10px">${sug.filter(x=>!items.includes(x)).map(x=>html`<button type="button" class="sug" onClick=${()=>add(x)}>${I('plus',13)} ${x}</button>`)}</div>`}</div>`;
}
function Ripple({cls,onClick,children,disabled,label,style}){
 const [r,setR]=useState([]);
 return html`<button type="button" aria-label=${label} class=${cls} style=${style} onClick=${e=>{const b=e.currentTarget.getBoundingClientRect();const id=Date.now();setR(x=>[...x,{id,x:e.clientX-b.left,y:e.clientY-b.top}]);setTimeout(()=>setR(x=>x.filter(y=>y.id!==id)),600);if(!disabled&&!/\bdim\b/.test(cls||''))buzz('tap');onClick&&onClick(e)}} aria-disabled=${disabled}>
 ${r.map(p=>html`<span class="rip" key=${p.id} style=${`left:${p.x-40}px;top:${p.y-40}px;width:80px;height:80px`}></span>`)}${children}</button>`;
}

/* ---------- app ---------- */
function App({start='home',startState=null}={}){useShow();
 const [s,setS]=useState(()=>({...init(),...(startState||{}),screen:start}));const [sheet,setSheet]=useState(null);const [closing,setClosing]=useState(false);
 const [toast,setToast]=useState(null);const [shakeK,setShakeK]=useState(null);const [busy,setBusy]=useState(false);
 const [prices,setPrices]=useState(true);const compare=false;
 const scRef=useRef();
 const [saved,setSaved]=useState(false);const [couponOpen,setCouponOpen]=useState(false);const [scrolled,setScrolled]=useState(false);
 useEffect(()=>{if(!saved)return;const t=setTimeout(()=>setSaved(false),2200);return()=>clearTimeout(t)},[saved]);
 useEffect(()=>{setScrolled(false);const el=scRef.current;if(!el)return;const f=()=>setScrolled(el.scrollTop>8);el.addEventListener('scroll',f,{passive:true});return()=>el.removeEventListener('scroll',f)},[s.screen]);
 const up=f=>setS(x=>({...x,...f(x)}));
 const say=(t,icon='check')=>{if(icon==='alert')buzz('err');setToast({t,icon,k:Date.now()})};
 useEffect(()=>{if(!toast)return;const to=setTimeout(()=>setToast(null),2400);return()=>clearTimeout(to)},[toast]);
 const go=(screen,dir='f')=>{if(screen==='posted'||screen==='c_claimed'||screen==='c_paid')buzz('ok');setS(x=>({...x,screen,dir}));setTimeout(()=>{scRef.current&&(scRef.current.style.scrollBehavior='auto',scRef.current.scrollTop=0,scRef.current.style.scrollBehavior='')},10)};
 const open=x=>{setClosing(false);setSheet(x)};
 const close=()=>{setClosing(true);setTimeout(()=>{setSheet(null);setClosing(false)},220)};
 const step=({s1:1,s2:2,s3:3,s4:4,s5:5})[s.screen]||0;
 const P$=(n)=>prices?inr(n):'₹[PRICE]';
 const q=quote(s);

 const V=s.same?s.vids[0]:s.vids[s.av]; const vi=s.same?0:s.av;
 const scrollNext=k=>setTimeout(()=>{const sc=scRef.current;if(!sc)return;const el=sc.querySelector(`[data-k="${k}"]`);let nx=el&&el.nextElementSibling;while(nx&&!nx.matches('section,.more,div'))nx=nx.nextElementSibling;if(!nx)return;const top=nx.getBoundingClientRect().top-sc.getBoundingClientRect().top;if(top>sc.clientHeight*.55)sc.scrollTo({top:sc.scrollTop+top-70,behavior:'smooth'})},280);
 const AUTO=['plan','edit','len','lang','shape','where','deliv'];
 const setV=(k,v)=>{if(AUTO.includes(k))scrollNext(k);setV0(k,v)};
 const setV0=(k,v)=>up(x=>{const vids=x.vids.map((o,i)=>i===vi?{...o,[k]:v}:o);return{vids}});
 const setCount=n=>up(x=>{let vids=[...x.vids];while(vids.length<n)vids.push({...vids[0]});vids=vids.slice(0,n);return{count:n,vids,av:Math.min(x.av,n-1)}});
 const setP=(k,v)=>up(x=>({product:{...x.product,[k]:v}}));
 const setB=(k,v)=>up(x=>({brand:{...x.brand,[k]:v}}));
 const setC=(k,v)=>{if(k==='gender'||k==='wear')scrollNext(k==='gender'?'gender':'wear');up(x=>({creator:{...x.creator,[k]:v}}))};
 const tried=s.tried[step];
 const miss=step&&step<5?missing(s,step):[];
 const errOf=k=>{if(!tried)return null;const m=miss.find(x=>x.key===k&&(step!==1||s.same||x.vid===s.av));return m?m.label:null};

 const next=()=>{
  if(step<5){const m=missing(s,step);
   if(m.length){up(x=>({tried:{...x.tried,[step]:true}}));
    const f=m[0];if(step===1&&!s.same&&f.vid!==s.av)up(()=>({av:f.vid}));
    setTimeout(()=>{const el=scRef.current&&scRef.current.querySelector(`[data-k="${f.key}"]`);if(el){const sc=scRef.current;sc.scrollTo({top:sc.scrollTop+el.getBoundingClientRect().top-sc.getBoundingClientRect().top-12,behavior:'smooth'})}setShakeK(null);requestAnimationFrame(()=>setShakeK(f.key));setTimeout(()=>setShakeK(null),500)},30);
    say(f.label+(m.length>1?` · ${m.length-1} more`:''),'alert');return}
   if(s.fromQuick){up(()=>({fromQuick:false}));go('q3','f');return}
   if(s.fromReview){up(()=>({fromReview:false}));go('s5','f');return}
   go('s'+(step+1),'f')}
 };
 const backStep=()=>{if(step===5&&s.quick){go('wz','b');return}if(step===1){if(s.vids.some(v=>v.plan)||s.product.name)say('Draft saved automatically. Finish it from My briefs.');go('home','b');return}else go('s'+(step-1),'b')};
 const edit=st=>{up(()=>({fromReview:true}));go('s'+st,'b')};
 const pay=()=>{setBusy(true);setTimeout(()=>{setBusy(false);go('posted','up')},1600)};

 /* ----- screens ----- */
 const left=step>=5?'Last step':`About ${Math.max(1,Math.ceil((6-step)*0.6))} min left`;
 const Top=()=>html`<div class=${'top'+(scrolled?' sh':'')}><div class="toprow">
  <button type="button" class="icbtn" aria-label=${step===1?'Close':'Back'} onClick=${backStep}>${I('back',20)}</button>
  <div class="ttl"><b>New UGC brief</b><span>${s.quick&&step===5?'Last step · review & pay':`Step ${step} of 5 · ${left}`}</span></div>
  <button type="button" class=${'savebtn'+(saved?' ok':'')} aria-live="polite" onClick=${()=>{setSaved(true);say('Draft saved. Finish it any time from My briefs.')}}>${saved?html`<span class="sv" key="ok">${I('check',15,'currentColor',3)} Saved</span>`:html`<span class="sv" key="s">${I('save',15)} Save</span>`}</button></div>
  ${s.quick&&step===5?'':html`<nav class="stp" aria-label="Steps">${STEPN.map((n,i)=>{const st=i+1<step?'done':i+1===step?'cur':'next';
   return html`<button type="button" class=${'st '+st} disabled=${st!=='done'} aria-current=${st==='cur'?'step':undefined} aria-label=${n+(st==='done'?' — done, tap to edit':st==='cur'?' — current step':'')} onClick=${()=>st==='done'&&go('s'+(i+1),'b')}>
    <i class="bar"><b></b></i><span class="sl">${st==='done'?html`<span class="ckd">${I('check',9,'#fff',4)}</span>`:null}${n}</span></button>`})}</nav>`}</div>`;

 const Bottom=({label,onNext})=>{const left=miss.length;const n=q.vids.length;const amt=prices?inr(q.total):'₹[TOTAL]';const has=s.vids.some(v=>v.plan);
  return html`<div class="dock d1">
  <button type="button" class="dest2" onClick=${()=>has?open('price'):say('Pick a plan to see the price','alert')}><span class="dl">${n} video${n>1?'s':''} · estimate</span>${has?html`<b key=${amt} class="damt">${amt}</b>`:html`<b class="damt" style="font-size:13px;color:var(--mut)">Pick a plan</b>`}${has&&html`<span class="dlink">View breakup ${I('down',12,'currentColor',2.8)}</span>`}</button>
  <${Ripple} key=${left?'n':'ready'} cls=${'btn p dnext'+(left?'':' ready')} onClick=${onNext||next}><span>${s.fromReview&&step<5?'Save & review':label}</span>${left?html`<span class="dleft" key=${left}>${left} left</span>`:I('chev',19,'currentColor',2.6)}<//></div>`};

 let body;
 if(s.screen==='wpay') body=html`<${WPay} s=${s} up=${up} go=${go} say=${say} P$=${P$} q=${q} prices=${prices}/>`;
 else if(s.screen==='fp2') body=html`<${FaceV2} s=${s} up=${up} go=${go} P$=${P$}/>`;
 else if(s.screen==='wz') body=html`<${Wiz} s=${s} up=${up} go=${go} say=${say} P$=${P$} setCount=${setCount} q=${q} prices=${prices} open=${open}/>`;
 else if(s.screen==='q1') body=html`<${QGoal} s=${s} up=${up} go=${go}/>`;
 else if(s.screen==='q2') body=html`<${QProduct} s=${s} up=${up} go=${go} say=${say}/>`;
 else if(s.screen==='q3') body=html`<${QCreators} s=${s} up=${up} go=${go} say=${say} P$=${P$} setCount=${setCount} q=${q} prices=${prices} open=${open}/>`;
 else if(s.screen==='home'&&s.home) body=html`<${BHomeR} s=${s} up=${up} go=${go} open=${open} say=${say} P$=${P$}/>`;
 else if(s.screen==='c_orders'&&!s.corders) body=html`<${CFeed2} key="ugc" s=${s} up=${up} go=${go} open=${open} say=${say} P$=${P$}/>`;
 else if(s.screen==='c_orders') body=html`<${COrdersR} s=${s} up=${up} go=${go} open=${open} say=${say} P$=${P$}/>`;
 else if(s.screen==='home') body=html`<div class="view enter-b" key="home">
  <div class="home-h"><h1>Instant UGC <span class="tag v">BETA</span></h1><div class="psub">Verified creators · 3–7 day delivery</div>
  <div class="seg" style="margin-top:14px"><div class="knob" style=${'width:calc((100% - 8px)/2);left:'+(s.htab==='orders'?'calc(50%)':'4px')}></div><button type="button" class=${s.htab!=='orders'?'on':''} onClick=${()=>up(()=>({htab:'briefs'}))}>My briefs 1</button><button type="button" class=${s.htab==='orders'?'on':''} onClick=${()=>up(()=>({htab:'orders'}))}>Orders 3${s.htab!=='orders'&&html`<i class="segdot"></i>`}</button></div></div>
  ${s.htab==='orders'?html`<${Orders} s=${s} go=${go} P$=${P$}/>`:html`<div class="scroll" ref=${scRef} style="padding-top:12px">
   <div class="card"><div class="row"><span class="tag g">● FINDING CREATORS</span><span class="tag v">PRO · 30 SEC</span></div>
   <div style="font:800 17px 'DM Sans';margin-top:12px">Morning glow routine</div><div class="psub">Product: Vitamin C Serum</div>
   <div style="margin-top:12px;background:#FAFAFC;border-radius:14px;padding:12px"><div class="row"><span class="psub">Budget held</span><span style="font:700 12px 'DM Sans';color:var(--v)">1 of 2 claimed</span></div><b style="font:800 18px 'DM Sans'">${P$(7000)}</b><div style="height:6px;border-radius:3px;background:#E5E5EA;margin-top:10px;overflow:hidden"><div style="width:50%;height:100%;background:var(--v)"></div></div></div></div>
   <button type="button" class="card nb" onClick=${()=>{up(()=>({wz:0,vi:0,briefs:[]}));go('wz','f')}}>
    <span class="nbic2" aria-hidden="true"><i style="background-image:url(ugc-home/v1.jpg)"></i><i style="background-image:url(ugc-home/v2.jpg)"></i><i style="background-image:url(ugc-home/v3.jpg)"><b>${IF('play',10)}</b></i></span>
    <span style="flex:1;min-width:0;text-align:left"><span style="display:flex;align-items:center;gap:6px"><b style="font:800 15.5px 'DM Sans';white-space:nowrap">Get better videos</b><span class="tag lime">NEW</span></span>
    <span class="psub" style="display:block;margin-top:2px">Tell creators exactly what you want — logo, look, who's in it. About 3 min.</span></span>
    <span class="nbgo">${I('chev',18,'#fff',2.6)}</span></button>
  </div>`}
  ${s.htab!=='orders'&&html`<button type="button" class="fab" aria-label="New brief" onClick=${()=>{up(()=>({wz:0,vi:0,briefs:[]}));go('wz','f')}}>${I('plus',28,'#fff',2.6)}</button>`}
  <nav class="nav"><div>${I('grid',22)}Dashboard</div><div>${I('search',22)}Explore</div><div class="on">${I('layers',22)}Manage</div><div>${I('chat',22)}Inbox</div><div>${I('user',22)}Profile</div></nav></div>`;

 else if(s.screen==='s1'){const vm=vidMissing(V).length===0;
 body=html`<div class=${'view enter-'+s.dir} key="s1">${Top()}<div class="scroll" ref=${scRef}>
  <div style="font:800 22px/1.2 'DM Sans';margin:6px 2px 4px;letter-spacing:-.3px">What video do you need?</div>
  <div class="psub" style="margin:0 2px 14px">Pick a plan and the basics. You can change anything later.</div>
  <${Card} k="count" title="Number of videos" done>
   <div class="vcnt">${[1,2,3,5,10].map(n=>html`<button type="button" class=${s.count===n?'on':''} onClick=${()=>setCount(n)}>${n}${n===3&&html`<i>Popular</i>`}</button>`)}
    <button type="button" class=${'more'+([1,2,3,5,10].includes(s.count)?'':' on')} onClick=${()=>open('count')}>${[1,2,3,5,10].includes(s.count)?'Other':s.count}</button></div>
   <div class="vcre"><span class="avs">${Array.from({length:Math.min(s.count,5)},(_,i)=>html`<img key=${i} src=${CREATOR_POOL[i%CREATOR_POOL.length]} alt="" style=${'animation-delay:'+i*.06+'s'}/>`)}${s.count>5&&html`<b>+${s.count-5}</b>`}</span>
    <span><b>${s.count} different creator${s.count>1?'s':''}</b> · ${s.count>1?'more styles to test in ads':'one video, one creator'}</span></div>
   ${s.count>1&&html`<div class="row" style="margin-top:14px;padding-top:14px;border-top:1px solid #F2F2F7"><div class="rowt"><b>Same details for all videos</b><span>${s.same?'One setup for all':'Set each video below'}</span></div><button type="button" role="switch" aria-checked=${s.same} aria-label="Same details for all videos" class=${'sw'+(s.same?' on':'')} onClick=${()=>up(x=>({same:!x.same,av:0,vids:x.vids.map((v,i)=>i===0?v:{...x.vids[0]})}))}></button></div>`}
  <//>
  ${!s.same&&html`<div class="vtabs">${s.vids.map((v,i)=>html`<button type="button" class=${'vtab'+(i===s.av?' on':'')} onClick=${()=>up(()=>({av:i}))}><span class=${'dot'+(vidMissing(v).length?'':' ok')}></span>Video ${i+1}</button>`)}
   ${s.av>0&&html`<button type="button" class="vtab" style="color:var(--v)" onClick=${()=>{up(x=>({vids:x.vids.map((v,i)=>i===x.av?{...x.vids[0]}:v)}));say('Copied Video 1 details')}}>${I('layers',15)} Copy Video 1</button>`}</div>`}
  <div key=${'v'+vi} class="enter-f">
  <${Card} k="plan" title="Plan" req done=${!!V.plan} err=${errOf('plan')} shakeK=${shakeK}>
   <div class="plr">${PLANS.map(p=>html`<button type="button" class=${V.plan===p.id?'on':''} onClick=${()=>setV('plan',p.id)}>
    <span class="radio"><i></i></span>${p.tag&&html`<span class="pltag2">${p.tag}</span>`}
    <span style="flex:1;min-width:0"><span class="pln"><b>${p.name}</b><em>${p.who}</em></span><small>${p.d}</small></span>
    <span class="plend"><span class="plp">${P$(p.sample)}</span><span class="plsm" role="button" aria-label=${'See '+p.name+' sample'} onClick=${e=>{e.stopPropagation();open({t:'sample',p})}}>${IF('play',9)} Sample</span></span></button>`)}</div>
   <div class="hint">Price is per video.</div>
  <//>
  <${Card} k="edit" title="What do you want back?" req done=${!!V.edit}>
   <div class="erows">${EDITS.map(e=>html`<button type="button" class=${V.edit===e.id?'on':''} onClick=${()=>setV('edit',e.id)}><span class="eic">${I(e.ic,18,'currentColor',2)}<img src=${'/ugc/ugc-edit/'+e.id+'.jpg'} alt="" onError=${x=>x.target.remove()}/></span><span style="flex:1;min-width:0"><b>${e.n}</b><small>${e.s}</small></span>${e.extra?html`<span class="tag v">+${P$(e.extra)}</span>`:''}<span class="rad"></span></button>`)}</div>
  <//>
  ${V.plan&&V.plan!=='basic'&&html`<${Card} k="collab" title="Post on creator’s profile?" opt>
   <div class="row"><div class="rowt"><b>${V.collab?'Yes, as a Collab post':'No, just send me the video'}</b><span>${V.collab?'Creator posts it with your brand tagged after you approve':'You run it as your own ad · most brands pick this'}</span></div><button type="button" role="switch" aria-checked=${!!V.collab} aria-label="Collab post" class=${'sw'+(V.collab?' on':'')} onClick=${()=>setV('collab',!V.collab)}></button></div>
  <//>`}
  <${Card} k="len" title="Length" req done=${!!V.len} err=${errOf('len')} shakeK=${shakeK}>
   <div class="chips">${LENS.map(l=>html`<button type="button" class=${'chip'+(V.len===l?' on':'')} onClick=${()=>setV('len',l)}>${l} sec${l==='30'?html`<span class="rec">Popular</span>`:null}</button>`)}</div>
   <div class="hint">${V.len==='15'?'Good for quick ads and stories.':V.len==='30'?'Best for Reels — most brands pick this.':V.len==='60'?'Room for a demo or a full routine.':V.len==='90'?'Good for reviews and unboxing.':'30 sec works best for Reels.'}</div>
  <//>
  <${Card} k="lang" title="Language" req done=${!!V.lang} err=${errOf('lang')} shakeK=${shakeK}>
   <div class="chips">${LANGS.map(l=>html`<button type="button" class=${'chip'+(V.lang===l?' on':'')} onClick=${()=>setV('lang',l)}>${l}</button>`)}
   <button type="button" class=${'chip'+(REGIONAL.includes(V.lang)?' on':'')} onClick=${()=>open('lang')}>${REGIONAL.includes(V.lang)?V.lang:'Regional'} ${I('down',15)}</button></div>
  <//>
  <${Card} k="shape" title="Video shape" req done=${!!V.shape} err=${errOf('shape')} shakeK=${shakeK}>
   <div class="shape2">${[['portrait','Portrait','9:16 · Reels','width:24px;height:40px',IG],['landscape','Landscape','16:9 · YouTube','width:42px;height:26px',YT]].map(o=>html`<button type="button" class=${V.shape===o[0]?'on':''} onClick=${()=>setV('shape',o[0])}><span class="frw"><span class="fr" style=${o[3]}>${o[4]}</span></span><span><b>${o[1]}</b><small>${o[2]}</small></span></button>`)}</div>
  <//>
  <${Card} k="where" title="Where to shoot" req done=${!!V.where} err=${errOf('where')} shakeK=${shakeK}>
   <div class="tiles">${WHERE.map(w=>html`<button type="button" class=${'tile'+(V.where===w.id?' on':'')+(w.wide?' wide':'')} onClick=${()=>setV('where',w.id)}><div class=${'pic wpic'+(w.green?' gs':'')}>${w.green?html`<span class="gsman">${I('user',30,'#fff',2.2)}</span>`:I(w.ic,26,'var(--v)',2)}${w.img&&html`<img src=${w.img} style=${'object-position:'+w.op+(w.img2?';width:58%':'')} alt="" loading="lazy" onError=${e=>e.target.remove()}/>`}${w.img2&&html`<img src=${w.img2} style="left:auto;right:0;width:42%;border-left:2px solid #fff;object-position:50% 40%" alt="" loading="lazy"/>`}</div><div class="cap">${w.n}<small>${w.s}</small></div>${V.where===w.id&&html`<span class="ck">${I('check',13,'#fff',3.5)}</span>`}</button>`)}</div>
  <//>
  <${Card} k="deliv" title="Delivery time" req done=${!!V.deliv} err=${errOf('deliv')} shakeK=${shakeK} sub="Starts when the creator signs — or when your product reaches them">
   <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">${DELIV.map(d=>html`<button type="button" class=${'plan'+(V.deliv===d.d?' on':'')} style="flex-direction:column;gap:2px;margin:0;align-items:center;text-align:center;padding:12px 6px" onClick=${()=>setV('deliv',d.d)}><b style="font:800 15px 'DM Sans'">${d.n}</b><span class="psub" style="font-size:12px">${d.s}</span>${d.extra?html`<span class="tag v" style="margin-top:4px">+${P$(d.extra)}</span>`:html`<span class="tag g" style="margin-top:4px">Included</span>`}</button>`)}</div>
  <//>
  </div></div>${Bottom({label:'Next: Product'})}</div>`;}

 else if(s.screen==='s2'){const p=s.product;const phys=p.type==='physical';
 body=html`<div class=${'view enter-'+s.dir} key="s2">${Top()}<div class="scroll" ref=${scRef}>
  <div style="font:800 22px/1.2 'DM Sans';margin:6px 2px 4px">Tell us about the product</div>
  <div class="psub" style="margin:0 2px 14px">Creators use this to show it the right way.</div>
  <${Card} k="ptype" title="What are you promoting?" done>
   <${Seg} val=${p.type} on=${v=>setP('type',v)} opts=${[['physical','Physical product'],['app','App / Service']]}/>
  <//>
  <${Card} k="pname" title="Product details" req done=${p.name&&p.cat&&(!phys||p.price)} err=${errOf('pname')||errOf('pcat')||errOf('pprice')} shakeK=${shakeK}>
   <div class="field"><label>${phys?'Product name':'App or service name'}</label><input class=${'inp'+(errOf('pname')?' bad':'')} value=${p.name} placeholder=${phys?'e.g. Glow Vitamin C Serum':'e.g. Ybex app'} onInput=${e=>setP('name',e.target.value)}/></div>
   <div class="field" data-k="pcat"><label>Category</label><button type="button" class=${'selbtn'+(p.cat?' has':'')} onClick=${()=>open('cat')}>${p.cat||'Choose a category'} ${I('down',18,'#9CA3AF')}</button></div>
   ${phys&&html`<div class="field" data-k="pprice" style="margin:0"><label>Price for customers</label><div class="pre"><span>₹</span><input class=${'inp'+(errOf('pprice')?' bad':'')} inputmode="numeric" value=${p.price} placeholder="799" onInput=${e=>setP('price',e.target.value.replace(/\D/g,'').slice(0,7))}/></div></div>`}
  <//>
  <${Card} k="pphotos" title=${phys?'Product photos':'Screenshots or logo'} req done=${p.photos.length>0} err=${errOf('pphotos')} shakeK=${shakeK}>
   <div class="upl">${p.photos.map((ph,i)=>html`<div class="thumb" key=${ph} style=${`background:linear-gradient(${140+i*40}deg,#FDE68A,#F9A8D4,#C4B5FD)`}><div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:26px;height:44px;border-radius:6px;background:#fff;box-shadow:0 4px 8px rgba(0,0,0,.15)"></div><${Upl}/><button type="button" class="x" aria-label="Remove photo" onClick=${()=>setP('photos',p.photos.filter(x=>x!==ph))}>${I('x',12,'#fff',3)}</button></div>`)}
   ${p.photos.length<5&&html`<button type="button" class="addph" onClick=${()=>setP('photos',[...p.photos,Date.now()])}>${I('plus',22)}Add photo</button>`}</div>
   <div class="hint" style="display:flex;gap:6px">${I('info',15)} ${phys?'Make sure the label and brand name are clearly visible.':'Add the screens creators should show.'}</div>
  <//>
  <${Card} k="pvoice" title="How do you say the name?" opt sub="Record it once so every creator says it right">
   <${Voice} val=${p.voice} on=${v=>setP('voice',v)} what="the product name"/>
  <//>
  ${phys&&html`<${Card} k="pget" title="How does the creator get it?" req done=${!!p.get} err=${errOf('pget')} shakeK=${shakeK}>
   ${[['ship','I\'ll ship it','You send it to the creator\'s address after they claim'],['buy','Creator buys it, I pay now','You pay the product price with the brief · creator gets it in full'],['none','No product needed','Product is shown as a graphic in the video']].map(o=>html`<button type="button" class=${'opt-card'+(p.get===o[0]?' on':'')} onClick=${()=>setP('get',o[0])}><span class=${'radio'+(p.get===o[0]?' on':'')}><i></i></span><div><b>${o[1]}</b><span>${o[2]}</span></div></button>`)}
  <//>`}
  ${phys&&p.get==='ship'&&html`<${Card} k="ptrust" title="Who can get your product?" opt>
   <div class="row"><div class="rowt"><b>${p.trusted?'Only trusted creators':'All matching creators'}</b><span>${p.trusted?'Creators with 3+ finished deals and good ratings':'New creators can claim if the product is under ₹1,000'}</span></div><button type="button" role="switch" aria-checked=${!!p.trusted} aria-label="Trusted creators only" class=${'sw'+(p.trusted?' on':'')} onClick=${()=>setP('trusted',!p.trusted)}></button></div>
   <div class="hint" style="display:flex;gap:6px;margin-top:8px">${I('shield',15)} Every creator is KYC-verified. Don’t want to ship? Pick “Creator buys it” — the price is added to your payment.</div>
  <//>`}
  <${Card} k="plink" title="Website or Amazon link" opt>
   <div class="pre"><span style="top:50%">${I('link',16,'#9CA3AF')}</span><input class="inp" style="padding-left:40px" value=${p.link} placeholder="www.yourbrand.com/product" onInput=${e=>setP('link',e.target.value)}/></div>
  <//>
  <${Card} k="pben" title="What should the video say about it?" req done=${p.benefits.length>0} err=${errOf('pben')} shakeK=${shakeK} sub="Add 2–3 key points">
   <${ListAdd} items=${p.benefits} on=${v=>setP('benefits',v)} ph="e.g. Brighter skin in 7 days" icon=${html`<span class="sec-ok" style="background:var(--v)">${I('check',11,'#fff',3.5)}</span>`} sug=${phys?['Made in India','Long lasting','Value for money']:['Easy to use','Free to start','Saves time']}/>
  <//>
  </div>${Bottom({label:'Next: Brand'})}</div>`;}

 else if(s.screen==='s3'){const b=s.brand;
 body=html`<div class=${'view enter-'+s.dir} key="s3">${Top()}<div class="scroll" ref=${scRef}>
  <div style="font:800 22px/1.2 'DM Sans';margin:6px 2px 4px">Make it look like your brand</div>
  <div class="psub" style="margin:0 2px 14px">Logo, lines and rules creators must follow.</div>
  <${Card} k="logo" title="Brand logo" req done=${!!b.logo} err=${errOf('logo')} shakeK=${shakeK}>
   ${b.logo?html`<div class="list-item" style="margin:0"><div class="thumb" style="width:48px;height:48px;border-radius:12px;background:var(--vl);display:flex;align-items:center;justify-content:center;font:800 14px 'DM Sans';color:var(--v2);overflow:hidden"><img src="/ugc/ugc-brand/glow-logo.svg" alt="" style="width:100%;height:100%"/><${Upl}/></div><div class="t"><b style="display:block;font:700 14px 'DM Sans'">${b.logo.name}</b><span class="psub">PNG · transparent background</span></div><button type="button" aria-label="Remove logo" onClick=${()=>setB('logo',null)}>${I('trash',18,'#9CA3AF')}</button></div>`
   :html`<button type="button" class="addph" style="width:100%;height:96px;flex-direction:row;gap:12px;font-size:14px" onClick=${()=>setB('logo',{name:'glow-logo.png'})}>${I('up',22)} Upload logo<span style="font:500 12px 'DM Sans';color:var(--mut)">PNG or SVG</span></button>`}
  <//>
  <${Card} k="pos" title="Where should the logo go?" done=${!!b.pos} sub="This is how it will look in the Reel">
   <${LogoPick} pos=${b.pos} on=${v=>setB('pos',v)} say=${say}/>
  <//>

  <${Card} k="lines" title="Lines the creator must say" opt sub="Promo code, tagline or offer">
   <${ListAdd} items=${b.lines} on=${v=>setB('lines',v)} ph='e.g. Use code GLOW10 for 10% off' icon=${html`<span style="color:var(--v)">“</span>`}/>
  <//>
  <${Card} k="dos" title=${html`<span class="ttone g">${I('check',13,'#fff',3.4)}</span>Do's`} opt sub="Things the creator must do">
   <${ListAdd} tone="g" items=${b.dos} on=${v=>setB('dos',v)} ph="e.g. Show the label clearly" icon=${html`<span class="sec-ok">${I('check',11,'#fff',3.5)}</span>`} sug=${DOS}/>
  <//>
  <${Card} k="donts" title=${html`<span class="ttone r">${I('x',13,'#fff',3.4)}</span>Don'ts`} opt sub="Things the creator must avoid">
   <${ListAdd} tone="r" items=${b.donts} on=${v=>setB('donts',v)} ph="e.g. No other brands in frame" icon=${html`<span class="sec-ok" style="background:var(--red)">${I('x',11,'#fff',3.5)}</span>`} sug=${DONTS}/>
  <//>
  <${More} label="More for creators" sub="Name pronunciation, a video you like, brand files" count=${(b.voice?1:0)+(b.ref?1:0)+b.files.length}>
  <${Card} k="bvoice" title="Brand name pronunciation" opt>
   <${Voice} val=${b.voice} on=${v=>setB('voice',v)} what="your brand name"/>
  <//>
  <${Card} k="ref" title="A video you like" opt sub="Show creators the style you want">
   <div class="pre"><span>${I('link',16,'#9CA3AF')}</span><input class="inp" style="padding-left:40px" value=${b.ref} placeholder="Paste an Instagram or YouTube link" onInput=${e=>setB('ref',e.target.value)}/></div>
   ${b.ref.length>8?html`<div style="margin-top:10px"><${VPlayer} h=${300} poster="/ugc/ugc-where/outdoor.jpg" chips=${['Reference','Instagram']}/></div>`:html`<button type="button" class="cxlink" style="margin:4px 0 0;padding:6px 0" onClick=${()=>setB('ref','instagram.com/reel/C8kq1')}>Try a demo link</button>`}
   <button type="button" class="sample" onClick=${()=>{setB('files',[...b.files,'brand-guide.pdf']);say('brand-guide.pdf added')}}>${I('up',14)} Add other brand files</button>
   ${b.files.map(f=>html`<div class="list-item" style="margin-top:8px">${I('film',16,'#6B7280')}<span class="t">${f}</span></div>`)}
  <//>
  <//>
  </div>${Bottom({label:'Next: Creator'})}</div>`;}

 else if(s.screen==='s4'){const c=s.creator;
 body=html`<div class=${'view enter-'+s.dir} key="s4">${Top()}<div class="scroll" ref=${scRef}>
  <div style="font:800 22px/1.2 'DM Sans';margin:6px 2px 4px">Who should be in the video?</div>
  <div class="psub" style="margin:0 2px 14px">Everyone can see your brief. Only the gender you pick can claim it.</div>
  <${Card} k="people" title="People in the video" done>
   <div class="row"><div class="rowt"><b>${c.people} ${c.people>1?'people':'person'}</b><span>Each extra person +${P$(1000)} per video</span></div><${Stepper} val=${c.people} max=${4} label="people" on=${v=>setC('people',v)}/></div>
  <//>
  <${Card} k="gender" title="Gender" req done=${!!c.gender} err=${errOf('gender')} shakeK=${shakeK}>
   <${Seg} val=${c.gender} on=${v=>setC('gender',v)} opts=${[['female','Female'],['male','Male'],['any','Any']]}/>
  <//>
  <${Card} k="age" title="Age" req done=${c.ages.length>0} err=${errOf('age')} shakeK=${shakeK} sub="Pick one or more">
   <div class="chips">${AGES.map(a=>html`<button type="button" class=${'chip'+(c.ages.includes(a)?' on':'')} onClick=${()=>setC('ages',c.ages.includes(a)?c.ages.filter(x=>x!==a):[...c.ages,a])}>${c.ages.includes(a)&&I('check',15)} ${a}</button>`)}</div>
  <//>
  <${Card} k="wear" title="What should they wear?" req done=${!!c.wear} err=${errOf('wear')} shakeK=${shakeK}>
   <div class="chips">${WEAR.map(w=>html`<button type="button" class=${'chip'+(c.wear===w.id?' on':'')} onClick=${()=>setC('wear',w.id)}>${c.wear===w.id&&I('check',15)} ${w.n}</button>`)}</div>
   <div style="margin-top:16px;font:700 13.5px 'DM Sans'">Colours <span class="psub" style="font-weight:500">· tap once to wear, twice to avoid</span></div>
   <div class="sw2" style="margin-top:10px">${COLORS.map(([n,hex])=>{const st=c.colors[n];return html`<button type="button" class="colr" aria-label=${n+(st?' '+st:'')} onClick=${()=>{const nx=!st?'wear':st==='wear'?'avoid':undefined;const cs={...c.colors};if(nx)cs[n]=nx;else delete cs[n];setC('colors',cs)}}><i style=${'background:'+hex}>${st&&html`<span key=${st} class="badge" style=${'background:'+(st==='wear'?'var(--grn)':'var(--red)')}>${I(st==='wear'?'check':'x',11,'#fff',3.5)}</span>`}</i>${n}</button>`})}</div>
  <//>
  <${Card} k="city" title="Creator city" opt>
   <button type="button" class="selbtn has" onClick=${()=>open('city')}><span style="display:flex;gap:8px;align-items:center">${I('pin',18,'var(--v)')} ${c.city}</span>${I('down',18,'#9CA3AF')}</button>
  <//>
  <div class="hint" style="display:flex;gap:8px;margin:0 4px">${I('shield',16,'var(--v)')} Only the gender you pick can claim, with the followers your plan needs. Age, city and what to wear are shown to creators as your wish.</div>
  </div>${Bottom({label:'Review brief'})}</div>`;}

 else if(s.screen==='s5'){const p=s.product,b=s.brand,c=s.creator;
  const groups=s.same?[{label:s.count>1?`All ${s.count} videos`:'Video',v:s.vids[0]}]:s.vids.map((v,i)=>({label:'Video '+(i+1),v}));
  const vchips=v=>[PLANS.find(x=>x.id===v.plan)?.name,EDITS.find(x=>x.id===v.edit)?.n,v.collab&&v.plan!=='basic'?'Collab post':null,v.len+' sec',v.lang,v.shape==='portrait'?'Portrait 9:16':'Landscape',WHERE.find(w=>w.id===v.where)?.n,v.deliv+' h'].filter(Boolean);
 body=html`<div class=${'view enter-'+s.dir} key="s5">${Top()}<div class="scroll" ref=${scRef}>
  <div style="font:800 22px/1.2 'DM Sans';margin:6px 2px 4px">${s.quick?'Your brief is ready':'Check and pay'}</div>${s.quick&&html`<div class="qs" style="margin:0 2px 14px">We filled the details from your choices. Tap Edit on anything to change it.</div>`}
  ${(()=>{const c=clarity(s);if(c.pct>=85)return null;const lvl=c.pct>=70?['Good','#65A30D']:['Basic','#D97706'];
   return html`<div class="clar2"><div class="row"><span style="font:800 14px 'DM Sans'">Brief clarity · <span style=${'color:'+lvl[1]}>${lvl[0]}</span></span><b style="font:800 14px 'DM Sans'">${c.pct}%</b></div>
   <i><b style=${`width:${c.pct}%;background:${lvl[1]}`}></b></i>
   <p>Clear briefs get better videos and fewer re-shoots. A minute here helps a lot:</p>
   ${c.left.slice(0,3).map(t=>html`<button type="button" onClick=${()=>edit(t[2])}>${I('plus',14,'var(--v)',2.6)}<span>${t[1]}</span>${I('chev',15,'#9CA3AF',2.4)}</button>`)}
   <small>Or skip and pay — you can still post it.</small></div>`})()}
  ${groups.map(g=>html`<div class="sum"><div class="sumh"><b>${g.label}</b><button type="button" class="edit" onClick=${()=>edit(1)}>${I('edit',14)} Edit</button></div><div class="mchips">${vchips(g.v).map(t=>html`<span class="mchip">${t}</span>`)}</div></div>`)}
  <div class="sum"><div class="sumh"><b>Product</b><button type="button" class="edit" onClick=${()=>edit(2)}>${I('edit',14)} Edit</button></div>
   <div class="kv" style="border:0;padding-top:0"><span>Name</span><b>${p.name||'—'} ${p.voice&&html`<span class="tag v">${I('mic',11)} voice</span>`}</b></div>
   <div class="kv"><span>Category</span><b>${p.cat||'—'}${p.price?' · ₹'+p.price:''}</b></div>
   ${p.type==='physical'&&html`<div class="kv"><span>Delivery</span><b>${({ship:"You'll ship it",buy:'Creator buys, you pay back',none:'Shown as graphic'})[p.get]||'—'}</b></div>`}
   <div class="kv"><span>Must say</span><b>${p.benefits.join(' · ')||'—'}</b></div></div>
  <div class="sum"><div class="sumh"><b>Brand look</b><button type="button" class="edit" onClick=${()=>edit(3)}>${I('edit',14)} Edit</button></div>
   <div class="kv" style="border:0;padding-top:0"><span>Logo</span><b>${b.logo?LOGOPOS.find(l=>l.id===b.pos).n:'—'}</b></div>
   ${b.lines.length>0&&html`<div class="kv"><span>Lines</span><b>“${b.lines.join('” · “')}”</b></div>`}
   ${(b.dos.length+b.donts.length)>0&&html`<div class="kv"><span>Rules</span><b>${b.dos.length} ${b.dos.length===1?'do':"do's"} · ${b.donts.length} ${b.donts.length===1?"don't":"don'ts"}</b></div>`}</div>
  <div class="sum"><div class="sumh"><b>Creator</b><button type="button" class="edit" onClick=${()=>edit(4)}>${I('edit',14)} Edit</button></div>
   <div class="mchips">${[c.people+' '+(c.people>1?'people':'person'),({female:'Female',male:'Male',any:'Any gender'})[c.gender],...c.ages,WEAR.find(w=>w.id===c.wear)?.n,c.city].filter(Boolean).map(t=>html`<span class="mchip">${t}</span>`)}</div></div>

  <div class="sum" style="background:#F5F3FF"><b style="font:800 15px 'DM Sans'">Every video will be</b>
   ${['Full HD 1080p or better','Your logo, product and lines included','Paid only after you approve'].map((t,i)=>html`<div style=${`display:flex;gap:10px;align-items:center;margin-top:10px;font:600 14px 'DM Sans';animation:ybw-inUp .4s ${i*.08}s backwards`}><span class="sec-ok" style="background:var(--v)">${I('check',11,'#fff',3.5)}</span>${t}</div>`)}</div>${V.where==='green'&&html`<p class="hint" style="margin:10px 0 0;font:500 12px/1.45 'DM Sans';color:var(--mut)">${I('info',13,'currentColor',2.2)} Only creators with a green screen can claim this, so it may take a little longer.</p>`}

  <div class="sum"><b style="font:800 15px 'DM Sans'">Price</b>
   <div style="margin-top:8px">
   <div class="pline"><span>Videos (${q.vids.length} × ${[...new Set(q.vids.map(v=>PLANS.find(x=>x.id===v.plan)?.name))].join(' / ')})</span><b>${P$(q.videos)}</b></div>
   ${c.people>1&&html`<div class="pline"><span>Extra people</span><b>${P$(q.extraP)}</b></div>`}
   ${q.anyFast&&html`<div class="pline"><span>Fast delivery</span><b>${P$(q.fast)}</b></div>`}${q.raw>0&&html`<div class="pline"><span>Raw clips too</span><b>${P$(q.raw)}</b></div>`}${q.prod>0&&html`<div class="pline"><span>Product money · ${q.vids.length} × ${P$(q.pp)}<small style="display:block;font-size:11px;color:#6B7280">Creator buys it with this · no fee, goes to them in full</small></span><b>${P$(q.prod)}</b></div>`}
   <div class="pline"><span>Service fee</span><b>${P$(q.fee)}</b></div>
   <div class="pline"><span>GST</span><b>${P$(q.gst)}</b></div>
   <div class="pline" style="color:#4D7C0F"><span>Welcome credit</span><b>−₹500</b></div>
   <div class="offer2">${I('tag',14,'#4D7C0F',2.4)} Welcome credit for KYC-done brands · orders ₹1,500+ · one time</div>
   ${!couponOpen&&!s.couponOk?html`<button type="button" class="sample" style="margin-top:2px" onClick=${()=>setCouponOpen(true)}>${I('tag',14)} Have a coupon code?</button>`:html`<div class="addrow enter-up"><input class=${'inp'+(s.couponOk===false?' bad shake':'')} placeholder="Coupon code" value=${s.coupon} onInput=${e=>up(()=>({coupon:e.target.value.toUpperCase(),couponOk:null}))}/>
    <button type="button" class="addbtn" onClick=${()=>{const ok=s.coupon.trim()==='FIRST100';up(()=>({couponOk:s.coupon.trim()?ok:null}));if(ok)say('Coupon applied');}}>${s.couponOk?I('check',16):'Apply'}</button></div>`}
   ${s.couponOk===false&&html`<div class="errt">${I('alert',15)} This code isn't valid. Try FIRST100</div>`}
   ${s.couponOk&&html`<div class="pline" style="color:var(--grn)"><span>Coupon FIRST100</span><b>−${P$(q.coup)}</b></div>`}
   <div class="pline" style="border-top:1.5px solid #0A0A0A;margin-top:12px;padding-top:12px;font-size:16px"><span style="font-weight:800">Total</span><b style="font-size:20px;color:var(--v2)">${prices?inr(q.total):'₹[TOTAL]'}</b></div>
   </div></div>
  <div style="display:flex;gap:10px;align-items:flex-start;padding:4px 6px">${I('lock',18,'var(--grn)')}<span style="font:500 13px/1.5 'DM Sans';color:#065F46">Money stays in Ybex's secure payment hold until you approve the video.</span></div>
  <div class="paym"><span>Pay with</span><b>UPI</b><b>Cards</b><b>Netbanking</b><span style="margin-left:auto">Secured by Razorpay</span></div>
  <div class="psub" style="font-size:12px;text-align:center;margin-top:10px">By paying you agree to the <u>Refund policy</u> and <u>Brand terms</u>.</div>
  </div>
  <div class="dock d1"><div class="dest2" style="cursor:default"><span class="dl">Total to pay</span><b class="damt">${prices?inr(q.total):'₹[TOTAL]'}</b><span class="dlink" style="color:var(--grn)">${I('lock',11,'currentColor',2.6)} Held safely</span></div>
  <${Ripple} cls="btn p dnext ready" style="justify-content:center" onClick=${pay}>${busy?html`<span class="spin"></span>`:html`<span style="white-space:nowrap;display:flex;align-items:center;gap:8px">Pay & post brief</span>`}<//></div></div>`;}

 else if(s.screen==='posted') body=html`<${Posted} go=${go} s=${s} open=${open}/>`;


 else if(s.screen==='c_feed') body=html`<${CFeed2} key="ugc" s=${s} up=${up} go=${go} open=${open} say=${say} P$=${P$}/>`;
 else if(s.screen==='c_brief') body=html`<${CBrief3} s=${s} go=${go} open=${open} say=${say} P$=${P$}/>`;
 else if(s.screen==='c_claimed') body=s.order?html`<${CShipR} s=${s} up=${up} go=${go} open=${open} say=${say} P$=${P$}/>`:html`<${CClaimed} s=${s} up=${up} go=${go} open=${open} say=${say} P$=${P$}/>`;
 else if(s.screen==='b_ship') body=s.order?html`<${BShipR} s=${s} up=${up} go=${go} open=${open} say=${say}/>`:html`<${BShip} s=${s} up=${up} go=${go} say=${say}/>`;
 
 else if(s.screen==='c_ws') body=html`<${CWork3} s=${s} go=${go} open=${open} say=${say} P$=${P$}/>`;
 else if(s.screen==='c_changes') body=html`<${CChanges} s=${s} up=${up} go=${go} open=${open} say=${say}/>`;
 else if(s.screen==='c_paid') body=html`<${CPaid} s=${s} go=${go} say=${say} P$=${P$}/>`;
 else if(s.screen==='chat') body=html`<${ChatScreen} s=${s} go=${go} open=${open} say=${say}/>`;
 else if(s.screen==='adqr') body=html`<${AdQR} go=${go}/>`;
 else if(s.screen==='c_upload') body=html`<${CreatorUpload} s=${s} up=${up} go=${go} open=${open} say=${say} scRef=${scRef} P$=${P$}/>`;
 else if(s.screen==='b_review') body=s.rev?html`<${BReviewR} s=${s} up=${up} go=${go} open=${open} say=${say} P$=${P$}/>`:html`<${BrandReview} s=${s} up=${up} go=${go} open=${open} say=${say} scRef=${scRef} P$=${P$}/>`;
 else if(s.screen==='approved') body=s.rev?html`<${BDoneR} s=${s} go=${go} say=${say}/>`:html`<${BApproved} s=${s} go=${go} say=${say}/>`;

 /* sheets */
 let sh=null;
 if(sheet==='lang') sh=html`<h3>Regional language</h3><p class="sd">Creators who speak it fluently will see your brief.</p>${REGIONAL.map(l=>html`<button type="button" class="opt-line" onClick=${()=>{setV('lang',l);close()}}>${l}${V.lang===l&&I('check',18,'var(--v)')}</button>`)}`;
 if(sheet==='cat') sh=html`<${CatSheet} cur=${s.product.cat} on=${c=>{setP('cat',c);setTimeout(close,260)}} clear=${()=>setP('cat',null)}/>`;
 if(sheet==='city') sh=html`<${CitySheet} cur=${s.creator.city} on=${c=>{setC('city',c);close()}}/>`;
 if(sheet==='count') sh=html`<h3>How many videos?</h3><p class="sd">Each video is made by a different creator. Up to 20.</p><div style="display:flex;justify-content:center;padding:18px 0 8px"><${Stepper} val=${s.count} max=${20} label="videos" on=${setCount}/></div><button type="button" class="btn p" style="width:100%;margin-top:12px" onClick=${close}>Done</button>`;
 if(sheet&&sheet.t==='sample') sh=html`<h3>${sheet.p.name} sample</h3><p class="sd">${sheet.p.d}</p><${VPlayer} autoplay h=${400} poster=${{basic:'/ugc/ugc-home/v2.jpg',pro:'/ugc/ugc-home/v3.jpg',premium:'/ugc/ugc-home/v1.jpg'}[sheet.p.id]} chips=${[sheet.p.id==='premium'?'4K':'1080p','30 sec',sheet.p.who]}/><button type="button" class="btn p" style="width:100%;margin-top:14px" onClick=${()=>{setV('plan',sheet.p.id);close();say(sheet.p.name+' plan selected')}}>Pick ${sheet.p.name}</button>`;
 if(sheet==='price') sh=html`<h3>Price estimate</h3><p class="sd">Final price is shown before you pay.</p>
  <div class="pline"><span>Videos (${q.vids.length})</span><b>${P$(q.videos)}</b></div>${s.creator.people>1&&html`<div class="pline"><span>Extra people</span><b>${P$(q.extraP)}</b></div>`}${q.anyFast&&html`<div class="pline"><span>Fast delivery</span><b>${P$(q.fast)}</b></div>`}${q.raw>0&&html`<div class="pline"><span>Raw clips too</span><b>${P$(q.raw)}</b></div>`}${q.prod>0&&html`<div class="pline"><span>Product money · ${q.vids.length} × ${P$(q.pp)}<small style="display:block;font-size:11px;color:#6B7280">Creator buys it with this · no fee, goes to them in full</small></span><b>${P$(q.prod)}</b></div>`}
  <div class="pline"><span>Service fee + GST</span><b>${P$(q.fee+q.gst)}</b></div><div class="pline" style="color:#4D7C0F"><span>Welcome credit</span><b>−₹500</b></div>
  <div class="pline" style="border-top:1.5px solid #0A0A0A;margin-top:8px;padding-top:10px"><span style="font-weight:800">Estimate</span><b style="color:var(--v2);font-size:18px">${prices?inr(q.total):'₹[TOTAL]'}</b></div>
  <button type="button" class="btn p" style="width:100%;margin-top:14px" onClick=${close}>Got it</button>`;
 if(sheet&&sheet.render) sh=sheet.render(close);

 const screens=[['home','Brand home','Instant UGC'],['wz','New brief · 1 question a page','Easy flow'],['fp2','Face of the brand · v2','New idea'],['wpay','Review & pay',''],['posted','Brief posted',''],['c_feed','Briefs for you','Creator'],['c_brief','Brief detail','Creator'],['c_claimed','Claimed','Creator'],['b_ship','Ship the product','Brand'],['c_ws','Workspace · shoot guide','Creator'],['c_upload','Upload video','Quality gate'],['b_review','Brand review','Brand'],['c_changes','Changes asked','Creator'],['c_paid','Approved & paid','Creator'],['chat','Chat · share script','Brand'],['adqr','Ad end card · QR','For ad videos'],];
 const LIVE={c_feed:'C01_explore',c_brief:'C05_brief_detail',c_claimed:'C06_agreement',c_ws:'C10_ws_in_production',c_changes:'C12_ws_revision',c_paid:'C15_ws_completed',s1:'B20_post_step1',s2:'B22_post_step2',s3:'B23_post_step3',s4:'B24_post_step4',s5:'B25_post_step5',home:'B01_my_briefs',c_upload:'C10_ws_in_production',b_review:'B10_order_2'};
 const notes=UX[s.screen]||UX.posted;
 return html`<div class="ybw"><div class="screen">
   ${body}
   ${toast&&html`<div class="toast" key=${toast.k}>${I(toast.icon,18,toast.icon==='alert'?'#FCA5A5':'#86EFAC')} ${toast.t}</div>`}
   ${sheet&&html`<div class=${'sheetw'+(closing?' out':'')}><div class="back" onClick=${close}></div><div class="sheet" role="dialog"><div class="grab"></div>${sh}</div></div>`}
  </div></div>`;
}

const UX={
 c_feed:['Product safety: new creators only see products up to ₹1,000; costlier ones show a lock (“Unlocks after 1 more deal”). Stops people claiming just to keep an expensive product.','Big photo + payout first: creators decide on money and product in 1 second, so “You earn” sits on the image.','“Fits you” is checked for them (language, gender/age, followers, category) so they don’t open briefs they can’t claim; non-fit briefs say why.','Spots left + “12 min ago” create honest urgency.','Earnings strip on top keeps them motivated to claim more.'],
 c_brief:['Order follows the creator’s questions: Can I do it? (Do you fit) → What do I make? → What must I say? → Brand rules → Money/terms.','Same visuals as the brand used: the Where photo, the logo-spot Reel, green Do’s / red Don’ts — so nothing gets lost between brand and creator.','“Hear how to say it” plays the brand’s recording — fixes wrong product names, the #1 reason for re-shoots.','Terms are folded; the 3 that matter are repeated on the claim sheet.','Bottom bar: Ask brand (doubts before claiming) + big Claim with the amount.'],
 c_claimed:['Celebrates the match (creator photo + brand logo) and shows the payout locked for them — they feel the brief is really theirs.','Live countdown timer, big and clear. For a physical product it waits for delivery and starts with a notification; online products start at once. (Today’s app starts it at OTP signing — needs your OK to change.)','Free cancel within 1 hour is shown up front, so nobody holds a slot they won’t do.','Shipping tracker (Confirmed → Shipped → Out for delivery → Delivered) answers “where is my product?” without chat.'],
 c_ws:['Status bar (Product → Shoot → Review → Paid) shows where they are at a glance.','Timer ring + exact date/time, with an “On track” tag — calm, not scary.','Shot guide is built from the brief (hook, label, use, must line, ending) — creators shoot right the first time.','Camera/light/sound tips before recording reduce 720p and noisy videos that fail the quality gate.'],
 c_changes:['Each change is a clear line, plus the brand’s note — no guessing.','“What’s still fine” stops creators reshooting everything.','Rounds left are shown as dots; after 3 rounds the brand must approve or cancel.','“This wasn’t in the brief” lets creators push back on out-of-scope asks via Ybex support.'],
 approved:['Same celebration language as “Ybex is on it”: the approved video in the middle with the creator and brand around it.','“Watermark removed · ready to download” — the protected draft unlocks only here.','Next steps: run it as an ad (usage rights shown), rate the creator. Collab briefs show when the creator will post.'],
 c_paid:['Influencer plans: payment releases after the creator posts the Collab and pastes the link — one simple card with “Save approved video”.','Payout breakdown uses creator wording: “Convenience fee & TDS” (never “platform fee”).','Bank + UTR shown right away, receipt one tap; rating the brand closes the loop.'],

 q1:['Starts with one visual question (“What should the video do?”). One tap picks length, place and style for them — no forms yet.','Big photo tiles feel like choosing, not filling. Auto-moves to the next step.'],
 q2:['Paste a link → we fill name, price, photos, key points and logo. Seeing work done for them is the biggest anti-boredom trick.','Only one question left on this screen: how the creator gets the product.'],
 q3:['Creator type + number of videos + collab, all on one screen with a live price.','Next goes straight to a ready brief. Everything else (brand rules, creator looks) is optional and editable there.'],
 wz:['Onboarding style: one question per page, the next field slides in only after the last one is answered (name → category → price). No step labels or “5 steps” — just a thin bar, so it never looks long.','Tap answers move on by themselves; optional pages have a Skip at the top.','AI fill from a link is offered once, early — or skipped to type it.'],
 home:['One main action: the purple + stays the main button; the “Get better videos” card is a light white card (tap anywhere), not a second big button.','It sells the benefit (better videos), not the form. Lime is only used for the small NEW tag, like the rest of the app.','Says “about 3 min” so the form does not feel long.'],
 s1:['“What do you want back?” — Edited video (default, most brands), Raw footage for teams with their own editor, or Both. Plans now mean only shoot quality, editing is its own clear choice.','Where to shoot uses real photos, so a brand understands each place in one glance. Green screen added for brands who put their own background; it warns that fewer creators can claim it.','Bottom bar is one row (like Swiggy/Flipkart checkout): estimate + View breakup on the left, one big Next on the right. Back lives only in the header — it saved ~70px of screen.','Picking an option glides to the next question, so the form feels like a quick chat, not a long page.','When a step is complete the Next button pops with a lime glow — small reward, keeps momentum.','Smart defaults: 30 sec, Hinglish, Portrait and 5 days are pre-picked (what most brands choose), so only Plan and Where to shoot are left — 2 taps instead of 6.','Bottom panel: live estimate with “See breakup”, round Back, full-colour Next with a lime “3 left” badge (a faded button looked broken).','Header: short step names on one line, done steps are tappable to jump back, “About 3 min left” makes the form feel short, Save turns into “Saved ✓”.','One question per card, one screen = one topic. Big chips instead of dropdowns (1 tap, not 2).','A green tick appears on each card when it is done, so progress feels fast.','Plans show price + “See sample” in place — no new page.','Several videos: one toggle. Turn it off and each video gets a tab with a done-dot, plus “Copy Video 1”.','Tap Next too early → it scrolls to the first missing card, shakes it and says what is missing. No silent disabled button.','The dark estimate bar keeps the price visible all the time (tap for breakup).'],
 s2:['Physical vs App switch hides fields that do not apply (price, shipping).','Photo tip about the label is right under the upload — the main reason for bad videos.','Voice recording so creators say the name right; play / record again in one row.','“What should the video say” has 1-tap suggestions, so brands do not stare at an empty box.'],
 s3:['Optional extras (name pronunciation, reference video, brand files) are folded into “More for creators” — the screen shows only what matters most.','Logo position is picked on a real-looking Reel (creator, product, Instagram buttons and caption), so brands see exactly where it goes.','Each option has a tiny icon and a one-line meaning; End card only switches the preview to the closing screen.','The bottom is marked “Hidden by Instagram” and tapping it explains why.','Optional cards are clearly marked so brands can skip fast; only the logo is required.','Do\'s / Don\'ts have ready suggestions.'],
 s4:['Gender as a 3-way switch, age and clothes as chips (no random icons that mean nothing).','Colours: tap once = wear (green), twice = avoid (red). One row instead of two lists.','Extra person cost is shown next to the counter, and the estimate bar updates live.','Reminds that fewer filters = faster claims.'],
 s5:['Brief clarity shows only here, right before paying, and only when the brief is thin — with up to 3 one-tap fixes that jump to the right step and come back. No nagging while they fill the form.','Coupon is a small “Have a coupon code?” link, not an open box — open coupon boxes send people off to search for codes and they drop off.','Welcome credit shows as a line in the price, payment methods (UPI, cards, netbanking) and the refund-policy line are shown before Pay.','Every section has its own Edit. After editing, the button says “Save & back to review” so the brand never loses its place.','“Every video will be” sets the quality promise before paying.','Fee shown as an amount only, never a %. Welcome credit and its ₹1,500 rule are shown clearly.','Wrong coupon shakes and says what to try.'],
 posted:['Calm confirmation: the brand logo and one honest line — brief posted, money held. No made-up counters.','Timeline marks “Ybex is finding creators” as Now, with what happens next and when.','Leads straight to the next part of the flow.'],
 c_upload:['Upload shows a progress bar first, then each check appears one by one.','Checks run the moment a file is picked — the creator knows in seconds, not after the brand rejects it.','Error says the exact problem and the fix (“This video is 480p… export again”).','The checklist is built from the brand\'s own brief, so it is different for every order.','“Send to brand” stays off until every box is ticked, and says how many are left.'],
 b_review:['One video player for the whole app (review, samples, reference, changes): Ybex Protected Draft badge + watermark, locked download until approval — same rules as today’s app.','Quality tag (1080p · 31 sec) is on the player, so the brand knows the file is good before watching.','What the creator ticked is shown under the video.','Ask for changes = tap reasons as chips + optional note. Rounds left are shown as bars.','Approve & pay asks once more with the amount, so no mistakes.'],
 approved:['Clear end state with download.']
};

function Upl(){const [d,setD]=useState(false);useEffect(()=>{const t=setTimeout(()=>setD(true),900);return()=>clearTimeout(t)},[]);
 return d?null:html`<div class="ring"><span class="qspin"></span></div>`}
function Prog({run}){const r=useRef();useEffect(()=>{if(!run||!r.current)return;r.current.animate([{width:'0%'},{width:'100%'}],{duration:6000,iterations:Infinity})},[run]);return html`<div class="pbar"><i ref=${r}></i></div>`}
function Confetti(){return null;const cs=['#7C3AED','#C6F432','#F472B6','#FBBF24','#34D399'];return html`<div style="position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:70">${Array.from({length:40},(_,i)=>html`<i class="conf" style=${`left:${(i*37)%100}%;background:${cs[i%5]};animation-duration:${1.6+(i%7)*.25}s;animation-delay:${(i%9)*.06}s`}></i>`)}</div>`}
function CatSheet({cur,on,clear}){
 const [q,setQ]=useState('');const [busy,setBusy]=useState(false);const [pick,setPick]=useState(cur);const ref=useRef();
 useEffect(()=>{if(!q.trim())return setBusy(false);setBusy(true);const t=setTimeout(()=>setBusy(false),380);return()=>clearTimeout(t)},[q]);
 const qq=q.trim().toLowerCase();
 let rows;
 if(!qq) rows=Object.keys(CATCOUNT).map(n=>({n,label:n,count:CATCOUNT[n]}));
 else{rows=[];Object.entries(CATS).forEach(([m,subs])=>{if(m.toLowerCase().includes(qq))rows.push({n:m,label:m,count:CATCOUNT[m]});subs.forEach(sb=>{if(sb.toLowerCase().includes(qq))rows.push({n:m+' › '+sb,label:sb,parent:m})})});rows=rows.slice(0,30)}
 const exists=rows.some(r=>r.label.toLowerCase()===qq);
 const choose=v=>{setPick(v);on(v)};
 const hl=t=>{if(!qq)return t;const i=t.toLowerCase().indexOf(qq);if(i<0)return t;return html`${t.slice(0,i)}<mark style="background:#EDE4FF;color:var(--v2);border-radius:3px">${t.slice(i,i+qq.length)}</mark>${t.slice(i+qq.length)}`};
 return html`<div style="display:flex;flex-direction:column">
  <div class="row"><div><h3 style="font-size:17px">Product category</h3><p class="sd" style="margin:2px 0 0;font-size:12px">Helps us show your brief to the right creators</p></div>${pick&&html`<span class="tag v" style="height:26px">1 picked</span>`}</div>
  <label class="csearch"><span>${I('search',18,'var(--v)',2.4)}</span><input ref=${ref} type="text" value=${q} onInput=${e=>setQ(e.target.value)} placeholder="Search, e.g. Skincare" aria-label="Search category"/>
   ${busy?html`<span class="qspin"></span>`:q&&html`<button type="button" class="cclr" aria-label="Clear search" onClick=${()=>setQ('')}>${I('x',13,'#64748B',2.6)}</button>`}</label>
  ${pick&&html`<div style="margin-top:12px"><div class="clab">Selected</div><div class="cselchip">${pick}<button type="button" aria-label=${'Remove '+pick} onClick=${()=>{setPick(null);clear()}}>${I('x',12,'currentColor',2.8)}</button></div></div>`}
  <div class="clab" style="margin-top:14px">${qq?'Search results':'Popular categories'}</div>
  <div style="display:flex;flex-direction:column;gap:8px;opacity:${busy?.55:1};transition:opacity .2s">
   ${rows.map((r,i)=>{const on=pick===r.n;return html`<button type="button" key=${r.n} class=${'crow'+(on?' on':'')} style=${`animation-delay:${Math.min(i,8)*.03}s`} onClick=${()=>choose(r.n)}>
    <span style="min-width:0"><span class="cn">${hl(r.label)}</span>${r.parent&&html`<span class="cp">in ${r.parent}</span>`}</span>
    <span style="display:flex;align-items:center;gap:8px"><span class=${'cdot'+(on?' on':'')}>${on&&I('check',11,'#fff',3.4)}</span></span></button>`})}
   ${qq&&!busy&&!rows.length&&html`<div class="psub" style="padding:6px 2px">No match for “${q.trim()}”.</div>`}
   ${qq&&!busy&&!exists&&html`<button type="button" class="crow add" onClick=${()=>{const c=q.trim();choose(c.charAt(0).toUpperCase()+c.slice(1))}}>${I('plus',15,'var(--v)',2.4)}<span>Add “${q.trim()}” as category</span></button>`}
  </div></div>`;
}
const LOGOINFO={tr:['Top right','Small, in the top-right corner for the whole video.','Most brands pick this'],tl:['Top left','Small, in the top-left corner for the whole video.',null],
 c:['Center','Big in the middle for the first 2 seconds, then it fades out.','Good for a strong brand intro'],end:['End card only','Not on the video. Shown big on a closing screen for the last 2 seconds.','Clean video, logo at the end'],
 none:['No logo','No logo anywhere. Looks like a natural post, not an ad.',null]};
function PosGlyph({id,on}){const c=on?'var(--v)':'#9CA3AF';const dot={tl:[6,6],tr:[13,6],c:[9.5,12]}[id];
 return html`<svg width="22" height="30" viewBox="0 0 22 30" aria-hidden="true"><rect x="1" y="1" width="20" height="28" rx="4" fill="none" stroke=${c} stroke-width="1.6"/>
 ${dot&&html`<rect x=${dot[0]} y=${dot[1]} width=${id==='c'?7:5} height=${id==='c'?7:4} rx="1.2" fill=${c}/>`}
 ${id==='end'&&html`<rect x="6" y="10" width="10" height="10" rx="2" fill=${c}/>`}
 ${id==='none'&&html`<path d="M5 25L17 5" stroke=${c} stroke-width="1.6"/>`}</svg>`}
function LogoPick({pos,on,say}){
 const isEnd=pos==='end';const info=LOGOINFO[pos];
 const zones=[['tl','left:8px;top:22px;width:52px;height:40px'],['tr','right:8px;top:22px;width:52px;height:40px'],['c','left:50%;top:44%;transform:translate(-50%,-50%);width:70px;height:62px']];
 return html`<div>
  <div style="display:flex;gap:14px;align-items:flex-start">
   <div class="reel" aria-label="Reel preview">
    ${isEnd?html`<div class="endcard" key="end"><span class="logoBadge" style="width:56px;height:56px;font-size:18px;border-radius:14px">GB</span><b>Glow Botanics</b><span class="shop">Shop now</span><span class="last">Last 2 sec</span></div>`
    :html`<div class="rscene" key="scene"><div class="rperson"><i class="head"></i><i class="body"></i><i class="bottle"></i></div>
     ${zones.map(z=>html`<button type="button" aria-label=${LOGOINFO[z[0]][0]} class=${'rzone'+(pos===z[0]?' on':'')} style=${z[1]} onClick=${()=>on(z[0])}>${pos===z[0]?html`<span class="logoBadge" style=${z[0]==='c'?'width:44px;height:44px;font-size:14px':''}>GB</span>`:pos==='none'?null:html`<span class="rtap">Tap</span>`}</button>`)}
     ${pos==='none'&&html`<span class="nologo">No logo</span>`}
     <div class="rig"><i>${IF('star',12,'#fff')}</i><i></i><i></i></div>
     <button type="button" class="rhide" aria-label="Hidden area" onClick=${()=>say('Instagram puts the name, caption and buttons here, so a logo would be hidden.','alert')}>
      <span class="rname"><i></i>@creator · Follow</span><span class="rcap"></span><span class="rcap" style="width:60%"></span><span class="rpill">Hidden by Instagram</span></button></div>`}
   </div>
   <div style="flex:1;display:flex;flex-direction:column;gap:7px;min-width:0" role="radiogroup">${LOGOPOS.map(l=>html`<button type="button" role="radio" aria-checked=${pos===l.id} class=${'lpos'+(pos===l.id?' on':'')} onClick=${()=>on(l.id)}><${PosGlyph} id=${l.id} on=${pos===l.id}/><span>${l.n}</span></button>`)}</div>
  </div>
  <div class="lexp" key=${pos}><b>${info[0]}${info[2]&&html`<span class="tag lime">${info[2]}</span>`}</b><span>${info[1]}</span></div>
  <div class="hint" style="display:flex;gap:7px;align-items:flex-start">${I('info',15)}<span>The bottom part is covered by Instagram's name, caption and buttons, so we never place the logo there.</span></div>
 </div>`}
/* v589 (Ravi, 24 Dec: "real database se fill kar"): faces come from the server (/ugc/showcase). Until they arrive: a plain grey person, never a made-up creator. */
const NOFACE='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="#E4DDF8"/><circle cx="40" cy="31" r="13" fill="#B9A8EC"/><path d="M14 80c2-20 12-30 26-30s24 10 26 30z" fill="#B9A8EC"/></svg>');
const CREATOR_POOL=Array.from({length:6},()=>NOFACE);const SHOW={faces:[],tiers:{basic:[],pro:[],premium:[]},v:0};let showP=null;
const setShow=d=>{if(!d||!Array.isArray(d.faces))return;const f=d.faces.map(A.videoSrc).filter(Boolean);const tiers={};['basic','pro','premium'].forEach(k=>{tiers[k]=((d.tiers||{})[k]||[]).map(c=>({...c,picture:A.videoSrc(c.picture)}))});
 SHOW.faces=f;SHOW.tiers=tiers;SHOW.v++;if(f.length)CREATOR_POOL.splice(0,CREATOR_POOL.length,...Array.from({length:Math.max(6,f.length)},(_,i)=>f[i%f.length]));window.dispatchEvent(new Event('ybex-faces'))};
export function loadShow(){if(!showP)showP=X.fetchShowcase().then(setShow).catch(()=>{showP=null});return showP}
function useShow(){const [v,setV]=useState(SHOW.v);useEffect(()=>{const f=()=>setV(SHOW.v);f();window.addEventListener('ybex-faces',f);return()=>window.removeEventListener('ybex-faces',f)},[]);return v}
const tierFaces=(id,k)=>{const a=(SHOW.tiers[id]||[]).map(c=>c.picture);return [0,1,2].map(j=>a[j]||CREATOR_POOL[(j+k*3)%CREATOR_POOL.length])};
const onNoFace=e=>{const x=e.currentTarget;if(x.src!==NOFACE)x.src=NOFACE};
const brandLogo=s=>typeof s.brand.logo==='string'&&s.brand.logo?s.brand.logo:A.videoSrc((ADP.user&&(ADP.user.picture||ADP.user.logo||ADP.user.photo))||'')||'';

/* creator planet: dotted globe of creators rising from a bottom glow; picks get vacuumed into the row */
const PLN=(()=>{const N=560,pts=[],ga=Math.PI*(3-Math.sqrt(5));for(let k=0;k<N;k++){const y=1-(k/(N-1))*2,r=Math.sqrt(1-y*y),th=ga*k;pts.push({k,x:Math.cos(th)*r,y,z:Math.sin(th)*r,face:(k*7)%10<7,img:k,lime:k%13===0})}return pts})();
/* light haptic: real vibration on phones that support it + a tiny visual buzz in the prototype */
function vacBuzz(){try{navigator.vibrate&&navigator.vibrate(12)}catch(e){/* not needed */}const ph=document.querySelector('.ybw .screen');if(ph){ph.classList.remove('buzz');void ph.offsetWidth;ph.classList.add('buzz')}}
function Planet({pk,n,onPick,onLand,onDone}){const fv=useShow();
 const cv=useRef(),lay=useRef(),S=useRef({rot:.6,boost:0,taken:{},parts:[],proj:{},W:390,H:844}).current;
 useEffect(()=>{
  S.mk=()=>{S.sprites=CREATOR_POOL.map(src=>{const c=document.createElement('canvas');c.width=c.height=80;const im=new Image();im.onload=()=>{const x=c.getContext('2d');x.save();x.beginPath();x.arc(40,40,36,0,7);x.clip();{const q=Math.max(72/im.naturalWidth,72/im.naturalHeight)||1,w=im.naturalWidth*q||72,h=im.naturalHeight*q||72;x.drawImage(im,40-w/2,40-h/2,w,h)};x.restore();x.lineWidth=4;x.strokeStyle='#fff';x.beginPath();x.arc(40,40,36,0,7);x.stroke();c.ok=1};im.src=src;return c})};S.mk();
  const c=cv.current,ctx=c.getContext('2d');let raf,last=performance.now(),spawn=0;
  const fit=()=>{const w=c.offsetWidth,h=c.offsetHeight,d=Math.min(2,(window.devicePixelRatio||1)*1.5);c.width=w*d;c.height=h*d;ctx.setTransform(d,0,0,d,0,0);S.W=w;S.H=h};fit();
  const loop=t=>{const dt=Math.min(.05,(t-last)/1000);last=t;S.boost*=Math.pow(.2,dt);S.rot+=dt*(.18+S.boost);
   const W=S.W,H=S.H,R=W*.7,cx=W/2,cy=H-292+R;S.g={R,cx,cy};ctx.clearRect(0,0,W,H);ctx.globalAlpha=1;
   const at=ctx.createRadialGradient(cx,cy,R*.96,cx,cy,R*1.16);at.addColorStop(0,'rgba(167,139,250,.55)');at.addColorStop(1,'rgba(167,139,250,0)');ctx.fillStyle=at;ctx.beginPath();ctx.arc(cx,cy,R*1.16,0,7);ctx.fill();
   const bd=ctx.createRadialGradient(cx-R*.25,cy-R*.75,R*.05,cx,cy,R);bd.addColorStop(0,'rgba(255,255,255,.75)');bd.addColorStop(.6,'rgba(245,243,255,.35)');bd.addColorStop(1,'rgba(221,214,254,.12)');ctx.fillStyle=bd;ctx.beginPath();ctx.arc(cx,cy,R,0,7);ctx.fill();
   const cr=Math.cos(S.rot),sr=Math.sin(S.rot),tl=-.5,ct=Math.cos(tl),st=Math.sin(tl),faces=[];
   for(const p of PLN){const x=p.x*cr+p.z*sr,z=-p.x*sr+p.z*cr,y2=p.y*ct-z*st,z2=p.y*st+z*ct,sx=cx+x*R,sy=cy+y2*R;S.proj[p.k]={sx,sy,z:z2};
    if(sy>H+30)continue;let a=1;const tk=S.taken[p.k];if(tk!=null){const d=t-tk;if(d>=0){if(d<2600)continue;a=Math.min(1,(d-2600)/700);if(a>=1)delete S.taken[p.k]}}
    if(p.face&&z2>0&&S.sprites[p.img%S.sprites.length].ok){faces.push([p,sx,sy,z2,a]);continue}
    ctx.globalAlpha=(.1+.75*Math.max(0,z2+.25))*a;ctx.fillStyle=p.lime?'#84CC16':z2>0?'#7C3AED':'#A78BFA';ctx.beginPath();ctx.arc(sx,sy,.6+2.2*Math.pow((z2+1)/2,1.5),0,7);ctx.fill()}
   faces.sort((u,v)=>u[3]-v[3]);for(const [p,sx,sy,z2,a] of faces){const sz=7+23*z2;ctx.globalAlpha=Math.min(1,.25+z2*1.1)*a;ctx.drawImage(S.sprites[p.img%S.sprites.length],sx-sz/2,sy-sz/2,sz,sz)}
   spawn+=dt*14;while(spawn>1){spawn--;S.parts.push({x:cx+(Math.random()-.5)*W*1.1,y:H+4,vx:(Math.random()-.5)*8,vy:-(18+Math.random()*34),life:2.6+Math.random()*2,age:0,c:Math.random()<.3?'#C6F432':Math.random()<.5?'#fff':'#C4B5FD',r:.8+Math.random()*1.6})}
   S.parts=S.parts.filter(q=>{q.age+=dt;if(q.age>q.life)return false;
    if(q.tx!=null){const u=Math.min(1,q.age/q.life),e=u*u*u,ix=q.x0+(q.tx-q.x0)*e+q.sw*Math.sin(u*Math.PI)*(1-u),iy=q.y0+(q.ty-q.y0)*e;ctx.globalAlpha=.85*(1-u*.6);ctx.strokeStyle=q.c;ctx.lineWidth=q.r;ctx.beginPath();ctx.moveTo(q.px??ix,q.py??iy);ctx.lineTo(ix,iy);ctx.stroke();q.px=ix;q.py=iy;return u<1}
    q.x+=q.vx*dt;q.y+=q.vy*dt;ctx.globalAlpha=Math.sin(q.age/q.life*Math.PI)*.9;ctx.fillStyle=q.c;ctx.beginPath();ctx.arc(q.x,q.y,q.r,0,7);ctx.fill();return true});
   ctx.globalAlpha=1;raf=requestAnimationFrame(loop)};
  raf=requestAnimationFrame(loop);window.addEventListener('resize',fit);return()=>{cancelAnimationFrame(raf);window.removeEventListener('resize',fit)}},[]);
 useEffect(()=>{if(S.mk)S.mk()},[fv]);
 useEffect(()=>{if(!pk)return;const L=lay.current;if(!L)return;const view=L.parentElement;const now=performance.now();S.boost=2.6;
  const cand=PLN.filter(p=>{const q=S.proj[p.k];return p.face&&q&&q.z>.45&&S.taken[p.k]==null&&q.sy<S.H-60&&q.sx>30&&q.sx<S.W-30}).sort(()=>Math.random()-.5).slice(0,Math.min(n,5));
  onPick(cand.map((p,j)=>({k:pk+'-'+j,src:CREATOR_POOL[p.img%CREATOR_POOL.length],wait:true})));const fl=[];let dead=false;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{if(dead)return;const lr=L.getBoundingClientRect(),sc=(lr.width/L.offsetWidth)||1;const slots=[...view.querySelectorAll('.gav img')];
   cand.forEach((p,j)=>{const q=S.proj[p.k],sl=slots[j];if(!q||!sl)return;const br=sl.getBoundingClientRect();
    const A=[q.sx,q.sy],B=[(br.left-lr.left)/sc+br.width/sc/2,(br.top-lr.top)/sc+br.height/sc/2],s0=(8+24*q.z)/30,dl=j*150;
    const side=(A[0]<B[0]?-1:1)*(50+j*12),M=[(A[0]+B[0])/2+side,(A[1]+B[1])/2+30];
    S.taken[p.k]=now+dl+160;
    for(let m=0;m<16;m++){const ang=Math.random()*7,rr=10+Math.random()*60;S.parts.push({x0:A[0]+Math.cos(ang)*rr,y0:A[1]+Math.sin(ang)*rr*.6,tx:B[0],ty:B[1],sw:(Math.random()-.5)*90,age:-(dl+Math.random()*350)/1000,life:.75+Math.random()*.35,c:m%3?'#7C3AED':'#C6F432',r:1+Math.random()*1.4})}
    const T=(P,sc2,rot)=>`translate(${P[0]-15}px,${P[1]-15}px) scale(${sc2}) rotate(${rot}deg)`;
    const kf=[{transform:T(A,s0,0),offset:0,easing:'cubic-bezier(.3,1.6,.6,1)'},{transform:T([A[0],A[1]+3],s0*1.4,-14),offset:.2,easing:'cubic-bezier(.65,0,.95,.45)'},{transform:T(M,Math.max(.45,s0*.75),170),offset:.64,easing:'cubic-bezier(.15,.7,.3,1)'},{transform:T(B,.87,360),offset:1}];
    [0,1,2,3].forEach(g=>{const f=document.createElement('img');f.src=CREATOR_POOL[p.img%CREATOR_POOL.length];f.className='gfly2'+(g?' gh':'');f.style.opacity=g?[0,.42,.24,.12][g]:1;L.appendChild(f);fl.push(f);
     const an=f.animate(kf,{duration:1050,delay:dl+g*38,fill:'both'});
     an.onfinish=()=>{f.remove();if(g===0&&!dead){onLand(pk+'-'+j);vacBuzz();const row=view.querySelector('.gvrow');if(row){row.classList.remove('suck');void row.offsetWidth;row.classList.add('suck')}}}})});
   }));
  const t=setTimeout(()=>{if(!dead)onDone()},1050+150*Math.max(0,cand.length-1)+380);
  return()=>{dead=true;clearTimeout(t);fl.forEach(f=>f.remove())}},[pk]);
 return html`<div class="plnt" data-navbar="#D0C1F8"><div class="plglow"><i></i><i></i><i></i></div><canvas ref=${cv}></canvas></div><div class="plfly" ref=${lay}></div>`}

/* ---- face of the brand: tiers + live reach orbit ---- */
const TIERS={basic:{nick:'Real Faces',line:'Looks like a happy customer, not an ad. Perfect for your Meta ads.',tag:'🎯 Best for ads',pick:'Great pick. Real people, real homes.',ready:'Any followers',reach:'Video for your ads',bar:30,col:'#84CC16'},
 pro:{nick:'Rising Stars',line:'Trusted voices with loyal fans. Your video + their audience.',tag:'🔥 Most picked',pick:'Smart. Most brands start here.',ready:'10K+ followers',reach:'Ads + a collab post',bar:62,col:'#7C3AED'},
 premium:{nick:'Big Names',line:'When you want the whole city talking about you.',tag:'👑 Max reach',pick:'Going big. Bigger creators, bigger audience.',ready:'100K+ followers',reach:'Ads + a collab to a big audience',bar:100,col:'#F59E0B'}};
const ORB=[{rx:78,n:4,sp:.32},{rx:122,n:6,sp:-.22},{rx:166,n:8,sp:.15}];
function Orbit({tier,logo,name}){const fv=useShow();const lvl=tier?{basic:1,pro:2,premium:3}[tier]:0;const T=tier?TIERS[tier]:null;const cv=useRef();const st=useRef({lvl:0,col:'#A78BFA',A:[0,0,0],burst:0}).current;
 st.lvl=lvl;st.col=T?T.col:'#A78BFA';
 useEffect(()=>{st.burst=performance.now()},[lvl]);
 useEffect(()=>{const c=cv.current,ctx=c.getContext('2d');let raf,last=performance.now();
  const sp=CREATOR_POOL.map(src=>{const k=document.createElement('canvas');k.width=k.height=96;const im=new Image();im.onload=()=>{const x=k.getContext('2d');x.save();x.beginPath();x.arc(48,48,42,0,7);x.clip();{const q=Math.max(84/im.naturalWidth,84/im.naturalHeight)||1,w=im.naturalWidth*q||84,h=im.naturalHeight*q||84;x.drawImage(im,48-w/2,48-h/2,w,h)};x.restore();x.lineWidth=5;x.strokeStyle='#fff';x.beginPath();x.arc(48,48,42,0,7);x.stroke()};im.src=src;return k});
  const core=new Image();if(logo)core.src=logo;
  const R=[{rx:86,k:.30,roll:-.16,n:4,sp:.55},{rx:128,k:.30,roll:.10,n:6,sp:-.38},{rx:168,k:.30,roll:-.05,n:8,sp:.26}];
  const dust=R.map(r=>Array.from({length:26},()=>({th:Math.random()*7,v:(Math.random()*.5+.2)*(Math.random()<.5?-1:1),o:Math.random()})));
  const fit=()=>{const w=c.offsetWidth,h=c.offsetHeight,d=Math.min(2.5,(window.devicePixelRatio||1)*1.5);c.width=w*d;c.height=h*d;ctx.setTransform(d,0,0,d,0,0);st.W=w;st.H=h};fit();
  const hex=(h,a)=>{const n=parseInt(h.slice(1),16);return `rgba(${n>>16},${n>>8&255},${n&255},${a})`};
  const ease=x=>{x=Math.max(0,Math.min(1,x));const c1=1.7,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2)};
  let rot=0;
  const loop=t=>{const dt=Math.min(.05,(t-last)/1000);last=t;rot+=dt;const W=st.W,H=st.H,cx=W/2,cy=H*.47,col=st.col;
   ctx.clearRect(0,0,W,H);const wob=Math.sin(t/2600)*.05;
   R.forEach((r,i)=>{const tgt=i<st.lvl?1:0;st.A[i]+=(tgt-st.A[i])*Math.min(1,dt*(tgt?3.2:5))});
   const pt=(r,th,rad)=>{const x=rad*Math.cos(th),y=rad*r.k*Math.sin(th),ro=r.roll+wob,cs=Math.cos(ro),sn=Math.sin(ro);return [cx+x*cs-y*sn,cy+x*sn+y*cs,Math.sin(th)]};
   const items=[];
   R.forEach((r,i)=>{const A=st.A[i],lit=A>.02;
    for(let s2=0;s2<2;s2++){ctx.beginPath();let first=true;for(let q=0;q<=90;q++){const th=Math.PI*(s2===0?1:0)+q/90*Math.PI;const p=pt(r,th,r.rx);first?ctx.moveTo(p[0],p[1]):ctx.lineTo(p[0],p[1]);first=false}
     const path=new window.Path2D();ctx.closePath;items.push({z:s2===0?-1.5+i*.01:1.5+i*.01,draw:()=>{ctx.save();ctx.beginPath();for(let q=0;q<=90;q++){const th=Math.PI*(s2===0?1:0)+q/90*Math.PI;const p=pt(r,th,r.rx);q?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])}
      if(lit){ctx.strokeStyle=hex(col,(s2?.9:.35)*A);ctx.lineWidth=s2?2.2:1.4;ctx.shadowColor=hex(col,.9*A);ctx.shadowBlur=s2?12:4}else{ctx.setLineDash([3,5]);ctx.strokeStyle='rgba(124,58,237,.16)';ctx.lineWidth=1.2}
      ctx.stroke();ctx.restore()}})}
    if(lit){const cth=rot*r.sp*2.2+i;const p=pt(r,cth,r.rx);items.push({z:p[2]*1.4,draw:()=>{const g=ctx.createRadialGradient(p[0],p[1],0,p[0],p[1],9);g.addColorStop(0,'rgba(255,255,255,'+.95*A+')');g.addColorStop(.4,hex(col,.6*A));g.addColorStop(1,hex(col,0));ctx.fillStyle=g;ctx.beginPath();ctx.arc(p[0],p[1],9,0,7);ctx.fill()}});
     dust[i].forEach(d=>{d.th+=d.v*dt*.4;const p=pt(r,d.th,r.rx*(.97+d.o*.06));items.push({z:p[2]*1.3,draw:()=>{ctx.fillStyle=hex(i%2?'#C6F432':col,(.25+.5*d.o)*A*(p[2]>0?1:.5));ctx.beginPath();ctx.arc(p[0],p[1],.6+d.o*1.2,0,7);ctx.fill()}})})}
    for(let k=0;k<r.n;k++){const f=ease(A*1.5-k*.07);if(f<=0.01)continue;const th=rot*r.sp+k/r.n*Math.PI*2;const p=pt(r,th,r.rx*f);const z=p[2];
     items.push({z:z*1.6,draw:()=>{const sz=(20+12*(z+1)/2)*Math.min(1,f*1.2);ctx.save();ctx.globalAlpha=Math.min(1,f)*(z<0?.55+.45*(z+1):1);if(z<-.2)ctx.filter='blur(0.8px)';
      ctx.shadowColor='rgba(30,15,69,.35)';ctx.shadowBlur=8;ctx.shadowOffsetY=3;ctx.drawImage(sp[(k+i*4)%sp.length],p[0]-sz/2,p[1]-sz/2,sz,sz);ctx.restore()}})}});
   // core glass orb at z=0
   items.push({z:0,draw:()=>{const rr=36,bt=(t-st.burst)/1000;
    if(st.lvl&&bt<1.2){for(let w2=0;w2<2;w2++){const u=Math.max(0,bt-w2*.18)/1;if(u<=0||u>1)continue;ctx.save();ctx.translate(cx,cy);ctx.scale(1,.42);ctx.beginPath();ctx.arc(0,0,rr+u*150,0,7);ctx.strokeStyle=hex(col,.6*(1-u));ctx.lineWidth=3*(1-u)+.5;ctx.stroke();ctx.restore()}}
    const sh=ctx.createRadialGradient(cx,cy+rr*.95,2,cx,cy+rr*.95,rr*1.1);sh.addColorStop(0,'rgba(30,15,69,.28)');sh.addColorStop(1,'rgba(30,15,69,0)');ctx.save();ctx.translate(0,0);ctx.fillStyle=sh;ctx.beginPath();ctx.ellipse(cx,cy+rr*.95,rr*1.05,rr*.28,0,0,7);ctx.fill();ctx.restore();
    const pulse=1+Math.sin(t/700)*.015;const R0=rr*pulse;
    const halo=ctx.createRadialGradient(cx,cy,R0*.8,cx,cy,R0*1.7);halo.addColorStop(0,hex(col,.45));halo.addColorStop(1,hex(col,0));ctx.fillStyle=halo;ctx.beginPath();ctx.arc(cx,cy,R0*1.7,0,7);ctx.fill();
    ctx.save();ctx.beginPath();ctx.arc(cx,cy,R0,0,7);ctx.clip();ctx.fillStyle='#fff';ctx.fillRect(cx-R0,cy-R0,R0*2,R0*2);if(core.complete&&core.naturalWidth){const iw=core.naturalWidth,ih=core.naturalHeight,sq=iw/ih>.8&&iw/ih<1.25,q=R0*(sq?2:1.6)/Math.max(iw,ih);ctx.drawImage(core,cx-iw*q/2,cy-ih*q/2,iw*q,ih*q)}else{ctx.fillStyle='#7C3AED';ctx.font='800 26px DM Sans, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(name||'B').trim().slice(0,1).toUpperCase(),cx,cy+1)}
    const sg=ctx.createRadialGradient(cx-R0*.35,cy-R0*.45,R0*.05,cx,cy,R0*1.05);sg.addColorStop(0,'rgba(255,255,255,.12)');sg.addColorStop(.8,'rgba(76,29,149,0)');sg.addColorStop(1,'rgba(76,29,149,.16)');ctx.fillStyle=sg;ctx.fillRect(cx-R0,cy-R0,R0*2,R0*2);
    ctx.restore();
    ctx.beginPath();ctx.arc(cx,cy,R0,0,7);ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=2.5;ctx.stroke();ctx.beginPath();ctx.arc(cx,cy,R0+2.5,0,7);ctx.strokeStyle=hex(col,.5);ctx.lineWidth=1;ctx.stroke()}});
   items.sort((a,b)=>a.z-b.z).forEach(it=>it.draw());
   raf=requestAnimationFrame(loop)};
  raf=requestAnimationFrame(loop);return()=>cancelAnimationFrame(raf)},[logo,name,fv]);
 return html`<div class=${'orb3 l'+lvl} style=${'--tc:'+(T?T.col:'#A78BFA')}><div class="o3glow"></div><canvas class="o3cv" ref=${cv}></canvas>
  <div class="o3lab" key=${'l'+lvl}>${T?html`<b>${T.reach}</b>`:html`Tap a tier to see your reach`}</div></div>`}
function FacePick({s,V,setAll,P$}){const [op,setOp]=useState(null);useShow();
 return html`<${Orbit} tier=${V.plan} logo=${brandLogo(s)} name=${(ADP.user&&(ADP.user.company_name||ADP.user.name))||s.product.name}/>
  <div class="fpl">${PLANS.map((pl,k)=>{const T=TIERS[pl.id],on=V.plan===pl.id;return html`<button type="button" class=${'fpc'+(on?' on':'')} style=${'--tc:'+T.col+';animation-delay:'+k*90+'ms'} onClick=${()=>setAll('plan',pl.id)}>
   <div class="fpr1"><span class="fpn"><b>${T.nick}</b><em>${pl.who}</em></span><span class="fpp"><s>${P$(pl.mrp)}</s><b>${P$(pl.sample)}</b></span></div>
   <div class="fpline">${T.line}</div>
   <div class="fpr3"><span class="avs fpav">${tierFaces(pl.id,k).map((src,j)=>html`<img key=${j} src=${src} onError=${onNoFace} alt=""/>`)}</span><small>${T.ready}</small><span class="fptag">${T.tag}</span></div>
   <div class="fpbar"><i style=${'width:'+T.bar+'%'}></i></div>
   <span class="fpmeet" role="button" onClick=${e=>{e.stopPropagation();setOp(pl.id)}}>Meet the creators ${I('chev',12,'currentColor',2.6)}</span>
   ${on&&html`<div class="fpick"><span class="fpsp2">${I('check',11,'#fff',3.4)}</span><${Typer} text=${T.pick} speed=${16}/></div>`}
  </button>`})}</div>
  ${op&&html`<${Portal}>${html`<${TierPage} op=${op} P$=${P$} onClose=${()=>setOp(null)} onPick=${()=>{setAll('plan',op);setOp(null)}}/>`}<//>`}
  ${V.plan&&V.plan!=='basic'&&html`<div class="card rv" style="margin-top:14px"><div class="row"><div class="rowt"><b>Also post on their profile?</b><span>${V.collab?'Yes, as a Collab after you approve':'No, you run it as your ad'}</span></div><button type="button" role="switch" aria-checked=${!!V.collab} aria-label="Collab post" class=${'sw'+(V.collab?' on':'')} onClick=${()=>setAll('collab',!V.collab)}></button></div></div>`}`}





/* ===== script note (handwritten), rules, brief v3 ===== */
function ScriptNote({lines,locked,onDownload,open}){
 const paras=(lines||[]).map(l=>l[1]).filter(x=>x&&x.trim());const txt=paras.length?paras:['The brand will share the script here.'];
 const long=txt.join(' ').length>130||txt.length>3;
 const dl=html`<button type="button" class=${'sndl2'+(locked?' lk':'')} onClick=${onDownload}>${locked?html`${I('lock',15,'#E7E2D8',2.4)} Download after claim`:html`<span style="display:flex;transform:rotate(180deg)">${I('up',16,'#fff',2.6)}</span> Download script`}</button>`;
 const body=full=>html`<div class=${'snp'+(full?' full':'')} role=${full?null:'button'} onClick=${full?null:()=>more()}><p>${txt.join('\n')}</p></div>`;
 const more=()=>open&&open({render:cl=>html`<h3>Here is your script</h3><div class="snote" style="margin-top:12px">${body(true)}${dl}</div>`});
 return html`<div class="snote">${body(false)}${dl}</div>`}
function LogoMini({pos}){const st={'Top left':'left:5px;top:8px','Top right':'right:5px;top:8px','Center':'left:50%;top:42%;transform:translateX(-50%)','End card only':'left:50%;top:42%;transform:translateX(-50%)'}[pos];
 return html`<span class="lgm"><img src="/ugc/ugc-goal/review.jpg" alt=""/>${st&&html`<i style=${st}><img src="/ugc/ugc-brand/glow-logo.svg" alt=""/></i>`}</span>`}
/* everything the brand gave for the shoot, in one place. Shows only what the brand actually added. */
function BrandKit({s,b,say}){const B=s.brand||{},P=s.product||{};const demo=!s.real;const [ph0,setPh0]=useState(0);const [pl,setPl]=useState(false);
 const logo=typeof B.logo==='string'?B.logo:demo?'/ugc/ugc-brand/glow-logo.svg':'';
 const photos=(P.photos||[]).filter(x=>typeof x==='string');const ph=photos.length?photos:demo?['/ugc/ugc-prod/p1.jpg','/ugc/ugc-prod/p2.jpg','/ugc/ugc-prod/p3.jpg']:[];
 const link0=P.link||(demo?'https://glowbotanics.in/vitamin-c-serum':'');const link=link0&&!/^https?:\/\//i.test(link0)?'https://'+link0.replace(/^\/+/,''):link0;const ref0=B.ref||(demo?'https://instagram.com/reel/sample':'');const ref=ref0&&!/^https?:\/\//i.test(ref0)?'https://'+ref0:ref0;
 const files=(B.files||[]).concat(P.files||[]).filter(f=>f&&f.url);const vn=[B.voice,P.voice].find(v=>v&&v.url);const voice=vn||(demo?{url:''}:null);const aud=useRef(null);
 useEffect(()=>()=>{try{aud.current&&aud.current.pause()}catch(e){/* not needed */}},[]);
 const hear=()=>{if(pl){try{aud.current.pause()}catch(e){/* not needed */}setPl(false);return}if(!voice.url){setPl(true);say('Playing the brand’s voice note');setTimeout(()=>setPl(false),2400);return}const a=aud.current||new Audio();aud.current=a;a.src=voice.url;a.onended=()=>setPl(false);a.play().then(()=>setPl(true)).catch(()=>say('Couldn’t play it. Check your sound.','alert'))};
 const n=(logo?1:0)+(ph.length?1:0)+(link?1:0)+(ref?1:0)+files.length+(voice?1:0);if(!n)return null;
 const host=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch(e){return String(u).replace(/^https?:\/\//,'').split('/')[0]}};
 const lp={'Top left':'left:4px;top:5px','Top right':'right:4px;top:5px','Center':'left:50%;top:50%;transform:translate(-50%,-50%)','End card only':'left:50%;bottom:6px;transform:translateX(-50%)'}[b.pos];
 const tile="display:flex;flex-direction:column;background:#fff;border-radius:18px;padding:12px;min-height:150px;text-align:left;text-decoration:none;color:inherit;border:0;box-shadow:0 8px 20px -18px rgba(30,15,69,.5)";
 const cta=(t,dark)=>html`<span style=${'margin-top:auto;align-self:flex-start;display:inline-flex;align-items:center;gap:4px;padding:6px 11px;border-radius:999px;font:800 12px \'DM Sans\';'+(dark?'background:rgba(255,255,255,.16);color:#fff':'background:var(--vl);color:var(--v)')}>${t} ${I('chev',12,dark?'#fff':'var(--v)',2.8)}</span>`;
 const tt=(a,c,dark)=>html`<b style=${"display:block;font:800 14.5px/1.2 'DM Sans';margin-top:10px;"+(dark?'color:#fff':'')}>${a}</b><small style=${"display:block;font:500 12px/1.35 'DM Sans';margin:3px 0 10px;"+(dark?'color:rgba(255,255,255,.72)':'color:var(--mut)')}>${c}</small>`;
 return html`<div class="wk3h" style="display:flex;align-items:center;justify-content:space-between"><b>From the brand</b><span style="font:700 12px 'DM Sans';color:var(--mut)">${n} ${n===1?'thing':'things'} to use</span></div>
  ${ph.length>0&&html`<div style="background:#fff;border-radius:20px;padding:10px;margin-bottom:10px;box-shadow:0 8px 20px -18px rgba(30,15,69,.5)">
   <div style="position:relative;border-radius:14px;overflow:hidden;aspect-ratio:4/3;background:#F3F4F6"><img src=${ph[ph0]} alt="Product photo" style="width:100%;height:100%;object-fit:cover;display:block"/>
    <span style="position:absolute;left:10px;top:10px;padding:5px 10px;border-radius:999px;background:rgba(17,17,17,.62);color:#fff;font:700 11.5px 'DM Sans'">The product · show it like this</span>
    ${ph.length>1&&html`<span style="position:absolute;right:10px;bottom:10px;padding:4px 9px;border-radius:999px;background:rgba(17,17,17,.62);color:#fff;font:700 11.5px 'DM Sans'">${ph0+1} / ${ph.length}</span>`}</div>
   ${ph.length>1&&html`<div style="display:flex;gap:8px;margin-top:8px">${ph.map((u,k)=>html`<button type="button" key=${k} aria-label=${'Photo '+(k+1)} onClick=${()=>setPh0(k)} style=${'padding:0;border:0;width:54px;height:54px;border-radius:12px;overflow:hidden;flex:none;outline:'+(k===ph0?'2.5px solid var(--v)':'1px solid #E5E7EB')+';outline-offset:'+(k===ph0?'1px':'0')}><img src=${u} alt="" style="width:100%;height:100%;object-fit:cover;display:block"/></button>`)}</div>`}</div>`}
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
   ${logo&&html`<a href=${logo} target="_blank" rel="noopener" style=${tile}><span style="display:flex;gap:10px;align-items:center"><span style="width:52px;height:52px;border-radius:14px;background:#FFF7ED;display:grid;place-items:center;overflow:hidden;flex:none"><img src=${logo} alt="" style="width:86%;height:86%;object-fit:contain"/></span>
     ${lp&&html`<span aria-hidden="true" style="position:relative;width:32px;height:52px;border-radius:8px;background:#E5E7EB;box-shadow:inset 0 0 0 2px #111;flex:none"><i style=${'position:absolute;width:9px;height:9px;border-radius:3px;background:var(--v);'+lp}></i></span>`}</span>
     ${tt('Brand logo',b.pos==='No logo'?'For reference only. Don’t add it.':b.pos==='End card only'?'Put it on the last frame only':'Put it here: '+String(b.pos).toLowerCase())}${cta('Download')}</a>`}
   ${link&&html`<a href=${link} target="_blank" rel="noopener" style=${tile}><span style="width:52px;height:52px;border-radius:14px;background:#EEF2FF;display:grid;place-items:center">${I('link',22,'#4F46E5',2.2)}</span>
     ${tt('Product page',host(link))}${cta('Open')}</a>`}
   ${ref&&html`<a href=${ref} target="_blank" rel="noopener" style=${tile+';background:#17132B'}><span style="width:52px;height:52px;border-radius:50%;background:rgba(255,255,255,.14);display:grid;place-items:center">${IF('play',18,'#fff')}</span>
     ${tt('Reference video','Make a video like this. Same feel, not a copy.',true)}${cta('Watch',true)}</a>`}
   ${voice&&html`<button type="button" style=${tile} onClick=${hear}><span style="display:flex;align-items:center;gap:3px;height:52px">${[14,26,38,22,44,30,18,36,24,12].map((h,k)=>html`<i key=${k} style=${'width:4px;border-radius:2px;height:'+h+'px;background:'+(pl?'var(--v)':'#C4B5FD')+';transition:background .2s'}></i>`)}</span>
     ${tt('Say the name right','Hear how the brand says it')}${cta(pl?'Playing…':'Listen')}</button>`}
   ${files.map(f=>html`<a href=${f.url} target="_blank" rel="noopener" style=${tile}><span style="width:52px;height:52px;border-radius:14px;background:#ECFDF5;display:grid;place-items:center">${I('save',22,'#047857',2.2)}</span>${tt(f.name||'Brand file','Shared by the brand')}${cta('Download')}</a>`)}
  </div>`}
function RulesCard({b}){const avoid=Object.entries(b.colors).filter(([,v])=>v==='avoid').map(([k])=>k),wear=Object.entries(b.colors).filter(([,v])=>v==='wear').map(([k])=>k);
 return html`<div class="rlc">
  <div class="rlr"><${LogoMini} pos=${b.pos}/><div><b>Logo · ${b.pos}</b><small>${b.pos==='No logo'?'Don’t add any logo':b.pos==='End card only'?'Show the logo only on the last frame':'Keep the brand logo in the '+b.pos.toLowerCase()+' corner the whole video'}</small></div></div>
  ${b.dos.length>0&&html`<div class="rlg"><b class="y">Must do</b>${b.dos.map(d=>html`<span>${I('check',12,'#16A34A',3.2)}${d}</span>`)}</div>`}
  ${b.donts.length>0&&html`<div class="rlg"><b class="n">Never do</b>${b.donts.map(d=>html`<span>${I('x',12,'#DC2626',3.2)}${d}</span>`)}</div>`}
  ${(wear.length>0||avoid.length>0)&&html`<div class="rlg"><b>What to wear</b><div class="rlcol">${wear.map(w=>{const hx=(COLORS.find(c=>c[0]===w)||[0,'#ccc'])[1];return html`<span><i style=${'background:'+hx}></i>${w}</span>`})}${avoid.map(w=>{const hx=(COLORS.find(c=>c[0]===w)||[0,'#ccc'])[1];return html`<span class="av"><i style=${'background:'+hx}></i>No ${w.toLowerCase()}</span>`})}</div></div>`}
 </div>`}
function CBrief3({s,go,open,say,P$}){const b=cBrief(s);const [more,setMore]=useState(false);const [scd,setScd]=useState(false);const [why,setWhy]=useState(false);
 const fit=[['KYC verified',''],...(b.gender&&b.gender!=='any'?[[(b.gender==='female'?'Woman':'Man')+' on camera','']]:[]),[b.plan.who,'']]; // the 3 things the server checks at claim
 const claim=()=>open({render:cl=>html`<${ClaimSheet} b=${b} s=${s} P$=${P$} onDone=${r=>{cl();setTimeout(()=>s.real?ADP.nav(r&&r.orderId?'/creator/ugc/order/'+r.orderId:'/creator/ugc/orders?tab=manage'):go('c_claimed','up'),260)}}/>`});
 const ask=()=>open({render:cl=>html`<h3>Quick answers</h3><p class="sd">Most asked before claiming this brief.</p>${[['Do I keep the product?',b.phys?'Yes. The brand ships it free and it’s yours to keep.':'There’s no physical product in this brief.'],['When do I get paid?','Within 48 hours after the brand approves, straight to your bank.'],['What if I can’t finish?','You can cancel before you send your first video.'],['Can the brand ask for big changes?','Up to 3 rounds of small changes. Anything outside the brief, you can say no.']].map(x=>html`<details class="faq"><summary>${x[0]}</summary><p>${x[1]}</p></details>`)}<button type="button" class="btn o" style="width:100%;margin-top:12px" onClick=${()=>{cl();ADP.nav('/help')}}>Still stuck? Ask Ybex support</button>`});
 const sc=s.product.script&&s.product.script.lines&&s.product.script.lines.length?s.product.script.lines:s.real?(s.product.script&&s.product.script.id==='creator'?[['','You write the script in your own style. Keep it to the brief and the brand rules.']]:[['','The brand will share the script in chat after you claim.']]):scriptsFor(s.product,s.goal)[0].lines;
 const mk=[[b.wh.img||'/ugc/ugc-where/home.jpg',null,{home:'Shoot at your home',outdoor:'Shoot outdoors',shop:'Shoot at a shop or office',green:'Shoot on a green screen',any:'Shoot anywhere you like'}[b.wh.id]||b.wh.n],[null,'⏱',b.len+'-second video'],[null,b.shape==='portrait'?'📱':'🖥',b.shape==='portrait'?'Vertical 9:16 (Reels)':'Horizontal 16:9'],[null,'✂️',b.edit.id==='raw'?'Send raw clips':b.edit.id==='both'?'Edited video + raw clips':'Send an edited video'],[null,'ig',b.collab?'Post it as a Collab on Instagram':'No posting on Instagram']];
 return html`<div class=${'view enter-'+s.dir} key="cb3">
 <div class=${'cbstat'+(scd?' on':'')}><button type="button" aria-label="Back" onClick=${()=>go('c_feed','b')}>${I('back',18)}</button><b>${b.pname}</b><button type="button" class="cbq" aria-label="Questions" onClick=${ask}>?</button></div>
 <div class="scroll" style="padding:0!important;padding-bottom:120px!important" onScroll=${e=>setScd(e.target.scrollTop>200)}>
  <div class="cbh3"><img src=${b.hero} alt=""/><div class="cbsh"></div>
   <button type="button" class="cbbk" aria-label="Back" onClick=${()=>go('c_feed','b')}>${I('back',20,'#fff')}</button><button type="button" class="cbbk r" aria-label="Save" onClick=${()=>say('Saved for later')}>${I('save',18,'#fff')}</button><button type="button" class="cbbk r2" aria-label="Questions" onClick=${ask}><b style="font:800 17px 'DM Sans';color:#fff">?</b></button>
   <div class="cbhb"><span class="cbbr">${b.brandLogo?html`<img src=${b.brandLogo} alt=""/>`:html`<span class="cbvl">${String(b.brandName||'B').slice(0,1).toUpperCase()}</span>`}${b.brandName} <span class="cbvf" title="Verified brand">${I('check',9,'#fff',3.8)}</span></span><h2>${b.pname}</h2></div></div>
  <div class="cbin">
   <div class="cbpay3"><span><small>${b.buy?'UGC pay':'Final payout'}</small><b>${P$(b.payout)}</b></span><span class="cbsep"></span><span><small>${b.phys||b.buy?'Product':'Deadline'}</small><b>${b.buy?'+'+P$(b.prodPay):b.phys?'Free, keep it':b.deliv+' hrs'}</b></span><span class="cbsep"></span><span><small>Spots</small><b>${b.spots} left</b></span></div>
   ${b.buy&&b.prodPay>0&&html`<div class="cbsplit"><span><b>You get ${P$(b.payout+b.prodPay)}</b><small>${P$(b.payout)} pay + ${P$(b.prodPay)} product · buy it, keep the bill</small></span></div>`}
   ${''/* Ravi 21 Dec: the lock reason shows only at the claim button */}
   <button type="button" class="cbmatch" style=${s.lockWhy?'display:none':''} onClick=${()=>setWhy(!why)}><span class="cbmi">${I('check',13,'#fff',3.4)}</span><span><b>This brief matches your profile</b><small>${why?'You meet all '+fit.length+' things the brand asked for':'Tap to see why'}</small></span>${I(why?'up':'down',15,'#9CA3AF',2.4)}</button>
   ${why&&html`<div class="cbwhy">${fit.map(f2=>html`<span>${I('check',11,'#16A34A',3.2)} ${f2[0]} ${f2[1]}</span>`)}</div>`}
   <div class="cbsec">What you’ll make</div>
   ${prefLine(b)}
   <div class="cbmk3">${mk.map((x,i)=>html`<div class=${i===0?'big':''}>${x[0]?html`<img src=${x[0]} alt=""/>`:x[1]==='ig'?html`<i>${SI('ig',18)}</i>`:html`<i>${x[1]}</i>`}<b>${x[2]}</b></div>`)}</div>
   ${(()=>{const r0=((s.brand||{}).ref||(!s.real?'instagram.com/reel/sample':'')).trim();if(!r0)return '';const r=/^https?:\/\//i.test(r0)?r0:'https://'+r0;let h='';try{h=new URL(r).hostname.replace(/^www\./,'')}catch(e){h=r0}
    /* Ravi 21 Dec: the video the brand likes is shown before claim too, so creators know the style up front */
    return html`<a class="card" href=${r} target="_blank" rel="noopener noreferrer" style="display:flex;align-items:center;gap:12px;margin-top:12px;text-decoration:none;color:inherit"><span style="width:42px;height:42px;border-radius:12px;background:#F3EEFF;display:grid;place-items:center;flex:none">${I('play',18,'#6D28D9',2.4)}</span><span style="flex:1;min-width:0"><b style="display:block;font:800 14px 'DM Sans'">Reference video</b><small style="display:block;color:#6B7280;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Brand wants a video like this · ${h}</small></span>${I('chev',16,'#9CA3AF',2.4)}</a>`})()}
   <div class="cbsec">Here is your script</div>
   <${ScriptNote} lines=${sc} locked open=${open} onDownload=${()=>say('Script download unlocks after you claim','alert')}/>
   <div class="cbsec">Brand rules</div>
   <${RulesCard} b=${b}/>
   <button type="button" class="cxmore" style="margin-top:12px" onClick=${()=>setMore(!more)}><span>Deadline, payment & changes</span>${I(more?'up':'down',16,'#6B7280',2.4)}</button>
   ${more&&html`<div class="card enter-up">${[['info',b.deliv+' hours to send the first video',b.phys?'Timer starts when you get the product':'Timer starts when you sign'],['edit','Up to 3 change rounds','Changes outside the brief? You can say no'],['lock','Paid in 48 hours','After the brand approves · straight to your bank']].map(x=>html`<div class="cxterm"><span class="cxi">${I(x[0],15,'var(--v)',2.2)}</span><div><b>${x[1]}</b><span>${x[2]}</span></div></div>`)}</div>`}
  </div></div>
 <div class="cbdock" style=${s.lockWhy?'display:block':''}>${s.lockWhy?html`<div style="background:#FFFBEB;border:1.5px solid #FCD34D;border-radius:14px;padding:10px 12px;margin-bottom:8px;display:flex;gap:9px;align-items:flex-start">${I('lock',15,'#92400E',2.6)}<span><b style="display:block;font:800 13.5px 'DM Sans';color:#78350F">You can’t claim this yet · ${s.lockWhy}</b>${s.lockHow&&html`<small class="psub" style="display:block;color:#92400E;margin-top:1px">${s.lockHow}</small>`}</span></div>
  <button type="button" class="btn" style="width:100%;height:54px;background:#E5E7EB;color:#9CA3AF;box-shadow:none;cursor:not-allowed" onClick=${()=>say(s.lockWhy,'alert')}>${I('lock',16,'#9CA3AF',2.6)} Claim locked · ${P$(b.payout)}</button>`
  :html`<${SlideClaim} label=${'Slide to claim · '+P$(b.payout)} onDone=${claim}/>`}</div>
 </div>`}

/* ---- typewriter script editor (brand writes own script) ---- */
function Portal({children}){const [host,setHost]=useState(null);
 useEffect(()=>{const sc=document.querySelector('.ybw .screen')||document.body;const d=document.createElement('div');sc.appendChild(d);setHost(d);return()=>{d.remove()}},[]);
 return host?createPortal(children,host):null}
/* haptics: short, light vibrations (Android; iPhone browsers ignore them). Ravi 18 Dec: typing = minimal haptic, no sound. */
const HAP={key:3,back:3,ding:[5,30,5],tap:6,tick:8,ok:[10,40,14],err:[16,50,16]};let hapAt=0;
function buzz(kind){try{const now=Date.now();if((kind==='key'||kind==='back')&&now-hapAt<45)return;hapAt=now;if(navigator.vibrate)navigator.vibrate(HAP[kind]||6)}catch(e){/* not needed */}}
function twClick(kind){buzz(kind==='ding'?'ding':kind==='back'?'back':'key')}
function TypeFull({value,onInput,onClose:close0,onNext:next0,cta,onSend}){const [dark,setDark]=useState(false);const [hit,setHit]=useState(0);const [,rez]=useState(0);useEffect(()=>{const R=document.documentElement,b0=R.style.background,b1=document.body.style.background;R.style.background='#151515';document.body.style.background='#151515';const el=pp.current;const ro=el&&typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>rez(x=>x+1)):null;if(ro)ro.observe(el);return()=>{R.style.background=b0;document.body.style.background=b1;if(ro)ro.disconnect()}},[]);const t=useRef();const mk=useRef();const ta=useRef();const pp=useRef();const [v,setV]=useState(value||'');const vr=useRef(v);vr.current=v;const [cur,setCur]=useState((value||'').length);
 const onClose=()=>{onInput(vr.current);close0()};const onNext=()=>{onInput(vr.current);if(onSend)onSend(vr.current);else next0()};
 useLayoutEffect(()=>{const f=()=>{const el=ta.current;if(!el)return;el.focus({preventScroll:true});const n=el.value.length;try{el.setSelectionRange(n,n)}catch(e){/* not needed */}};f();const a=setTimeout(f,60);return()=>{clearTimeout(a);clearTimeout(t.current)}},[]);
 const [mx,setMx]=useState(0);
 const H=pp.current?pp.current.offsetHeight:720,W=pp.current?pp.current.offsetWidth:350,rod=Math.round(H*.42),cx=Math.round(W/2),x=cx-4,maxH=Math.max(120,rod-70),TW=W-48;
 useLayoutEffect(()=>{if(mk.current)setMx(mk.current.offsetLeft);const el=ta.current;if(el){el.style.height='auto';el.style.height=Math.min(el.scrollHeight,maxH)+'px';if(cur>=v.length-1)el.scrollTop=el.scrollHeight}},[v,cur,maxH]);
 const sync=e=>setCur(e.target.selectionStart||0);
 const inp=e=>{const nv=e.target.value;twClick(nv.length<v.length?'back':nv.endsWith('\n')&&nv.length>v.length?'ding':'key');setV(nv.slice(0,3000));setCur(e.target.selectionStart||0);setHit(h=>h+1);if(!dark)setDark(true);clearTimeout(t.current);t.current=setTimeout(()=>setDark(false),1000)};
 const pre=v.slice(0,cur),post=v.slice(cur);
 return html`<div class=${'twf'+(dark?' dk':'')}>
  <div class="twfh"><button type="button" aria-label="Back" onClick=${onClose}>${I('back',20,'#B9B4A8')}</button><span>${v.length} / 3,000</span><button type="button" class="dn" onClick=${onClose}>Done</button></div>
  <div class="twpp" ref=${pp} onClick=${e=>{if(e.target===pp.current&&ta.current)ta.current.focus()}}>
   <span class="twcone" style=${`left:${x+4}px;top:${rod-26}px`}></span>
   <span class="twhot" style=${`left:${x+4}px;top:${rod-24}px`}></span>
   <div class="twtx" aria-hidden="true" style=${`bottom:${H-rod+30}px;max-height:${maxH}px;left:${v&&dark?cx-mx:24}px;right:auto;width:${TW}px`}><div style="position:relative">${pre}<span ref=${mk}></span>${post}</div></div>
   <textarea ref=${ta} class="twed" style=${`bottom:${H-rod+30}px;max-height:${maxH}px;width:${TW}px`} value=${v} placeholder="Write here." onInput=${inp} onSelect=${sync} onKeyUp=${sync} onClick=${sync} maxLength="3000" spellcheck=${false} aria-label="Type your script"></textarea>
   <svg class="twscr" viewBox="0 0 340 60" style=${`left:${x+4}px;top:${rod+6}px`}><path d="M20 30c20-14 34 10 52-4s18-18 40 2M70 40c14-6 22 8 34-2M230 26c16 10 26-12 44 0s20 14 40-4M240 40c12-6 20 6 30-2M8 22l30 6M300 34l28-8"/></svg>
   <span class="twrod" style=${`top:${rod}px`}></span>
   <span class="twrodg" style=${`left:${x+4}px;top:${rod}px`}></span>
   <span class="twcone2" style=${`left:${x+4}px;top:${rod+12}px`}></span>
   <span class="twtb" style=${`left:${x+4}px;top:${rod-26}px`}></span><span class="twcap" style=${`left:${x+4}px;top:${rod-25}px`}><i></i></span>${hit>0&&html`<span class="twpin" key=${hit} style=${`left:${x+4}px;top:${rod-45}px`}><i></i></span>`}
   <span class="twcar2" style=${`left:${x-14}px;top:${rod-11}px`}><i class="cp l"></i><i class="bd"></i><i class="cp r"></i><i class="led a"></i><i class="led b"></i><i class="rv1"></i></span>
  </div>
  <div class="twdock"><button type="button" class=${'twuse'+(v.trim()?'':' off')} onClick=${()=>v.trim()?onNext():ta.current&&ta.current.focus()}><span>${cta||'Continue'}</span>${I('chev',18,'#F3EEE3',2.4)}</button></div></div>`}

/* ---- folder upload (brand files) ---- */
function FolderDrop(p){return html`<${FolderSheet} ...${p} pick=${pickFiles}/>`}

/* Ravi, 20 Dec: a damaged / wrong / empty box is found only after opening it — the creator can report it for 24 hours
   after getting the product (server: /shipment/issue). Lives behind the "i" button in the shoot-guide header, so the
   page doesn't stack cards (a small dot shows when it can be used, amber once reported). */
/* Ravi, 20 Dec: age and language are the brand's wish, not a claim rule (claim checks only gender, followers, KYC) */
function prefLine(b){const ages=(b.ages||[]).filter(Boolean);const lang=b.lang&&b.lang!=='Any'?b.lang:'';if(!ages.length&&!lang)return null;
 return html`<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:2px 0 10px"><span style="font:700 12px 'DM Sans';color:var(--mut)">Brand prefers</span>${ages.length?html`<span style="padding:5px 10px;border-radius:999px;background:#fff;border:1px solid #E5E7EB;font:700 12px 'DM Sans'">Age ${ages.join(', ')}</span>`:''}${lang?html`<span style="padding:5px 10px;border-radius:999px;background:#fff;border:1px solid #E5E7EB;font:700 12px 'DM Sans'">Speaks ${lang}</span>`:''}</div>`}
function ShootHelp({s,say,open}){const ship=(s.product&&s.product.get==='ship')||!s.real;const [sh,setSh]=useState(s.shipment||null);const bz=useRef(false);
 useEffect(()=>{if(!ship||!s.real)return;if(s.order&&s.order.id&&(!sh||sh.stage==='error'))A.getShipment(s.order.id).then(x=>{if(x&&x.stage!=='error')setSh(x)}).catch(()=>{})},[]);
 const demo=!s.real;const got=!ship?null:demo?(sh&&sh.issue?sh:{stage:'received',delivered_at:new Date(Date.now()-3*3600e3).toISOString()}):sh;
 const left=got&&got.delivered_at?24*3600e3-(Date.now()-Date.parse(got.delivered_at)):0;
 const can=!!(got&&got.delivered_at&&!got.issue&&left>0);const hrs=Math.max(1,Math.ceil(left/3600e3));
 const opts=[['Damaged product','Broken, leaking or opened'],['Wrong product','Not what the brief shows'],['Box was empty','Nothing inside'],...(got&&(got.auto_received_at||demo)?[['Not received yet','We marked it received, but it isn’t with you']]:[])];
 const send=(x,cl)=>{if(bz.current)return;bz.current=true;(demo?Promise.resolve({...got,issue:x}):A.shipIssue(s.order.id,x)).then(r=>{setSh(r);cl();buzz('ok');say('Reported · timer paused · Ybex will call you')}).catch(e=>say(e&&e.message||'Couldn’t send. Try again.','alert')).finally(()=>{bz.current=false})};
 const pick=cl0=>{cl0();setTimeout(()=>open({render:cl=>html`<h3>What’s wrong with the product?</h3><p class="sd">Your timer pauses while Ybex checks with ${BN(s)}. Keep the box and take a photo — we may ask for it.</p>
  ${opts.map(([x,d])=>html`<button type="button" class="cxterm" style="width:100%;text-align:left;margin-top:8px" onClick=${()=>send(x,cl)}><span class="cxi">${I('alert',15,'#B45309',2.2)}</span><div><b>${x}</b><span>${d}</span></div></button>`)}`}),220)};
 const row=(ic,t,d,fn,tone)=>html`<button type="button" class="cxterm" style=${'width:100%;text-align:left;margin-top:8px'+(tone?';background:'+tone:'')} onClick=${fn}><span class="cxi">${ic}</span><div><b>${t}</b><span>${d}</span></div></button>`;
 const sheet=()=>open({render:cl=>html`<h3>Help with this order</h3><p class="sd">${BN(s)} · ${s.product&&s.product.name||'your order'}</p>
  ${got&&got.issue?row(I('alert',15,'#B45309',2.2),'You reported: '+got.issue,'Ybex is checking with '+BN(s)+'. Your timer is paused and nothing comes off your payout for now.',cl,'#FFFBEB')
   :can?row(I('alert',15,'#B45309',2.2),'Problem with the product?','Damaged, wrong or empty box — report in the next '+hrs+(hrs===1?' hour':' hours'),()=>pick(cl),'#FFFBEB'):''}
  ${row(I('chat',15,'var(--v)',2.2),'Ask the brand','Open the chat for this order',()=>{cl();openChat(s,say)})}`});
 const dot=got&&got.issue?'#F59E0B':can?'#EF4444':'';
 return html`<button type="button" class="icbtn" aria-label="Help with this order" style="position:relative;margin-left:8px" onClick=${sheet}>${I('info',18)}${dot?html`<i style=${'position:absolute;top:7px;right:7px;width:9px;height:9px;border-radius:50%;border:2px solid #fff;background:'+dot}></i>`:''}</button>`}
const BN=s=>s.real&&s.real.brandName||'Glow Botanics';
const OID=s=>s.order?s.order.short:'#ORD-2041';
const openChat=(s,say)=>{if(s.order&&s.order.threadId)ADP.nav('/creator/inbox/'+s.order.threadId);else say('Opening chat')};
function dlScript(lines,name){try{const txt=(lines||[]).map(l=>Array.isArray(l)?(l[1]||l[0]):String(l)).join('\n\n');const u=URL.createObjectURL(new Blob([txt],{type:'text/plain'}));const a=document.createElement('a');a.href=u;a.download=(String(name||'script').replace(/[^\w -]+/g,'').trim()||'script')+' script.txt';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500)}catch(e){/* not needed */}}
function LocalVid({f}){const [u,setU]=useState('');useEffect(()=>{const x=URL.createObjectURL(f);setU(x);return()=>URL.revokeObjectURL(x)},[f]);return u?html`<video src=${u} muted playsinline autoplay loop style="width:100%;height:100%;object-fit:cover;display:block"></video>`:null}
const fmtD=d=>{try{return new Date(d).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}catch(e){return ''}};
const trackUrl=(c,a)=>{const k=String(c||'').toLowerCase();return k.includes('delhivery')?'https://www.delhivery.com/track/package/'+a:k.includes('blue')?'https://www.bluedart.com/tracking?trackFor=0&trackNo='+a:k.includes('dtdc')?'https://www.dtdc.in/tracking.asp?strCnno='+a:k.includes('india post')?'https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx':'https://www.google.com/search?q='+encodeURIComponent(c+' tracking '+a)};

/* creator: real free-product shipping (address → brand ships → I got it) */
function AddrSheet({init,onSave}){const [f,setF]=useState({name:'',phone:'',address:'',pincode:'',...(init||{})});const [busy,setBusy]=useState(false);const [err,setErr]=useState('');const [loc,setLoc]=useState('');
 const set=(k,v)=>setF(x=>({...x,[k]:v}));
 const useLoc=()=>{if(loc==='busy')return;setLoc('busy');setErr('');A.whereAmI().then(p=>{setF(x=>({...x,address:p.address||x.address,pincode:p.pincode||x.pincode}));setLoc('done');buzz('tick')}).catch(e=>{setLoc('');setErr(e&&e.message||'Couldn’t get your location. Type the address instead.')})};
 const save=()=>{if(busy)return;setBusy(true);setErr('');onSave(f).catch(e=>{setErr(e&&e.message||'Couldn’t save. Try again.');buzz('err')}).finally(()=>setBusy(false))};
 return html`<h3>Ship to</h3><p class="sd">The brand sends the product here. Only this brand sees it, only for shipping.</p>
  <input class="inp" style="width:100%" placeholder="Full name" autocomplete="name" value=${f.name} onInput=${e=>set('name',e.target.value)}/>
  <input class="inp" style="width:100%;margin-top:8px" placeholder="Mobile number" inputmode="numeric" autocomplete="tel" value=${f.phone} onInput=${e=>{const d=e.target.value.replace(/\D/g,'');set('phone',(d.length>10?d.replace(/^(91|0)/,''):d).slice(0,10))}}/>
  <button type="button" onClick=${useLoc} style="display:flex;width:100%;align-items:center;gap:10px;margin-top:8px;padding:11px 12px;border-radius:14px;border:1.5px solid #DDD6FE;background:#FAF8FF;text-align:left">${loc==='busy'?html`<span class="qspin"></span>`:I('pin',18,'var(--v)',2.2)}<span style="flex:1"><b style="display:block;font:700 14px 'DM Sans';color:var(--v)">${loc==='busy'?'Finding you…':loc==='done'?'Location added':'Use my current location'}</b><small class="psub" style="display:block;font-size:12px">${loc==='done'?'Now add your house or flat number below.':'Fills your area, city and pincode.'}</small></span></button>
  <textarea class="inp" style="width:100%;margin-top:8px;height:78px;padding-top:10px" placeholder="House no., street, area, city" autocomplete="street-address" value=${f.address} onInput=${e=>set('address',e.target.value)}></textarea>
  <input class="inp" style="width:100%;margin-top:8px" placeholder="Pincode" inputmode="numeric" autocomplete="postal-code" maxlength="6" value=${f.pincode} onInput=${e=>set('pincode',e.target.value.replace(/\D/g,'').slice(0,6))}/>
  ${err&&html`<div class="errt" style="margin-top:8px">${I('alert',15)} ${err}</div>`}
  <button type="button" class="btn p" style="width:100%;margin-top:12px" onClick=${save}>${busy?html`<span class="spin"></span>`:'Save address'}</button>`}

function CShipR({s,up,go,open,say,P$}){const b=cBrief(s);const sh=s.shipment||{stage:'address'};const [busy,setBusy]=useState(false);
 const setShip=x=>up(()=>({shipment:x}));
 const stage={address:0,to_ship:1,shipped:2,received:3}[sh.stage]||0;
 const exit=()=>(ADP.back?ADP.back('/creator/ugc/orders'):ADP.nav('/creator/ugc/orders'));
 const editAddr=()=>open({render:cl=>html`<${AddrSheet} init=${sh.address} onSave=${f=>A.shipAddress(s.order.id,f).then(x=>{setShip(x);cl();buzz('ok');say('Address saved · the brand can ship now')})}/>`});
 const got=()=>{if(busy)return;setBusy(true);A.shipReceived(s.order.id).then(r=>{buzz('ok');up(x=>({shipment:r.shipment,order:{...x.order,due:new Date(r.deadline).getTime(),dueText:A.orderInfo({id:x.order.id,internal_deadline:r.deadline,created_at:new Date().toISOString()}).dueText,total:Math.max(1,(new Date(r.deadline).getTime()-Date.now())/1000)}}));say('Your timer has started');setTimeout(()=>go('c_ws','f'),500)}).catch(e=>say(e&&e.message||'Couldn’t save. Try again.','alert')).finally(()=>setBusy(false))};
 const issue=()=>open({render:cl=>html`<h3>Problem with the product?</h3><p class="sd">Your timer pauses while Ybex checks. We’ll call you.</p>${['Not received yet','Box was empty','Damaged product','Wrong product'].map(x=>html`<button type="button" class="cxterm" style="width:100%;text-align:left;margin-top:8px" onClick=${()=>A.shipIssue(s.order.id,x).then(r=>{setShip(r);cl();say('Reported · timer paused · Ybex will call you')}).catch(e=>say(e&&e.message||'Couldn’t send. Try again.','alert'))}><span class="cxi">${I('info',15,'#B45309',2.2)}</span><div><b>${x}</b><span>${x==='Not received yet'?'We’ll check with the brand and courier':'Keep the box and a photo ready'}</span></div></button>`)}`});
 const a=sh.address;
 return html`<div class=${'view enter-'+s.dir} key="csr">${CTop({t:'Your product',sub:BN(s)+' · '+b.pname,back:exit})}
 <div class="scroll" style="padding-bottom:130px!important">
  <div class="card"><div class="lbl"><b>Free product</b><span class="tag v">${P$(b.payout)} on hold for you</span></div>
   <div class="clship2"><div class="cltrack"><i style=${'width:'+Math.min(100,stage/3*100)+'%'}></i><span class="cltruck" style=${'left:'+Math.min(100,stage/3*100)+'%'}>${stage>=3?'🎁':'🚚'}</span></div><div class="cllab">${['Address','Shipped','Got it','Shoot'].map((x,i)=>html`<span class=${stage>i?'on':''}>${x}</span>`)}</div></div>
   <div class="shst">${stage===0?html`${I('pin',15,'var(--v)',2.2)}<span>Add your address so ${BN(s)} can ship it.</span>`
    :stage===1?html`${I('info',15,'#B45309',2.2)}<span>Waiting for ${BN(s)} to ship. Your video timer starts only when you get the product.</span>`
    :stage===2?html`<div class="trk"><div class="trkh"><b>${sh.courier||'Shipped'}</b><span>${sh.awb||(sh.mode==='hand'?'Hand delivery':'')}</span>${(sh.track_url||sh.awb)&&html`<a href=${sh.track_url||trackUrl(sh.courier,sh.awb)} target="_blank" rel="noopener"><button type="button">Track</button></a>`}</div>
      <div class="trke ok"><i></i><span><b>Shipped by ${BN(s)}</b><small>${fmtD(sh.shipped_at)}</small></span></div>
      ${sh.brand_delivered_at&&html`<div class="trke ok"><i></i><span><b>${BN(s)} says it’s delivered</b><small>${fmtD(sh.brand_delivered_at)}</small></span></div>`}
      <p class="trkp">${sh.brand_delivered_at?'Got it in your hands? Tap “I got the product”. Not with you? Report a problem.':'Tap “I got the product” when it reaches you.'} Your ${b.deliv}-hour timer starts then.</p>
      ${sh.issue?html`<div class="wk5w" style="margin-top:8px">${I('alert',16,'#B45309',2.4)}<span>You reported: ${sh.issue}. Ybex is checking — timer paused.</span></div>`:html`<button type="button" class="trkr" onClick=${issue}>Report a problem</button>`}</div>`
    :html`${I('check',15,'#059669',2.6)}<span>Product received · timer started</span>`}</div></div>
  ${a&&html`<div class="card shaddr"><div>${I('pin',16,'var(--v)',2.2)}<span><b>${a.name}</b>${a.address}, ${a.pincode}<small>${a.phone}</small></span></div>${stage<2&&html`<div class="shab"><button type="button" onClick=${editAddr}>Change</button></div>`}</div>`}
  <div class="card"><div class="lbl"><b>Your timer</b><span class="tag" style="background:#FEF3C7;color:#92400E">${stage>=3?'Running':'Starts when product arrives'}</span></div><div class="psub">Nothing is ticking yet. You get ${b.deliv} hours to send the first video after you tap “I got the product”.</div></div>
  ${stage<3&&html`<button type="button" class="cxlink" style="color:#6B7280;font-weight:600" onClick=${()=>open({render:cl=>html`<${CancelOrderR} s=${s} onDone=${()=>{cl();say('Order cancelled');setTimeout(()=>(ADP.back||ADP.nav)('/creator/ugc/orders'),600)}}/>`})}>Product not coming? Cancel this order</button>`}
 </div>
 <div class="bottom"><div class="btns">${stage===0?html`<${Ripple} cls="btn p" onClick=${editAddr}>${I('pin',17)} Add address<//>`
  :stage===2?html`<${Ripple} cls="btn p" onClick=${got}>${busy?html`<span class="spin"></span>`:html`${I('check',18)} I got the product`}<//>`
  :stage>=3?html`<${Ripple} cls="btn p" onClick=${()=>go('c_ws','f')}>Open shoot guide ${I('chev',18)}<//>`
  :html`<${Ripple} cls="btn p dim" onClick=${()=>say('You can start once the product arrives','alert')}>Waiting for the brand<//>`}</div></div></div>`}

/* brand: real "ship the product" */
function BShipR({s,up,go,open,say}){const b=cBrief(s);const sh=s.shipment||{stage:'address'};const a=sh.address;const cr=s.creatorName||'the creator';const [edit2,setEdit2]=useState(false);
 const [mode,setMode]=useState('courier');const [c,setC]=useState('Delhivery');const [other,setOther]=useState('');const [awb,setAwb]=useState('');const [link,setLink]=useState('');const [photo,setPhoto]=useState(null);const [busy,setBusy]=useState(false);
 const courier=c==='Other'?other.trim():c;
 const awbOk=/^[A-Za-z0-9-]{6,25}$/.test(awb)&&(awb.match(/\d/g)||[]).length>=4; // real AWBs: 6–25 chars with digits
 const linkClean=link.trim();const linkOk=!linkClean||/^https?:\/\/[^\s]{6,400}$/i.test(linkClean);
 const ready=(sh.stage==='to_ship'||edit2)&&(mode==='hand'?!!photo:courier.length>1&&awbOk&&linkOk);
 const howLink=()=>open({render:cl=>html`<h3>How to get the tracking link</h3><p class="sd">Every courier or delivery app gives a link that shows where the parcel is. Paste it here and ${cr} can follow it live.</p>
  ${[['1','Open the app or site you booked from','Delhivery, Blue Dart, Shiprocket, Porter, Dunzo, India Post…'],['2','Open this order and tap “Share tracking” or “Track”','You can also use the link from the SMS or WhatsApp the courier sent you.'],['3','Copy the link and paste it here','It should start with https://']].map(x=>html`<div style="display:flex;gap:12px;align-items:flex-start;margin-top:14px"><span style="width:28px;height:28px;border-radius:50%;background:#EDE9FE;color:#5B21B6;display:grid;place-items:center;font:800 13px 'DM Sans';flex:none">${x[0]}</span><div><b style="display:block;font:700 15px/1.3 'DM Sans'">${x[1]}</b><span class="psub">${x[2]}</span></div></div>`)}
  <p class="psub" style="margin-top:14px">No link? It’s fine. The tracking number is enough.</p>
  <button type="button" class="btn p" style="width:100%;margin-top:14px" onClick=${cl}>Got it</button>`});
 const dBz=useRef(false);
 const tellDelivered=()=>open({render:cl=>html`<h3>Has the product reached ${cr}?</h3><p class="sd">Tap this only when your courier shows “Delivered”. ${cr} gets a notification and their video timer starts when they confirm.</p>
  <button type="button" class="btn p" style="width:100%;margin-top:14px" onClick=${()=>{if(dBz.current)return;dBz.current=true;A.shipDelivered(s.order.id).then(x=>{up(()=>({shipment:x}));cl();buzz('ok');say(cr+' is notified · product delivered')}).catch(e=>say(e&&e.message||'Couldn’t send. Try again.','alert')).finally(()=>{dBz.current=false})}}>Yes, it’s delivered</button>
  <button type="button" class="btn o" style="width:100%;margin-top:8px" onClick=${cl}>Not yet</button>`});
 const addPhoto=()=>pickFiles({accept:'image/*'}).then(fs=>{const f=fs&&fs[0];if(!f)return;setPhoto({uploading:true});A.uploadFile(f).then(r=>{setPhoto(r);buzz('tick')}).catch(e=>{setPhoto(null);say(e&&e.message||'Couldn’t add the photo','alert')})});
 const done=()=>{if(busy)return;if(!ready)return say(sh.stage!=='to_ship'&&!edit2?'Waiting for the creator’s address':mode==='hand'?'Add a photo of the packed product':!linkOk?'That tracking link doesn’t look right. It should start with https://':'Add the courier and tracking number','alert');setBusy(true);
  A.shipMark(s.order.id,{mode,courier,awb:awb.replace(/\s/g,''),track_url:mode==='courier'?linkClean:'',pack_photo_url:photo&&photo.url||''}).then(x=>{up(()=>({shipment:x}));setEdit2(false);buzz('ok');say(edit2?'Tracking updated':'Marked shipped · '+cr+' is notified')}).catch(e=>say(e&&e.message||'Couldn’t save. Try again.','alert')).finally(()=>setBusy(false))};
 const copy=()=>{try{navigator.clipboard.writeText(a.name+'\n'+a.address+', '+a.pincode+'\n'+a.phone).then(()=>say('Address copied')).catch(()=>say('Copy not allowed here','alert'))}catch(e){say('Copy not allowed here','alert')}};
 const exit=()=>(ADP.back?ADP.back('/brand/ugc/orders'):ADP.nav('/brand/ugc/orders'));
 if((sh.stage==='shipped'&&!edit2)||sh.stage==='received')return html`<div class=${'view enter-'+s.dir} key="bsr2">${CTop({t:'Shipped',sub:b.pname,back:exit})}
  <div class="scroll"><div class="card"><div class="lbl"><b>${sh.stage==='received'?cr+' got the product':'On its way to '+cr}</b><span class="tag g">${sh.stage==='received'?'Delivered':'Shipped'}</span></div>
   <div class="psub" style="color:var(--ink)">${sh.courier||''} ${sh.awb?'· '+sh.awb:''}<br/>Shipped ${fmtD(sh.shipped_at)}${sh.delivered_at?' · received '+fmtD(sh.delivered_at):''}</div>
   ${sh.issue&&html`<div class="wk5w" style="margin-top:10px">${I('alert',16,'#B45309',2.4)}<span>${cr} reported: ${sh.issue}. Ybex is checking and will call you.</span></div>`}
   ${(sh.track_url||sh.awb)&&html`<a href=${sh.track_url||trackUrl(sh.courier,sh.awb)} target="_blank" rel="noopener" class="cxlisten" style="margin-top:10px;display:inline-flex">${I('chev',13,'var(--v)',2.4)} Track</a>`}${sh.stage==='shipped'&&html`<button type="button" class="cxlink" style="color:#6B7280;font-weight:600;margin-top:6px" onClick=${()=>setEdit2(true)}>Wrong courier or tracking number? Fix it</button>`}</div>
   ${sh.stage==='shipped'&&(sh.brand_delivered_at?html`<div class="card" style="background:#F0FDF4;border:1px solid #BBF7D0"><div style="display:flex;gap:10px;align-items:center"><span style="width:30px;height:30px;border-radius:50%;background:#16A34A;display:grid;place-items:center;flex:none">${I('check',16,'#fff',3)}</span><div><b style="display:block;font:800 15px 'DM Sans';color:#14532D">You told ${cr} it’s delivered</b><span class="psub" style="color:#166534">Waiting for them to confirm. Then the video timer starts.</span></div></div></div>`
    :html`<div class="card" style="background:#FFFBEB;border:1.5px solid #FCD34D;box-shadow:none"><b style="display:block;font:800 15.5px 'DM Sans'">Has it reached ${cr}?</b><div class="psub" style="margin-top:3px">When your courier shows “Delivered”, tell ${cr} from here.</div><button type="button" class="btn p" style="width:100%;margin-top:12px;height:46px" onClick=${tellDelivered}>Notify delivered</button></div>`)}
   <div class="psub" style="margin:10px 4px">${sh.stage==='received'?'Their video timer is running. You’ll get the first video in chat.':'Their video timer starts when they get it.'}</div></div>
  <div class="bottom"><div class="btns"><${Ripple} cls="btn p" onClick=${exit}>Back to orders<//></div></div></div>`;
 return html`<div class=${'view enter-'+s.dir} key="bsr">${CTop({t:'Ship to '+cr,sub:b.pname,back:exit})}
 <div class="scroll" style="padding-bottom:120px!important">
  <div class="shdl"><div><small>Ship within</small><b>3 days</b></div><p>${cr}’s ${b.deliv}-hour video timer starts when the product reaches them. Not shipped in 3 days? They can cancel and the slot opens for others.</p></div>
  <div class="shsec">1 · Send to</div>
  ${a?html`<div class="card shaddr"><div>${I('pin',16,'var(--v)',2.2)}<span><b>${a.name}</b>${a.address}, ${a.pincode}<small>${a.phone} · for this delivery only</small></span></div><div class="shab"><button type="button" onClick=${copy}>Copy</button></div></div>`
   :sh.stage==='error'?html`<div class="card"><div class="psub">${I('alert',15,'#B45309',2.2)} Couldn’t load the shipping status.</div><button type="button" class="btn o" style="width:100%;margin-top:10px" onClick=${()=>location.reload()}>Try again</button></div>`:html`<div class="card"><div class="psub" style="display:flex;gap:8px;align-items:flex-start"><span style="flex:none;margin-top:1px">${I('info',15,'#B45309',2.2)}</span><span>Waiting for ${cr} to add their address. You’ll get a notification.</span></div></div>`}
  <div class="shsec">2 · How will you send it?</div>
  <div class="shmode">${[['courier','🚚','Courier','Delhivery, Blue Dart…'],['hand','🤝','By hand','Same city']].map(m=>html`<button type="button" class=${mode===m[0]?'on':''} onClick=${()=>{buzz('tick');setMode(m[0])}}><span>${m[1]}</span><b>${m[2]}</b><small>${m[3]}</small></button>`)}</div>
  <div class="shsec">3 · Pack it</div>
  <div class="card"><button type="button" class=${'shpack'+(photo&&photo.url?' on':'')} onClick=${addPhoto}>${photo&&photo.url?html`<img src=${photo.url} alt=""/><span><b>Packed photo added</b><small>Protects you if they say the box was empty</small></span>${I('check',16,'#16A34A',3)}`:photo&&photo.uploading?html`<span class="qspin"></span><span><b>Adding photo…</b></span>`:html`<span class="shcam">📷</span><span><b>Add a photo of the packed product</b><small>${mode==='hand'?'Needed for hand delivery':'Recommended · protects you from fake claims'}</small></span>`}</button></div>
  ${mode==='courier'&&html`<div class="shsec">4 · Tracking</div>
  <div class="card"><div class="cchips">${['Delhivery','Blue Dart','DTDC','India Post','Other'].map(x=>html`<button type="button" class=${c===x?'on':''} onClick=${()=>setC(x)}>${x}</button>`)}</div>
   ${c==='Other'&&html`<input class="inp" style="width:100%;margin-top:10px" placeholder="Courier name" value=${other} onInput=${e=>setOther(e.target.value)}/>`}
   <input class="inp" style="width:100%;margin-top:10px" placeholder="Tracking / AWB number" value=${awb} onInput=${e=>setAwb(e.target.value.replace(/\s/g,'').toUpperCase())}/>
   <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px"><b style="font:700 13.5px 'DM Sans'">Tracking link <span style="font-weight:500;color:#6B7280">· optional</span></b><button type="button" onClick=${howLink} style="border:0;background:none;padding:4px 0;color:var(--v);font:700 13px 'DM Sans'">How to get it?</button></div>
   <input class="inp" type="url" inputmode="url" autocapitalize="off" style=${'width:100%;margin-top:8px'+(linkOk?'':';border-color:#DC2626')} placeholder="Paste the share-tracking link" value=${link} onInput=${e=>setLink(e.target.value)}/>
   <div class="psub" style="margin-top:6px;font-size:12.5px">${linkOk?cr+' can tap it to see where the parcel is.':'The link should start with https://'}</div></div>`}
 </div>
 <div class="bottom"><div class="btns"><${Ripple} cls=${'btn p'+(ready?'':' dim')} onClick=${done}>${busy?html`<span class="spin"></span>`:'Mark as shipped'}<//></div></div></div>`}

/* ======== real list screens (UGC v2, 19 Dec) ======== */
const ago=d=>{const m=Math.max(0,(Date.now()-new Date(d).getTime())/60000);return m<60?Math.round(m)+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' d ago'};
function Thumb({src,video,img,size=64}){return html`<span class="oavw" style=${'width:'+size+'px;height:'+Math.round(size*1.25)+'px'}>${img?html`<img class="oth" src=${A.videoSrc(img)} alt=""/>`:video?html`<video class="oth" src=${A.videoSrc(video)} muted playsinline preload="metadata"></video>`:src?html`<img class="oth" src=${src} alt=""/>`:html`<span class="oth" style="display:grid;place-items:center;background:#EDE9FE;color:#7C3AED;font:800 20px 'DM Sans'">▶</span>`}${(video||img)&&html`<span class="oplay">${IF('play',12,'#fff')}</span>`}</span>`}
function Empty({t,d,cta,onCta}){return html`<div class="card" style="text-align:center;padding:26px 18px"><b style="font:800 16px 'DM Sans'">${t}</b><div class="psub" style="margin-top:6px">${d}</div>${cta&&html`<button type="button" class="btn p" style="margin:14px auto 0;padding:0 22px" onClick=${onCta}>${cta}</button>`}</div>`}

function BHomeR({s,up,go,open,say,P$}){const h=s.home;const tab=s.htab==='briefs'?'briefs':'orders';
 const need=h.orders.filter(o=>A.brandGroup(o.stage)==='need'||o.ship==='to_ship'),live=h.orders.filter(o=>A.brandGroup(o.stage)==='live'&&o.ship!=='to_ship'),done=h.orders.filter(o=>A.brandGroup(o.stage)==='done'),closed=h.orders.filter(o=>A.brandGroup(o.stage)==='closed');
 const held=h.orders.filter(o=>A.brandGroup(o.stage)!=='done'&&A.brandGroup(o.stage)!=='closed').reduce((t,o)=>t+(o.amount||0),0)+h.briefs.filter(b=>b.open).reduce((t,b)=>t+b.per*(b.max-b.claimed),0);
 const newBrief=()=>ADP.nav('/brand/ugc/post');
 const openOrder=o=>{if(o.ship==='to_ship'||(o.shipsProduct&&o.stage==='IN_PROGRESS'))return ADP.nav('/brand/ugc/ship/'+o.id);if(A.brandGroup(o.stage)==='need'){up(()=>({rev:o}));return go('b_review','f')}if(A.brandGroup(o.stage)==='done'){up(()=>({rev:o}));return go('approved','f')}if(o.threadId)return ADP.nav('/brand/inbox/'+o.threadId);say(A.brandStageText(o))};
 const cancelOrder=o=>open({render:cl=>html`<${BrandCancelOrderSheet} o=${o} P$=${P$} onClose=${cl} onDone=${r=>{cl();buzz('ok');say(r&&r.asked?'Sent to the Ybex team · reply within 24 hours':'Order cancelled · refund reaches you in 1–2 working days');ADP.reload&&ADP.reload()}}/>`});
 const cancel=b=>open({render:cl=>html`<${CancelBriefSheet} b=${b} P$=${P$} onClose=${cl} onDone=${()=>{cl();buzz('ok');say('Refund started · reaches you in 1–2 working days');ADP.reload&&ADP.reload()}}/>`});
 return html`<div class="view enter-b" key="homer">
  <div class="home-h"><h1>Instant UGC</h1><div class="psub">${h.orders.length?[need.length&&need.length+' waiting for you',live.length&&live.length+' being made',done.length&&done.length+' finished'].filter(Boolean).join(' · '):'Real creators · videos in 24–72 hrs'}</div>
  <div class="seg" style="margin-top:14px"><div class="knob" style=${'width:calc((100% - 8px)/2);left:'+(tab==='orders'?'calc(50%)':'4px')}></div><button type="button" class=${tab==='briefs'?'on':''} onClick=${()=>up(()=>({htab:'briefs'}))}>My briefs ${h.briefs.length||''}</button><button type="button" class=${tab==='orders'?'on':''} onClick=${()=>up(()=>({htab:'orders'}))}>Orders ${h.orders.length||''}${need.length>0&&tab!=='orders'&&html`<i class="segdot"></i>`}</button></div></div>
  ${tab==='orders'?html`<div class="scroll" style="padding-top:12px;padding-bottom:130px!important">
   ${h.orders.length===0?html`<${Empty} t="No orders yet" d="When a creator picks your brief, it shows up here." cta="Post a brief" onCta=${newBrief}/>`:html`
   ${need.length>0&&html`<div class="osec" style="margin-top:2px;display:flex;align-items:center;gap:7px"><i style="width:9px;height:9px;border-radius:50%;background:#F59E0B;flex:none"></i>Waiting for you</div><div class="psub" style="margin:-4px 2px 10px">Do these so your videos keep moving.</div>
   ${need.map(o=>{const fn=o.creator.split(' ')[0];const ship=o.ship==='to_ship';const declined=/DECLINED/.test(o.stage);const post=o.stage==='LIVE_LINK_SUBMITTED';
    return html`<div class="card" key=${o.id} style="padding:14px;margin-bottom:10px;background:#FFFBEB;border:1.5px solid #FCD34D;box-shadow:none"><div style="display:flex;gap:12px;align-items:center">
     ${ship?html`<span style="width:56px;height:70px;border-radius:12px;background:#FEF3C7;display:grid;place-items:center;font-size:26px;flex:none">📦</span>`:html`<${Thumb} src=${o.hero} img=${o.thumb} video=${o.video} size=${56}/>`}
     <div style="flex:1;min-width:0"><div class="psub" style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${o.creator} · ${o.pname}</div>
      <b style="display:block;font:800 16px/1.25 'DM Sans';margin-top:3px">${ship?`Send the free product to ${fn}`:declined?`${fn} replied about your changes`:post?`${fn} posted it on Instagram`:`${fn}’s video is ready`}</b>
      <div class="psub" style="margin-top:3px">${ship?'Their address is in. Ship within 3 days.':declined?'Read the reply and decide.':post?'Check the post, then the payment goes.':'Watch it. Approve, or ask for changes.'}</div></div></div>
     <button type="button" class="btn p" style="width:100%;margin-top:12px;height:46px" onClick=${()=>openOrder(o)}>${ship?'Ship now':post?'Check the post':'Watch video'} ${I('chev',16,'#fff',2.6)}</button>${ship&&html`<button type="button" class="ocx" style="border-top:0;margin-top:4px" onClick=${()=>cancelOrder(o)}>Cancel this order</button>`}</div>`})}`}
   ${live.length>0&&html`<div class="osec">Creators are working</div><div class="psub" style="margin:-4px 2px 10px">Nothing to do here. We’ll tell you when a video comes.</div>
   ${live.map(o=>{const st=o.shipsProduct&&o.ship&&o.ship!=='received'?0:o.stage==='AWAITING_LIVE_LINK'?2:1;const steps=['Picked','Shooting','Your review','Done'];
    return html`<div class="card" key=${o.id} style="padding:0;margin-bottom:10px;overflow:hidden"><button type="button" style="display:block;width:100%;text-align:left;padding:14px 14px 12px;border:0;background:none;color:inherit;font:inherit" onClick=${()=>openOrder(o)}>
     <div style="display:flex;gap:12px;align-items:center">${o.avatar?html`<img src=${o.avatar} alt="" style="width:40px;height:40px;border-radius:50%;object-fit:cover;flex:none"/>`:html`<span style="width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:#EDE9FE;color:#7C3AED;font:800 15px 'DM Sans';flex:none">${o.creator.slice(0,1)}</span>`}
      <span style="flex:1;min-width:0"><b style="display:block;font:800 15px 'DM Sans'">${o.creator}</b><small class="psub" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${o.pname} · ${A.brandStageText(o)}</small></span>${I('chev',16,'#9CA3AF',2.4)}</div>
     <div style="display:flex;gap:6px;margin-top:12px">${steps.map((t,k)=>html`<span style="flex:1"><i style=${'display:block;height:4px;border-radius:2px;background:'+(k<=st?'#7C3AED':'#E5E7EB')}></i><small style=${'display:block;margin-top:5px;font:'+(k===st?'800':'500')+" 10.5px 'DM Sans';color:"+(k===st?'#5B21B6':'#9CA3AF')}>${t}</small></span>`)}</div></button>
     ${o.cancelAsked?html`<div class="ocx" style="cursor:default;color:#B45309">Cancel asked · Ybex replies within 24 hrs</div><${UndoRow} id=${o.id} asked say=${say}/>`:!o.video&&/^(IN_PROGRESS|CLAIMED|ACCEPTED|ACTIVE|PENDING|SIGNED)$/.test(o.stage)&&html`<button type="button" class="ocx" onClick=${()=>cancelOrder(o)}>Cancel this order</button>`}</div>`})}`}
   ${done.length>0&&html`<div class="osec">Finished videos</div><div class="psub" style="margin:-4px 2px 10px">Paid and yours to use. Tap to watch or download.</div>
   <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px">${done.map(o=>html`<button type="button" key=${o.id} onClick=${()=>openOrder(o)} style="border:0;padding:0;background:none;text-align:left;min-width:0"><span style="display:block;position:relative;aspect-ratio:9/14;border-radius:14px;overflow:hidden;background:#111">${o.thumb?html`<img src=${A.videoSrc(o.thumb)} alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover"/>`:o.video?html`<video src=${A.videoSrc(o.video)} muted playsinline preload="metadata" style="width:100%;height:100%;object-fit:cover"></video>`:html`<img src=${o.hero||'/ugc/ugc-goal/review.jpg'} alt="" style="width:100%;height:100%;object-fit:cover"/>`}<span class="oplay">${IF('play',12,'#fff')}</span></span><b style="display:block;font:700 12.5px 'DM Sans';margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${o.creator}</b><small class="psub" style="display:block;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${o.pname}</small></button>`)}</div>`}
   ${closed.length>0&&html`<div class="osec">Cancelled or expired</div>${closed.map(o=>html`<div class="card" key=${o.id} style="padding:12px 14px;margin-bottom:8px"><b style="font:700 14px 'DM Sans';color:#6B7280">${o.creator} · ${o.pname}</b><div class="psub" style="margin-top:2px">${o.stage==='CANCELLED'?'Cancelled':'No video came in time'} · ${/BRAND/.test(o.expiry||'')?'refund on its way to you':'slot is open again for another creator'}</div>${o.stage==='CANCELLED'&&/BRAND/.test(o.expiry||'')&&html`<${UndoRow} id=${o.id} note="Your refund stops if you undo" say=${say}/>`}</div>`)}`}
   ${held>0&&html`<div class="osafe2">${I('lock',12,'#6B7280',2.4)} ${P$(held)} is safe with Ybex until you approve</div>`}`}
  </div>`:html`<div class="scroll" style="padding-top:12px;padding-bottom:130px!important">
   ${h.briefs.length===0&&html`<${Empty} t="No briefs yet" d="Tell creators what video you need. Takes about 3 minutes." cta="Post a brief" onCta=${newBrief}/>`}
   ${h.briefs.map(b=>html`<div class="card" key=${b.id}><div class="row"><span class=${'tag '+(b.open?'g':/CANCELLED/.test(b.status)?'':'v')}>● ${b.open?'FINDING CREATORS':b.status==='CANCELLED'?'CANCELLED':b.status==='PARTIALLY_CANCELLED'?'OPEN SLOTS REFUNDED':b.claimed>=b.max?'ALL CREATORS PICKED':b.status}</span>${b.plan&&html`<span class="tag v">${b.plan} · ${b.len} SEC</span>`}</div>
    <div style="font:800 17px 'DM Sans';margin-top:12px">${b.title}</div>${b.pname&&b.pname!==b.title&&html`<div class="psub">Product: ${b.pname}</div>`}
    ${b.status==='CANCELLED'?html`<${BriefRefund} r=${b.refund} P$=${P$}/>`:html`<div style="margin-top:12px;background:#FAFAFC;border-radius:14px;padding:12px"><div class="row"><span class="psub">${b.open?'Budget held':'Budget'}</span><span style="font:700 12px 'DM Sans';color:var(--v)">${b.claimed} of ${b.max} picked</span></div><b style="font:800 18px 'DM Sans'">${P$(b.held)}</b><div style="height:6px;border-radius:3px;background:#E5E5EA;margin-top:10px;overflow:hidden"><div style=${'width:'+Math.round(b.claimed/Math.max(1,b.max)*100)+'%;height:100%;background:var(--v)'}></div></div></div>`}
    ${b.open&&b.claimed<b.max&&html`<button type="button" class="cxlink" style="color:#6B7280;font-weight:600;margin-top:10px" onClick=${()=>cancel(b)}>${b.claimed>0?'Cancel the open slots & get that refund':'Cancel brief & get a refund'}</button>`}</div>`)}
   ${h.briefs.length===1&&html`<button type="button" class="card nb" onClick=${newBrief}>
    <span class="nbic2" aria-hidden="true"><i style="background-image:url(/ugc/ugc-home/v1.jpg)"></i><i style="background-image:url(/ugc/ugc-home/v2.jpg)"></i><i style="background-image:url(/ugc/ugc-home/v3.jpg)"><b>${IF('play',10)}</b></i></span>
    <span style="flex:1;min-width:0;text-align:left"><b style="font:800 15.5px 'DM Sans'">Post another brief</b><span class="psub" style="display:block;margin-top:2px">Logo, look, who’s in it — about 3 min.</span></span><span class="nbgo">${I('chev',18,'#fff',2.6)}</span></button>`}
  </div>`}
  ${tab==='briefs'&&h.briefs.length>1&&html`<button type="button" class="fab" aria-label="Post a new brief" onClick=${newBrief}>${I('plus',28,'#fff',2.6)}</button>`}
 </div>`}

/* A cancelled brief has 0 slots left, so its card said "Refunded ₹0 · 0 of 0 picked". It shows the real refund now. */
/* v579 (Ravi, 22 Dec): whoever cancelled takes it back within 6 hours, while the refund / the place is still free. */
function UndoRow({id,note,say,asked}){const [u,setU]=useState(null),[busy,setBusy]=useState(false);
 useEffect(()=>{A.undoState(id).then(setU).catch(()=>{})},[id]);
 if(!u||!u.can_undo)return null;
 const left=Math.max(1,Math.ceil((Date.parse(u.until)-Date.now())/60000));
 const go=async()=>{if(busy)return;setBusy(true);const r=await A.undoCancel(id);setBusy(false);say(r.message,r.ok?undefined:'alert');if(r.ok)ADP.reload&&ADP.reload()};
 return html`<div style="display:flex;align-items:center;gap:12px;${asked?'padding:12px 14px':'margin-top:12px;padding-top:12px'};border-top:1px solid #F1F2F4"><span style="flex:1;min-width:0"><b style="display:block;font:700 13.5px 'DM Sans';color:#17161D">${asked?'Changed your mind?':'Cancelled by mistake?'}</b><small style="display:block;font:500 12px 'DM Sans';color:#6B7280;margin-top:2px">${asked?'The order goes on as before.':html`${left>=60?Math.floor(left/60)+' hr'+(left%60?' '+left%60+' min':''):left+' min'} left. ${note}.`}</small></span><button type="button" class="btn p" style="height:44px;padding:0 16px;flex:none;width:auto" disabled=${busy} onClick=${go}>${busy?'Restarting…':asked?'Keep the order':'Undo cancel'}</button></div>`}
function BriefRefund({r,P$}){if(!r)return html`<div style="margin-top:12px;background:#FAFAFC;border-radius:14px;padding:12px"><div class="psub">This brief is closed. Any refund goes to your saved UPI or bank account.</div></div>`;
 const paid=r.status==='PROCESSED',bad=r.status==='FAILED';
 return html`<div style="margin-top:12px;background:#FAFAFC;border-radius:14px;padding:12px"><div class="row"><span class="psub">${paid?'Refunded':bad?'Refund is stuck':'Refund on its way'}</span><span style="font:700 12px 'DM Sans';color:var(--v)">${r.slots} video${r.slots===1?'':'s'}</span></div><b style="font:800 18px 'DM Sans'">${P$(r.amount)}</b>
  <div class="psub" style="margin-top:4px">${paid?(r.utr?'UTR '+r.utr:'Sent to your account'):bad?'Our team is fixing it and will contact you.':'Reaches your account in 1–2 working days.'}</div></div>`}

/* Ravi 21 Dec: brand cancels ONE claimed order. Free while nothing is wasted (product not yet with the creator,
   or no product and under 6 hours since the claim). Later it goes to the Ybex team, who check with the creator. */
function BrandCancelOrderSheet({o,P$,onClose,onDone}){const info=A.brandCancelInfo(o,Date.now());const [r,setR]=useState('');const [note,setNote]=useState('');const [busy,setBusy]=useState(false);const [err,setErr]=useState('');const [upi,setUpi]=useState('');const [needUpi,setNeedUpi]=useState(false);
 const fn=(o.creator||'The creator').split(' ')[0];
 const go_=()=>{if(!r||busy)return;if(r==='Other'&&note.trim().length<4){setErr('Tell us a little more.');return}setBusy(true);setErr('');
  if(needUpi&&!/^[\w.-]{2,}@[a-zA-Z]{2,}/.test(upi.trim())){setBusy(false);setErr('Add the UPI ID the refund should go to.');return}
  A.brandCancelOrder(o.id,r==='Other'?note.trim():r+(note.trim()?' — '+note.trim():''),info.mode==='ask',upi.trim()).then(x=>onDone(x||{asked:info.mode==='ask'})).catch(e=>{if(e&&e.needUpi){setNeedUpi(true);setErr('Add the UPI ID the refund should go to.')}else setErr((e&&e.message)||'Couldn’t cancel. Try again.');buzz('err')}).finally(()=>setBusy(false))};
 if(info.mode==='no')return html`<h3>Can’t cancel now</h3><p class="sd">${info.why}</p><button type="button" class="btn o" style="width:100%;margin-top:12px" onClick=${onClose}>Okay</button>`;
 return html`<h3>${info.mode==='free'?'Cancel '+fn+'’s order?':'Ask Ybex to cancel?'}</h3>
  <p class="sd">${info.mode==='free'?html`${fn} hasn’t started yet. <b>${P$(o.amount||0)}</b> comes back to you (1–2 working days) and ${fn} is told.`:info.why}</p>
  ${info.note&&html`<div class="card" style="background:#FFFBEB;border:1px solid #FDE68A;box-shadow:none;padding:10px 12px;margin:0 0 10px"><div class="psub" style="color:#92400E">${I('info',13,'#B45309',2.4)} ${info.note}</div></div>`}
  <div class="chips">${['Changed my plan','Creator not replying','Wrong product sent','Other'].map(t=>html`<button type="button" class=${'chip'+(r===t?' on':'')} onClick=${()=>setR(t)}>${t}</button>`)}</div>
  ${r&&html`<textarea class="inp" rows="2" style="width:100%;margin-top:10px;resize:none" placeholder=${r==='Other'?'What happened?':'Anything to add? (optional)'} value=${note} onInput=${e=>setNote(e.target.value.slice(0,300))}></textarea>`}
  ${needUpi&&html`<input class="inp" style="width:100%;margin-top:10px" placeholder="UPI ID for the refund (name@bank)" value=${upi} onInput=${e=>setUpi(e.target.value)}/>`}
  ${err&&html`<div class="errt" style="margin-top:8px">${I('alert',15)} ${err}</div>`}
  <div class="btns" style="margin-top:14px"><button type="button" class="btn o" onClick=${onClose}>Keep it</button><button type="button" class=${'btn p'+(r?'':' dim')} onClick=${go_}>${busy?html`<span class="spin"></span>`:info.mode==='free'?'Cancel & refund':'Send to Ybex'}</button></div>`}

function CancelBriefSheet({b,P$,onDone,onClose}){const [r,setR]=useState('');const [busy,setBusy]=useState(false);const [err,setErr]=useState('');
 const [q,setQ]=useState(null);const [upi,setUpi]=useState('');const [needUpi,setNeedUpi]=useState(false);
 const [qErr,setQErr]=useState(false);const loadQ=()=>{setQErr(false);setQ(null);A.cancelQuote(b.id).then(x=>{if(x)setQ(x);else setQErr(true)}).catch(()=>setQErr(true))};
 useEffect(loadQ,[b.id]);
 const waitMs=q&&q.can_cancel_at?new Date(q.can_cancel_at).getTime()-Date.now():0;
 const amount=q?q.amount:b.held;const working=q?q.working_slots:0;
 const go_=()=>{if(!r||busy)return;if(needUpi&&!/^[\w.-]{2,}@[a-zA-Z]{2,}/.test(upi.trim())){setErr('Add the UPI ID the refund should go to.');return}
  setBusy(true);setErr('');A.cancelBrief(b.id,r,upi.trim()).then(onDone).catch(e=>{if(e.needUpi){setNeedUpi(true);setErr('Add the UPI ID the refund should go to.')}else setErr(e.message);buzz('err')}).finally(()=>setBusy(false))};
 // QA 20 Dec: never show an amount or "no creator picked" without the server's quote
 if(!q)return qErr?html`<h3>Couldn’t check this brief</h3><p class="sd">We need the latest picture (who’s working, what comes back) before you cancel.</p><button type="button" class="btn p" style="width:100%;margin-top:12px" onClick=${loadQ}>Try again</button><button type="button" class="btn o" style="width:100%;margin-top:8px" onClick=${onClose}>Close</button>`
  :html`<h3>Checking this brief…</h3><div style="display:grid;place-items:center;padding:24px 0"><span class="qspin"></span></div>`;
 if(q&&waitMs>0)return html`<h3>Too early to cancel</h3><p class="sd">Briefs can be cancelled 24 hours after posting, so creators who already started reading it aren’t left hanging.</p>
  <div class="card" style="background:#FAFAFC"><b style="font:800 15px 'DM Sans'">You can cancel after ${new Date(q.can_cancel_at).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}</b><div class="psub" style="margin-top:4px">${P$(amount)} stays safely held till then.</div></div>
  <button type="button" class="btn o" style="width:100%;margin-top:12px" onClick=${onClose}>Okay</button>`;
 return html`<h3>${working>0?'Cancel the open slots?':'Cancel this brief?'}</h3>
  <p class="sd">${working>0?`${working} creator${working===1?' is':'s are'} already working — their order${working===1?'':'s'} continue${working===1?'s':''}. The ${q?P$(amount):'open-slot money'} for unclaimed slots comes back to you (refund in 1–2 working days).`:`No creator has picked it yet. ${q?P$(amount):P$(b.held)} goes back to you (refund in 1–2 working days).`}</p>
  <div class="chips">${['Changed my plan','Wrong details','Took too long','Other'].map(t=>html`<button type="button" class=${'chip'+(r===t?' on':'')} onClick=${()=>setR(t)}>${t}</button>`)}</div>
  ${(needUpi||upi)&&html`<input class="inp" style="width:100%;margin-top:10px" placeholder="UPI ID for the refund (name@bank)" value=${upi} onInput=${e=>setUpi(e.target.value)}/>`}
  ${!needUpi&&!upi&&html`<button type="button" class="cxlink" style="color:#6B7280;font-weight:600;margin-top:8px" onClick=${()=>setNeedUpi(true)}>Refund to a different UPI? Add it</button>`}
  ${err&&html`<div class="errt" style="margin-top:8px">${I('alert',15)} ${err}</div>`}
  <div class="btns" style="margin-top:14px"><button type="button" class="btn o" onClick=${onClose}>Keep it</button><button type="button" class=${'btn p'+(r?'':' dim')} onClick=${go_}>${busy?html`<span class="spin"></span>`:working>0?'Cancel open slots':'Cancel brief'}</button></div>`}

function BReviewR({s,up,go,open,say,P$}){const o=s.rev;const bz=useRef(false);const [busy,setBusy]=useState(false);const link=/LIVE_LINK|LINKS|PROOF/.test(o.stage);
 const back=()=>{up(()=>({rev:null}));go('home','b')};
 const ask=()=>open({render:cl=>html`<${AskSheet} rounds=${o.roundsLeft} linkMode=${link} onSend=${(reasons,note)=>{if(bz.current)return;bz.current=true;setBusy(true);A.askChanges(o,reasons,note).then(()=>{cl();buzz('ok');say('Changes sent to '+o.creator.split(' ')[0]);setTimeout(()=>ADP.reload&&ADP.reload(),500)}).catch(e=>say(e.message,'alert')).finally(()=>{bz.current=false;setBusy(false)})}}/>`});
 const draftOnly=o.needsLink&&!link;
 const approve=()=>open({render:cl=>html`<h3>${draftOnly?'Approve this video?':'Approve and pay?'}</h3><p class="sd">${draftOnly?o.creator.split(' ')[0]+' will now post it as a collab with you. You pay after you check the post.':'The payment held with Ybex for this video is released to '+o.creator.split(' ')[0]+'. You can download the video right after.'}</p><div class="btns"><button type="button" class="btn o" onClick=${cl}>Not yet</button><button type="button" class="btn g" onClick=${()=>{if(bz.current)return;bz.current=true;setBusy(true);A.approveOrder(o).then(r=>{cl();buzz('ok');if(r.draftOnly){say('Approved · '+o.creator.split(' ')[0]+' will post the collab');setTimeout(()=>ADP.reload&&ADP.reload(),600)}else{up(x=>({rev:{...x.rev,stage:'COMPLETED'}}));setTimeout(()=>go('approved','up'),250)}}).catch(e=>say(e.message,'alert')).finally(()=>{bz.current=false;setBusy(false)})}}>${I('check',18)} ${draftOnly?'Approve video':'Approve & pay'}</button></div>`});
 return html`<div class=${'view enter-'+s.dir} key="brr"><div class="top"><div class="toprow"><button type="button" class="icbtn" aria-label="Back" onClick=${back}>${I('back',20)}</button><div class="ttl"><b>${link?'Check the collab post':'Review video'}</b><span>${o.creator} · ${o.pname}</span></div>${o.threadId?html`<button type="button" class="icbtn" aria-label="Chat with creator" onClick=${()=>ADP.nav('/brand/inbox/'+o.threadId)}>${I('chat',18)}</button>`:html`<span style="width:40px"></span>`}</div></div>
 <div class="scroll">
  ${o.video?(ADP.Preview?html`<div style="border-radius:20px;overflow:hidden;max-width:340px;margin:0 auto"><${ADP.Preview} url=${o.video} title=${o.pname} aspectRatio="aspect-[9/16]" isApproved=${false}/></div>`:html`<div style="border-radius:20px;overflow:hidden;background:#111;aspect-ratio:9/16;max-height:62vh;margin:0 auto"><video src=${A.videoSrc(o.video)} controls playsinline controlslist="nodownload nofullscreen noremoteplayback" disablepictureinpicture style="width:100%;height:100%;object-fit:contain;display:block"></video></div>`):html`<${Empty} t="Video not loaded" d="Open the chat to see it, or try again in a minute."/>`}
  ${!link&&html`<div class="dlock" style="margin-bottom:18px;text-align:center;line-height:1.35">${I('lock',13,'#6B7280',2.4)} Ybex preview · download unlocks when you approve</div>`}
  ${link&&o.liveLink&&html`<a class="card" href=${o.liveLink} target="_blank" rel="noopener" style="display:flex;align-items:center;gap:10px;margin-top:12px;text-decoration:none;color:inherit">${I('chev',16,'var(--v)',2.4)}<span style="flex:1;min-width:0"><b style="font:800 14px 'DM Sans'">Open the collab post</b><small class="psub" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${o.liveLink}</small></span></a>`}
  ${/DECLINED/.test(o.stage)&&html`<div class="card" style="margin-top:12px;background:#FFFBEB"><b style="font:800 14px 'DM Sans';color:#92400E">${o.creator.split(' ')[0]} said the change was outside the brief</b>${o.declineReason&&html`<div style="margin-top:6px;font:600 13.5px 'DM Sans';color:#78350F">“${o.declineReason.replace(/^Not in the brief:\s*/i,'')}”</div>`}<div class="psub" style="margin-top:6px;color:#78350F">${o.roundsLeft>0?'Approve the video as it is, ask for a different change, or raise an issue and Ybex will decide.':'Approve the video as it is, or raise an issue and Ybex will decide.'}</div></div>`}
  ${o.notes&&html`<div class="card" style="margin-top:12px"><div class="lbl"><b>Note from ${o.creator.split(' ')[0]}</b></div><div class="psub" style="color:var(--ink)">“${o.notes}”</div></div>`}
  <div class="card" style="margin-top:12px"><div class="row"><div class="rowt"><b>Change rounds left</b><span>${o.roundsLeft} of ${Math.max(o.roundsLeft,3)}</span></div><div class="rounds">${[0,1,2].map(i=>html`<i class=${i<3-o.roundsLeft?'used':''}></i>`)}</div></div></div>
  <button type="button" class="cxlink" style="color:#6B7280;font-weight:600" onClick=${()=>{try{window.open('https://wa.me/918764004299?text='+encodeURIComponent('Hi Ybex, issue with my UGC order '+o.id),'_blank','noopener')}catch(e){/* not needed */}}}>Something wrong? Raise an issue</button>
 </div>
 <div class="bottom"><div class="btns"><button type="button" class="btn o" disabled=${o.roundsLeft===0&&!link} style=${'background:#FEF3C7;border:1.5px solid #FCD34D;color:#78350F;box-shadow:none'+(o.roundsLeft===0&&!link?';opacity:.45':'')} onClick=${()=>{if(link||o.roundsLeft>0)ask()}}>${I('edit',17)} ${link?'Link is wrong':'Ask for changes'}</button><${Ripple} cls="btn g" onClick=${approve}>${I('check',18)} ${draftOnly?'Approve':'Approve & pay'}<//></div></div></div>`;
}

function BDoneR({s,go,say}){const o=s.rev;const back=()=>{ADP.reload?ADP.reload():go('home','b')};
 return html`<div class=${'view enter-'+s.dir} key="bdr">${CTop({t:'Your video',sub:o.creator+' · '+o.pname,back})}
 <div class="scroll">
  ${o.video&&(ADP.Preview?html`<div style="border-radius:20px;overflow:hidden;max-width:340px;margin:0 auto"><${ADP.Preview} url=${o.video} title=${o.pname} aspectRatio="aspect-[9/16]" isApproved=${true}/></div>`:html`<div style="border-radius:20px;overflow:hidden;background:#111;aspect-ratio:9/16;max-height:60vh;margin:0 auto"><video src=${A.videoSrc(o.video)} controls playsinline style="width:100%;height:100%;object-fit:contain;display:block"></video></div>`)}
  <div class="card" style="margin-top:12px;background:#F0FDF4;border:1px solid #BBF7D0"><div style="display:flex;gap:10px;align-items:center"><span style="width:34px;height:34px;border-radius:50%;background:#16A34A;display:grid;place-items:center;flex:none">${I('check',18,'#fff',3)}</span><div><b style="display:block;font:800 16px 'DM Sans';color:#14532D">Amount paid. Now you can download.</b><span class="psub" style="color:#166534">${o.creator.split(' ')[0]} has been paid. The watermark is gone.</span></div></div></div>
  <div class="psub" style="margin:10px 4px 0">The video is yours to use${o.rightsDays?' in ads for '+o.rightsDays+' days':''}. ${o.liveLink?'The collab post stays on their profile.':''}</div>
  ${(o.rawLink||(o.rawFiles&&o.rawFiles.length>0))&&html`<div class="card" style="margin-top:12px"><div class="lbl"><div><b>Raw clips</b><div class="psub">Unedited clips from ${o.creator.split(' ')[0]}.</div></div></div>
   ${o.rawLink?html`<a class="file" style="margin:0;text-decoration:none;color:inherit" href=${o.rawLink} target="_blank" rel="noopener noreferrer"><span class="fi"></span><div style="flex:1;min-width:0"><b>Open the clips folder</b><span style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${o.rawLink.replace(/^https?:\/\//,'').split('/')[0]}</span></div>${I('chev',16,'#9CA3AF')}</a>`
   :o.rawFiles.map(f=>html`<a class="file" style="margin:0 0 6px;text-decoration:none;color:inherit" href=${A.videoSrc(f.path)} download target="_blank" rel="noopener"><span class="fi"></span><div style="flex:1;min-width:0"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${f.name}</b><span>${f.size?Math.max(1,Math.round(f.size/1e6))+' MB':''}</span></div><span style="display:flex;transform:rotate(180deg)">${I('up',16,'#6D28D9',2.4)}</span></a>`)}</div>`}
 </div>
 <div class="bottom"><div class="btns">${o.video&&html`<a class="btn p" style="text-decoration:none" href=${A.videoSrc(o.video)} download target="_blank" rel="noopener" onClick=${()=>say('Downloading your video')}><span style="display:flex;transform:rotate(180deg)">${I('up',17,'#fff',2.6)}</span> Download video</a>`}</div></div></div>`}

/* creator: My orders */
/* creator "My orders": what to do now first, then what is waiting on the brand, then money already earned */
const cShipWait=o=>o.shipsProduct&&o.ship&&o.ship!=='received';
const cNeeds=o=>o.group==='active'&&(o.stage==='IN_PROGRESS'?(!cShipWait(o)||o.ship!=='to_ship'):/^(REVISION_REQUESTED|AWAITING_LIVE_LINK|REVISION_REQUESTED_LINKS)$/.test(o.stage));
const cTimed=o=>o.stage==='IN_PROGRESS'&&!cShipWait(o); // M10: the first-draft clock is not the clock for changes
const cLeft=due=>{if(!due)return null;const m=Math.floor((due-Date.now())/60000);if(m<=0)return{t:'Time is over',hot:true};if(m<60)return{t:m+' min left',hot:true};const h=Math.floor(m/60);if(h<48)return{t:h+(h===1?' hr':' hrs')+' left',hot:h<6};return{t:Math.floor(h/24)+' days left',hot:false}};
const cTask=o=>{const B=o.brand;
 if(o.stage==='IN_PROGRESS'&&o.ship==='unknown')return{t:'Open your order',d:'We couldn’t load the product status just now. Tap to try again.',b:'Open order'};
 if(o.stage==='IN_PROGRESS'&&o.shipsProduct&&(!o.ship||o.ship==='address'))return{t:'Add your address',d:B+' will send you the free product. Your timer has not started.',b:'Add address'};
 if(o.stage==='IN_PROGRESS'&&o.ship==='shipped')return{t:'Your product is on the way',d:'Tap “I got the product” when it reaches you. Your timer starts then.',b:'See product status'};
 if(o.stage==='IN_PROGRESS')return{t:'Shoot and upload the video',d:o.dueText?'Send it by '+o.dueText:'Open the guide to see what to shoot.',b:'Open shoot guide'};
 if(o.stage==='REVISION_REQUESTED')return{t:B+' asked for changes',d:'See what they want and send the new video.',b:'See the changes'};
 if(o.stage==='AWAITING_LIVE_LINK')return{t:'Video approved. Now post it',d:'Post it on Instagram and paste the link here to get paid.',b:'Add post link'};
 return{t:'Your post link needs a fix',d:B+' could not open it. Add the right link to get paid.',b:'Fix the link'}};
const cWaitText=o=>o.stage==='IN_PROGRESS'?o.brand+' is packing your free product. Nothing to do yet.':o.stage==='LIVE_LINK_SUBMITTED'?o.brand+' is checking your post. Payment comes after that.':o.stage==='REVISION_DECLINED'?o.brand+' is reading your reply.':o.brand+' is watching your video.';
function CLogo({o,size=44}){return o.hero?html`<img src=${o.hero} alt="" style=${'width:'+size+'px;height:'+size+'px;border-radius:12px;object-fit:cover;flex:none'}/>`:o.logo?html`<img src=${o.logo} alt="" style=${'width:'+size+'px;height:'+size+'px;border-radius:12px;object-fit:contain;background:#fff;flex:none'}/>`:html`<span style=${'width:'+size+'px;height:'+size+'px;border-radius:12px;display:grid;place-items:center;background:#EDE9FE;color:#7C3AED;font:800 '+Math.round(size*.38)+"px 'DM Sans';flex:none"}>${o.brand.slice(0,1)}</span>`}
function COrdersBody({list,browse,say,P$}){const [all,setAll]=useState(false);
 const need=list.filter(cNeeds).sort((a,b)=>(cTimed(a)&&a.due||9e15)-(cTimed(b)&&b.due||9e15));
 const wait=list.filter(o=>o.group==='active'&&!cNeeds(o));const done=list.filter(o=>o.group==='done');const closed=list.filter(o=>o.group==='closed');
 
 const openO=o=>ADP.nav('/creator/ugc/order/'+o.id);
 const steps=['Picked','Shoot','Brand review','Paid'];
 return html`${list.length===0?html`<${Empty} t="No orders yet" d="Pick a brief, shoot the video, get paid." cta="See briefs" onCta=${browse}/>`:html`
   ${need.length>0&&html`<div class="osec" style="display:flex;align-items:center;gap:7px"><i style="width:9px;height:9px;border-radius:50%;background:#F59E0B;flex:none"></i>Do this now</div>
   ${need.map((o,ix)=>{const k=cTask(o);const L=cTimed(o)?cLeft(o.due):null;const tc=L&&L.hot?'#DC2626':'#B45309';
    /* Ravi 21 Dec: lighter "Do this now" — the most urgent task is a full card with one main button, the rest are compact rows */
    if(ix===0)return html`<div class="card dtn" key=${o.id}>
     <div class="dtn-top"><${CLogo} o=${o} size=${52}/><div style="flex:1;min-width:0"><small>${o.brand} · ${o.pname}</small><b>${k.t}</b></div><div class="dtn-pay"><small>You get</small><b>${P$(o.payout)}</b></div></div>
     ${L?html`<div class="dtn-time" style=${'color:'+tc}>${I('clock',14,tc,2.4)}<b>${L.t}</b><span>${o.dueText?'· by '+o.dueText:''}</span></div><div class="dtn-bar"><i style=${'width:'+Math.max(6,Math.min(100,100-Math.round((o.due-Date.now())/(48*36e3))))+'%;background:'+tc}></i></div>`:html`<div class="psub" style="margin-top:10px">${k.d}</div>`}
     <button type="button" class="btn p" style="width:100%;margin-top:14px;height:48px" onClick=${()=>openO(o)}>${k.b} ${I('chev',16,'#fff',2.6)}</button></div>`;
    return html`<button type="button" class="card dtn-row" key=${o.id} onClick=${()=>openO(o)}><${CLogo} o=${o} size=${44}/>
     <span class="dtn-mid"><small>${o.brand} · ${o.pname}</small><b>${k.t}</b><em>${L?html`<span style=${'color:'+tc+';font-weight:800'}>${I('clock',11,tc,2.6)} ${L.t}</span> · `:''}You get ${P$(o.payout)}</em></span>
     <span class="dtn-go">${({'Open shoot guide':'Shoot','See the changes':'View','Add address':'Add','See product status':'Track','Add post link':'Add link','Fix the link':'Fix'})[k.b]||'Open'} ${I('chev',13,'#6D28D9',2.8)}</span></button>`})}`}
   ${wait.length>0&&html`<div class="osec">Waiting for the brand</div><div class="psub" style="margin:-4px 2px 10px">Nothing to do here. We’ll tell you when they reply.</div>
   ${wait.map(o=>{const st=o.stage==='IN_PROGRESS'?0:2;
    return html`<button type="button" class="card" key=${o.id} style="display:block;width:100%;text-align:left;padding:14px;margin-bottom:10px;border:0" onClick=${()=>openO(o)}>
     <div style="display:flex;gap:12px;align-items:center"><${CLogo} o=${o} size=${40}/><span style="flex:1;min-width:0"><b style="display:block;font:800 15px 'DM Sans';white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${o.brand} · ${o.pname}</b><small class="psub" style="display:block">${cWaitText(o)}</small></span><b style="font:800 13.5px 'DM Sans';flex:none">${P$(o.payout)}</b></div>
     <div style="display:flex;gap:6px;margin-top:12px">${steps.map((t,k)=>html`<span style="flex:1"><i style=${'display:block;height:4px;border-radius:2px;background:'+(k<=st?'#7C3AED':'#E5E7EB')}></i><small style=${'display:block;margin-top:5px;font:'+(k===st?'800':'500')+" 10.5px 'DM Sans';color:"+(k===st?'#5B21B6':'#9CA3AF')}>${t}</small></span>`)}</div></button>`})}`}
   ${done.length>0&&html`<div class="osec">Finished</div>
   <div class="card" style="padding:4px 14px">${(all?done:done.slice(0,4)).map((o,k)=>html`<button type="button" key=${o.id} onClick=${()=>openO(o)} style=${'display:flex;width:100%;gap:12px;align-items:center;text-align:left;border:0;background:none;padding:11px 0;'+(k?'border-top:1px solid #F1F2F4':'')}><${CLogo} o=${o} size=${36}/><span style="flex:1;min-width:0"><b style="display:block;font:700 14.5px 'DM Sans';white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${o.brand} · ${o.pname}</b><small class="psub" style="display:block;font-size:12px">${o.bankPaid?'Paid'+(o.paidText?' · '+o.paidText:''):'Approved · payment on its way'}</small></span><b style=${"font:800 14px 'DM Sans';flex:none;color:"+(o.bankPaid?'#059669':'var(--ink)')}>${o.bankPaid?'+':''}${P$(o.payout)}</b></button>`)}
    ${done.length>4&&!all&&html`<button type="button" onClick=${()=>setAll(true)} style="display:block;width:100%;border:0;border-top:1px solid #F1F2F4;background:none;padding:12px 0;color:var(--v);font:700 13.5px 'DM Sans'">Show all ${done.length}</button>`}</div>`}
   ${closed.length>0&&html`<div class="osec">Cancelled or expired</div>${closed.map(o=>html`<div class="card" key=${o.id} style="padding:12px 14px;margin-bottom:8px"><b style="font:700 14px 'DM Sans';color:#6B7280">${o.brand} · ${o.pname}</b><div class="psub" style="margin-top:2px">${o.stage==='CANCELLED'?'Cancelled':'Time ran out'} · no payment for this one</div>${o.stage==='CANCELLED'&&html`<${UndoRow} id=${o.id} note="Only if no one else has taken it" say=${say}/>`}</div>`)}`}`}`}
/* desktop: orders on their own inside the app's layout */
function COrdersR({s,open,say,P$}){const list=s.corders||[];const need=list.filter(cNeeds).length;const browse=()=>ADP.nav('/creator/ugc');
 return html`<div class="view enter-b" key="cor"><div class="top"><div class="toprow" style="padding-left:4px"><div class="ttl"><b style="font-size:22px">Explore UGC</b><span class="exsub">${I('lock',11,'#059669',2.8)} Payment protected by Ybex</span></div>
  <button type="button" class="icbtn" aria-label="How it works" onClick=${()=>open&&open({render:cl=>html`<${HowSheet} onClose=${cl}/>`})}>${I('info',18)}</button></div>
  <div class="segx"><button type="button" onClick=${browse}>Explore</button><button type="button" class="on">Manage orders ${need>0&&html`<i style="background:#fff;color:var(--v)">${need}</i>`}</button></div></div>
  <div class="scroll" style="padding-top:4px;padding-bottom:130px!important"><${COrdersBody} list=${list} browse=${browse} say=${say} P$=${P$}/></div></div>`}

function CancelOrderR({s,onDone}){const ship=s.product&&s.product.get==='ship';const [sh,setSh]=useState(s.shipment||null);
 useEffect(()=>{if(ship&&s.order&&s.order.id&&!sh)A.getShipment(s.order.id).then(x=>{if(x&&x.stage!=='error')setSh(x)}).catch(()=>{})},[]);
 const received=!!(sh&&sh.stage==='received');const price=Math.round(Number(String(s.product&&s.product.price||'').replace(/[^\d.]/g,''))||0);
 const info=A.creatorCancelInfo(s.order&&s.order.raw||{},Date.now(),ship?{received}:null);const [r,setR]=useState('');const [note,setNote]=useState('');const [busy,setBusy]=useState(false);const [err,setErr]=useState('');
 const ok=r&&(r!=='Other'||note.trim().length>=3);
 const go_=()=>{if(!ok||busy)return;setBusy(true);setErr('');A.cancelOrder(s.order.id,r,note.trim()).then(()=>{buzz('ok');onDone()}).catch(e=>{setErr(e.message);buzz('err')}).finally(()=>setBusy(false))};
 if(!info.allowed)return html`<h3>Can’t cancel now</h3><p class="sd">You already sent a video for this order. Chat with the brand or Ybex support if something is wrong.</p>`;
 return html`<h3>Cancel this order?</h3><p class="sd">${r==='Product not received'&&ship&&!received?'This won’t count against you — the product never reached you.':info.counts?'This counts as a late cancel and can lower how many briefs you see.':(info.graceHours?'Free cancel — you’re still in the first '+info.graceHours+' hours after claiming.':'Free cancel — you’re still in the first hour.')} The slot opens for other creators. The brand doesn’t see your reason.</p>
  ${received&&html`<div style="background:#FEF2F2;border:1.5px solid #FECACA;border-radius:14px;padding:11px 12px;margin:10px 0 2px;display:flex;gap:9px;align-items:flex-start">${I('alert',16,'#B91C1C',2.4)}<span><b style="display:block;font:800 14px 'DM Sans';color:#991B1B">${price?'₹'+price.toLocaleString('en-IN')+' will come off your next payout':'The product’s price will come off your next payout'}</b><small style="display:block;font:500 12.5px/1.4 'DM Sans';color:#B91C1C;margin-top:2px">You already got the free product. If you cancel and keep it, its price is cut from your next Ybex payout.</small></span></div>`}
  <div class="chips">${A.CREATOR_CANCEL_REASONS.filter(t=>ship||t!=='Product not received').map(t=>html`<button type="button" class=${'chip'+(r===t?' on':'')} aria-pressed=${r===t} onClick=${()=>setR(t)}>${t}</button>`)}</div>
  ${r==='Other'&&html`<textarea class="inp" style="width:100%;margin-top:10px;height:70px" placeholder="Tell us in a few words" value=${note} onInput=${e=>setNote(e.target.value.slice(0,200))}></textarea>`}
  ${err&&html`<div class="errt" style="margin-top:8px">${I('alert',15)} ${err}</div>`}
  <button type="button" class=${'btn p'+(ok?'':' dim')} style="width:100%;margin-top:14px" onClick=${go_}>${busy?html`<span class="spin"></span>`:'Cancel order'}</button>`}
function CWork3({s,go,open,say,P$}){const b=cBrief(s);const [done,setDone]=useState({});const [warn,setWarn]=useState(false);const [tips,setTips]=useState(false);const real=!!s.order;const t=useCount(true,real?Math.max(0,Math.round((s.order.due-Date.now())/1000)):(b.deliv-3)*3600+41*60);const exit=()=>real?(ADP.back||ADP.nav)('/creator/ugc/orders'):go('c_feed','b');
 const pn=b.pname.split(' ').slice(-1)[0].toLowerCase();const H=Math.floor(t/3600),Mn=Math.floor(t%3600/60);const left=t/(real?s.order.total:b.deliv*3600);
 const sc=s.product.script&&s.product.script.lines&&s.product.script.lines.length?s.product.script.lines:s.real?null:scriptsFor(s.product,s.goal)[0].lines;
 const shots=[['0–3s','Hook','Hold the '+pn+' close to the camera and say the hook'],['3–10s','Show it','Turn the label to the camera so the name is easy to read'],['10–22s','Use it','Use it on camera and show the result'],(b.lines&&b.lines[0]?['22–27s','The must line','Say: “'+b.lines[0]+'”',true]:['22–27s','Why you like it','Say one clear reason, in your own words']),['27–30s','End with a smile','One honest line in your own words']];
 const n=Object.values(done).filter(Boolean).length;const C=2*Math.PI*20;
 return html`<div class=${'view enter-'+s.dir} key="cw3">${CTop({t:'Your shoot',sub:BN(s)+' · '+b.pname,back:exit,right:html`<button type="button" class="icbtn" aria-label="Chat with brand" onClick=${()=>openChat(s,say)}>${I('chat',18)}</button><${ShootHelp} s=${s} say=${say} open=${open}/>`})}
 <div class="scroll" style="padding-bottom:180px!important">
  <div class="wk4">
   <div class="wk4p"><img src=${s.real&&s.real.hero||'/ugc/ugc-goal/review.jpg'} alt=""/><div><small>${BN(s)}</small><b>${b.pname}</b><span>Payout <em>${P$(b.payout+(b.prodPay||0))}</em> after approval${b.prodPay>0?html`<small style="display:block;margin-top:2px">${P$(b.payout)} for the video + ${P$(b.prodPay)} for the product</small>`:''}</span></div></div>
   <div class="wk4d"><div class="wk4dl"><small>Send your video by</small><b>${real?s.order.dueText:'Sat, 20 Dec · 9:40 PM'}</b></div><span class=${'wk4left'+(H<12?' hot':'')}>${t<=0?'Time is up':H+'h '+Mn+'m left'}</span></div>
   <div class="wk4bar"><i style=${'width:'+Math.round((1-left)*100)+'%'}></i></div>
   <div class="wk4st">${[[real&&!b.phys?'Claimed':'Product received',true],['Shoot',n>=5],['Upload',false],['Brand checks',false],['You get paid',false]].map((x,i,a)=>{const cur=!x[1]&&a.slice(0,i).every(y=>y[1]);return html`<span class=${(x[1]?'ok':'')+(cur?' now':'')}><i>${x[1]?I('check',9,'#fff',3.8):''}</i><small>${x[0]}</small></span>`})}</div>
   <div class="wk4n">${I('chev',14,'var(--v)',2.6)} <span><b>Next:</b> ${n>=5?'Upload your video':'Shoot your video · '+n+' of 5 parts done'}</span></div>
  </div>
  <${Expert} b=${b} say=${say} order=${s.order}/>
  ${prefLine(b)}
  <div class="wk3h"><b>1 · Here is your script</b></div>
  ${sc?html`<${ScriptNote} lines=${sc} open=${open} onDownload=${()=>{dlScript(sc,b.pname);say('Script saved to your phone')}}/>`:html`<div class="card"><b style="display:block;font:800 15px 'DM Sans'">No fixed script</b><div class="psub" style="margin-top:3px">The brand wants it in your own words. Follow the 5 parts below and the rules.</div></div>`}
  <${BrandKit} s=${s} b=${b} say=${say}/>
  <div class="wk3h wk5h"><span><b>2 · Shoot these 5 parts</b><small>Tick each part after you shoot it</small></span><span class=${n===5?'ok':''}>${n}/5 done</span></div>
  ${warn&&n<5&&html`<div class="wk5w">${I('alert',16,'#B45309',2.4)}<span>Shoot and tick ${5-n===1?'the last part':'the '+(5-n)+' parts left'} first, then upload.</span></div>`}
  <div class="wk5l">${shots.map((x,i)=>html`<button type="button" class=${'wk5'+(done[i]?' on':'')+(warn&&!done[i]?' warn':'')} aria-pressed=${!!done[i]} onClick=${()=>{buzz('tick');setDone({...done,[i]:!done[i]})}}>
   <span class="wk5c">${done[i]&&I('check',13,'#fff',3.6)}</span><span class="wk5x"><b>${x[1]}${x[3]&&html`<em>Must</em>`}</b><small>${x[0]} · ${x[2]}</small></span>
   <span class="wk5t">${done[i]?'DONE':warn?'NOT DONE':'TO DO'}</span></button>`)}</div>
  <div class="wk3h"><b>3 · Check the rules</b></div>
  <${RulesCard} b=${b}/>
  <button type="button" class="cxmore" style="margin-top:12px" onClick=${()=>setTips(!tips)}><span>Shoot tips</span>${I(tips?'up':'down',16,'#6B7280',2.4)}</button>
  ${tips&&html`<div class="cxtips enter-up" style="margin-top:8px">${[['Camera','1080p · 30fps'],['Phone',b.shape==='portrait'?'Hold it upright':'Hold it sideways'],['Light','Face a window'],['Sound','Quiet room, no fan']].map(x=>html`<div><span>${x[0]}</span><b>${x[1]}</b></div>`)}</div>`}
  <button type="button" class="cxlink" style="color:#9CA3AF;font-weight:600;text-decoration:none;margin-top:12px" onClick=${()=>real?open({render:cl=>html`<${CancelOrderR} s=${s} onDone=${()=>{cl();say('Order cancelled');setTimeout(()=>(ADP.back||ADP.nav)('/creator/ugc/orders'),600)}}/>`}):open({render:cl=>html`<${CCancelSheet} grace=${false} value=${b.phys?s.product.price:0} onKeep=${cl} onDone=${()=>{cl();say('Order cancelled');setTimeout(()=>go('c_feed','b'),400)}}/>`})}>Can’t do this order? Cancel</button>
 </div>
 <div class="dock"><${Ripple} cls=${'btn p'+(n<5?' dim':'')} style="width:100%" onClick=${()=>{if(n<5){setWarn(true);say('Tick all 5 parts first','alert');const el=document.querySelector('.wk5h');const sc=el&&el.closest('.scroll');if(sc)sc.scrollTo({top:sc.scrollTop+el.getBoundingClientRect().top-sc.getBoundingClientRect().top-8,behavior:'smooth'})}else go('c_upload','f')}}><span style="display:flex;flex-direction:column;align-items:center;line-height:1.1"><span style="display:flex;align-items:center;gap:8px">${I('up',18)} Upload your video</span>${n<5&&html`<span class="need">${5-n} part${5-n>1?'s':''} left to tick</span>`}</span><//></div></div>`}
/* ===== CREATOR SIDE v2 ===== */
function Expert({b,say,order}){if(!b||b.plan.id==='basic')return null;return html`<div class="xpert"><span class="xpav"><img src="/ugc/ugc-brand/manager.jpg" alt=""/><i></i></span><div><b>Ybex expert on chat</b><small>${b.plan.id==='premium'?'Premium order':'Priority order'} · ask us anything about your shoot</small></div><button type="button" onClick=${()=>{if(order){const t='Hi Ybex, I need help with my UGC order '+order.short+' ('+b.pname+')';try{window.open('https://wa.me/918764004299?text='+encodeURIComponent(t),'_blank','noopener')}catch(e){/* not needed */}}else say&&say('Opening chat with Ybex expert')}}>Chat</button></div>`}
function TimerRing({t,total,live,deliv}){const f=live?t/total:1;const C=2*Math.PI*52;const h=Math.floor(t/3600),m=Math.floor(t%3600/60),sc=t%60;
 return html`<div class=${'clring'+(live?' on':'')}><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="none" stroke="#EEEAF8" stroke-width="9"/><circle cx="60" cy="60" r="52" fill="none" stroke=${live?'url(#clg)':'#D1D5DB'} stroke-width="9" stroke-linecap="round" stroke-dasharray=${C} stroke-dashoffset=${C*(1-f)} transform="rotate(-90 60 60)" style="transition:stroke-dashoffset 1s linear"/><defs><linearGradient id="clg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7C3AED"/><stop offset="1" stop-color="#84CC16"/></linearGradient></defs></svg>
  <div>${live?html`<b>${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}</b><small>${String(sc).padStart(2,'0')} sec</small><span>left</span>`:html`<b>${deliv}h</b><small>paused</small><span>starts on delivery</span>`}</div></div>`}

function CountUp({to,dur=1100,P$}){const [v,setV]=useState(0);useEffect(()=>{let raf;const t0=performance.now();const f=t=>{const u=Math.min(1,(t-t0)/dur);setV(Math.round(to*(1-Math.pow(1-u,3))));if(u<1)raf=requestAnimationFrame(f)};raf=requestAnimationFrame(f);return()=>cancelAnimationFrame(raf)},[to]);return P$?P$(v):v}
function Match({v=96,size=40}){const r=size/2-3,C=2*Math.PI*r;return html`<span class="mring" style=${`width:${size}px;height:${size}px`}><svg width=${size} height=${size}><circle cx=${size/2} cy=${size/2} r=${r} fill="none" stroke="rgba(255,255,255,.25)" stroke-width="3"/><circle class="orc" cx=${size/2} cy=${size/2} r=${r} fill="none" stroke="#C6F432" stroke-width="3" stroke-linecap="round" stroke-dasharray=${C} style=${'--off:'+C*(1-v/100)+';--full:'+C} transform=${`rotate(-90 ${size/2} ${size/2})`}/></svg><b>${v}%</b></span>`}

function Deck({items,P$,onOpen,onAll}){const [i,setI]=useState(0);const [dx,setDx]=useState(0);const [drag,setDrag]=useState(false);const [fly,setFly]=useState(0);const [saved,setSaved]=useState({});
 const go=dir=>{if(i>=items.length)return;if(dir>0)setSaved(x=>({...x,[i]:true}));setFly(dir);setTimeout(()=>{setFly(0);setDx(0);setI(i+1)},280)};
 const down=e=>{if(i>=items.length)return;const sx=e.clientX;let moved=false;setDrag(true);
  const mv=ev=>{const d=ev.clientX-sx;if(Math.abs(d)>6)moved=true;setDx(d)};
  const upf=ev=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',upf);setDrag(false);const d=ev.clientX-sx;if(d>90)go(1);else if(d<-90)go(-1);else{setDx(0);if(!moved)onOpen(items[i])}};
  window.addEventListener('pointermove',mv);window.addEventListener('pointerup',upf)};
 const left=items.length-i;
 return html`<div class="dk">
  <div class="dkst">${left>0?html`${items.map((o,k)=>{if(k<i||k>i+2)return null;const d=k-i,top=d===0;const x=top?(fly?fly*420:dx):0,rot=top?(fly?fly*24:dx/14):0;
   return html`<div key=${k} class=${'dkc'+(top?' dtop':'')} style=${`z-index:${10-d};transform:translate(${x}px,${d*12}px) rotate(${rot}deg) scale(${1-d*.05});${top&&!drag?'transition:transform .3s cubic-bezier(.2,.8,.2,1)':''};${d>0?'transition:transform .35s':''}`} onPointerDown=${top?down:null}>
    <div class="dkimg"><img src=${o.img} alt="" draggable="false"/><span class="dkbr"><span class="dklg" style=${o.bg?'background:'+o.bg:''}>${o.logo?html`<img src=${o.logo} alt=""/>`:o.lg}</span>${o.brand}</span><span class="dkfit">${I('check',11,'#fff',3.4)} Fits you</span>
     ${top&&dx>40&&html`<span class="dkstamp y">SAVE</span>`}${top&&dx<-40&&html`<span class="dkstamp n">SKIP</span>`}</div>
    <div class="dkb"><b>${o.t}</b><div class="dkch">${o.chips.map(c=>html`<span>${c}</span>`)}</div>
     <div class="dkpay"><span><small>You earn</small><b>${P$(o.pay)}${o.prod>0?html`<small class="pprod">+ ${P$(o.prod)} to buy it</small>`:''}</b></span><span class="dksp"><i></i>${o.spots[0]} spot${o.spots[0]>1?'s':''} left</span></div></div></div>`})}`
   :html`<div class="dkdone"><span>${I('check',22,'#fff',3.2)}</span><b>You’ve seen all briefs for you</b><small>${Object.keys(saved).length} saved · new ones come in daily</small><button type="button" onClick=${()=>{setI(0);setSaved({})}}>See again</button></div>`}</div>
  ${left>0&&html`<div class="dkbtn"><button type="button" class="n" aria-label="Skip" onClick=${()=>go(-1)}>${I('x',22,'#6B7280',2.6)}</button><button type="button" class="v" onClick=${()=>onOpen(items[i])}>View brief</button><button type="button" class="y" aria-label="Save" onClick=${()=>go(1)}><svg width="22" height="22" viewBox="0 0 24 24" fill="#7C3AED"><path d="M12 21s-7-4.5-9.3-9A5 5 0 0 1 12 6a5 5 0 0 1 9.3 6C19 16.5 12 21 12 21z"/></svg></button></div>
   <div class="dkhint">Swipe right to save · left to skip · ${i+1} of ${items.length}</div>`}
 </div>`}
function BookFeed({items,P$,onOpen,say}){const [i,setI]=useState(0);const [op,setOp]=useState(false);const [dx,setDx]=useState(0);const [sv,setSv]=useState({});const W=244;
 useEffect(()=>{const t=setTimeout(()=>setOp(true),350);return()=>clearTimeout(t)},[]);
 const go=d=>setI(x=>Math.max(0,Math.min(items.length-1,x+d)));
 const down=e=>{const sx=e.clientX;let moved=false;const mv=ev=>{const d=ev.clientX-sx;if(Math.abs(d)>6)moved=true;setDx(Math.max(-120,Math.min(120,d)))};
  const upf=ev=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',upf);const d=ev.clientX-sx;setDx(0);if(d<-45)go(1);else if(d>45)go(-1);else if(!moved)onOpen(items[i])};
  window.addEventListener('pointermove',mv);window.addEventListener('pointerup',upf)};
 return html`<div class="bk"><div class="bkst" onPointerDown=${down}>${items.map((o,k)=>{const d=op?k-i:0,a=Math.abs(d);let tf,org='50% 50%';
   if(!op)tf=`translateX(${k*1.5}px) translateZ(${-k*2}px)`;
   else if(d===0)tf=`translateX(${dx*.3}px) rotateY(${dx*.12}deg)`;
   else if(d>0){org='0% 50%';tf=`translateX(${W+6+(a-1)*9}px) rotateY(78deg)`}
   else{org='100% 50%';tf=`translateX(${-(W+6+(a-1)*9)}px) rotateY(-78deg)`}
   return html`<div key=${k} class=${'bkp'+(d!==0?' side'+(d<0?' l':''):'')} style=${`transform-origin:${org};transform:${tf};z-index:${50-a};opacity:${a>5?0:1};transition-delay:${op?0:0}ms;${dx&&d===0?'transition:none':''}`}>
    <img src=${o.img} alt="" draggable="false"/><span class="dkbr"><span class="dklg" style=${o.bg?'background:'+o.bg:''}>${o.logo?html`<img src=${o.logo} alt=""/>`:o.lg}</span>${o.brand}</span>
    <div class="bki"><b>${o.t}</b><div class="bkch2">${o.chips.map(c=>html`<span>${c}</span>`)}</div><div class="bkpy"><span><small>Payout</small><b>${P$(o.pay)}${o.prod>0?html`<small class="pprod">+ ${P$(o.prod)} to buy it</small>`:''}</b></span><em>${o.spots[0]} spot${o.spots[0]>1?'s':''} left</em></div></div></div>`})}</div>
  <div class="bkbtn"><button type="button" aria-label="Previous" disabled=${i===0} onClick=${()=>go(-1)}><span style="display:flex;transform:rotate(180deg)">${I('chev',20,'#374151',2.6)}</span></button>
   <button type="button" class="v" onClick=${()=>onOpen(items[i])}>View brief</button>
   <button type="button" class=${'sv'+(sv[i]?' on':'')} aria-label="Save" onClick=${()=>{setSv(x=>({...x,[i]:!x[i]}));say&&say(sv[i]?'Removed from saved':'Saved for later')}}><svg width="20" height="20" viewBox="0 0 24 24" fill=${sv[i]?'#7C3AED':'none'} stroke="#7C3AED" stroke-width="2.2"><path d="M12 21s-7-4.5-9.3-9A5 5 0 0 1 12 6a5 5 0 0 1 9.3 6C19 16.5 12 21 12 21z"/></svg></button>
   <button type="button" aria-label="Next" disabled=${i===items.length-1} onClick=${()=>go(1)}>${I('chev',20,'#374151',2.6)}</button></div>
  <div class="bkdots">${items.map((_,k)=>html`<i class=${k===i?'on':''}></i>`)}</div></div>`}
function MadeRow({items,P$,onOpen}){const [sv,setSv]=useState({});
 return html`<div class="mrow">${items.map((o,k)=>html`<div class="mrc" key=${k} role="button" onClick=${()=>onOpen(o)} style=${'animation-delay:'+k*70+'ms'}>
  <div class="mri"><img src=${o.img} alt=""/><span class="mrb"><span class="dklg" style=${o.bg?'background:'+o.bg:''}>${o.logo?html`<img src=${o.logo} alt=""/>`:o.lg}</span>${o.brand}</span>
   <button type="button" class=${'mrs'+(sv[k]?' on':'')} aria-label="Save" onClick=${e=>{e.stopPropagation();setSv(x=>({...x,[k]:!x[k]}))}}><svg width="17" height="17" viewBox="0 0 24 24" fill=${sv[k]?'#7C3AED':'none'} stroke=${sv[k]?'#7C3AED':'#111'} stroke-width="2.2"><path d="M12 21s-7-4.5-9.3-9A5 5 0 0 1 12 6a5 5 0 0 1 9.3 6C19 16.5 12 21 12 21z"/></svg></button></div>
  <div class="mrx"><b>${o.t}</b><small>${o.chips.join(' · ')}</small>
   <div class="mrp"><span><em>Payout</em><strong>${P$(o.pay)}${o.prod>0?html`<small class="pprod">+ ${P$(o.prod)} to buy it</small>`:''}</strong></span><span class="mrsp">${o.spots[0]} spot${o.spots[0]>1?'s':''} left</span></div></div></div>`)}</div>`}
/* "Made for you" as a swipe deck: right = open the brief, left = skip. Buttons under it do the same for people who don't swipe. */
function SwipeDeck({items,P$,onOpen}){const [i,setI]=useState(0);const [dx,setDx]=useState(0);const [fly,setFly]=useState(0);const st=useRef({x:0,on:false,moved:false});
 const cur=items[i],nxt=items[i+1];
 const finish=dir=>{if(fly)return;buzz('tick');setFly(dir);setTimeout(()=>{setFly(0);setDx(0);if(dir>0)onOpen(cur);else setI(x=>x+1)},230)};
 const [drag,setDrag]=useState(false);
 const down=e=>{if(fly||!cur)return;const sx=e.clientX,sy=e.clientY;let moved=false,lock=0,last=0;
  const mv=ev=>{const d=ev.clientX-sx,v=ev.clientY-sy;last=d;if(!lock&&(Math.abs(d)>8||Math.abs(v)>8))lock=Math.abs(d)>=Math.abs(v)?1:2;if(lock===2)return;if(Math.abs(d)>6)moved=true;if(lock===1){setDrag(true);setDx(d)}};
  const upf=ev=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',upf);window.removeEventListener('pointercancel',upf);setDrag(false);const d=lock===1?(ev.type==='pointerup'?ev.clientX-sx:last):0;if(d>90)finish(1);else if(d<-90)finish(-1);else{setDx(0);if(!moved&&lock===0&&ev.type==='pointerup')onOpen(cur)}};
  window.addEventListener('pointermove',mv);window.addEventListener('pointerup',upf);window.addEventListener('pointercancel',upf)};
 if(!cur)return html`<div class="card" style="text-align:center;padding:26px 16px"><b style="font:800 16px 'DM Sans'">You’ve seen all of them</b><div class="psub" style="margin:6px 0 12px">New briefs come in every day.</div><button type="button" class="btn o" style="width:100%" onClick=${()=>setI(0)}>See them again</button></div>`;
 const x=fly?fly*420:dx;const face=o=>html`<div class="mri" style="height:230px"><img src=${o.img} alt="" draggable="false"/><span class="mrb"><span class="dklg" style=${o.bg?'background:'+o.bg:''}>${o.logo?html`<img src=${o.logo} alt=""/>`:o.lg}</span>${o.brand}</span></div>
  <div class="mrx"><b>${o.t}</b><small>${o.chips.join(' · ')}</small><div class="mrp"><span><em>Payout</em><strong>${P$(o.pay)}${o.prod>0?html`<small class="pprod">+ ${P$(o.prod)} to buy it</small>`:''}</strong></span><span class="mrsp">${o.spots[0]} spot${o.spots[0]>1?'s':''} left</span></div></div>`;
 return html`<div style="position:relative;height:352px;margin:2px 4px 0">
   ${nxt&&html`<div style="position:absolute;inset:0;background:#fff;border-radius:22px;overflow:hidden;transform:scale(.95) translateY(12px);opacity:.75;pointer-events:none">${face(nxt)}</div>`}
   <div role="button" aria-label=${'Brief: '+cur.t} onPointerDown=${down} onDragStart=${e=>e.preventDefault()}
    style=${'position:absolute;inset:0;background:#fff;border-radius:22px;overflow:hidden;box-shadow:0 14px 30px -18px rgba(30,15,69,.6);touch-action:pan-y;user-select:none;cursor:grab;transform:translateX('+x+'px) rotate('+(x/22)+'deg);transition:'+(drag?'none':'transform .23s ease-out')}>
    ${face(cur)}
    <span style=${'position:absolute;top:18px;left:16px;padding:6px 12px;border-radius:10px;border:2.5px solid #16A34A;color:#16A34A;background:rgba(255,255,255,.92);font:900 15px \'DM Sans\';transform:rotate(-10deg);opacity:'+Math.max(0,Math.min(1,x/90))}>OPEN</span>
    <span style=${'position:absolute;top:18px;right:16px;padding:6px 12px;border-radius:10px;border:2.5px solid #DC2626;color:#DC2626;background:rgba(255,255,255,.92);font:900 15px \'DM Sans\';transform:rotate(10deg);opacity:'+Math.max(0,Math.min(1,-x/90))}>SKIP</span>
   </div></div>
  <div style="display:flex;gap:10px;margin:22px 4px 0"><button type="button" class="btn o" style="flex:1;height:46px" onClick=${()=>finish(-1)}>${I('x',16,'#6B7280',2.8)} Skip</button><button type="button" class="btn p" style="flex:1.4;height:46px" onClick=${()=>finish(1)}>View brief ${I('chev',16,'#fff',2.6)}</button></div>
  <div class="psub" style="text-align:center;margin:8px 0 4px;font-size:12px">Swipe right to open · left to skip · ${i+1} of ${items.length}</div>`}
/* v588 (Ravi, 24 Dec: "UGC se Manage orders par bas swipe hona chahiye tha"): Explore and Manage orders are one screen. The header
   stays, only the part below slides. What was loaded last time shows at once and is refreshed quietly behind it. */
const UGC_SEEN={who:null,items:null,orders:null};
const cardWait=n=>Array.from({length:n},(_,k)=>html`<div class="cwait" key=${k}><i></i><b></b><b></b></div>`);
function CFeed2({s,up,go,open,say,P$}){const who=(ADP.user&&ADP.user.user_id)||'';if(UGC_SEEN.who!==who){UGC_SEEN.who=who;UGC_SEEN.items=null;UGC_SEEN.orders=null}
 const [tab,setTab]=useState((s.ctab||(s.screen==='c_orders'?'orders':''))==='orders'?'orders':'explore');const [f,setF]=useState('all');
 const [items,setItems]=useState(UGC_SEEN.items);const [orders,setOrders]=useState(UGC_SEEN.orders);const [err,setErr]=useState(false);const [oerr,setOerr]=useState(false);
 const alive=useRef(true),track=useRef(null),tabR=useRef(tab);tabR.current=tab;
 const load=()=>{setErr(false);return A.loadCreatorFeed().then(x=>{if(UGC_SEEN.who===who)UGC_SEEN.items=x;if(alive.current)setItems(x)}).catch(()=>{if(alive.current&&!UGC_SEEN.items){setErr(true);setItems([])}})};
 const loadO=()=>{setOerr(false);return A.loadCreatorOrdersFull().then(x=>{if(UGC_SEEN.who===who)UGC_SEEN.orders=x;if(alive.current)setOrders(x)}).catch(()=>{if(alive.current&&!UGC_SEEN.orders)setOerr(true)})};
 useEffect(()=>{alive.current=true;load();loadO();return()=>{alive.current=false}},[]);
 const show=t=>{if(t===tabR.current)return;buzz('tick');setTab(t);up(()=>({ctab:t}));
  try{window.history.replaceState(window.history.state,'',t==='orders'?'/creator/ugc/orders':'/creator/ugc')}catch{/* the address only matters on a refresh */}};
 const showR=useRef(show);showR.current=show;
 // finger swipe between the two halves (not on the filter row or a brief card: those have their own swipe)
 useEffect(()=>{const el=track.current;if(!el)return;let g=null;const W=()=>el.parentElement.clientWidth||1;
  const put=(dx,an)=>{el.style.transition=an?'':'none';el.style.transform=dx===null?'':'translate3d('+dx+'px,0,0)'};
  const st=e=>{const t=e.touches[0];g=null;if(e.touches.length!==1||t.clientX<26||(e.target.closest&&e.target.closest('.cxf,[data-noswipe]')))return;g={x:t.clientX,y:t.clientY,t:Date.now(),on:false,dx:0}};
  const mv=e=>{if(!g)return;const t=e.touches[0],dx=t.clientX-g.x,dy=t.clientY-g.y;if(!g.on){if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){g=null;return}if(Math.abs(dx)<12||Math.abs(dx)<Math.abs(dy)*1.4)return;g.on=true}
   if(e.cancelable)e.preventDefault();const o=tabR.current==='orders',edge=(o&&dx<0)||(!o&&dx>0);g.dx=dx;put((o?-W():0)+(edge?dx*.2:dx),false)};
  const en=()=>{const k=g;g=null;if(!k||!k.on)return;put(null,true);const o=tabR.current==='orders',far=Math.abs(k.dx)>W()*.28||(Math.abs(k.dx)>40&&Date.now()-k.t<280);if(far&&k.dx<0&&!o)showR.current('orders');else if(far&&k.dx>0&&o)showR.current('explore')};
  el.addEventListener('touchstart',st,{passive:true});el.addEventListener('touchmove',mv,{passive:false});el.addEventListener('touchend',en);el.addEventListener('touchcancel',en);
  return()=>{el.removeEventListener('touchstart',st);el.removeEventListener('touchmove',mv);el.removeEventListener('touchend',en);el.removeEventListener('touchcancel',en)}},[]);
 const list=(items||[]).filter(o=>f==='all'?true:f==='ugc'?!o.collab:f==='inf'?o.collab:f==='prod'?o.chips.includes('Free product'):true);
 const openB=o=>{up(()=>({...o.state,ctab:'explore',lockWhy:o.why||'',lockHow:o.how||''}));go('c_brief','f')};
 const made=list.filter(o=>!o.why),locked=list.filter(o=>o.why);const todo=(orders||[]).filter(cNeeds).length;const O=tab==='orders';
 return html`<div class=${'view'+(s.dir==='b'?' enter-b':'')} key="cf2"><div class="top"><div class="toprow" style="padding-left:4px"><div class="ttl"><b style="font-size:22px">Explore UGC</b><span class="exsub">${I('lock',11,'#059669',2.8)} Payment protected by Ybex</span></div>
  <button type="button" class="icbtn" aria-label="How it works" onClick=${()=>open({render:cl=>html`<${HowSheet} onClose=${cl}/>`})}>${I('info',18)}</button></div>
  <div class="segx sl" role="tablist"><i class=${'sgk'+(O?' r':'')} aria-hidden="true"></i><button type="button" role="tab" aria-selected=${!O} class=${O?'':'on'} onClick=${()=>show('explore')}>Explore</button><button type="button" role="tab" aria-selected=${O} class=${O?'on':''} onClick=${()=>show('orders')}>Manage orders ${todo>0&&html`<i class="sgn">${todo}</i>`}</button></div></div>
 <div class="cxpanes"><div class=${'cxtrack'+(O?' r':'')} ref=${track}>
 <div class="scroll" inert=${O} style="padding-bottom:110px!important">
  <div class="cxf" style="margin:4px -16px 4px;padding:0 16px 8px;display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;flex-wrap:nowrap">${[['all','All'+(items?' · '+items.length:'')],['ugc','UGC only'],['inf','Instagram collab'],['prod','Free product']].map(([k,n])=>html`<button type="button" class=${f===k?'on':''} onClick=${()=>setF(k)}>${n}</button>`)}</div>
  ${items===null?cardWait(3)
   :list.length===0?html`<div class="card" style="text-align:center;padding:26px 16px"><b style="font:800 16px 'DM Sans'">${err?'Couldn’t load briefs':'No open briefs right now'}</b><div class="psub" style="margin:6px 0 12px">${err?'Check your internet and try again.':'We’ll notify you when a brand posts a new one.'}</div><button type="button" class="btn o" style="width:100%" onClick=${load}>${err?'Try again':'Check again'}</button></div>`
   :html`${made.length>0&&html`<div class="csec">Made for you</div><div data-noswipe="1"><${SwipeDeck} key=${f+made.length} items=${made} P$=${P$} onOpen=${openB}/></div>`}
    ${locked.length>0&&html`<div class="csec">More briefs</div><div class="psub" style="margin:-4px 2px 10px">Open any brief to see the details.</div>
    ${locked.map((o,k)=>html`<div class="cmr" key=${o.id} role="button" onClick=${()=>openB(o)} style=${'cursor:pointer;animation-delay:'+(Math.min(k,6)*60)+'ms'}><img src=${o.img} alt="" loading="lazy" decoding="async"/><div><b>${o.t}</b><small>${o.brand} · ${o.chips.slice(0,2).join(' · ')}</small></div><span class="cmpay">${P$(o.pay)}${o.prod>0?html`<small class="pprod">+ ${P$(o.prod)} to buy it</small>`:''}</span></div>`)}`}
    <div class="psub" style="text-align:center;margin:14px 0 10px">New briefs come in every day. Turn on alerts so you’re first.</div>`}
 </div>
 <div class="scroll" inert=${!O} style="padding-top:4px;padding-bottom:110px!important">
  ${orders?html`<${COrdersBody} list=${orders} browse=${()=>show('explore')} say=${say} P$=${P$}/>`:oerr?html`<${Empty} t="Couldn’t load your orders" d="Check your internet and try again." cta="Try again" onCta=${loadO}/>`:cardWait(3)}
 </div></div></div><${CTabs} go=${go}/></div>`}

function SlideClaim({label,onDone}){const tr=useRef();const [x,setX]=useState(0);const [drag,setDrag]=useState(false);const [done,setDone]=useState(false);
 const max=()=>tr.current?tr.current.offsetWidth-58:240;
 const down=e=>{if(done)return;setDrag(true);const sx=e.clientX-x;const sc=(tr.current.getBoundingClientRect().width/tr.current.offsetWidth)||1;
  const mv=ev=>{setX(Math.max(0,Math.min(max(),(ev.clientX-sx)/sc+ (sx-sx))))};
  const mv2=ev=>{const nx=Math.max(0,Math.min(max(),(ev.clientX-e.clientX)/sc));setX(nx)};
  const upf=ev=>{window.removeEventListener('pointermove',mv2);window.removeEventListener('pointerup',upf);setDrag(false);setX(cur=>{if(cur>max()*.82){setDone(true);setTimeout(onDone,250);setTimeout(()=>{setDone(false);setX(0)},1400);return max()}return 0})};
  window.addEventListener('pointermove',mv2);window.addEventListener('pointerup',upf)};
 const pct=x/(max()||1);
 return html`<div class=${'slc'+(done?' done':'')} ref=${tr}><span class="slfill" style=${'width:'+(x+56)+'px'}></span><span class="sltxt" style=${'opacity:'+(1-pct*1.3)}>${label}</span><span class="slarr">›››</span>
  <button type="button" class="slk" style=${'transform:translateX('+x+'px);transition:'+(drag?'none':'transform .35s cubic-bezier(.3,1.4,.5,1)')} onPointerDown=${down} onClick=${()=>{if(!drag&&x===0){setX(30);setTimeout(()=>setX(0),260)}}} aria-label=${label}>${done?I('check',20,'var(--v)',3):I('chev',20,'var(--v)',3)}</button></div>`}

function CBrief2({s,go,open,say,P$}){const b=cBrief(s);const [more,setMore]=useState(false);const [k,setK]=useState(0);const [scd,setScd]=useState(false);
 const fit=[['KYC','Verified'],['Language',b.lang],['Who',(b.gender==='female'?'Women':'Men')+' · '+b.ages.join(', ')],['Followers',b.plan.who],...(b.green?[['Green screen','At your place']]:[])];
 useEffect(()=>{if(k>=fit.length)return;const t=setTimeout(()=>setK(k+1),k===0?500:260);return()=>clearTimeout(t)},[k]);
 const claim=()=>open({render:cl=>html`<${ClaimSheet} b=${b} s=${s} P$=${P$} onDone=${()=>{cl();setTimeout(()=>go('c_claimed','up'),260)}}/>`});
 const ask=()=>open({render:cl=>html`<h3>Quick answers</h3><p class="sd">Most asked before claiming this brief.</p>${[['Do I keep the product?',b.phys?'Yes. The brand ships it free and it’s yours to keep.':'There’s no physical product in this brief.'],['When do I get paid?','Within 48 hours after the brand approves, straight to your bank.'],['What if I can’t finish?','You can cancel before you send your first video. Check the cancel rules after you claim.'],['Can the brand ask for big changes?','Up to 3 rounds of small changes. Anything outside the brief, you can say no.']].map(x=>html`<details class="faq"><summary>${x[0]}</summary><p>${x[1]}</p></details>`)}<button type="button" class="btn o" style="width:100%;margin-top:12px" onClick=${()=>{cl();say('Opening chat with Ybex support')}}>Still stuck? Ask Ybex support</button>`});
 const sc=s.product.script&&s.product.script.lines&&s.product.script.lines.length?s.product.script.lines:scriptsFor(s.product,s.goal)[0].lines;
 const [tk,setTk]=useState(-1);
 return html`<div class=${'view enter-'+s.dir} key="cb2">
 <div class=${'cbstat'+(scd?' on':'')}><button type="button" aria-label="Back" onClick=${()=>go('c_feed','b')}>${I('back',18)}</button><b>Glow Vitamin C Serum</b><button type="button" class="cbq" aria-label="Questions" onClick=${ask}>?</button></div>
 <div class="scroll" style="padding:0!important;padding-bottom:120px!important" onScroll=${e=>setScd(e.target.scrollTop>250)}>
  <div class="cbh"><img src="/ugc/ugc-goal/review.jpg" alt=""/><div class="cbsh"></div>
   <button type="button" class="cbbk" aria-label="Back" onClick=${()=>go('c_feed','b')}>${I('back',20,'#fff')}</button><button type="button" class="cbbk r" aria-label="Save" onClick=${()=>say('Saved for later')}>${I('save',18,'#fff')}</button><button type="button" class="cbbk r2" aria-label="Questions" onClick=${ask}><b style="font:800 17px 'DM Sans';color:#fff">?</b></button>
   <div class="cbhb"><span class="cbbr"><img src="/ugc/ugc-brand/glow-logo.svg" alt=""/>Glow Botanics ${I('check',10,'#fff',3.6)}</span><h2>${b.pname}</h2>
    <div class="cbpay"><span><small>You earn</small><b><${CountUp} to=${b.payout} P$=${P$}/></b></span><span class="cbsafe">${I('lock',12,'#1A2E05',2.6)} Money already with Ybex</span></div></div></div>
  <div class="cbin">
   <div class="cbsteps">${[['✍️','Claim','Sign with OTP'],[b.phys?'📦':'📱',b.phys?'Get product':'Open app',b.phys?'Free, keep it':'Online'],['🎬','Shoot & send',b.deliv+' hrs'],['💸','Get paid','In 48 hrs']].map((x,i)=>html`<div style=${'animation-delay:'+i*90+'ms'}><span>${x[0]}</span><b>${x[1]}</b><small>${x[2]}</small></div>`)}</div>
   <div class="cbcard"><div class="cbt"><b>Do you fit?</b>${k>=fit.length?html`<span class="cbyes">${I('check',11,'#fff',3.4)} You fit all ${fit.length}</span>`:html`<span class="cbchk">Checking…</span>`}</div>
    <div class="cbfit">${fit.map((f2,i)=>html`<span class=${i<k?'ok':''}>${i<k?I('check',11,'#fff',3.4):html`<i></i>`}<small>${f2[0]}</small><b>${f2[1]}</b></span>`)}</div></div>
   <div class="cbcard"><div class="cbt"><b>What to make</b></div>
    <div class="cbmk"><div class="cbwh"><img src=${b.wh.img||'/ugc/ugc-where/any.jpg'} alt=""/><span>${b.wh.n}</span></div>
     <div class="cbsp">${[['⏱',b.len+' sec'],[b.shape==='portrait'?'📱':'🖥',b.shape==='portrait'?'Portrait 9:16':'Landscape'],['✂️',b.edit.n],[b.collab?'🤝':'📢',b.collab?'Collab post':'No posting']].map(x=>html`<span><i>${x[0]}</i>${x[1]}</span>`)}</div></div></div>
   <div class="cbcard"><div class="cbt"><b>Your script</b><span class="cbtag">Say it your way</span></div>
    <${Prompter} ro lines=${sc} len=${b.len} poster="/ugc/ugc-goal/review.jpg" onEdit=${()=>{}} onRewrite=${()=>{}}/>
    <div class="cbsay">Talk about: ${b.benefits.join(' · ')}</div></div>
   <div class="cbcard"><div class="cbt"><b>Brand rules</b></div>
    <div class="cbrl"><div class="cxreel"><span class="cxdot" style=${{'Top left':'left:6px;top:14px','Top right':'right:6px;top:14px','Center':'left:50%;top:40%;transform:translateX(-50%)','End card only':'left:50%;bottom:30px;transform:translateX(-50%)','No logo':'display:none'}[b.pos]||'right:6px;top:14px'}><img src="/ugc/ugc-brand/glow-logo.svg" alt=""/></span></div>
     <div class="cbdd">${b.dos.map(d=>html`<span class="y">${I('check',12,'#059669',3)} ${d}</span>`)}${b.donts.map(d=>html`<span class="n">${I('x',12,'#DC2626',3)} ${d}</span>`)}<span class="l">Logo: <b>${b.pos}</b></span></div></div></div>
   <button type="button" class="cxmore" onClick=${()=>setMore(!more)}><span>Deadline, payment & changes</span>${I(more?'up':'down',16,'#6B7280',2.4)}</button>
   ${more&&html`<div class="card enter-up">${[['info',b.deliv+' hours to send the first video',b.phys?'Timer starts when you get the product':'Timer starts when you sign'],['edit','Up to 3 change rounds','Changes outside the brief? You can say no'],['lock','Paid in 48 hours','After the brand approves · straight to your bank']].map(x=>html`<div class="cxterm"><span class="cxi">${I(x[0],15,'var(--v)',2.2)}</span><div><b>${x[1]}</b><span>${x[2]}</span></div></div>`)}</div>`}
  </div></div>
 <div class="cbdock" style=${s.lockWhy?'display:block':''}>${s.lockWhy?html`<div style="background:#FFFBEB;border:1.5px solid #FCD34D;border-radius:14px;padding:10px 12px;margin-bottom:8px;display:flex;gap:9px;align-items:flex-start">${I('lock',15,'#92400E',2.6)}<span><b style="display:block;font:800 13.5px 'DM Sans';color:#78350F">You can’t claim this yet · ${s.lockWhy}</b>${s.lockHow&&html`<small class="psub" style="display:block;color:#92400E;margin-top:1px">${s.lockHow}</small>`}</span></div>
  <button type="button" class="btn" style="width:100%;height:54px;background:#E5E7EB;color:#9CA3AF;box-shadow:none;cursor:not-allowed" onClick=${()=>say(s.lockWhy,'alert')}>${I('lock',16,'#9CA3AF',2.6)} Claim locked · ${P$(b.payout)}</button>`
  :html`<${SlideClaim} label=${'Slide to claim · '+P$(b.payout)} onDone=${claim}/>`}</div>
 </div>`}
/* ---- brand Orders tab ---- */
const OSTEPS=['Claimed','Product','Shooting','Draft','Approved'];
const ORDERS=[{id:'o1',who:'Riya M.',img:'/ugc/ugc-creators/c4.jpg',brief:'Morning glow routine',step:3,need:true,status:'Draft ready',sub:'Sent 12 min ago · 3 changes left',col:'#7C3AED',poster:'/ugc/ugc-goal/review.jpg'},
 {id:'o2',who:'Aman K.',img:'/ugc/ugc-creators/c1.jpg',brief:'Morning glow routine',step:2,status:'Shooting now',sub:'Due in 31 hrs',due:.62,col:'#7C3AED'},
 {id:'o3',who:'Neha P.',img:'/ugc/ugc-creators/c3.jpg',brief:'Diwali gift box',step:4,status:'Approved',sub:'Paid ₹799 · video in your library',done:true,col:'#16A34A',poster:'/ugc/ugc-goal/howto.jpg'}];
function Ring({v,col,size=46,children}){const r=size/2-3,C=2*Math.PI*r;return html`<span class="oring" style=${`width:${size}px;height:${size}px`}><svg width=${size} height=${size}><circle cx=${size/2} cy=${size/2} r=${r} fill="none" stroke="#EEEAF8" stroke-width="3"/><circle class="orc" cx=${size/2} cy=${size/2} r=${r} fill="none" stroke=${col} stroke-width="3" stroke-linecap="round" stroke-dasharray=${C} style=${'--off:'+C*(1-v)+';--full:'+C} transform=${`rotate(-90 ${size/2} ${size/2})`}/></svg>${children}</span>`}
function Orders({s,go,P$}){const [f,setF]=useState('all');const need=ORDERS.filter(o=>o.need),live=ORDERS.filter(o=>!o.need&&!o.done),done=ORDERS.filter(o=>o.done);
 const show=k=>f==='all'||f===k;
 return html`<div class="scroll" style="padding-top:12px;padding-bottom:130px!important">
  <div class="cchips ochips">${[['all','All',ORDERS.length],['need','Needs you',need.length],['live','Live',live.length],['done','Done',done.length]].map(x=>html`<button type="button" class=${f===x[0]?'on':''} onClick=${()=>setF(x[0])}>${x[1]} <i>${x[2]}</i></button>`)}</div>
  ${show('need')&&need.map(o=>html`<div class="oact" key=${o.id}>
   <div class="oavw"><img class="oth" src=${o.poster} alt=""/><span class="oplay">${IF('play',12,'#fff')}</span></div>
   <div class="oacx"><span class="oactag"><i></i>Needs you</span><b>${o.who.split(' ')[0]} sent her video</b><small>${o.brief} · 3 changes left</small>
    <button type="button" onClick=${()=>go('b_review','f')}>Review now ${I('chev',14,'#fff',2.6)}</button></div></div>`)}
  ${show('live')&&live.length>0&&html`<div class="osec">In progress</div>${live.map((o,k)=>html`<button type="button" class="olive2" style=${'animation-delay:'+k*80+'ms'} onClick=${()=>go('b_ship','f')}>
   <img src=${o.img} alt=""/><span class="olx"><b>${o.who}</b><small>${OSTEPS[o.step]} now · video in ~31 hrs</small><span class="obar"><i style=${'width:'+((o.step+.5)/OSTEPS.length*100)+'%'}></i></span></span>${I('chev',16,'#9CA3AF',2.4)}</button>`)}`}
  ${show('done')&&done.length>0&&html`<div class="osec">Your videos</div><div class="ovids">${done.map(o=>html`<div class="ovid"><img src=${o.poster} alt=""/><span class="oplay">${IF('play',12,'#fff')}</span><div><b>${o.who}</b><small>${o.brief}</small></div><button type="button" aria-label="Download"><span style="display:flex;transform:rotate(180deg)">${I('up',14,'#fff',2.6)}</span></button></div>`)}<div class="ovid empty"><span>${I('plus',20,'var(--v)',2.4)}</span><small>More videos come here as you approve</small></div></div>`}
  <div class="osafe2">${I('lock',12,'#6B7280',2.4)} ${P$(2398)} is safe with Ybex until you approve</div>
 </div>`}
/* ---- Face of the brand v2: 3 tiles -> full tier page ---- */
const folk=n=>n>=1e6?(n/1e6).toFixed(1).replace(/\.0$/,'')+'M':n>=1000?(n/1000).toFixed(n<10000?1:0).replace(/\.0$/,'')+'K':String(n);
const TIERSTAT={basic:[['Any','followers'],['Ads','usage incl.'],['3','free changes']],pro:[['10K+','followers'],['Collab','post option'],['Ads','usage incl.']],premium:[['100K+','followers'],['Collab','post option'],['Ads','usage incl.']]}; // QA 20 Dec: real plan facts only, no made-up counts
const TIERGET={basic:['Real person, real home, not an ad','Full rights to run it as your ad','Up to 3 changes for free'],pro:['Everything in Real Faces','Posted on their profile as a Collab (optional)','Their loyal fans see your product'],premium:['Everything in Rising Stars','Big reach in one go','Priority match by our team']};
function TierPage({op,P$,onClose,onPick}){useShow();const T=TIERS[op],pl=PLANS.find(x=>x.id===op);const who=SHOW.tiers[op]||[],vids=who.filter(c=>c.video);const [vid,setVid]=useState(null);return html`<div class="f2page" style=${'--tc:'+T.col} key=${op}>
  <div class="f2hero"><button type="button" class="f2x" aria-label="Close" onClick=${onClose}>${I('x',16,'#fff',2.6)}</button>
   <span class="f2tag w">${T.tag}</span><h2>${T.nick}</h2><p>${pl.who} · ${T.line}</p>
   <div class="f2stats">${TIERSTAT[op].map(x=>html`<span><b>${x[0]}</b><small>${x[1]}</small></span>`)}</div></div>
  <div class="f2body">
   ${who.length>0&&html`<div class="f2h">Meet a few</div>
   <div class="f2row">${who.map((c,j)=>html`<div class="f2c" key=${c.id} style=${'animation-delay:'+j*70+'ms'}><img src=${c.picture} onError=${onNoFace} loading="lazy" alt=""/><b>${c.name}</b><small>${folk(c.followers)} followers</small>${c.category&&html`<i>${c.category}</i>`}</div>`)}</div>`}
   ${vids.length>0&&html`<div class="f2h">Their videos</div>
   <div class="f2work">${vids.slice(0,6).map(c=>html`<button type="button" key=${c.id} aria-label=${'Play a video by '+c.name} onClick=${()=>setVid(c)}><img src=${c.picture} onError=${onNoFace} alt=""/><i>${IF('play',14,'#fff')}</i><small>${c.name}</small></button>`)}</div>`}
   <div class="f2h">You get</div>
   <div class="f2get">${TIERGET[op].map(g=>html`<div>${I('check',13,'#fff',3.2)}<span>${g}</span></div>`)}</div>
  </div>
  ${vid&&html`<div class="f2vid" onClick=${()=>setVid(null)}><div onClick=${e=>e.stopPropagation()}>${ADP.Preview?html`<${ADP.Preview} url=${A.videoSrc(vid.video)} title=${vid.name} aspectRatio="aspect-[9/16]" isApproved=${true}/>`:html`<video src=${A.videoSrc(vid.video)} controls playsinline autoplay></video>`}</div><button type="button" aria-label="Close video" onClick=${()=>setVid(null)}>${I('x',18,'#fff',2.6)}</button></div>`}
  <div class="f2cta"><span><s>${P$(pl.mrp)}</s><b>${P$(pl.sample)}</b><small>per video</small></span><button type="button" onClick=${onPick}>Pick ${T.nick} ${I('chev',16,'#fff',2.6)}</button></div>
 </div>`}
function FaceV2({s,up,go,P$}){const V=s.vids[0];const [op,setOp]=useState(null);
 const setPlan=id=>up(x=>({vids:x.vids.map(v=>({...v,plan:id}))}));
 const pickGo=id=>{setPlan(id);setOp(null);up(()=>({wz:9}));go('wz','f')};
 const T=op?TIERS[op]:null,pl=op?PLANS.find(x=>x.id===op):null;
 return html`<div class=${'view enter-'+s.dir} key="fp2"><div class="top"><div class="toprow"><button type="button" class="icbtn" aria-label="Back" onClick=${()=>op?setOp(null):(up(()=>({wz:8})),go('wz','b'))}>${I('back',20)}</button><span class="wbrand">New brief</span><span style="width:40px"></span></div></div>
 <div class="scroll" style="padding-bottom:40px!important">
  <div class="qh" style="margin-top:4px">Pick your face of the brand</div><div class="qs">Real people sell better than ads. Pick who.</div>
  <div class="f2l">${PLANS.map((p,k)=>{const t=TIERS[p.id];return html`<button type="button" class=${'f2t'+(V.plan===p.id?' on':'')} style=${'--tc:'+t.col+';animation-delay:'+k*90+'ms'} onClick=${()=>setOp(p.id)}>
   <span class="f2txt"><span class="f2tag">${t.tag}</span><b>${t.nick}</b><em>${p.who}</em><span class="f2pr"><s>${P$(p.mrp)}</s> ${P$(p.sample)}</span></span>
   <span class="f2fan">${[0,1,2].map(j=>html`<img src=${CREATOR_POOL[(j+k*2)%CREATOR_POOL.length]} alt="" style=${`--r:${(j-1)*9}deg;--x:${(j-1)*30}px`}/>`)}</span>
   <span class="f2go">${I('chev',16,'#fff',2.6)}</span></button>`})}</div>
  <div class="f2hint">Tap a tier to meet the creators</div>
 </div>
 ${op&&html`<${TierPage} op=${op} P$=${P$} onClose=${()=>setOp(null)} onPick=${()=>pickGo(op)}/>`}
 </div>`}

/* ---- typewriter + teleprompter for scripts ---- */
function Typer({text,speed=18,start=0}){const [n,setN]=useState(0);
 useEffect(()=>{setN(0);let k=0,iv;const t=setTimeout(()=>{iv=setInterval(()=>{k++;setN(k);if(k>=text.length)clearInterval(iv)},speed)},start);return()=>{clearTimeout(t);clearInterval(iv)}},[text]);
 return html`<span>${text.slice(0,n)}${n<text.length&&html`<i class="tcur"></i>`}</span>`}
/* v589 (Ravi, 24 Dec: "example video hata de, simple script rehne de"): just the lines; tap one to edit */
function Prompter({lines,len,onEdit,onRewrite,ro}){const [edit,setEdit]=useState(false);const Ln=+len||30,seg=[[0,3],[3,Math.round(Ln*.75)],[Math.round(Ln*.75),Ln]];
 const grow=e=>{if(e){e.style.height='auto';e.style.height=e.scrollHeight+'px'}};
 return html`<div class="tp">
  ${ro?html`<div class="tphd"><span class="tpro">Brand’s script · say it your way</span></div>`:html`<div class="tphd">${onRewrite&&html`<button type="button" onClick=${onRewrite}>Change hook</button>`}<button type="button" onClick=${()=>setEdit(!edit)}>${edit?'Done':'Edit'}</button></div>`}
  <div class="tplines">${lines.map((l,j)=>html`<div class="tpl" key=${j}><span class="tpk">${l[0]}<em>${lines.length===3&&seg[j]?seg[j][0]+'–'+seg[j][1]+'s':''}</em></span>
   ${edit?html`<textarea rows="2" ref=${grow} value=${l[1]} onInput=${e=>onEdit(j,e.target.value)}></textarea>`:html`<p onClick=${()=>{if(!ro)setEdit(true)}}>${l[1]}</p>`}</div>`)}</div>
 </div>`}
const IDEAS=new Map(); // product + goal → the scripts AI wrote (going back doesn't write them again)
const PENCIL=html`<svg class="qpcl" viewBox="0 0 24 110" aria-hidden="true"><defs><linearGradient id="pcy" x1="0" x2="1"><stop offset="0" stop-color="#C98500"/><stop offset=".3" stop-color="#FFD54F"/><stop offset=".55" stop-color="#F7B900"/><stop offset=".8" stop-color="#E0A000"/><stop offset="1" stop-color="#B07400"/></linearGradient><linearGradient id="pcm" x1="0" x2="1"><stop offset="0" stop-color="#8E8E8E"/><stop offset=".45" stop-color="#F2F2F2"/><stop offset="1" stop-color="#7A7A7A"/></linearGradient><linearGradient id="pce" x1="0" x2="1"><stop offset="0" stop-color="#D9737C"/><stop offset=".45" stop-color="#F7B3B8"/><stop offset="1" stop-color="#C9606A"/></linearGradient><linearGradient id="pcw" x1="0" x2="1"><stop offset="0" stop-color="#D3A874"/><stop offset=".5" stop-color="#F3D7AE"/><stop offset="1" stop-color="#C89A63"/></linearGradient></defs><rect x="5" y="1" width="14" height="12" rx="4" fill="url(#pce)"/><rect x="5" y="11" width="14" height="9" fill="url(#pcm)"/><path d="M5 14h14M5 17h14" stroke="#9a9a9a" stroke-width=".6"/><rect x="5" y="20" width="14" height="64" fill="url(#pcy)"/><path d="M9.6 20v64M14.4 20v64" stroke="rgba(120,80,0,.25)" stroke-width=".6"/><path d="M5 84h14l-4.6 16h-4.8z" fill="url(#pcw)"/><path d="M5 84q1.2 2 2.3 0t2.4 0t2.3 0t2.4 0t2.3 0t2.3 0" fill="#E9BE5A" stroke="none"/><path d="M9.6 100h4.8L12 108.5z" fill="#3B3B3B"/></svg>`;
const SQUIG=html`<svg class="qsq" viewBox="0 0 120 22" preserveAspectRatio="none" aria-hidden="true"><path d="M2 13C8 4 13 21 20 12S31 3 38 13s12 8 18-2 11-8 17 1 11 9 17-1 11-8 16 1 9 6 12 4"/></svg>`;
function ScriptPage({p,goal,len,lang,setP,up,onNext,open,say}){const n=p.name||'your product';const cur=p.script;const key=[p.name,p.type,p.cat,goal,len,lang].join('|');
 const [sc,setSc]=useState(()=>IDEAS.get(key)||null);const [fail,setFail]=useState(false);const busy=!sc&&!fail;const hk=useRef(0);const [openId,setOpenId]=useState(null);const [full,setFull]=useState(false);
 const load=()=>{setFail(false);X.scriptIdeas({name:p.name,type:p.type,cat:p.cat,price:p.price,benefits:p.benefits,about:p.about||'',goal,len,lang}).then(x=>{IDEAS.set(key,x);setSc(x)}).catch(()=>setFail(true))};
 useEffect(()=>{if(!sc)load()},[]);
 const pick=x=>{if(cur&&cur.id===x.id){setOpenId(o=>o===x.id?null:x.id);return}setOpenId(x.id);setP('script',{id:x.id,lines:x.lines.map(l=>[...l])})};
 const edit=(k,v)=>{const L=cur.lines.map((l,j)=>j===k?[l[0],v]:l);setP('script',{...cur,lines:L})};
 const rewrite=x=>{const a=[x.lines[0][1],...(x.hooks||[])];hk.current=(hk.current+1)%a.length;edit(0,a[hk.current])};
 const own={id:'own',lines:[['Script','']]};
 const upFile=()=>open({render:cl=>html`<${FolderDrop} title="Upload your script" sub="PDF, Word file or a photo of it." max=${1} onDone=${f=>{cl();up(y=>({brand:{...y.brand,files:[...((y.brand.files||[]).filter(z=>z&&z.url&&!z.script)).slice(0,3),{name:f[0][0].slice(0,60),url:f[0][2],script:true}]}}));setP('script',{id:'file',lines:[['Script','Script is in the attached file: '+f[0][0].slice(0,60)]]});say('Script added')}}/>`});
 return html`${fail?html`<div class="aibn"><span>Couldn’t write ideas right now. Add your own below, or <button type="button" class="cxlink" style="display:inline;padding:0;margin:0" onClick=${load}>try again</button></span></div>`:html`<div class=${'aibn'+(busy?' busy':'')}><span class=${"aidot"+(busy?" busy":"")}></span><span>${busy?html`Writing 3 scripts for <b>${n}</b>…`:html`${sc.length} scripts written for <b>${n}</b>. Change any line.`}</span></div>`}
  ${busy?html`<div class="scl">${[0,1,2].map(k=>html`<div class="scsk" style=${'animation-delay:'+k*.15+'s'}><i></i><i></i></div>`)}</div>`
  :html`${sc&&html`<div class="scl">${sc.map((x,k)=>{const on=cur&&cur.id===x.id,op=on&&openId===x.id;return html`<div class=${'scc scin sccm'+(on?' on':'')} style=${'animation-delay:'+k*110+'ms'}>
     <button type="button" class="scch" onClick=${()=>pick(x)}><span class="radio"><i></i></span><span class="scct"><b>${x.t}</b>${!op&&html`<small>“${(on?cur.lines:x.lines)[0][1]}”</small>`}</span><span class=${'scchev'+(op?' up':'')}>${I('chev',14,'#9CA3AF',2.4)}</span></button>
     ${op&&html`<${Prompter} key=${x.id} lines=${cur.lines} len=${len} onEdit=${edit} onRewrite=${(x.hooks||[]).length?()=>rewrite(x):null}/>`}</div>`})}</div>`}
   <div class="scown2">
    <button type="button" class=${'qnote qn2'+(cur&&cur.id==='own'?' on':'')} onClick=${()=>{if(!(cur&&cur.id==='own'))pick(own);setFull(true)}}><span class="qnh"><i></i>Notes</span><svg class="qwr" viewBox="0 0 78 34" aria-hidden="true"><text x="78" y="25" text-anchor="end">Script</text></svg><b>Write it myself</b><small>Type your own lines</small>${PENCIL}</button>
    <button type="button" class=${'qcr'+(cur&&cur.id==='creator'?' on':'')} onClick=${()=>{setP('script',{id:'creator',lines:[]});up(y=>({brand:{...y.brand,lines:[]}}))}}><span class="qpol"><span class="qtape"></span><img src="/ugc/ugc-who/woman.jpg" alt=""/><em>in her words</em></span><b>Let creator decide</b><small>They write it in their style</small></button></div>
   <button type="button" class=${'wlup scup'+(cur&&cur.id==='file'?' on':'')} onClick=${upFile}>${I('up',18,'var(--v)',2.2)} <span>${cur&&cur.id==='file'?cur.lines[0][1].replace('Script is in the attached file: ',''):'Upload your script'}</span></button>
   ${cur&&cur.id==='own'&&html`<button type="button" class="ownprev rv" onClick=${()=>setFull(true)}><small>Your script <span>Edit</span></small><p>${(cur.lines[0]&&cur.lines[0][1])||''||'Tap to start typing'}</p></button>`}
   ${full&&cur&&cur.id==='own'&&html`<${Portal}>${html`<${TypeFull} value=${(cur.lines[0]&&cur.lines[0][1])||''} onInput=${v=>edit(0,v)} onClose=${()=>setFull(false)} onNext=${()=>{setFull(false);onNext&&setTimeout(onNext,120)}}/>`}<//>`}`}`}

/* ---- one smart "what you sell" input: any link, a file, or nothing ---- */
const SRCI={"amazon": {"w": 448, "h": 512, "body": "<path fill=\"#FF9900\" d=\"M257.7 162.7c-48.7 1.8-169.5 15.5-169.5 117.5 0 109.5 138.3 114 183.5 43.2 6.5 10.2 35.4 37.5 45.3 46.8l56.8-56s-32.3-25.3-32.3-52.8l0-147.1C341.5 89 317 32 229.2 32 141.2 32 94.5 87 94.5 136.3l73.5 6.8c16.3-49.5 54.2-49.5 54.2-49.5 40.7-.1 35.5 29.8 35.5 69.1zm0 86.8c0 80-84.2 68-84.2 17.2 0-47.2 50.5-56.7 84.2-57.8l0 40.6zM393.7 413c-7.7 10-70 67-174.5 67S34.7 408.5 10.2 379c-6.8-7.7 1-11.3 5.5-8.3 73.3 44.5 187.8 117.8 372.5 30.3 7.5-3.7 13.3 2 5.5 12zm39.8 2.2c-6.5 15.8-16 26.8-21.2 31-5.5 4.5-9.5 2.7-6.5-3.8s19.3-46.5 12.7-55c-6.5-8.3-37-4.3-48-3.2-10.8 1-13 2-14-.3-2.3-5.7 21.7-15.5 37.5-17.5 15.7-1.8 41-.8 46 5.7 3.7 5.1 0 27.1-6.5 43.1z\"/>"}, "play": {"w": 256, "h": 283, "body": "<path fill=\"#ea4335\" d=\"M119.553 134.916L1.06 259.061a32.14 32.14 0 0 0 47.062 19.071l133.327-75.934z\"/><path fill=\"#fbbc04\" d=\"M239.37 113.814L181.715 80.79l-64.898 56.95l65.162 64.28l57.216-32.67a31.345 31.345 0 0 0 0-55.537z\"/><path fill=\"#4285f4\" d=\"M1.06 23.487A30.6 30.6 0 0 0 0 31.61v219.327a32.3 32.3 0 0 0 1.06 8.124l122.555-120.966z\"/><path fill=\"#34a853\" d=\"m120.436 141.274l61.278-60.483L48.564 4.503A32.85 32.85 0 0 0 32.051 0C17.644-.028 4.978 9.534 1.06 23.399z\"/>"}, "ig": {"w": 256, "h": 256, "body": "<g fill=\"none\"><rect width=\"256\" height=\"256\" fill=\"url(#SVGKdMMobCR)\" rx=\"60\"/><rect width=\"256\" height=\"256\" fill=\"url(#SVGqYUiQbXV)\" rx=\"60\"/><path fill=\"#fff\" d=\"M128.009 28c-27.158 0-30.567.119-41.233.604c-10.646.488-17.913 2.173-24.271 4.646c-6.578 2.554-12.157 5.971-17.715 11.531c-5.563 5.559-8.98 11.138-11.542 17.713c-2.48 6.36-4.167 13.63-4.646 24.271c-.477 10.667-.602 14.077-.602 41.236s.12 30.557.604 41.223c.49 10.646 2.175 17.913 4.646 24.271c2.556 6.578 5.973 12.157 11.533 17.715c5.557 5.563 11.136 8.988 17.709 11.542c6.363 2.473 13.631 4.158 24.275 4.646c10.667.485 14.073.604 41.23.604c27.161 0 30.559-.119 41.225-.604c10.646-.488 17.921-2.173 24.284-4.646c6.575-2.554 12.146-5.979 17.702-11.542c5.563-5.558 8.979-11.137 11.542-17.712c2.458-6.361 4.146-13.63 4.646-24.272c.479-10.666.604-14.066.604-41.225s-.125-30.567-.604-41.234c-.5-10.646-2.188-17.912-4.646-24.27c-2.563-6.578-5.979-12.157-11.542-17.716c-5.562-5.562-11.125-8.979-17.708-11.53c-6.375-2.474-13.646-4.16-24.292-4.647c-10.667-.485-14.063-.604-41.23-.604zm-8.971 18.021c2.663-.004 5.634 0 8.971 0c26.701 0 29.865.096 40.409.575c9.75.446 15.042 2.075 18.567 3.444c4.667 1.812 7.994 3.979 11.492 7.48c3.5 3.5 5.666 6.833 7.483 11.5c1.369 3.52 3 8.812 3.444 18.562c.479 10.542.583 13.708.583 40.396s-.104 29.855-.583 40.396c-.446 9.75-2.075 15.042-3.444 18.563c-1.812 4.667-3.983 7.99-7.483 11.488c-3.5 3.5-6.823 5.666-11.492 7.479c-3.521 1.375-8.817 3-18.567 3.446c-10.542.479-13.708.583-40.409.583c-26.702 0-29.867-.104-40.408-.583c-9.75-.45-15.042-2.079-18.57-3.448c-4.666-1.813-8-3.979-11.5-7.479s-5.666-6.825-7.483-11.494c-1.369-3.521-3-8.813-3.444-18.563c-.479-10.542-.575-13.708-.575-40.413s.096-29.854.575-40.396c.446-9.75 2.075-15.042 3.444-18.567c1.813-4.667 3.983-8 7.484-11.5s6.833-5.667 11.5-7.483c3.525-1.375 8.819-3 18.569-3.448c9.225-.417 12.8-.542 31.437-.563zm62.351 16.604c-6.625 0-12 5.37-12 11.996c0 6.625 5.375 12 12 12s12-5.375 12-12s-5.375-12-12-12zm-53.38 14.021c-28.36 0-51.354 22.994-51.354 51.355s22.994 51.344 51.354 51.344c28.361 0 51.347-22.983 51.347-51.344c0-28.36-22.988-51.355-51.349-51.355zm0 18.021c18.409 0 33.334 14.923 33.334 33.334c0 18.409-14.925 33.334-33.334 33.334s-33.333-14.925-33.333-33.334c0-18.411 14.923-33.334 33.333-33.334\"/><defs><radialGradient id=\"SVGKdMMobCR\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"matrix(0 -253.715 235.975 0 68 275.717)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#fd5\"/><stop offset=\".1\" stop-color=\"#fd5\"/><stop offset=\".5\" stop-color=\"#ff543e\"/><stop offset=\"1\" stop-color=\"#c837ab\"/></radialGradient><radialGradient id=\"SVGqYUiQbXV\" cx=\"0\" cy=\"0\" r=\"1\" gradientTransform=\"rotate(78.68 -32.69 -16.937)scale(113.412 467.488)\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#3771c8\"/><stop offset=\".128\" stop-color=\"#3771c8\"/><stop offset=\"1\" stop-color=\"#60f\" stop-opacity=\"0\"/></radialGradient></defs></g>"}, "web": {"w": 24, "h": 24, "body": "<circle cx=\"12\" cy=\"12\" r=\"9.5\" fill=\"none\" stroke=\"#2563EB\" stroke-width=\"2\"/><path d=\"M2.5 12h19M12 2.5c3 3.2 3 15.8 0 19M12 2.5c-3 3.2-3 15.8 0 19\" fill=\"none\" stroke=\"#2563EB\" stroke-width=\"2\"/>"}, "appstore": {"w": 256, "h": 256, "body": "<defs><linearGradient id=\"SVG5lqYietg\" x1=\"50%\" x2=\"50%\" y1=\"0%\" y2=\"100%\"><stop offset=\"0%\" stop-color=\"#17c9fb\"/><stop offset=\"100%\" stop-color=\"#1a74e8\"/></linearGradient></defs><path fill=\"url(#SVG5lqYietg)\" d=\"M56.064 0h143.872C230.9 0 256 25.1 256 56.064v143.872C256 230.9 230.9 256 199.936 256H56.064C25.1 256 0 230.9 0 199.936V56.064C0 25.1 25.1 0 56.064 0\"/><path fill=\"#fff\" d=\"m82.042 185.81l.024.008l-8.753 15.16c-3.195 5.534-10.271 7.43-15.805 4.235s-7.43-10.271-4.235-15.805l6.448-11.168l.619-1.072c1.105-1.588 3.832-4.33 9.287-3.814c0 0 12.837 1.393 13.766 8.065c0 0 .126 2.195-1.351 4.391m124.143-38.72h-27.294c-1.859-.125-2.67-.789-2.99-1.175l-.02-.035l-29.217-50.606l-.038.025l-1.752-2.512c-2.872-4.392-7.432 6.84-7.432 6.84c-5.445 12.516.773 26.745 2.94 31.046l40.582 70.29c3.194 5.533 10.27 7.43 15.805 4.234c5.533-3.195 7.43-10.271 4.234-15.805l-10.147-17.576c-.197-.426-.539-1.582 1.542-1.587h13.787c6.39 0 11.57-5.18 11.57-11.57s-5.18-11.57-11.57-11.57m-53.014 15.728s1.457 7.411-4.18 7.411H48.092c-6.39 0-11.57-5.18-11.57-11.57s5.18-11.57 11.57-11.57h25.94c4.188-.242 5.18-2.66 5.18-2.66l.024.012l33.86-58.648l-.01-.002c.617-1.133.103-2.204.014-2.373l-11.183-19.369c-3.195-5.533-1.299-12.61 4.235-15.804s12.61-1.3 15.805 4.234l5.186 8.983l5.177-8.967c3.195-5.533 10.271-7.43 15.805-4.234s7.43 10.27 4.235 15.804l-47.118 81.61c-.206.497-.269 1.277 1.264 1.414h28.164l.006.275s16.278.253 18.495 15.454\"/>"}};
const SI=(k,z=15)=>{const x=SRCI[k];return html`<svg class="sri" width=${z} height=${z} viewBox=${`0 0 ${x.w} ${x.h}`} dangerouslySetInnerHTML=${{__html:x.body}}></svg>`};
const srcOf=u=>{u=(u||'').toLowerCase().trim();if(u.length<4)return null;
 if(/apps\.apple/.test(u))return{e:'📱',k:'appstore',n:'App Store link',t:'app'};if(/play\.google|onelink|app\.link/.test(u))return{e:'📱',k:'play',n:'Play Store link',t:'app'};
 if(/amazon|amzn|flipkart|meesho|myntra|nykaa|ajio/.test(u))return{e:'🛒',k:/amazon|amzn/.test(u)?'amazon':null,n:'Marketplace product',t:'physical'};
 if(/instagram|instagr\.am/.test(u))return{e:'📸',k:'ig',n:'Instagram page',t:'physical'};
 if(/zomato|swiggy|maps\.|goo\.gl\/maps|justdial/.test(u))return{e:'📍',n:'Shop / restaurant',t:'shop'};
 if(/\./.test(u))return{e:'🌐',k:'web',n:'Website',t:'physical'};return null};
const PTYPES=[['physical','📦','Product'],['app','📱','App'],['shop','🏪','Shop'],['service','💼','Service']];
function FillCard({from,rows,onDone}){const [k,setK]=useState(0);
 useEffect(()=>{if(k>rows.length){const t=setTimeout(onDone,650);return()=>clearTimeout(t)}const t=setTimeout(()=>setK(k+1),k===0?700:420);return()=>clearTimeout(t)},[k]);
 return html`<div class="fill">
  <div class="fillh"><span class=${"aidot"+(k>rows.length?"":" busy")}></span><b>${k>rows.length?'All filled. Check it next.':'Reading '+from+'…'}</b></div>
  <div class="fillbar"><i style=${'width:'+Math.min(100,k/rows.length*100)+'%'}></i></div>
  ${rows.map((r,j)=>html`<div class=${'fillr'+(j<k?' ok':'')}><span class="fillc">${j<k?I('check',11,'#fff',3.4):html`<i></i>`}</span><small>${r[0]}</small><b>${j<k?html`<${Typer} text=${r[1]} speed=${14}/>`:html`<em></em>`}</b></div>`)}
 </div>`}
const RZP='M22.436 0l-11.91 7.773-1.174 4.276 6.625-4.297L11.65 24h4.391l6.395-24zM14.26 10.098L3.389 17.166 1.564 24h9.008l3.688-13.902Z';
const PAYI={"googlepay": ["4285F4", "M3.963 7.235A3.963 3.963 0 00.422 9.419a3.963 3.963 0 000 3.559 3.963 3.963 0 003.541 2.184c1.07 0 1.97-.352 2.627-.957.748-.69 1.18-1.71 1.18-2.916a4.722 4.722 0 00-.07-.806H3.964v1.526h2.14a1.835 1.835 0 01-.79 1.205c-.356.241-.814.379-1.35.379-1.034 0-1.911-.697-2.225-1.636a2.375 2.375 0 010-1.517c.314-.94 1.191-1.636 2.225-1.636a2.152 2.152 0 011.52.594l1.132-1.13a3.808 3.808 0 00-2.652-1.033zm6.501.55v6.9h.886V11.89h1.465c.603 0 1.11-.196 1.522-.588a1.911 1.911 0 00.635-1.464 1.92 1.92 0 00-.635-1.456 2.125 2.125 0 00-1.522-.598zm2.427.85a1.156 1.156 0 01.823.365 1.176 1.176 0 010 1.686 1.171 1.171 0 01-.877.357H11.35V8.635h1.487a1.156 1.156 0 01.054 0zm4.124 1.175c-.842 0-1.477.308-1.907.925l.781.491c.288-.417.68-.626 1.175-.626a1.255 1.255 0 01.856.323 1.009 1.009 0 01.366.785v.202c-.34-.193-.774-.289-1.3-.289-.617 0-1.11.145-1.479.434-.37.288-.554.677-.554 1.165a1.476 1.476 0 00.525 1.156c.35.308.785.463 1.305.463.61 0 1.098-.27 1.465-.81h.038v.655h.848v-2.909c0-.61-.19-1.09-.568-1.44-.38-.35-.896-.525-1.551-.525zm2.263.154l1.946 4.422-1.098 2.38h.915L24 9.963h-.965l-1.368 3.391h-.02l-1.406-3.39zm-2.146 2.368c.494 0 .88.11 1.156.33 0 .372-.147.696-.44.973a1.413 1.413 0 01-.997.414 1.081 1.081 0 01-.69-.232.708.708 0 01-.293-.578c0-.257.12-.47.363-.647.24-.173.54-.26.9-.26Z"], "phonepe": ["5F259F", "M10.206 9.941h2.949v4.692c-.402.201-.938.268-1.34.268-1.072 0-1.609-.536-1.609-1.743V9.941zm13.47 4.816c-1.523 6.449-7.985 10.442-14.433 8.919C2.794 22.154-1.199 15.691.324 9.243 1.847 2.794 8.309-1.199 14.757.324c6.449 1.523 10.442 7.985 8.919 14.433zm-6.231-5.888a.887.887 0 0 0-.871-.871h-1.609l-3.686-4.222c-.335-.402-.871-.536-1.407-.402l-1.274.401c-.201.067-.268.335-.134.469l4.021 3.82H6.386c-.201 0-.335.134-.335.335v.67c0 .469.402.871.871.871h.938v3.217c0 2.413 1.273 3.82 3.418 3.82.67 0 1.206-.067 1.877-.335v2.145c0 .603.469 1.072 1.072 1.072h.938a.432.432 0 0 0 .402-.402V9.874h1.542c.201 0 .335-.134.335-.335v-.67z"], "paytm": ["20336B", "M15.85 8.167a.204.204 0 0 0-.04.004c-.68.19-.543 1.148-1.781 1.23h-.12a.23.23 0 0 0-.052.005h-.001a.24.24 0 0 0-.184.235v1.09c0 .134.106.241.237.241h.645v4.623c0 .132.104.238.233.238h1.058a.236.236 0 0 0 .233-.238v-4.623h.6c.13 0 .236-.107.236-.241v-1.09a.239.239 0 0 0-.236-.24h-.612V8.386a.218.218 0 0 0-.216-.22zm4.225 1.17c-.398 0-.762.15-1.042.395v-.124a.238.238 0 0 0-.234-.224h-1.07a.24.24 0 0 0-.236.242v5.92a.24.24 0 0 0 .236.242h1.07c.12 0 .217-.091.233-.209v-4.25a.393.393 0 0 1 .371-.408h.196a.41.41 0 0 1 .226.09.405.405 0 0 1 .145.319v4.074l.004.155a.24.24 0 0 0 .237.241h1.07a.239.239 0 0 0 .235-.23l-.001-4.246c0-.14.062-.266.174-.34a.419.419 0 0 1 .196-.068h.198c.23.02.37.2.37.408.005 1.396.004 2.8.004 4.224a.24.24 0 0 0 .237.241h1.07c.13 0 .236-.108.236-.241v-4.543c0-.31-.034-.442-.08-.577a1.601 1.601 0 0 0-1.51-1.09h-.015a1.58 1.58 0 0 0-1.152.5c-.291-.308-.7-.5-1.153-.5zM.232 9.4A.234.234 0 0 0 0 9.636v5.924c0 .132.096.238.216.241h1.09c.13 0 .237-.107.237-.24l.004-1.658H2.57c.857 0 1.453-.605 1.453-1.481v-1.538c0-.877-.596-1.484-1.453-1.484H.232zm9.032 0a.239.239 0 0 0-.237.241v2.47c0 .94.657 1.608 1.579 1.608h.675s.016 0 .037.004a.253.253 0 0 1 .222.253c0 .13-.096.235-.219.251l-.018.004-.303.006H9.739a.239.239 0 0 0-.236.24v1.09a.24.24 0 0 0 .236.242h1.75c.92 0 1.577-.669 1.577-1.608v-4.56a.239.239 0 0 0-.236-.24h-1.07a.239.239 0 0 0-.236.24c-.005.787 0 1.525 0 2.255a.253.253 0 0 1-.25.25h-.449a.253.253 0 0 1-.25-.255c.005-.754-.005-1.5-.005-2.25a.239.239 0 0 0-.236-.24zm-4.004.006a.232.232 0 0 0-.238.226v1.023c0 .132.113.24.252.24h1.413c.112.017.2.1.213.23v.14c-.013.124-.1.214-.207.224h-.7c-.93 0-1.594.63-1.594 1.515v1.269c0 .88.57 1.506 1.495 1.506h1.94c.348 0 .63-.27.63-.6v-4.136c0-1.004-.508-1.637-1.72-1.637zm-3.713 1.572h.678c.139 0 .25.115.25.256v.836a.253.253 0 0 1-.25.256h-.1c-.192.002-.386 0-.578 0zm4.67 1.977h.445c.139 0 .252.108.252.24v.932a.23.23 0 0 1-.014.076.25.25 0 0 1-.238.164h-.445a.247.247 0 0 1-.252-.24v-.933c0-.132.113-.239.252-.239Z"], "visa": ["1A1F71", "M9.112 8.262L5.97 15.758H3.92L2.374 9.775c-.094-.368-.175-.503-.461-.658C1.447 8.864.677 8.627 0 8.479l.046-.217h3.3a.904.904 0 01.894.764l.817 4.338 2.018-5.102zm8.033 5.049c.008-1.979-2.736-2.088-2.717-2.972.006-.269.262-.555.822-.628a3.66 3.66 0 011.913.336l.34-1.59a5.207 5.207 0 00-1.814-.333c-1.917 0-3.266 1.02-3.278 2.479-.012 1.079.963 1.68 1.698 2.04.756.367 1.01.603 1.006.931-.005.504-.602.725-1.16.734-.975.015-1.54-.263-1.992-.473l-.351 1.642c.453.208 1.289.39 2.156.398 2.037 0 3.37-1.006 3.377-2.564m5.061 2.447H24l-1.565-7.496h-1.656a.883.883 0 00-.826.55l-2.909 6.946h2.036l.405-1.12h2.488zm-2.163-2.656l1.02-2.815.588 2.815zm-8.16-4.84l-1.603 7.496H8.34l1.605-7.496z"], "mastercard": ["EB001B", "M11.343 18.031c.058.049.12.098.181.146-1.177.783-2.59 1.238-4.107 1.238C3.32 19.416 0 16.096 0 12c0-4.095 3.32-7.416 7.416-7.416 1.518 0 2.931.456 4.105 1.238-.06.051-.12.098-.165.15C9.6 7.489 8.595 9.688 8.595 12c0 2.311 1.001 4.51 2.748 6.031zm5.241-13.447c-1.52 0-2.931.456-4.105 1.238.06.051.12.098.165.15C14.4 7.489 15.405 9.688 15.405 12c0 2.31-1.001 4.507-2.748 6.031-.058.049-.12.098-.181.146 1.177.783 2.588 1.238 4.107 1.238C20.68 19.416 24 16.096 24 12c0-4.094-3.32-7.416-7.416-7.416zM12 6.174c-.096.075-.189.15-.28.231C10.156 7.764 9.169 9.765 9.169 12c0 2.236.987 4.236 2.551 5.595.09.08.185.158.28.232.096-.074.189-.152.28-.232 1.563-1.359 2.551-3.359 2.551-5.595 0-2.235-.987-4.236-2.551-5.595-.09-.08-.184-.156-.28-.231z"], "americanexpress": ["2E77BC", "M16.015 14.378c0-.32-.135-.496-.344-.622-.21-.12-.464-.135-.81-.135h-1.543v2.82h.675v-1.027h.72c.24 0 .39.024.478.125.12.13.104.38.104.55v.35h.66v-.555c-.002-.25-.017-.376-.108-.516-.06-.08-.18-.18-.33-.234l.02-.008c.18-.072.48-.297.48-.747zm-.87.407l-.028-.002c-.09.053-.195.058-.33.058h-.81v-.63h.824c.12 0 .24 0 .33.05.098.048.156.147.15.255 0 .12-.045.215-.134.27zM20.297 15.837H19v.6h1.304c.676 0 1.05-.278 1.05-.884 0-.28-.066-.448-.187-.582-.153-.133-.392-.193-.73-.207l-.376-.015c-.104 0-.18 0-.255-.03-.09-.03-.15-.105-.15-.21 0-.09.017-.166.09-.21.083-.046.177-.066.272-.06h1.23v-.602h-1.35c-.704 0-.958.437-.958.84 0 .9.776.855 1.407.87.104 0 .18.015.225.06.046.03.082.106.082.18 0 .077-.035.15-.08.18-.06.053-.15.07-.277.07zM0 0v10.096L.81 8.22h1.75l.225.464V8.22h2.043l.45 1.02.437-1.013h6.502c.295 0 .56.057.756.236v-.23h1.787v.23c.307-.17.686-.23 1.12-.23h2.606l.24.466v-.466h1.918l.254.465v-.466h1.858v3.948H20.87l-.36-.6v.585h-2.353l-.256-.63h-.583l-.27.614h-1.213c-.48 0-.84-.104-1.08-.24v.24h-2.89v-.884c0-.12-.03-.12-.105-.135h-.105v1.036H6.067v-.48l-.21.48H4.69l-.202-.48v.465H2.235l-.256-.624H1.4l-.256.624H0V24h23.786v-7.108c-.27.135-.613.18-.973.18H21.09v-.255c-.21.165-.57.255-.914.255H14.71v-.9c0-.12-.018-.12-.12-.12h-.075v1.022h-1.8v-1.066c-.298.136-.643.15-.928.136h-.214v.915h-2.18l-.54-.617-.57.6H4.742v-3.93h3.61l.518.602.554-.6h2.412c.28 0 .74.03.942.225v-.24h2.177c.202 0 .644.045.903.225v-.24h3.265v.24c.163-.164.508-.24.803-.24h1.89v.24c.194-.15.464-.24.84-.24h1.176V0H0zM21.156 14.955c.004.005.006.012.01.016.01.01.024.01.032.02l-.042-.035zM23.828 13.082h.065v.555h-.065zM23.865 15.03v-.005c-.03-.025-.046-.048-.075-.07-.15-.153-.39-.215-.764-.225l-.36-.012c-.12 0-.194-.007-.27-.03-.09-.03-.15-.105-.15-.21 0-.09.03-.16.09-.204.076-.045.15-.05.27-.05h1.223v-.588h-1.283c-.69 0-.96.437-.96.84 0 .9.78.855 1.41.87.104 0 .18.015.224.06.046.03.076.106.076.18 0 .07-.034.138-.09.18-.045.056-.136.07-.27.07h-1.288v.605h1.287c.42 0 .734-.118.9-.36h.03c.09-.134.135-.3.135-.523 0-.24-.045-.39-.135-.526zM18.597 14.208v-.583h-2.235V16.458h2.235v-.585h-1.57v-.57h1.533v-.584h-1.532v-.51M13.51 8.787h.685V11.6h-.684zM13.126 9.543l-.007.006c0-.314-.13-.5-.34-.624-.217-.125-.47-.135-.81-.135H10.43v2.82h.674v-1.034h.72c.24 0 .39.03.487.12.122.136.107.378.107.548v.354h.677v-.553c0-.25-.016-.375-.11-.516-.09-.107-.202-.19-.33-.237.172-.07.472-.3.472-.75zm-.855.396h-.015c-.09.054-.195.056-.33.056H11.1v-.623h.825c.12 0 .24.004.33.05.09.04.15.128.15.25s-.047.22-.134.266zM15.92 9.373h.632v-.6h-.644c-.464 0-.804.105-1.02.33-.286.3-.362.69-.362 1.11 0 .512.123.833.36 1.074.232.238.645.31.97.31h.78l.255-.627h1.39l.262.627h1.36v-2.11l1.272 2.11h.95l.002.002V8.786h-.684v1.963l-1.18-1.96h-1.02V11.4L18.11 8.744h-1.004l-.943 2.22h-.3c-.177 0-.362-.03-.468-.134-.125-.15-.186-.36-.186-.662 0-.285.08-.51.194-.63.133-.135.272-.165.516-.165zm1.668-.108l.464 1.118v.002h-.93l.466-1.12zM2.38 10.97l.254.628H4V9.393l.972 2.205h.584l.973-2.202.015 2.202h.69v-2.81H6.118l-.807 1.904-.876-1.905H3.343v2.663L2.205 8.787h-.997L.01 11.597h.72l.26-.626h1.39zm-.688-1.705l.46 1.118-.003.002h-.915l.457-1.12zM11.856 13.62H9.714l-.85.923-.825-.922H5.346v2.82H8l.855-.932.824.93h1.302v-.94h.838c.6 0 1.17-.164 1.17-.945l-.006-.003c0-.78-.598-.93-1.128-.93zM7.67 15.853l-.014-.002H6.02v-.557h1.47v-.574H6.02v-.51H7.7l.733.82-.764.824zm2.642.33l-1.03-1.147 1.03-1.108v2.253zm1.553-1.258h-.885v-.717h.885c.24 0 .42.098.42.344 0 .243-.15.372-.42.372zM9.967 9.373v-.586H7.73V11.6h2.237v-.58H8.4v-.564h1.527V9.88H8.4v-.507"], "hdfcbank": ["004B8D", "M.572 0v10.842h3.712V4.485h6.381V0Zm12.413 0v4.485h6.383v6.357h4.06V0Zm-4.64 8.53v6.938h6.963V8.53ZM.572 13.153V24h10.093v-4.486h-6.38v-6.361zm18.796 0v6.361h-6.383V24h10.443V13.153Z"], "icicibank": ["AE282E", "M21.9258 2.0961C19.279-1.6476 12.698-.2426 7.2138 5.2416c-5.484 5.475-7.7865 12.9625-5.1397 16.7062.8728 1.2386 2.1837 1.902 3.7386 2.0522 1.0516.0078 1.9129-1.1846 2.6158-2.7774.7252-1.6678 1.1694-3.218 1.5138-4.6592.5077-2.2934.544-3.934.29-4.2786-.435-.5801-1.4321-.435-2.5561.2176-.544.2991-1.26.0997-.408-.9336.8612-1.0425 4.2605-3.5625 5.4933-3.9523 1.3415-.3898 2.8734.136 2.3568 1.6226-.3706 1.0847-5.0473 13.486-1.596 12.2719 1.1049-.747 2.205-1.6497 3.2639-2.7086 5.4841-5.475 7.7865-12.9625 5.1396-16.7063zm-5.3662 3.209c-1.0969 1.0968-2.52 1.4865-3.1364.852-.6617-.6345-.272-2.0577.8249-3.1726 1.1058-1.115 2.529-1.4594 3.1454-.834.6345.6436.2448 2.0487-.834 3.1545z"], "axisbank": ["971A4D", "M11.978 1.596 0 22.404h7.453l8.265-14.369Zm.027 12.896 4.533 7.903H24l-4.533-7.903z"]};
const PI=k=>html`<span class="pmi" title=${k}><svg viewBox="0 0 24 24" width="15" height="15" fill=${"#"+PAYI[k][0]}><path d=${PAYI[k][1]}/></svg></span>`;
function Posted({go,s,open}){





 const n=s.vids.length;const name=s.product.name||'your product';
 return html`<div class="view enter-up" key="posted">
  <div class="phero">
   <div class="radar">
    <div class="ycore">${typeof s.brand.logo==='string'?html`<img src=${s.brand.logo} alt="Your brand logo"/>`:html`<b>${(s.product.name||'Your brand').slice(0,2).toUpperCase()}</b>`}</div></div>
   <div class="pstat">${I('check',15,'#fff',3)} Brief posted · money held safely in Ybex</div>
  </div>
  <div class="scroll" style="padding-top:18px;padding-bottom:190px!important">
   <div style="font:800 25px/1.2 'DM Sans';letter-spacing:-.4px">Ybex is on it</div>
   <div class="psub" style="font-size:14.5px;margin-top:6px">${s.split==='diff'&&n>1?`Your ${n} briefs are live, 1 creator each.`:`Your brief for ${name} is live${n>1?` (${n} videos)`:''}.`} We're matching it to the right creators now and will notify you when someone claims it.</div>
   <div class="ltl">
    ${[['done','Brief posted','Just now · money is safe in Ybex hold'],['cur','Ybex is finding creators','Usually claimed within 24 hours'],['','Creator shoots and uploads','Checked for 1080p, shape and length'],['','You review','Ask for changes or approve'],['','Creator gets paid','Only after you approve']].map((x,i,arr)=>html`<div class=${'lrow '+x[0]} style=${`animation-delay:${.2+i*.1}s`}>
     <span class="lic">${x[0]==='done'?I('check',13,'#fff',3.4):x[0]==='cur'?html`<i class="ldot"></i>`:i+1}</span>${i<arr.length-1&&html`<span class="lln"></span>`}
     <div><b>${x[1]}</b><span>${x[2]}</span></div>${x[0]==='cur'&&html`<span class="tag v" style="margin-left:auto">Now</span>`}</div>`)}
   </div>
   <button type="button" class="cxlink" style="color:#6B7280;font-weight:600" onClick=${()=>ADP.nav('/brand/ugc/briefs?tab=briefs')}>Need to cancel? Open the brief in My briefs</button>
  </div>
  <div class="dock"><div class="btns" style="flex-direction:column"><button type="button" class="btn p" style="flex:none;width:100%" onClick=${()=>ADP.nav('/brand/ugc/briefs?tab=briefs')}>Go to My briefs ${I('chev',18)}</button></div></div></div>`;
}
function More({label,sub,count,children}){const [o,setO]=useState(count>0);
 return html`<div><button type="button" class=${'more'+(o?' open':'')} aria-expanded=${o} onClick=${()=>setO(!o)}><span style="flex:1;text-align:left"><b>${label}</b><span>${sub}</span></span>${count>0&&html`<span class="tag v">${count} added</span>`}<span class="mch">${I('down',18)}</span></button>
 ${o&&html`<div class="enter-up">${children}</div>`}</div>`}
function Clarity({c}){const lvl=c.pct>=90?['Great','var(--grn)']:c.pct>=70?['Good','#65A30D']:['Basic','#D97706'];
 return html`<div class="clar"><div class="row"><span style="font:700 13px 'DM Sans'">Brief clarity · <span style=${'color:'+lvl[1]}>${lvl[0]}</span></span><b key=${c.pct} style="font:800 13px 'DM Sans';animation:ybw-pop2 .35s">${c.pct}%</b></div>
 <i><b style=${`width:${c.pct}%;background:${lvl[1]}`}></b></i>${c.tip&&html`<span>Tip: ${c.tip} — clearer briefs get better videos.</span>`}</div>`}
function CitySheet({cur,on}){const [q,setQ]=useState('');const list=CITIES.filter(c=>c.toLowerCase().includes(q.toLowerCase()));
 return html`<h3>Creator city</h3><p class="sd">Pick “Anywhere” for the fastest claims.</p><div class="pre" style="margin-bottom:6px"><span>${I('search',16,'#9CA3AF')}</span><input class="inp" style="padding-left:40px" placeholder="Search city" value=${q} onInput=${e=>setQ(e.target.value)}/></div>
 ${list.map(c=>html`<button type="button" class="opt-line" onClick=${()=>on(c)}>${c}${cur===c&&I('check',18,'var(--v)')}</button>`)}${!list.length&&html`<div class="psub" style="padding:14px 0">No city found. Try another name.</div>`}`}

/* ---------- creator upload (quality gate) ---------- */
const FILES=[{id:'f1',name:'glow_reel_v1.mp4',w:480,h:854,dur:31,size:'18 MB'},{id:'f2',name:'glow_reel_wide.mp4',w:1920,h:1080,dur:30,size:'62 MB'},{id:'f3',name:'glow_reel_final.mp4',w:1080,h:1920,dur:31,size:'71 MB'}];
function briefOf(s){const v=s.vids[0];const filled=!!v.plan;
 return {len:+(v.len||30),shape:v.shape||'portrait',lang:v.lang||'Hinglish',where:(WHERE.find(w=>w.id===(v.where||'home'))||WHERE[0]).n,
  pname:s.product.name||'Glow Vitamin C Serum',phys:s.product.type==='physical',line:s.brand.lines[0]||(s.real?'':'Use code GLOW10 for 10% off'),wearSet:!!s.creator.wear||!s.real,
  pos:(LOGOPOS.find(l=>l.id===s.brand.pos)||LOGOPOS[0]).n,wear:(WEAR.find(w=>w.id===(s.creator.wear||'smart'))||WEAR[0]).n,voice:!!s.product.voice||!filled,filled}}
function checklist(b){const l=[];if(b.pos!=='No logo')l.push(['logo','Logo placed',b.pos==='End card only'?'On the end card':b.pos+' of the video']);
 if(b.phys)l.push(['label','Product label visible','Brand name readable on screen']);
 if(b.line)l.push(['line','Said the required line','“'+b.line+'”']);if(b.wearSet)l.push(['wear','Wearing what was asked',b.wear]);l.push(['name','Said the product name correctly',b.pname+(b.voice?' · listen to the brand':'')]);return l}
function VidDrop({onPick}){const [g,setG]=useState(false);
 return html`<button type="button" class=${'vdz'+(g?' go':'')} onClick=${()=>{if(g)return;setG(true);setTimeout(()=>{onPick();setG(false)},620)}}>
  <span class="vdst"><span class="vdbk"></span>${['/ugc/ugc-goal/howto.jpg','/ugc/ugc-goal/review.jpg','/ugc/ugc-goal/unbox.jpg'].map((src,k)=>html`<span class=${'vdc c'+k}><img src=${src} alt=""/><i></i><em>0:30</em></span>`)}<span class="vdfold"><span>Your video goes here</span></span></span>
  <b>Drop your video here</b><small>MP4 or MOV · Full HD 1080p or better</small>
  <span class="vdbtn">${I('up',16,'#fff',2.6)} Choose video</span><span class="upzai">Auto quality check in 5 sec</span></button>`}
function VidFly({f}){const [p,setP]=useState(0);useEffect(()=>{const t0=performance.now();let r;const st=()=>{const k=Math.min(1,(performance.now()-t0)/1250);setP(Math.round(k*100));if(k<1)r=requestAnimationFrame(st)};r=requestAnimationFrame(st);return()=>cancelAnimationFrame(r)},[]);
 return html`<div class="vdf2"><div class="vdf2s"><span class="vdf2b"></span><span class="vdf2c"><img src="/ugc/ugc-goal/review.jpg" alt=""/><i></i></span><span class="vdf2f"><span>${p<100?'Uploading…':'Uploaded'}</span></span></div>
  <div class="vdf2r"><span>${f.name}</span><b>${p}%</b></div><div class="vdf2bar"><i style=${'width:'+p+'%'}></i></div></div>`}
function CreatorUpload({s,up,go,open,say,scRef,P$}){
 const b=briefOf(s);const u=s.up;const setU=f=>up(x=>({up:{...x.up,...f}}));
 const list=checklist(b);const ticked=list.filter(c=>u.ticks[c[0]]).length;
 /* Ravi 21 Dec: raw clips — creator pastes a Drive / Dropbox link OR uploads the files */
 const ed=(cBrief(s).edit||{}).id;const wantRaw=ed==='raw'||ed==='both';const rw=u.raw||{mode:'link',link:'',files:[]};const setRw=f=>setU({raw:{...rw,...f}});
 const rawLinkOk=/^https?:\/\/[^\s/]+\.[^\s]{2,}/i.test((rw.link||'').trim());const rawOk=!wantRaw||(rw.mode==='link'?rawLinkOk:rw.files.length>0&&!rw.files.some(f=>f.busy));
 const allOk=u.phase==='ok'&&ticked===list.length&&rawOk;
 const addRaw=()=>pickFiles({accept:'video/*,image/*',multiple:true}).then(fs=>{if(!fs||!fs.length)return;const add=[...fs].slice(0,20-rw.files.length).map(f=>({name:f.name,size:f.size,busy:true,f}));setRw({files:[...rw.files,...add]});
  add.forEach(x=>A.uploadRawClip(s.order&&s.order.id,x.f).then(r=>up(y=>{const R=y.up.raw||rw;return {up:{...y.up,raw:{...R,files:R.files.map(z=>z===x||z.name===x.name&&z.busy?{...z,busy:false,url:r.url}:z)}}}})).catch(()=>{up(y=>{const R=y.up.raw||rw;return {up:{...y.up,raw:{...R,files:R.files.filter(z=>z.name!==x.name)}}}});say('Couldn’t upload '+x.name+'. Try again.','alert')}))});
 const mb=n=>n>=1e9?(n/1e9).toFixed(1)+' GB':Math.max(1,Math.round(n/1e6))+' MB';
 const [err,setErr]=useState('');const [pct,setPct]=useState(0);const real=!!s.order;
 const run=f=>{setErr('');setU({file:f,phase:'uploading',checks:[],ticks:{},sent:false});setTimeout(()=>up(x=>({up:{...x.up,phase:'checking'}})),1300);
  const res=f.known===false?[['res','Quality','Your phone couldn’t read this video here. The brand will check it.',true]]:[['res','Resolution',f.h>=1080&&f.w>=1080||Math.min(f.w,f.h)>=1080?`${Math.min(f.w,f.h)}p · Full HD`:`${Math.min(f.w,f.h)}p`,Math.min(f.w,f.h)>=1080],
   ['shape','Shape',(f.h>f.w?'Portrait 9:16':'Landscape 16:9'),(f.h>f.w)===(b.shape==='portrait')],
   ...(f.dur&&f.known!==false&&(!real||cBrief(s).edit.id==='edited')?[['len','Length',`${f.dur} sec (asked ${b.len} sec)`,Math.abs(f.dur-b.len)<=3]]:[])];
  res.forEach((r,i)=>setTimeout(()=>up(x=>({up:{...x.up,checks:[...x.up.checks,r]}})),1900+i*650));
  setTimeout(()=>up(x=>({up:{...x.up,phase:(buzz(res.every(r=>r[3])?'ok':'err'),res.every(r=>r[3])?'ok':'bad')}})),1900+res.length*650+150)};
 const badMsg=()=>{const f=u.file;const r=u.checks.find(c=>!c[3]);if(!r)return null;
  if(r[0]==='res')return['This video is '+Math.min(f.w,f.h)+'p','The brand needs Full HD (1080p). Export again in 1080p and upload.'];
  if(r[0]==='shape')return['Wrong shape',b.shape==='portrait'?'This video is landscape. The brand asked for portrait 9:16 for Reels. Shoot or crop it vertically and upload.':'This video is portrait. The brand asked for landscape 16:9. Shoot it sideways and upload.'];
  return['Wrong length','This video is '+f.dur+' sec. The brand asked for '+b.len+' sec (±3 sec). Trim it and upload.']};
 const pick=()=>real?pickFiles({accept:'video/*'}).then(async fs=>{const raw=fs&&fs[0];if(!raw)return;const bad=!(/^video\//.test(raw.type||'')||/\.(mp4|mov|m4v|webm|3gp)$/i.test(raw.name||''))?'That file is not a video. Pick the video you shot.':raw.size<150*1024?'That file is too small to be your video. Pick the full video.':raw.size>400*1024*1024?'This video is over 400 MB. Export it at 1080p and try again.':'';if(bad){setErr(bad);say(bad,'alert');return}const m=await A.probeVideo(raw);run({name:raw.name,size:A.fileSize(raw.size),w:m.w,h:m.h,dur:m.dur,known:m.known,raw})}):open({render:cl=>html`<h3>Choose video</h3><p class="sd">Demo files — try each one to see the checks.</p>${FILES.map(f=>html`<button type="button" class="file" onClick=${()=>{cl();setTimeout(()=>run(f),250)}}><span class="fi"></span><div style="flex:1"><b>${f.name}</b><span>${Math.min(f.w,f.h)}p · ${f.h>f.w?'portrait':'landscape'} · ${f.dur} sec · ${f.size}</span></div>${I('chev',18,'#9CA3AF')}</button>`)}`});
 const send=()=>{if(u.sending)return;setPct(0);setU({sending:true});if(!real){setTimeout(()=>{setU({sending:false,sent:true});say('Sent to the brand')},1200);return}
  A.submitOrderVideo(s.order.id,u.file.raw,'',p=>setPct(p),wantRaw?(rw.mode==='link'?{link:rw.link.trim()}:{files:rw.files.filter(f=>f.url).map(f=>({name:f.name,path:f.url,size:f.size}))}):null).then(()=>{setU({sending:false,sent:true});say('Sent to the brand')}).catch(e=>{const d=e&&e.response&&e.response.data;const m=A.errText(e,'Couldn’t send the video. Check your internet and try again.');setErr(m);setU({sending:false});say(m,'alert');if(d&&/ORDER_(EXPIRED|CLOSED)/.test(String(d.code||d.error||'')))setTimeout(()=>(ADP.back||ADP.nav)('/creator/ugc/orders'),1800)})};
 if(u.sent)return html`<${CSent} s=${s} go=${go} P$=${P$}/>`;
 const bm=u.phase==='bad'&&badMsg();
 return html`<div class=${'view enter-'+s.dir} key="cu"><div class="top"><div class="toprow"><button type="button" class="icbtn" aria-label="Back" onClick=${()=>go(s.rv&&s.rv.asked&&real?'c_changes':'c_ws','b')}>${I('back',20)}</button><div class="ttl"><b>Upload video</b><span>${BN(s)} · Order ${OID(s)}</span></div><span class="tag g">${I('lock',11)} ₹ held</span></div></div>
 <div class="scroll" ref=${scRef}>
  <div class="card"><div class="lbl"><b>The brand asked for</b>${!b.filled&&html`<span class="opt">Sample brief</span>`}</div><div class="mchips">${[b.len+' sec',b.shape==='portrait'?'Portrait 9:16':'Landscape',b.lang,b.where,'1080p+'].map(t=>html`<span class="mchip">${t}</span>`)}</div></div>
  <div class="card"><div class="lbl"><b>Your video</b>${u.phase==='ok'&&html`<span class="sec-ok">${I('check',12,'#fff',3.5)}</span>`}</div>
   ${!u.file?html`<${VidDrop} onPick=${pick}/>`
   :html`<div class="file" style="margin:0 0 6px"><span class="fi"></span><div style="flex:1;min-width:0"><b>${u.file.name}</b><span>${u.file.size}</span></div><button type="button" class="edit" onClick=${pick}>Change</button></div>
    ${u.phase==='uploading'&&html`<${VidFly} f=${u.file}/>`}
    ${(u.phase==='checking'||u.phase==='ok'||u.phase==='bad')&&html`<div class=${'upscan '+u.phase}>${u.file&&u.file.raw?html`<${LocalVid} f=${u.file.raw}/>`:html`<img src="/ugc/ugc-goal/review.jpg" alt=""/>`}${u.phase==='checking'&&html`<i class="scanl"></i>`}<span>${u.phase==='checking'?'Checking your video…':u.phase==='ok'?'✓ Looks great':'Needs a fix'}</span></div>`}
    <div>${u.checks.map(c=>html`<div class="qc" style="animation:ybw-inUp .3s"><span class="st" style=${'background:'+(c[3]?'#ECFDF5':'#FEF2F2')}>${I(c[3]?'check':'x',14,c[3]?'#059669':'#DC2626',3)}</span><div style="flex:1">${c[1]}<small>${c[2]}</small></div></div>`)}
    ${u.phase==='checking'&&html`<div class="qc"><span class="st"><span class="qspin"></span></span><div>Checking video…</div></div>`}</div>
    ${bm&&html`<div class="bad" style="margin-top:10px"><b>${bm[0]}</b><p>${bm[1]}</p><button type="button" class="btn p" style="width:100%;margin-top:12px;height:46px;font-size:14.5px" onClick=${pick}>${I('up',17)} Upload another video</button></div>`}`}
  </div>
  ${wantRaw&&html`<div class="card"><div class="lbl"><div><b>Raw clips</b><div class="psub">${ed==='raw'?'The brand edits it themselves — send all your clips.':'The brand also asked for your unedited clips.'}</div></div>${rawOk&&html`<span class="sec-ok">${I('check',12,'#fff',3.5)}</span>`}</div>
   <div class="seg3" style="margin:4px 0 10px">${[['link','Paste a link'],['files','Upload files']].map(o=>html`<button type="button" class=${rw.mode===o[0]?'on':''} onClick=${()=>setRw({mode:o[0]})}>${o[1]}</button>`)}</div>
   ${rw.mode==='link'?html`<div class="pre"><span>${I('link',16,'#9CA3AF')}</span><input class="inp" style="padding-left:40px" inputmode="url" placeholder="Google Drive, Dropbox or WeTransfer link" value=${rw.link} onInput=${e=>setRw({link:e.target.value.trim()})}/></div>
    <div class="psub" style="margin-top:6px">${rw.link&&!rawLinkOk?html`<span style="color:#DC2626">That doesn’t look like a link. Copy it again from Drive.</span>`:'Set sharing to “Anyone with the link can view”, or the brand can’t open it.'}</div>`
   :html`${rw.files.map((f,i)=>html`<div class="file" style="margin:0 0 6px"><span class="fi"></span><div style="flex:1;min-width:0"><b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block">${f.name}</b><span>${f.busy?'Uploading…':mb(f.size)+' · uploaded'}</span></div>${f.busy?html`<span class="qspin"></span>`:html`<button type="button" class="edit" onClick=${()=>setRw({files:rw.files.filter((_,k)=>k!==i)})}>Remove</button>`}</div>`)}
    <button type="button" class="btn o" style="width:100%;height:44px" onClick=${addRaw}>${I('up',16)} ${rw.files.length?'Add more clips':'Choose clips'}</button>
    <div class="psub" style="margin-top:6px">Up to 20 files. Big files? Use a Drive link instead — it’s faster.</div>`}
  </div>`}
  ${u.phase==='ok'&&html`<div class="card enter-up"><div class="lbl"><div><b>Before you send</b><div class="psub">From the brand's brief. Tick each one.</div></div><span class="tag v">${ticked}/${list.length}</span></div>
   ${list.map(c=>html`<button type="button" class=${'check'+(u.ticks[c[0]]?' on':'')} onClick=${()=>{buzz('tick');setU({ticks:{...u.ticks,[c[0]]:!u.ticks[c[0]]}})}}><span class="cbox">${I('check',15,'#fff',3.5)}</span><div style="flex:1"><b>${c[1]}</b><span>${c[2]}</span></div>${c[0]==='name'&&b.voice&&html`<span class="icbtn" style="width:34px;height:34px;background:var(--vl);box-shadow:none" role="button" aria-label="Listen" onClick=${e=>{e.stopPropagation();say('Playing: “'+b.pname+'”')}}>${IF('play',14,'var(--v)')}</span>`}</button>`)}</div>`}
  <div style="height:96px" aria-hidden="true"></div>
 </div>
 ${err&&html`<div class="bad" role="alert" style="margin:0 16px 8px"><p style="margin:0">${err}</p></div>`}<div class="bottom"><div class="btns"><${Ripple} cls=${'btn p'+(allOk?'':' dim')} onClick=${()=>{if(allOk)send();else if(u.phase!=='ok')say(u.file?'Fix the video first':'Choose your video first','alert');else if(ticked<list.length)say(`Tick ${list.length-ticked} more to send`,'alert');else say(rw.mode==='link'?'Add the link to your raw clips':'Add your raw clips','alert')}}>${u.sending?html`<span style="display:flex;align-items:center;gap:8px"><span class="spin"></span>${real?(pct>0&&pct<1?'Sending '+Math.round(pct*100)+'%':pct>=1?'Almost done…':'Sending…'):''}</span>`:html`<span style="display:flex;flex-direction:column;align-items:center;line-height:1.1">Send to brand${!allOk&&u.phase==='ok'?html`<span class="need">${list.length-ticked} left to tick</span>`:null}</span>`}<//></div></div></div>`;
}


/* ---- chat (brand view) — same look as the live app chat; only "Share script" changes ---- */
function ChatScreen({s,go,open,say}){const b=cBrief(s);const [sent,setSent]=useState(null);const [full,setFull]=useState(false);
 const sendTxt=v=>{if(!v.trim())return;setSent({kind:'text',text:v.trim(),at:'Just now'});say('Script sent to the creator')};
 const choose=()=>open({render:cl=>html`<h3>${sent?'Update script':'Share script'}</h3><p class="sd">${b.pname} · UGC video. How do you want to share it?</p>
   <div class="qalt2" style="margin-top:22px">
    <button type="button" class="qfo" aria-label="Upload a file" onClick=${()=>{cl();setTimeout(()=>open({render:c2=>html`<${FolderDrop} title="Upload the script" sub="PDF or Word doc. The creator sees it in this chat." names=${[['glow-serum-script.pdf','180 KB']]} onDone=${f=>{c2();setSent({kind:'file',file:f[0][0],size:f[0][1],at:'Just now'});say('Script sent to the creator')}}/>`}),260)}}><span class="qfob"></span><span class="qfpp a"></span><span class="qfpp b"></span><span class="qff"><b>Upload a file</b><small>Script as PDF or Doc</small></span></button>
    <button type="button" class="qnote" onClick=${()=>{cl();setTimeout(()=>setFull(true),220)}}><span class="qnh"><i></i>Notes</span><svg class="qwr" viewBox="0 0 78 34" aria-hidden="true"><text x="78" y="25" text-anchor="end">Script</text></svg><b>Write it here</b><small>Type the script yourself</small>${PENCIL}</button></div>
   <p class="sd" style="margin-top:16px;font-size:12px">Offer codes, prices and % off are fine here. Phone numbers and WhatsApp links can't be shared.</p>`});
 return html`<div class="lch view enter-${s.dir}" key="chat">
  <div class="lchh"><button type="button" class="lchb" aria-label="Back" onClick=${()=>go('home','b')}>${I('back',20)}</button>
   <span class="lcha"><img src="/ugc/ugc-who/woman.jpg" alt=""/><i></i></span><span class="lchn"><b>Riya Sharma</b><small>${b.pname} · UGC</small></span></div>
  <div class="lchpay">${I('lock',12,'#047857',2.6)} Payment secured with Ybex · released after you approve</div>
  <div class="lchm">
   <div class="lchd">Today</div>
   <div class="lb in">Hi! Excited to work on this 🙌<small>10:02 AM</small></div>
   <div class="lchsys">${I('check',12,'#047857',3)} Agreement signed by both</div>
   <div class="lb out">Welcome Riya! Product ships today.<small>10:05 AM ✓✓</small></div>
   <div class="lchsys">${I('lock',12,'#047857',2.6)} Payment secured</div>
   <div class="lsc">
    <div class="lsch"><span>${sent?'SCRIPT SHARED 📝':'NEXT STEP · SHARE SCRIPT 📝'}</span>${sent&&html`<em>v1 · ${sent.at}</em>`}</div>
    ${sent?(sent.kind==='text'?html`<div class="lscp">${sent.text}</div>`:html`<div class="lscf"><span>PDF</span><b>${sent.file}</b><small>${sent.size}</small></div>`)
     :html`<b class="lsct">Send the script to the creator</b><p class="lscs">Offer codes, prices and % off are fine here.</p>`}
    <div class="lscb">${sent&&html`<button type="button" class="o" onClick=${()=>say('Opening script')}>Read full script</button>`}<button type="button" class="p" onClick=${choose}>${sent?'Update script':'📝 Share script'}</button></div></div>
  </div>
  <div class="lchin"><button type="button" aria-label="Attach">${I('plus',20,'#6B7280',2.2)}</button><div>Type a message…</div><span class="lchsend">${I('up',18,'#fff',2.6)}</span></div>
  ${full&&html`<${Portal}>${html`<${TypeFull} value=${sent&&sent.kind==='text'?sent.text:''} cta="Send script" onInput=${()=>{}} onClose=${()=>setFull(false)} onNext=${()=>setFull(false)} onSend=${v=>{setFull(false);sendTxt(v)}}/>`}<//>`}
 </div>`}

/* ---- ad end card: creators turn into a QR ---- */
const QRM=(()=>{const [n,b]='29:1111111011111110100000111111110000010000101110011101000001101110100101001001000010111011011101010111000010010101110110111010110010000110001011101100000101101100011010010000011111111010101010101010111111100000000100011011000000000000100010111100010000011111110010111010000000110101000101111111100111010100001100100100001000110010100101001101101110110111001110110111101011010001001100101010110000100101111111000100111000111100100100011010100010001110101100010100001100010010000101000001010000010110101011100111010100011110110001001000001000110010011010100111001011100100110110100011111110100110111110111111110010000000011001000010110001000111111110111011110011101011101100000100110110110011000100001011101010011100000111111101010111010001110101010000000010101110100100100011010100011111000001001001110011010000101111111110101111111010111000010'.split(':');return{n:+n,b}})();
function qrMake(N,bits,sprites,rnd){const P=[];for(let r=0;r<N;r++)for(let q=0;q<N;q++)if(bits[r*N+q]==='1')P.push({r,q});
 for(let i=P.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[P[i],P[j]]=[P[j],P[i]]}
 const R=15,C=12,M=R*C;
 P.forEach((p,i)=>{p.rnd=rnd();p.s=sprites[i%sprites.length];p.fd=(p.r<7&&p.q<7)||(p.r<7&&p.q>N-8)||(p.r>N-8&&p.q<7);
  if(i<M){p.rib=true;p.row=Math.floor(i/C);p.col=i%C}else{p.rib=false;p.oa=rnd()*6.2832;p.od=1.2+rnd()*.7}
  p.inn=rnd()});
 return P}
function qrSprites(imgs){return imgs.map(im=>{const k=document.createElement('canvas');k.width=k.height=96;const x=k.getContext('2d');x.save();x.beginPath();x.arc(48,48,42,0,7);x.clip();x.fillStyle='#EDE9FE';x.fillRect(0,0,96,96);
  const s=Math.min(im.width,im.height);x.drawImage(im,(im.width-s)/2,Math.max(0,(im.height-s)*.25),s,s,6,6,84,84);x.restore();x.lineWidth=6;x.strokeStyle='#F4F1FF';x.beginPath();x.arc(48,48,44,0,7);x.stroke();return k})}
function qrDraw(ctx,W,H,T,P,N,k,intro,alphaAll){
 const ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2,cl=x=>Math.max(0,Math.min(1,x));
 const qs=Math.min(W*.68,H*.36),cell=qs/N,ox=(W-qs)/2,oy=H*.46-qs/2,cx=W/2,cy=H*.46,F=W/390;
 const rib=p=>{const yN=p.row/14*2-1,rr=.36+.74*yN*yN,a=p.col/12*6.2832+p.row*.42+T*.32,x=Math.cos(a)*rr,z=Math.sin(a),dep=1/(1.25-z*rr*.42);return{x:cx+x*W*.6*dep,y:cy+yN*H*.37+z*rr*12*F,z,dep}};
 const L=[];
 for(const p of P){let b,fade,ix=1;
  if(p.rib){b=rib(p);fade=.28+.72*cl((b.z+1)/2);
   if(intro<1){ix=ease(cl((intro-p.inn*.45)/.55));const sx=cx+(b.x-cx)*3.4,sy=cy+(b.y-cy)*2.6;b={...b,x:sx+(b.x-sx)*ix,y:sy+(b.y-sy)*ix,dep:b.dep*(1+(1-ix)*1.8),sx,sy};fade*=cl(ix*1.6)}}
  else{b={x:cx+Math.cos(p.oa)*p.od*H*.62,y:cy+Math.sin(p.oa)*p.od*H*.62,z:1,dep:2.4};fade=1}
  const e=ease(cl((k-p.rnd*.32)/.68));if(!p.rib&&e<=0)continue;
  const tx=ox+p.q*cell+cell/2,ty=oy+p.r*cell+cell/2;
  L.push({p,b,e,ix,fade:fade*alphaAll,tx,ty,z:b.z*(1-e)+e*1.5})}
 L.sort((a,b)=>a.z-b.z);
 for(const o of L){const {p,b,e}=o;
  const at=ee=>({x:b.x+(o.tx-b.x)*ee,y:b.y+(o.ty-b.y)*ee});const c=at(e);
  const dot=cl((e-.12)/.38),sz=(15*F*b.dep)*(1-e)+cell*.46*e;
  // motion blur trail (converging)
  if(e>0&&e<.97){for(let j=5;j>=1;j--){const q=at(Math.max(0,e-j*.03));ctx.globalAlpha=o.fade*.07*(6-j)/5;ctx.fillStyle='#8B7CF6';ctx.beginPath();ctx.arc(q.x,q.y,sz*(1-.04*j),0,7);ctx.fill()}}
  // motion blur trail (flying in from outside)
  if(o.ix<1&&o.ix>0&&b.sx!==undefined){for(let j=4;j>=1;j--){const t=j*.07*(1-o.ix);const qx=c.x+(b.sx-c.x)*t,qy=c.y+(b.sy-c.y)*t;ctx.globalAlpha=o.fade*.12*(5-j)/4;ctx.drawImage(p.s,qx-sz,qy-sz,sz*2,sz*2)}}
  if(dot<1){ctx.globalAlpha=o.fade*(1-dot);ctx.drawImage(p.s,c.x-sz,c.y-sz,sz*2,sz*2)}
  if(dot>0){const fd=p.fd?1-cl((k-.9)/.1):1;if(fd>0){ctx.globalAlpha=o.fade*dot*fd;ctx.fillStyle=e>.9?'#3B1C8C':'#6D4AE8';ctx.beginPath();ctx.arc(c.x,c.y,sz,0,7);ctx.fill()}}}
 if(k>.9){ctx.globalAlpha=cl((k-.9)/.1)*alphaAll;ctx.fillStyle='#3B1C8C';
  for(const [r0,q0] of [[0,0],[0,N-7],[N-7,0]]){const x=ox+q0*cell,y=oy+r0*cell;ctx.beginPath();ctx.roundRect(x+cell*.05,y+cell*.05,cell*6.9,cell*6.9,cell*2);ctx.roundRect(x+cell*1.05,y+cell*1.05,cell*4.9,cell*4.9,cell*1.3);ctx.fill('evenodd');ctx.beginPath();ctx.roundRect(x+cell*2.05,y+cell*2.05,cell*2.9,cell*2.9,cell*.9);ctx.fill()}}
 ctx.globalAlpha=1;return{qs,ox,oy,cell}}
function AdQR({go}){const cv=useRef();const [ph,setPh]=useState(0);
 useEffect(()=>{const c=cv.current,ctx=c.getContext('2d');let raf,t0=performance.now(),lastPh=-1,P=null;let seed=11;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  const srcs=CREATOR_POOL.slice(0,8);
  Promise.all(srcs.map(src=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src}))).then(ims=>{P=qrMake(QRM.n,QRM.b,qrSprites(ims.filter(Boolean)),rnd)});
  const fit=()=>{const d=Math.min(2,window.devicePixelRatio||1);c.width=c.offsetWidth*d;c.height=c.offsetHeight*d;ctx.setTransform(d,0,0,d,0,0)};fit();
  const ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2,cl=x=>Math.max(0,Math.min(1,x));
  const draw=now=>{const W=c.offsetWidth,H=c.offsetHeight;ctx.clearRect(0,0,W,H);
   if(P){const T=((now-t0)/1000)%11,intro=cl(T/1.8),k=T<4.2?0:T<6.4?(T-4.2)/2.2:1,al=T<10.2?1:1-cl((T-10.2)/.6);
    qrDraw(ctx,W,H,(now-t0)/1000,P,QRM.n,k,intro,al);const nph=k>=.99&&al>.5?1:0;if(nph!==lastPh){lastPh=nph;setPh(nph)}}
   raf=requestAnimationFrame(draw)};raf=requestAnimationFrame(draw);
  return()=>cancelAnimationFrame(raf)},[]);
 return html`<div class=${'adq view enter-up'+(ph?' on':'')} key="adq"><canvas ref=${cv}></canvas>
  <div class="adqt"><small>Get the Ybex app</small><b>Scan to download</b></div>
  <div class="adqtr">Trusted by <b>3.2 lakh+ creators</b> · <b>80+ brands</b></div>
  <div class="adqb"><div class="adqs"><i>${SI('appstore',22)}<span><small>Download on the</small><b>App Store</b></span></i><i>${SI('play',20)}<span><small>Get it on</small><b>Google Play</b></span></i></div></div></div>`}

/* ---------- quick brief (brand) ---------- */
const GOALS=[{id:'review',n:'Honest review',s:'Tries it, shares real thoughts',img:'/ugc/ugc-goal/review.jpg',len:'30',where:'home'},
 {id:'unbox',n:'Unboxing',s:'First look, opening the box',img:'/ugc/ugc-goal/unbox.jpg',len:'30',where:'home'},
 {id:'howto',n:'How to use',s:'Step-by-step demo',img:'/ugc/ugc-goal/howto.jpg',len:'60',where:'home'},
 {id:'app',n:'App / service demo',s:'Shows your app on screen',img:'/ugc/ugc-goal/app.jpg',len:'30',where:'any',app:true}];
function QTop({n,back,title,sub}){return html`<div class="top"><div class="toprow"><button type="button" class="icbtn" aria-label="Back" onClick=${back}>${I('back',20)}</button>
 <div class="ttl"><b>New UGC brief</b><span>Step ${n} of 4 · about ${[0,2,1,1,1][n]} min</span></div><span style="width:40px"></span></div>
 <div class="qbar">${[1,2,3,4].map(i=>html`<i class=${i<n?'d':i===n?'c':''}></i>`)}</div></div>`}
function QGoal({s,up,go}){const pick=g=>{up(x=>({goal:g.id,quick:true,product:{...x.product,type:g.app?'app':x.product.type},vids:x.vids.map(v=>({...v,len:g.len,where:g.where,shape:'portrait',lang:v.lang||'Hinglish',edit:v.edit||'edited',deliv:v.deliv||48}))}));setTimeout(()=>go('q2','f'),280)};
 return html`<div class=${'view enter-'+s.dir} key="q1">${html`<${QTop} n=${1} back=${()=>go('home','b')}/>`}<div class="scroll">
  <div class="qh">What should the video do?</div><div class="qs">Pick one — we fill in the rest for you.</div>
  <div class="qg">${GOALS.map(g=>html`<button type="button" class=${'qgt'+(s.goal===g.id?' on':'')} onClick=${()=>pick(g)}><img src=${g.img} alt=""/><span class="qgo"></span><b>${g.n}</b><small>${g.s}</small>${s.goal===g.id&&html`<span class="qck">${I('check',13,'#fff',3.4)}</span>`}</button>`)}</div>
  <button type="button" class="cxlink" style="color:#6B7280;text-decoration:none;font-weight:600" onClick=${()=>{up(()=>({quick:false}));go('s1','f')}}>I want to set everything myself →</button>
 </div></div>`}
function QProduct({s,up,go,say}){const p=s.product;const [ph,setPh]=useState(p.name?'done':'idle');const [link,setLink]=useState(p.link||'');const [stepTxt,setStepTxt]=useState('');
 const fill=()=>{if(link.length<6&&!p.name){setLink('glowbotanics.in/serum')}setPh('load');const st=['Opening the page…','Found the product name and price','Picking the best photos','Writing key points'];st.forEach((t,i)=>setTimeout(()=>setStepTxt(t),i*450));
  setTimeout(()=>{up(x=>({product:{...x.product,type:x.goal==='app'?'app':'physical',name:'Glow Vitamin C Serum',cat:'Beauty › Skincare',price:'799',photos:[1,2,3],link:'glowbotanics.in/serum',benefits:['Brighter skin in 7 days','Light, not sticky'],get:x.product.get||'ship'},brand:{...x.brand,logo:true}}));setPh('done')},1900)};
 const setP=(k,v)=>up(x=>({product:{...x.product,[k]:v}}));
 return html`<div class=${'view enter-'+s.dir} key="q2"><${QTop} n=${2} back=${()=>go('q1','b')}/><div class="scroll" style="padding-bottom:120px!important">
  <div class="qh">Your product</div><div class="qs">Paste a link and we fill it in — or add it yourself in 30 seconds.</div>
  ${(ph==='idle'||ph==='load')&&html`<div class="qlink"><span>${I('link',17,'#9CA3AF')}</span><input class="inp" placeholder="yourbrand.com or Amazon link" value=${link} onInput=${e=>setLink(e.target.value)}/></div>
   <button type="button" class="btn p" style="width:100%;margin-top:10px" onClick=${fill}>${ph==='load'?html`<span class="spin"></span>`:html`Fill it for me <span class="aib">AI</span>`}</button>
   ${ph==='load'&&html`<div class="qload"><i></i><i></i><i></i><span key=${stepTxt}>${stepTxt}</span></div>`}
   ${ph==='idle'&&html`<div class="qor"><span>or</span></div>
    <button type="button" class="qman" onClick=${()=>setPh('man')}>${I('edit',16,'var(--v)',2.2)}<span><b>Fill it myself</b><small>Just name, price and a photo · 30 sec</small></span>${I('chev',16,'#9CA3AF',2.4)}</button>`}`}
  ${ph==='man'&&html`<div class="qprod enter-up" style="padding:14px">
   <div class="field"><label>Product name</label><input class="inp" value=${p.name} placeholder="e.g. Glow Vitamin C Serum" onInput=${e=>setP('name',e.target.value)}/></div>
   <div class="row" style="gap:8px;align-items:flex-end"><div class="field" style="flex:1;margin:0"><label>Price</label><div class="pre"><span>₹</span><input class="inp" inputmode="numeric" value=${p.price} placeholder="799" onInput=${e=>setP('price',e.target.value.replace(/\D/g,'').slice(0,7))}/></div></div>
    <button type="button" class="qph" onClick=${()=>setP('photos',p.photos.length?p.photos:[1])}>${p.photos.length?html`<img src="/ugc/ugc-home/v3.jpg" alt=""/>`:html`${I('plus',18,'var(--v)',2.4)}<small>Photo</small>`}</button></div>
   <div class="field" style="margin:12px 0 0"><label>One thing the video must say <span style="color:#9CA3AF">(optional)</span></label><input class="inp" placeholder="e.g. Brighter skin in 7 days" onChange=${e=>e.target.value&&setP('benefits',[e.target.value])}/></div>
   <button type="button" class="cxlink" style="margin:8px 0 0;padding:4px 0;text-align:left" onClick=${()=>{up(x=>({product:{...x.product,name:x.product.name||'Glow Vitamin C Serum',price:x.product.price||'799',photos:[1],cat:'Beauty › Skincare',get:x.product.get||'ship'}}))}}>Use demo values</button>
   <button type="button" class=${'btn p'+(p.name&&p.photos.length?'':' dim')} style="width:100%;margin-top:10px" onClick=${()=>p.name&&p.photos.length?(setP('cat',p.cat||'Beauty › Skincare'),setPh('done')):say('Add a name and one photo','alert')}>Done</button>
   <button type="button" class="cxlink" style="color:#6B7280;text-decoration:none;font-weight:600" onClick=${()=>setPh('idle')}>← Use a link instead</button></div>`}
  ${ph==='done'&&html`<div class="qprod enter-up">
   <div class="qphotos" style=${p.link?'':'grid-template-columns:1fr 2fr'}>${(p.link?['/ugc/ugc-home/v3.jpg','/ugc/ugc-home/v2.jpg','/ugc/ugc-home/v1.jpg']:['/ugc/ugc-home/v3.jpg']).map((src,i)=>html`<img src=${src} alt="" style=${'animation-delay:'+i*.08+'s'}/>`)}</div>
   <div class="qrow"><div style="flex:1;min-width:0"><b>${p.name}</b><span>${p.cat}${p.price?' · ₹'+p.price:''}</span></div><button type="button" class="edit" onClick=${()=>{up(()=>({fromQuick:true}));go('s2','f')}}>${I('edit',13)} Edit</button></div>
   <div class="qpts">${p.benefits.map(b=>html`<span>${I('check',12,'#059669',3)} ${b}</span>`)}</div>
   ${s.brand.logo&&p.link?html`<div class="qfound">${I('check',13,'#059669',3)} Logo found on your website <span class="aib" style="margin-left:4px">AI</span></div>`:''}</div>
   ${p.type==='physical'&&html`<div class="card" style="margin-top:12px"><div class="lbl"><b>How does the creator get it?</b></div>
    <div class="seg3">${[['ship','I’ll ship it'],['buy','They buy, I repay'],['none','No product']].map(o=>html`<button type="button" class=${p.get===o[0]?'on':''} onClick=${()=>setP('get',o[0])}>${o[1]}</button>`)}</div></div>`}`}
 </div>
 <div class="dock d1"><div class="dest2" style="cursor:default"><span class="dl">Step 2 of 4</span><b class="damt" style="font-size:14px">${ph==='done'?'Looks good':'Add your product'}</b></div><${Ripple} cls=${'btn p dnext'+(ph==='done'?' ready':' dim')} onClick=${()=>ph==='done'?go('q3','f'):say('Paste a link or fill it by hand','alert')}><span>Next: Creators</span>${I('chev',19,'currentColor',2.6)}<//></div></div>`}
function QCreators({s,up,go,say,P$,setCount,q,prices,open}){const V=s.vids[0];const setAll=(k,v)=>up(x=>({vids:x.vids.map(z=>({...z,[k]:v}))}));
 return html`<div class=${'view enter-'+s.dir} key="q3"><${QTop} n=${3} back=${()=>go('q2','b')}/><div class="scroll" style="padding-bottom:120px!important">
  <div class="qh">Who makes it?</div><div class="qs">Pick the creator type and how many videos.</div>
  <div class="plr" style="margin-bottom:16px">${PLANS.map(p=>html`<button type="button" class=${V.plan===p.id?'on':''} onClick=${()=>setAll('plan',p.id)}>
    <span class="radio"><i></i></span>${p.tag&&html`<span class="pltag2">${p.tag}</span>`}
    <span style="flex:1;min-width:0"><span class="pln"><b>${p.name}</b><em>${p.who}</em></span><small>${p.d}</small></span>
    <span class="plend"><span class="plp">${P$(p.sample)}</span></span></button>`)}</div>
  <div class="card"><div class="lbl"><b>How many videos?</b><span class="psub" style="font-size:12px">1 creator per video</span></div>
   <div class="vcnt">${[1,2,3,5,10].map(n=>html`<button type="button" class=${s.count===n?'on':''} onClick=${()=>setCount(n)}>${n}${n===3&&html`<i>Popular</i>`}</button>`)}</div></div>
  ${V.plan&&V.plan!=='basic'&&html`<div class="card"><div class="row"><div class="rowt"><b>Also post on their profile?</b><span>${V.collab?'Yes, as a Collab after you approve':'No — you run it as your ad'}</span></div><button type="button" role="switch" aria-checked=${!!V.collab} aria-label="Collab post" class=${'sw'+(V.collab?' on':'')} onClick=${()=>setAll('collab',!V.collab)}></button></div></div>`}
 </div>
 <div class="dock d1"><button type="button" class="dest2" onClick=${()=>V.plan?open('price'):say('Pick a creator type','alert')}><span class="dl">${s.count} video${s.count>1?'s':''} · estimate</span><b class="damt">${V.plan?(prices?inr(q.total):'₹[TOTAL]'):'—'}</b></button>
  <${Ripple} cls=${'btn p dnext'+(V.plan?' ready':' dim')} onClick=${()=>V.plan?go('s5','f'):say('Pick a creator type','alert')}><span>Review & pay</span>${I('chev',19,'currentColor',2.6)}<//></div></div>`}

/* ---------- brief wizard: one question per page ---------- */
function scriptsFor(p,goal){const n=p.name||'this';const top=(p.cat||'').split(' ')[0];const app=p.type==='app'||goal==='app';
 if(app)return[{id:'a1',t:'Problem → app saves the day',tag:'Works best',lines:[['Hook','Har baar order karte time 20 minute waste hote the…'],['Middle',`Phir maine ${n} try kiya — 2 tap mein ho gaya.`],['End',`Ek baar ${n} try karke dekho.`]]},
  {id:'a2',t:'Quick screen demo',lines:[['Hook',`Ye app dekho, ${n}.`],['Middle','Bas open karo, choose karo, done — itna simple.'],['End','Aap bhi try karke dekho.']]},
  {id:'a3',t:'Honest review',lines:[['Hook',`Main ek hafte se ${n} use kar raha hoon.`],['Middle','Sabse achhi baat? Fast hai aur koi jhanjhat nahi.'],['End','Try karke batao kaisa laga.']]}];
 if(top==='Food')return[{id:'f1',t:'First bite reaction',tag:'Works best',lines:[['Hook',`Sheher ka sabse viral ${n}? Chalo try karte hain.`],['Middle','Pehla bite… yaar ye toh next level hai!'],['End','Aap bhi try karo — details neeche hain.']]},
  {id:'f2',t:'Behind the counter',lines:[['Hook','Dekho ye kaise banta hai, ekdum fresh.'],['Middle','Har din fresh, aur taste wahi jo yaad reh jaaye.'],['End','Aaj hi try karo.']]},
  {id:'f3',t:'Bestseller try',lines:[['Hook','Ye itna hype mein kyun hai? Chalo try karte hain.'],['Middle',`${n} ka bestseller try kiya — ab samajh aaya.`],['End','Aap bhi try karke batao.']]}];
 return[{id:'p1',t:'Problem → solution',tag:'Works best',lines:[['Hook',top==='Beauty'?'Meri skin itni dull ho gayi thi…':'Mujhe ye problem roz hoti thi…'],['Middle',`Phir maine ${n} try kiya, aur mujhe sach mein pasand aaya.`],['End','Aap bhi ek baar try karke dekho.']]},
  {id:'p2',t:'Honest first look',lines:[['Hook',`Sab ${n} ki baat kar rahe hain, toh maine bhi try kiya.`],['Middle','Honestly? Packaging se leke result tak, sab achha laga.'],['End','Aap bhi try karo.']]},
  {id:'p3',t:'3 reasons I love it',lines:[['Hook',`${n} ke 3 reasons jo mujhe pasand aaye.`],['Middle','Ek — quality. Do — price. Teen — result.'],['End','Ab aapki baari, order karo.']]}]}
const SAY={Beauty:['Visible results in 7 days','Gentle on skin','Dermatologist tested'],Fashion:['Fits true to size','Soft, breathable fabric','New collection is live'],
 Food:['Freshly made every day','Try our bestseller','Order on Swiggy / Zomato','Visit us at our outlet'],Technology:['Lasts all day','Easy to set up','1-year warranty'],
 Fitness:['High protein, great taste','No added sugar','Results in 30 days'],Home:['Easy to clean','Saves space','Lasts for years'],Kids:['Safe for kids','Fun to use','Parents love it'],
 Other:['Best in its price','Loved by customers']};
const SAYAPP=['Free to download','Sign up in 30 seconds','Get ₹100 off your first order','Rated 4.5 on Play Store'];
const SAYCOMMON=['Use code ___ for % off','Free delivery','Made in India','Link in bio'];
function sayIdeas(p,goal){const top=(p.cat||'').split(' ')[0];const base=p.type==='app'||goal==='app'?SAYAPP:(SAY[top]||SAY.Other);
 const out=[...(p.benefits||[]),...base,...SAYCOMMON];return [...new Set(out)].slice(0,8)}
const TOPCATS=['Beauty','Fashion','Food','Technology','Fitness','Home','Kids','Other'];
function Wiz({s,up,go,say,P$,setCount,q,prices,open}){const p=s.product,c=s.creator,V=s.vids[0];
 const [i,setI]=useState(s.wz||0);const [dir,setDir]=useState('f');const [load,setLoad]=useState(false);const [link,setLink]=useState(p.link||'');
 const setP=(k,v)=>up(x=>({product:{...x.product,[k]:v}}));const setC=(k,v)=>up(x=>({creator:{...x.creator,[k]:v}}));const setAll=(k,v)=>up(x=>({vids:x.vids.map(z=>({...z,[k]:v}))}));
 const [fileN,setFileN]=useState(null);
 const fillData=()=>{const sr=srcOf(link);const t=s.goal==='app'||(sr&&sr.t==='app')?'app':sr&&sr.t==='shop'?'shop':'physical';
  return t==='app'?{type:'app',name:'Glow Skin AI',cat:'Technology › Apps',price:'free',benefits:['Skin scan in 10 seconds','Free to download'],rows:[['App','Glow Skin AI'],['Category','Technology › Apps'],['Price','Free'],['Screenshots','4 found'],['Key points','Skin scan in 10 sec · Free']]}
   :t==='shop'?{type:'shop',name:'Glow Café',cat:'Food › Cafe',price:'350',benefits:['Famous for cold coffee','Open till midnight'],rows:[['Name','Glow Café'],['Category','Food › Cafe'],['Avg. price','₹350 for one'],['Photos','6 found'],['Famous for','Cold coffee · Open late']]}
   :{type:'physical',name:'Glow Vitamin C Serum',cat:'Beauty › Skincare',price:'799',benefits:['Brighter skin in 7 days','Light, not sticky'],rows:[['Product','Glow Vitamin C Serum'],['Category','Beauty › Skincare'],['Price','₹799'],['Photos','3 found'],['Key points','Brighter skin in 7 days · Light']]}};
 const [fd,setFd]=useState(null);
 const aiFill=()=>{if(!link.trim()){if(fileN){to(i+1);return}say('Paste a link first','alert');return}setFd(null);setLoad(true);
  A.linkFill(link.trim()).then(d=>{const t=d.type||'physical';const rows=[['Type',{app:'App',shop:'Shop',service:'Service'}[t]||'Product'],[t==='app'?'App':'Name',d.name],...(d.cat?[['Category',d.cat]]:[]),...(d.price?[['Price',/^\d/.test(d.price)?'₹'+d.price:{free:'Free',paid:'Paid',sub:'Subscription'}[d.price]||d.price]]:[]),['Photos',d.photos.length?d.photos.length+' found':'Add your own next'],...(d.benefits.length?[['Key points',d.benefits.join(' · ')]]:[])];setFd({...d,rows})})
   .catch(e=>{setLoad(false);const m=(e&&e.message&&e.message.length<90?e.message:'We couldn’t read that link.');say(/Type the details/i.test(m)?m:m+' Type the details instead.','alert');setP('link',/^\S+\.\S+/.test(link.trim())&&!/\s/.test(link.trim())?link.trim():'');to(i+1)})};
 const fillDone=()=>{const d=fd;if(!d){setLoad(false);return}const cat=d.cat?(TOPCATS.find(c=>d.cat.toLowerCase().includes(c.toLowerCase()))||d.cat):null;
  up(x=>({product:{...x.product,type:d.type||'physical',about:String(d.description||'').slice(0,300),name:d.name||x.product.name,cat:cat||x.product.cat,price:d.price||((d.type||'physical')===x.product.type?x.product.price:''),photos:d.photos.length?d.photos:x.product.photos,link:d.link||link,benefits:d.benefits.length?d.benefits:x.product.benefits}}));setLoad(false);setFd(null);to(i+1)};
 const noLink=()=>{if(!p.type||p.type==='physical')setP('type',s.goal==='app'?'app':'physical');to(i+1)};
 const cutScroll=()=>setTimeout(()=>{const el=document.querySelector('.ybw .screen .scroll');el&&el.scrollTo({top:el.scrollHeight,behavior:'smooth'})},80);
 const pages=[
  {id:'count',q:'How many videos?',sub:'One creator makes each video.',ok:()=>s.count===1||!!s.split,nodock:true,
   ui:()=>html`<div class="wcount">${[1,2,3,5,10].map(n=>html`<button type="button" class=${s.count===n?'on':''} onClick=${()=>{setCount(n);up(()=>({split:null}));setPk(x=>x+1);if(n===1)setTimeout(()=>to(i+1),600)}}><b>${n}</b>${n===3&&html`<i>Popular</i>`}</button>`)}</div>
    <div class="vcre gvrow"><span class="avs gav">${picked.map(x=>html`<img key=${x.k} class=${x.wait?'gwait':'gland'} src=${x.src} onError=${onNoFace} alt=""/>`)}${s.count>5&&html`<b>+${s.count-5}</b>`}</span><span><b>${s.count} creator${s.count>1?'s':''}</b> picked for you</span></div>
    ${s.count>1&&html`<div class="wq rv" style="margin-top:16px"><label>Same brief for all ${s.count} videos?</label><div class="spl">${[['same','👥','Same for all',`1 product, 1 script · ${s.count} creators shoot it`],['diff','🎬','Different for each',`Own product or script · ${s.count} separate briefs`]].map(o=>html`<button type="button" class=${s.split===o[0]?'on':''} onClick=${()=>{up(()=>({split:o[0],same:o[0]==='same'}));setTimeout(()=>to(i+1),650)}}><span class="sple">${o[1]}</span><b>${o[2]}</b><small>${o[3]}</small><span class="radio"><i></i></span></button>`)}</div></div>`}`},
  {id:'goal',q:'What’s the video for?',sub:'Pick one. We’ll handle the rest.',ok:()=>!!s.goal,auto:true,
   ui:()=>html`<div class="qg">${GOALS.map(g=>html`<button type="button" class=${'qgt'+(s.goal===g.id?' on':'')} onClick=${()=>{up(x=>({goal:g.id,quick:true,product:{...x.product,type:g.app?'app':(x.product.type||'physical')},vids:x.vids.map(v=>({...v,len:g.len,where:g.where,shape:'portrait',lang:v.lang||'Hinglish',edit:v.edit||'edited',deliv:v.deliv||48}))}));setTimeout(()=>to(i+1),320)}}><img src=${g.img} alt=""/><span class="qgo"></span><b>${g.n}</b><small>${g.s}</small>${s.goal===g.id&&html`<span class="qck">${I('check',13,'#fff',3.4)}</span>`}</button>`)}</div>`},
  {id:'where',q:'Where’s the shoot?',sub:'Green screen lets you add any background later.',ok:()=>!!V.where,auto:true,
   ui:()=>html`<div class="tiles wtiles">${WHERE.map(w=>html`<button type="button" class=${'tile'+(V.where===w.id?' on':'')+(w.wide?' wide':'')} onClick=${()=>{setAll('where',w.id);setTimeout(()=>to(i+1),320)}}><div class=${'pic wpic'+(w.green?' gs':'')}>${I(w.ic,26,'var(--v)',2)}${w.img&&html`<img src=${w.img} style=${'object-position:'+w.op+(w.img2?';width:58%':'')} alt=""/>`}${w.img2&&html`<img src=${w.img2} style="left:auto;right:0;width:42%;border-left:2px solid #fff;object-position:50% 40%" alt=""/>`}</div><div class="cap"><b>${w.n}</b><small>${w.s}</small></div></button>`)}</div>`},
  {id:'format',q:'Pick the cut',sub:'Most brands go 30 sec, edited.',ok:()=>!!V.len&&!!V.edit&&(s.cutStep||0)>=2,done:()=>V.shape,
   ui:()=>html`<div class="wq"><label>Length</label><div class="seg3" style="grid-template-columns:repeat(4,minmax(0,1fr))">${['15','30','60','90'].map(l=>html`<button type="button" class=${(s.cutStep||0)>=1&&V.len===l?'on':''} style="position:relative" onClick=${()=>{setAll('len',l);if((s.cutStep||0)<1){up(()=>({cutStep:1}));cutScroll()}}}>${l} sec${l==='30'&&html`<i class="cbadge2">Popular</i>`}</button>`)}</div></div>
    ${(s.cutStep||0)>=1&&html`<div class="wq rvd"><label>You get</label><div class="erows">${EDITS.map(e=>html`<button type="button" class=${(s.cutStep||0)>=2&&V.edit===e.id?'on':''} onClick=${()=>{setAll('edit',e.id);if((s.cutStep||0)<2){up(()=>({cutStep:2}));cutScroll()}}}><span class="eic">${I(e.ic,18,'currentColor',2)}<img src=${'/ugc/ugc-edit/'+e.id+'.jpg'} alt=""/></span><span style="flex:1;min-width:0"><b>${e.n}${e.id==='edited'&&html`<span class="mo">Most ordered</span>`}</b><small>${e.s}</small></span>${e.extra?html`<span class="tag v">+${P$(e.extra)}</span>`:''}<span class="rad"></span></button>`)}</div></div>`}
    ${(s.cutStep||0)>=2&&html`<div class="wq rvd"><label>Shape</label><div class="shape2">${[['portrait','Portrait','9:16 · Reels','width:24px;height:40px',IG],['landscape','Landscape','16:9 · YouTube','width:42px;height:26px',YT]].map(o=>html`<button type="button" class=${V.shape===o[0]?'on':''} onClick=${()=>setAll('shape',o[0])}><span class="frw"><span class="fr" style=${o[3]}>${o[4]}</span></span><span><b>${o[1]}</b><small>${o[2]}</small></span></button>`)}</div></div>`}`},
  {id:'link',q:'Tell us about your product',sub:'Creators need to know what they’ll show. Pick the easiest way.',ok:()=>true,nodock:true,skip:'Skip',
   ui:()=>{const sr=srcOf(link);return load?(fd?html`<${FillCard} from=${sr?sr.n.toLowerCase():'your link'} rows=${fd.rows} onDone=${fillDone}/>`:html`<div class="fill"><div class="fillh"><span class="aidot busy"></span><b>Reading ${sr?sr.n.toLowerCase():'your link'}…</b></div><div class="fillbar"><i style="width:12%"></i></div></div>`):html`
    <div class="qlnk">Have a link? We’ll read it and fill the details.</div><div class=${'qlink'+(sr?' hit':'')}><span>${sr?(sr.k?SI(sr.k,18):html`<b class="qse">${sr.e}</b>`):I('link',17,'#9CA3AF')}</span><input class="inp" placeholder="Paste your website, app or Amazon link" value=${link} onInput=${e=>{setLink(e.target.value);setFileN(null)}}/></div>
    <div class="qsrc">${sr?html`<span class="qdet">${sr.k?SI(sr.k,13):sr.e} ${sr.n} found</span>`:html`<span>Works with</span>${[['web','Website'],['play','Play Store'],['amazon','Amazon'],['ig','Instagram']].map(x=>html`<i>${SI(x[0],13)} ${x[1]}</i>`)}`}</div>
    ${fileN&&html`<div class="qfile rv">📄 <b>${fileN}</b><button type="button" onClick=${()=>setFileN(null)}>✕</button></div>`}
    <button type="button" class="btn p" style="width:100%;margin-top:14px" onClick=${aiFill}>Fill details from link <span class="aib">AI</span></button>
    <div class="qor"><span>No link? Pick one</span></div>
    <div class="qalt2">
     <button type="button" class="qfo" aria-label="Upload a file" onClick=${()=>open({render:cl=>html`<${FolderDrop} title="Upload a file" sub="Catalog, menu or brochure. PDF, PPT or photos." onDone=${f=>{cl();setP('files',f.map(x=>({name:x[0],url:x[2]})));setFileN(f[0][0]);say('File added. Now the basics.');setTimeout(()=>noLink(),300)}}/>`})}><span class="qfob"></span><span class="qfpp a"></span><span class="qfpp b"></span><span class="qff"><b>Upload a file</b><small>Catalog, menu or brochure</small></span></button>
     <button type="button" class="qnote" onClick=${noLink}><span class="qnh"><i></i>Notes</span><svg class="qwr" viewBox="0 0 78 34" aria-hidden="true"><text x="78" y="25" text-anchor="end">Details</text></svg><b>Type it yourself</b><small>Name, price, what it does</small>${PENCIL}</button></div>`}},
  {id:'name',q:p.link||p.benefits.length?'Looks right?':'What are we promoting?',sub:p.link||p.benefits.length?'Filled from your link. Change anything.':'Just the basics.',ok:()=>p.name&&p.cat&&p.price&&(/^[1-9][0-9]{0,6}$/.test(p.price)||p.type==='app'),done:()=>p.price,typed:p.type!=='app',
   ui:()=>{const app=p.type==='app';const nm={physical:'Product name',app:'App name',shop:'Shop name',service:'Service name'}[p.type||'physical'];const pl={physical:'e.g. Glow Vitamin C Serum',app:'e.g. Glow Skin AI',shop:'e.g. Sharma Ji Cafe',service:'e.g. Home Salon by Riya'}[p.type||'physical'];
    return html`<div class="ptype">${PTYPES.map(t=>html`<button type="button" class=${(p.type||'physical')===t[0]?'on':''} onClick=${()=>{setP('type',t[0]);if(t[0]==='app'&&/^\d/.test(p.price))setP('price','');if(t[0]!=='app'&&!/^\d/.test(p.price||''))setP('price','')}}><span>${t[1]}</span>${t[2]}</button>`)}</div>
    <div class="wq"><label>${nm}</label><input class="inp big" placeholder=${pl} value=${p.name} onInput=${e=>setP('name',e.target.value)}/></div>
    ${p.name.length>1&&html`<div class="wq rv"><label>Category</label><div class="cchips">${TOPCATS.filter(ct=>ct!=='Other').map(ct=>html`<button type="button" class=${(p.cat||'').startsWith(ct)?'on':''} onClick=${()=>setP('cat',ct)}>${ct}</button>`)}${p.cat&&!TOPCATS.some(ct=>p.cat.startsWith(ct))?html`<button type="button" class="on" onClick=${()=>open('cat')}>${p.cat} ✎</button>`:html`<button type="button" onClick=${()=>open('cat')}>${I('search',14,'currentColor',2.4)} Other</button>`}</div></div>`}
    ${p.name.length>1&&p.cat&&(app?html`<div class="wq rv"><label>Is it free?</label><div class="seg3">${[['free','Free'],['paid','Paid'],['sub','Subscription']].map(o=>html`<button type="button" class=${p.price===o[0]?'on':''} onClick=${()=>setP('price',o[0])}>${o[1]}</button>`)}</div></div>`
     :html`<div class="wq rv"><label>${{physical:'Price for customers',shop:'Average price for one',service:'Starting price'}[p.type||'physical']}</label><div class="pre"><span>₹</span><input class="inp big" inputmode="numeric" placeholder="799" value=${/^\d/.test(p.price||'')?p.price:''} onInput=${e=>setP('price',e.target.value.replace(/\D/g,''))}/></div></div>`)}`}},
  {id:'photo',q:{physical:'Your product photos',app:'Your app screenshots',shop:'Photos of your place',service:'Show your service'}[p.type||'physical'],sub:'Creators see these before the shoot, so they show it right.',ok:()=>p.photos.length>0&&(p.type!=='physical'||!!p.get),done:()=>p.type==='physical'?p.get:p.photos.length,
   ui:()=>{const app=p.type==='app';const src=p.photos;const addPh=async k=>{const fs=await pickFiles({accept:'image/*'});if(!fs.length)return;try{const u=await A.uploadFile(fs[0]);await uploadShown();up(x=>{const a=[...x.product.photos];a[k]=u.url;return{product:{...x.product,photos:a.filter(Boolean)}}});}catch(e){say('Couldn’t upload that photo. Try another.','alert')}};const lab=app?['Home screen','Main feature','Checkout']:p.type==='shop'?['Outside','Inside','Best item']:['Main photo','Close-up','In hand'];const found=!!(p.link||p.benefits.length);
    return html`${found&&p.photos.length>0&&html`<div class="phfound">${I('check',12,'#fff',3.4)}<span>Found ${p.photos.length} on your link. Tap ✕ to remove a wrong one.</span></div>`}
    <div class=${'wph2'+(app?' app':'')}>${[0,1,2].map(k=>{const has=!!p.photos[k];return html`<div class=${'wpt2'+(has?' on':'')} key=${k}>
     ${has?html`<img src=${src[k]} alt=""/><button type="button" class="wpx" aria-label="Remove" onClick=${()=>setP('photos',p.photos.filter((x,j)=>j!==k))}>✕</button>`:html`<button type="button" class="wpadd" onClick=${()=>addPh(Math.min(k,p.photos.length))}>${I('plus',20,'var(--v)',2.4)}<small>Add</small></button>`}
     <span class="wplab">${k===0?'★ ':''}${lab[k]}</span></div>`})}</div>
    <div class="phtip">💡 ${app?'Real screenshots help creators show the right screens.':'Clear photo on a plain background works best.'}</div>
    ${p.photos.length>0&&p.type==='physical'&&html`<div class="wq rv"><label>How will the creator get it?</label><div class="getc">${[['ship','📦','I’ll ship it','We give you their address'],['buy','🛒','They buy it','Price added to your payment'],['none','🙌','Not needed','They don’t need the product']].map(o=>html`<button type="button" class=${p.get===o[0]?'on':''} onClick=${()=>setP('get',o[0])}><span>${o[1]}</span><b>${o[2]}</b><small>${o[3]}</small></button>`)}</div></div>`}`}},
  {id:'say',q:'Pick a script',sub:'Tap one to read it. Tap a line to change it.',ok:()=>!!(p.script&&(p.script.id==='creator'||(p.script.lines||[]).some(l=>l[1]&&l[1].trim()))),done:()=>p.script&&p.script.id==='creator'?'creator':null,
   ui:()=>html`<${ScriptPage} p=${p} goal=${s.goal} len=${V.len} lang=${V.lang} setP=${setP} up=${up} open=${open} say=${say} onNext=${()=>to(i+1)}/>`},
  {id:'plan',q:'Pick your face of the brand',sub:'Real people sell better than ads. Pick who.',ok:()=>!!V.plan,done:()=>V.plan==='basic'?'basic':null,delay:1700,cta:'Find my creators',
   ui:()=>html`<${FacePick} s=${s} V=${V} setAll=${setAll} P$=${P$}/>`},
  {id:'who',q:'Who’s on camera?',sub:'Tap to pick.',ok:()=>!!c.gender&&c.ages.length>0&&V.lang!=='Other',done:()=>V.lang==='Other'?null:V.lang,
   ui:()=>html`<div class="wq"><div class="whog">${[['female','Woman','/ugc/ugc-who/woman.jpg'],['male','Man','/ugc/ugc-who/man.jpg']].map(o=>html`<button type="button" class=${'whoc'+(c.gender===o[0]?' on':'')} onClick=${()=>setC('gender',o[0])}><span class="whoi"><img src=${o[2]} alt=""/>${c.gender===o[0]&&html`<span class="whock">${I('check',12,'#fff',3.4)}</span>`}</span><b>${o[1]}</b></button>`)}</div>
    <button type="button" class=${'whoany'+(c.gender==='any'?' on':'')} onClick=${()=>setC('gender','any')}>${c.gender==='any'?I('check',13,'var(--v)',3):''}Anyone / other</button></div>
    ${c.gender&&html`<div class="wq rv"><label>Age</label><div class="cchips">${AGES.map(a=>{const on=c.ages.includes(a);return html`<button type="button" class=${on?'on':''} onClick=${()=>setC('ages',on?c.ages.filter(x=>x!==a):[...c.ages,a])}>${a}</button>`})}</div></div>`}
    ${c.gender&&c.ages.length>0&&html`<div class="wq rv"><label>Language</label><div class="seg4">${LANGS.map(l=>html`<button type="button" class=${V.lang===l?'on':''} onClick=${()=>setAll('lang',l)}>${l}</button>`)}<button type="button" class=${V.lang&&!LANGS.includes(V.lang)?'on':''} onClick=${()=>setAll('lang','Other')}>Other</button></div>
    ${V.lang&&!LANGS.includes(V.lang)&&html`<div class="cchips rv" style="margin-top:10px">${['Tamil','Telugu','Bengali','Marathi','Gujarati','Punjabi','Kannada','Malayalam','Odia','Bhojpuri'].map(l=>html`<button type="button" class=${V.lang===l?'on':''} onClick=${()=>setAll('lang',l)}>${l}</button>`)}</div>`}</div>`}`},
  {id:'logo',q:'Where’s your logo?',sub:'See it live in the video.',ok:()=>true,done:()=>null,skip:'No logo',
   ui:()=>{const L=s.brand.logo,pos=s.brand.pos;const LS=typeof L==='string'?L:'';const upLogo=async()=>{const fs=await pickFiles({accept:'image/*'});if(!fs.length)return;try{const u=await A.uploadFile(fs[0]);await uploadShown();up(x=>({brand:{...x.brand,logo:u.url,logoName:fs[0].name,pos:x.brand.pos&&x.brand.pos!=='none'?x.brand.pos:'tr'}}));say('Logo added')}catch(e){say('Couldn’t upload the logo. Try a PNG or JPG.','alert')}};return html`<div class="igp"><div class="igph"><div class="igsc">
     <img class="igv" src="/ugc/ugc-home/v3.jpg" alt=""/><div class="igsh"></div>
     ${L&&pos==='end'&&html`<div class="igend"><img src=${LS} alt=""/><small>${p.link?('Shop now · '+String(p.link).replace(/^https?:\/\//,'').split('/')[0]):'Shop now'}</small></div>`}
     <div class="igtop"><b>Reels</b><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2"><rect x="3" y="6" width="18" height="14" rx="3"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l1.5-2h5L16 6"/></svg></div>
     <div class="igside">${[['M12 21s-7-4.5-9.3-9A5 5 0 0 1 12 6a5 5 0 0 1 9.3 6C19 16.5 12 21 12 21z','12.4K'],['M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z','318'],['M22 3L2 10l8 3 3 8z','Share']].map(x=>html`<span><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><path d=${x[0]}/></svg><small>${x[1]}</small></span>`)}<span>⋯</span></div>
     <div class="igbot"><div class="igu"><img src="/ugc/ugc-creators/c4.jpg" alt=""/><b>priya.creates</b><span>Follow</span></div><p>${p.name||'Your product'} ke 3 reasons… <i>more</i></p><small>♫ Original audio</small></div>
     <div class="igz2"><span>Instagram puts name & caption here</span></div>
     ${L&&html`<span class=${'iglogo p-'+pos}><img src=${LS} alt="Your logo"/></span>`}
    </div><span class="igdi"></span></div></div>
    ${L?html`<div class="wlrow"><img src=${LS} alt=""/><span><b>${s.brand.logoName||'Your logo'}</b><small>Your logo</small></span><button type="button" onClick=${upLogo}>Change</button></div>`
     :html`<button type="button" class="wlup" onClick=${upLogo}>${I('up',18,'var(--v)',2.2)} Upload your logo</button>`}
    ${L&&html`<div class="wq rv"><label>Where in the video?</label><div class="cchips">${LOGOPOS.filter(l=>l.id!=='none').map(l=>html`<button type="button" class=${pos===l.id?'on':''} onClick=${()=>up(x=>({brand:{...x.brand,pos:l.id}}))}>${l.n}</button>`)}</div></div>`}`}}
 ];
 pages.push(...[
  {id:'extra',q:'Help creators get it right',sub:'All optional. Add what you have.',ok:()=>linkOk(s.brand.ref||''),done:()=>null,skip:'Skip',
   ui:()=>html`<${HelpStep} brand=${s.brand} setB=${(k,v)=>up(x=>({brand:{...x.brand,[k]:v}}))} open=${open} say=${say} buzz=${buzz} pick=${pickFiles}/>`},
 ]);
 const pg=pages[i];const last=i===pages.length-1;
 const dv=pg.done?String(pg.done()):null;const prevDv=useRef({i:-1,v:null});const [moving,setMoving]=useState(false);
 useEffect(()=>{const pr=prevDv.current;prevDv.current={i,v:dv};if(pr.i!==i||!pg.done||dv===pr.v||dv==='null'||dv==='undefined'||!pg.ok())return;
  if(pg.typed)return; // typed fields move on with Continue, never while someone is still typing
   setMoving(true);const t=setTimeout(()=>{setMoving(false);to(i+1)},pg.delay||550);return()=>{clearTimeout(t);setMoving(false)}},[i,dv]);
 const [pk,setPk]=useState(0);const [picked,setPicked]=useState(()=>CREATOR_POOL.slice(0,Math.min(s.count||1,5)).map((src,j)=>({k:'i'+j,src,wait:false})));
 const fv=useShow();useEffect(()=>{setPicked(a=>a.map((x,j)=>x.src===NOFACE?{...x,src:CREATOR_POOL[j%CREATOR_POOL.length]}:x))},[fv]);
 const [nxt,setNxt]=useState(false);const vi=s.vi||0;const multi=s.split==='diff'&&s.count>1;
 function to(n){setMoving(false);setDir(n>i?'f':'b');if(n>=pages.length){const br=[...(s.briefs||[])];if(multi)br[vi]={product:s.product,goal:s.goal,vid:V};up(()=>({wz:pages.length-1,briefs:br}));
  if(multi&&vi<s.count-1){setNxt(true);return}go('wpay','f');return}if(n<0){ADP.exit&&ADP.exit();return}setI(n);up(()=>({wz:n}))}
 const ok=pg.ok();
 return html`<div class="view" key="wz"><div class="top"><div class="toprow"><button type="button" class="icbtn" aria-label="Back" onClick=${()=>to(i-1)}>${I('back',20)}</button><span class="wbrand">${multi&&i>0?`Video ${vi+1} of ${s.count}`:'New brief'}</span>${pg.skip&&!nxt?html`<button type="button" class="wskip" onClick=${()=>{if(pg.id==='logo')up(x=>({brand:{...x.brand,logo:null}}));if(pg.id==='link'){noLink();return}to(i+1)}}>${pg.skip}</button>`:html`<span style="width:40px"></span>`}</div></div>
 ${pg.id==='count'&&!nxt&&html`<${Planet} pk=${pk} n=${s.count} onPick=${setPicked} onLand=${k=>setPicked(a=>a.map(x=>x.k===k?{...x,wait:false}:x))} onDone=${()=>{if(s.count===1)to(i+1)}}/>`}
 ${nxt?html`<div class="scroll"><div class="wnext">
  <div class="wndots">${Array.from({length:s.count},(_,k)=>html`<span class=${k<=vi?'d':k===vi+1?'c':''}>${k<=vi?I('check',12,'#fff',3.4):k+1}</span>`)}</div>
  <div class="wnc"><span class="wnok">${I('check',30,'#fff',3.2)}</span><b>Video ${vi+1} is set</b><small>${(s.product.name||'Your product')} · ${(GOALS.find(g=>g.id===s.goal)||{n:''}).n}</small></div>
  <div class="qh" style="text-align:center;margin-top:22px">Now video ${vi+2}</div><div class="qs" style="text-align:center">New product or script. Your logo and creator choices stay as they are.</div>
  <button type="button" class="btn p" style="width:100%;margin-top:18px" onClick=${()=>{up(x=>({vi:vi+1,goal:null,product:{type:'physical',name:'',cat:null,price:'',photos:[],voice:null,get:null,link:'',benefits:[]},vids:x.vids.map(v=>({...v,where:null}))}));setNxt(false);setDir('f');setI(1);setLink('')}}>Set up video ${vi+2} ${I('chev',18)}</button>
 </div></div>`:html`<div class="scroll" style=${'padding-bottom:130px!important;position:relative;z-index:2'+(pg.id==='count'?';overflow:hidden':'')}><div class=${'wpage '+dir} key=${pg.id+vi}>
  <div class="qh">${pg.q}</div><div class="qs">${pg.sub}</div>${pg.ui()}</div></div>`}
 ${!nxt&&!pg.auto&&!pg.nodock&&html`<div class="dock d1">${V.plan&&html`<div class="dest2" style="cursor:default"><span class="dl">${s.count} video${s.count>1?'s':''} · estimate</span><b class="damt">${prices?inr(q.total):'₹[TOTAL]'}</b></div>`}
  <${Ripple} key=${ok?'r':'n'} cls=${'btn p dnext'+(ok?' ready':' dim')} onClick=${()=>ok?to(i+1):say(pg.id==='extra'?'Fix the video link or clear it':pg.id==='name'?'Fill name, category and price':pg.id==='photo'?(p.photos.length?'Choose how the creator gets the product':'Add one photo'):'Pick one to continue','alert')}><span>${moving?'Moving on…':last?'Review & pay':pg.cta||'Continue'}</span>${I('chev',19,'currentColor',2.6)}<//></div>`}</div>`}

function WPay({s,up,go,say,P$,q,prices}){const p=s.product,c=s.creator,V=s.vids[0];const [pm,setPm]=useState('upi');const [busy,setBusy]=useState(false);const [coup,setCoup]=useState(false);const [cOpen,setCOpen]=useState(false);const [code,setCode]=useState('');const [cSt,setCSt]=useState('');const [cErr,setCErr]=useState('');
 const multiB=s.split==='diff'&&s.count>1;const nB=multiB?s.count:1;const pays=Array.from({length:nB},(_,k)=>A.briefPayload(s,k));const cnt=multiB?1:s.count;
 const pmOf=x=>A.productMoneyOfBrief({spec:x.spec});const prodTotal=pays.reduce((a,x)=>a+pmOf(x)*cnt,0); // 21 Dec: creator buys it → brand pays the product price now (no fee)
 const gross=pays.reduce((a,x)=>a+(x.budget+pmOf(x))*cnt,0);const [rq,setRq]=useState(null);const [qErr,setQErr]=useState(false);const [paidN,setPaidN]=useState(0);
 const loadQ=cc=>A.fetchQuote(gross,cc).then(x=>{setRq(x);setQErr(false);return x}).catch(()=>{setQErr(true);return null});
 useEffect(()=>{loadQ(coup?code:'')},[gross]);
 const applyC=async()=>{const c2=code.trim().toUpperCase();if(!c2){setCSt('empty');return}setCSt('check');const x=await loadQ(c2);
  if(x&&x.couponCode&&!x.couponError){setCoup(true);setCSt('');setCOpen(false);buzz('ok');say('Coupon applied')}else{buzz('err');setCErr((x&&x.couponError)||'This code isn’t valid. Check and try again.');setCSt('bad');loadQ('')}};
 const vidsTotal=pays.reduce((a,x)=>a+x.budget*cnt,0);const mrpTotal=pays.reduce((a,x)=>a+(A.PLAN_MRP[x.spec.vid.plan]||x.budget)*cnt+(x.budget-(A.PLAN_PRICE[x.spec.vid.plan]||x.budget))*cnt,0);
 const total=rq?(rq.inhouse?gross:Number(rq.total)||gross):null; // v589: a brief is always paid through Razorpay, also by a Ybex in-house brand (it showed ₹0, then asked for the full price)
 const pl=PLANS.find(x=>x.id===V.plan)||PLANS[1];const ed=EDITS.find(e=>e.id===V.edit)||EDITS[0];const wh=WHERE.find(w=>w.id===V.where)||WHERE[0];
 const back=k=>{up(()=>({wz:k}));go('wz','b')};const T=total==null?'…':inr(total);
 const multi=s.split==='diff'&&s.count>1;const rows=[['Video',`${V.len} sec · ${ed.n} · ${wh.n}`,3,'film'],...(multi?[]:[['Product',`${p.name||'—'}${p.price?' · '+(/^\d/.test(p.price)?'₹'+p.price:{free:'Free',paid:'Paid',sub:'Subscription'}[p.price]||p.price):''}`,5,'tag']]),['Creators',`${s.count} × ${pl.name} · ${c.gender==='female'?'Women':c.gender==='male'?'Men':'Anyone'}${c.ages.length?' '+c.ages.join(', '):''}`,8,'user'],['Brand look',s.brand.logo?`Logo ${(LOGOPOS.find(l=>l.id===s.brand.pos)||{n:'placed'}).n.toLowerCase()}`:'No logo',10,'image'],['Creator help',[s.brand.voice&&s.brand.voice.url?'Voice note':'',s.brand.ref?'Video you like':'',(s.brand.files||[]).filter(f=>f&&f.url).length?((s.brand.files||[]).filter(f=>f&&f.url).length+' file'+((s.brand.files||[]).filter(f=>f&&f.url).length>1?'s':'')):''].filter(Boolean).join(' · ')||'Nothing added',11,'mic']]; // QA 20 Dec: the new step is reachable from pay
 const [stuck,setStuck]=useState('');useEffect(()=>{const f=()=>{setStuck('');go('posted','up')};window.addEventListener('ybex-brief-posted',f);return()=>window.removeEventListener('ybex-brief-posted',f)},[]); // v576 (QA PAY-02): a payment confirmed after the checkout closed
 const pay=async()=>{if(busy)return;if(total==null){say('Getting the price… try again in a second','alert');loadQ(coup?code:'');return}setBusy(true);
  try{for(let k=paidN;k<nB;k++){const x=pays[k];if(nB>1)say(`Paying for video ${k+1} of ${nB}`);
    const r=await A.payAndPostBrief({body:x.body,budget:x.budget,count:cnt,method:pm,couponCode:coup?code:'',user:ADP.user});
    if(!r.ok){if(r.retry)setStuck(r.message||'Payment received — tap “Save my brief” to finish.');else say(r.message||'Payment didn’t go through.',r.cancelled||r.pending?'check':'alert');return}
    setStuck('');setPaidN(k+1)}
   go('posted','up')}finally{setBusy(false)}};
 return html`<div class=${'view enter-'+s.dir} key="wpay"><div class="top"><div class="toprow"><button type="button" class="icbtn" aria-label="Back" onClick=${()=>back(11)}>${I('back',20)}</button><span class="wbrand">Review & pay</span><span style="width:40px"></span></div></div>
 <div class="scroll" style="padding-bottom:130px!important">
  <div class="wph1"><img src=${p.photos[0]||'/ugc/ugc-home/v3.jpg'} alt=""/><div><span class="tag g" style="height:22px">Ready to post</span><b>${multi?s.count+' separate briefs':p.name||'Your product'}</b><small>${s.count} video${s.count>1?'s':''} · ${pl.name} creators · ${pl.who}</small></div></div>
  ${multi&&html`<div class="wbl">${(s.briefs||[]).filter(Boolean).map((b,k)=>html`<div><span class="wbn">${k+1}</span><span class="wrt"><small>Video ${k+1} · ${(GOALS.find(g=>g.id===b.goal)||{n:'Video'}).n}</small><b>${b.product.name||'Product '+(k+1)}</b></span><span class="tag v">1 creator</span></div>`)}</div>`}
  <div class="wrows">${rows.map(r=>html`<button type="button" onClick=${()=>back(r[2])}><span class="cxi">${I(r[3],15,'var(--v)',2.2)}</span><span class="wrt"><small>${r[0]}</small><b>${r[1]}</b></span><span class="wedit">Edit</span></button>`)}</div>
  <div class="wbill">
   <div class="pline"><span>${s.count} × ${pl.name} video</span><b>${inr(Math.max(mrpTotal,vidsTotal))}</b></div>
   ${mrpTotal>vidsTotal&&html`<div class="pline" style="color:#047857"><span>Launch offer</span><b>−${inr(mrpTotal-vidsTotal)}</b></div>`}
   ${prodTotal>0&&html`<div class="pline"><span>Product money · ${multiB?pays.filter(x=>pmOf(x)>0).length+' video'+(pays.filter(x=>pmOf(x)>0).length===1?'':'s'):s.count+' × '+inr(prodTotal/s.count)}<small style="display:block;font-size:11px;color:#6B7280">Creator buys it with this · no fee, goes to them in full</small></span><b>${inr(prodTotal)}</b></div>`}
   ${rq&&rq.brandFee>0&&html`<div class="pline"><span>Service fee</span><b>${inr(rq.brandFee)}</b></div>`}
   ${rq&&rq.brandFeeGst>0&&html`<div class="pline"><span>GST</span><b>${inr(rq.brandFeeGst)}</b></div>`}
   ${qErr&&html`<div class="cperr" style="margin:4px 0">Couldn’t load the final price. <button type="button" class="cxlink" style="padding:0;margin:0 0 0 4px" onClick=${()=>loadQ(coup?code:'')}>Retry</button></div>`}
   ${stuck&&html`<div class="card" style="background:#FFFBEB;border:1px solid #FDE68A;margin-top:8px"><b style="font:800 13.5px 'DM Sans';color:#92400E">Payment received — brief not posted yet</b><div class="psub" style="margin-top:4px;color:#78350F">${stuck} You won’t be charged again.</div></div>`}
   ${coup?html`<div class="pline cpok" style="color:#047857"><span>${I('check',13,'#047857',3)} Coupon ${code} <button type="button" aria-label="Remove coupon" onClick=${()=>{setCoup(false);setCode('');loadQ('')}}>Remove</button></span><b>−${inr(rq?rq.couponDiscount:0)}</b></div>`
 :(rq&&(rq.brandFee===0||rq.inhouse))?null:html`<button type="button" class="cxlink" style="margin:2px 0 0;padding:4px 0;text-align:left;font-size:12.5px" onClick=${()=>setCOpen(!cOpen)}>Have a coupon code?</button>
  ${cOpen&&html`<div class="cpbox"><div class=${'cprow'+(cSt==='bad'?' bad':'')}><input class="cpin" placeholder="Enter code" value=${code} autocapitalize="characters" onInput=${e=>{setCode(e.target.value.toUpperCase());if(cSt)setCSt('')}} onKeyDown=${e=>{if(e.key==='Enter')applyC()}}/><button type="button" class="cpap" disabled=${cSt==='check'} onClick=${applyC}>${cSt==='check'?html`<span class="spin" style="width:16px;height:16px;border-color:rgba(124,58,237,.25);border-top-color:#7C3AED"></span>`:'Apply'}</button></div>
   ${cSt==='bad'&&html`<div class="cperr">${I('alert',13,'#B91C1C',2.4)} ${cErr||'This code isn’t valid. Check and try again.'}</div>`}${cSt==='empty'&&html`<div class="cperr">Type a code first.</div>`}</div>`}`}
   <div class="wtot"><span>Total</span><b>${T}</b></div></div>
  <div class="wsafe">${I('shield',18,'#047857',2.2)}<div><b>Ybex SafePay</b><span>Money stays with Ybex until you approve each video. Unused slots come back to you.</span></div></div>
  <div class="wq" style="margin-top:18px"><label>Pay with</label>
   <div class="wpm">${[['upi','UPI',['googlepay','phonepe','paytm'],'Any UPI app'],['card','Credit / debit card',['visa','mastercard','americanexpress'],'RuPay'],['nb','Netbanking',['hdfcbank','icicibank','axisbank'],'+50 banks']].map(m=>html`<button type="button" class=${pm===m[0]?'on':''} onClick=${()=>setPm(m[0])}><span class="radio"><i></i></span><span style="flex:1;min-width:0"><b>${m[1]}</b><span class="pmr">${m[0]==='upi'&&html`<span class="pmi pmimg" title="UPI"><img src="/ugc/ugc-pay/upi.svg" alt="UPI"/></span>`}${m[2].map(PI)}${m[0]==='card'?html`<span class="pmi pmimg" title="RuPay"><img src="/ugc/ugc-pay/rupay.svg" alt="RuPay"/></span>`:html`<em>${m[3]}</em>`}</span></span>${m[0]==='upi'&&html`<span class="tag v">Fastest</span>`}</button>`)}</div></div>
  <div class="psub" style="text-align:center;margin-top:8px;display:flex;align-items:center;justify-content:center;gap:5px;flex-wrap:wrap">By paying you agree to the <a href="/info/refunds" target="_blank" rel="noopener" style="color:inherit"><u>refund policy</u></a> · <span style="display:inline-flex;align-items:center;gap:4px">${I('lock',12,'#6B7280',2.4)} Secured by <b style="color:#0C2451;display:inline-flex;align-items:center;gap:3px"><svg viewBox="0 0 24 24" width="12" height="12" fill="#3395FF"><path d=${RZP}/></svg>Razorpay</b></span></div>
 </div>
 <div class="dock d1"><div class="dest2" style="cursor:default"><span class="dl">Total</span><b class="damt">${T}</b></div><${Ripple} cls="btn p dnext ready" style="justify-content:center" onClick=${pay}>${busy?html`<span class="spin"></span>`:html`<span style="display:flex;align-items:center;gap:7px;white-space:nowrap">${stuck?'Save my brief':html`${I('lock',16)} ${nB>1&&paidN>0?`Pay video ${paidN+1} of ${nB}`:`Pay ${T}`}`}</span>`}<//></div></div>`}

/* ---------- creator side ---------- */
const CPAY={basic:799,pro:2239,premium:4399}; // creator gets 80% of brand price (admin-set, never shown to brand)
function cBrief(s){const b=briefOf(s);const v=s.vids[0];const pl=PLANS.find(p=>p.id===(v.plan||'pro'));const P=s.product,B=s.brand,C=s.creator;
 const wh=WHERE.find(w=>w.id===(v.where||'home'))||WHERE[0];
 const buy=P.get==='buy'&&P.type==='physical';const prodPay=buy?Math.max(0,Math.min(50000,parseInt(String(P.price||'').replace(/[^0-9]/g,''),10)||0)):0;
 return {...b,plan:pl,payout:CPAY[pl.id],buy,prodPay,edit:EDITS.find(e=>e.id===(v.edit||'edited')),deliv:v.deliv||48,wh,collab:!!v.collab&&pl.id!=='basic',
  benefits:P.benefits.length?P.benefits:['Brighter skin in 7 days','Light, not sticky'],
  lines:B.lines.length?B.lines:['Use code GLOW10 for 10% off'],dos:B.dos.length?B.dos:['Show the label clearly'],donts:B.donts.length?B.donts:['No other brands in frame'],
  colors:Object.keys(C.colors).length?C.colors:{Pastel:'wear',Black:'avoid'},gender:C.gender||'female',ages:C.ages.length?C.ages:['18–24','25–34'],
  green:v.where==='green',brandName:'Glow Botanics',brandLogo:'/ugc/ugc-brand/glow-logo.svg',hero:'/ugc/ugc-goal/review.jpg',spots:2,
  ...(s.real?{payout:s.real.payout,brandName:s.real.brandName,brandLogo:s.real.brandLogo,hero:s.real.hero,spots:s.real.spots,benefits:P.benefits||[],lines:B.lines||[],dos:B.dos||[],donts:B.donts||[],colors:C.colors||{},gender:C.gender||'any',ages:C.ages||[],pname:P.name||(s.real.brief&&s.real.brief.title)||'Product',phys:String(P.get||'')==='ship'}:{})}}
const CTop=({t,sub,back,right})=>html`<div class="top"><div class="toprow"><button type="button" class="icbtn" aria-label="Back" onClick=${back}>${I('back',20)}</button><div class="ttl"><b>${t}</b>${sub&&html`<span>${sub}</span>`}</div>${right||html`<span style="width:40px"></span>`}</div></div>`;

/* one video player for everything: review, samples, approved */
const CAPS=['Maine ye serum 7 din use kiya','Bilkul sticky nahi hai','Skin pe glow dikh raha hai na?','Use code GLOW10 for 10% off'];
function VPlayer({poster='/ugc/ugc-home/v3.jpg',draft=false,logo=null,chips=[],h=420,markers=[],autoplay=false,dur=31,caps=true}){
 const [play,setPlay]=useState(autoplay);const [t,setT]=useState(0);const [mute,setMute]=useState(false);
 useEffect(()=>{if(!play)return;const iv=setInterval(()=>setT(x=>{if(x>=dur){setPlay(false);return 0}return x+.25}),250);return()=>clearInterval(iv)},[play]);
 const pct=t/dur*100;const cap=CAPS[Math.floor(t/ (dur/CAPS.length))%CAPS.length];const mm=x=>'0:'+String(Math.floor(x)).padStart(2,'0');
 const lpos={'Top left':'left:12px;top:44px','Top right':'right:12px;top:44px','Center':'left:50%;top:38%;transform:translateX(-50%)','End card only':'display:none','No logo':'display:none'}[logo]||'display:none';
 return html`<div class="vp" style=${'height:'+h+'px'} onClick=${()=>setPlay(!play)}>
  <img class=${'vpimg'+(play?' run':'')} src=${poster} alt=""/>
  <div class="vpshade"></div>
  ${draft&&html`<div class="vpwm"><span>Ybex preview</span></div>`}
  <div class="vptop">${draft?html`<span class="vpb"><i></i>Ybex Protected Draft</span>`:chips.map(c=>html`<span class="vpb">${c}</span>`)}<button type="button" class="vpmute" aria-label=${mute?'Unmute':'Mute'} onClick=${e=>{e.stopPropagation();setMute(!mute)}}>${mute?I('x',13,'#fff',2.6):html`<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg>`}</button></div>
  ${logo&&html`<span class="vplogo" style=${lpos}><img src="/ugc/ugc-brand/glow-logo.svg" alt="logo"/></span>`}
  ${caps&&play&&html`<div class="vpcap" key=${cap}>${cap}</div>`}
  ${!play&&html`<span class="vpplay">${IF('play',26,'#fff')}</span>`}
  <div class="vpbar" onClick=${e=>e.stopPropagation()}><span>${mm(t)}</span><div class="vptrack" onClick=${e=>{const r=e.currentTarget.getBoundingClientRect();setT(Math.max(0,Math.min(dur,(e.clientX-r.left)/r.width*dur)))}}><i style=${'width:'+pct+'%'}></i>${markers.map(m=>html`<b style=${'left:'+(m/dur*100)+'%'} title="Brand note"></b>`)}</div><span>${mm(dur)}</span>
   ${draft&&html`<span class="vpdl" title="Download unlocks after approval">${I('lock',12,'#fff',2.6)}</span>`}</div>
 </div>`}

function Notif({t,b,show=true}){return show&&html`<div class="ntf"><span class="ntfi"><img src="/ugc/ugc-brand/glow-logo.svg" alt=""/></span><div><b>${t}</b><span>${b}</span></div><small>now</small></div>`}

const OTHER=[{brand:'Noise',lg:'N',bg:'#111827',t:'Smartwatch unboxing',img:'/ugc/ugc-where/outdoor.jpg',pay:3200,prod:1499,chips:['30 sec','Edited','Free product'],spots:[2,3],fit:false,lock:true,why:'Unlocks after 1 more deal',how:'Finish 1 more order on Ybex and this opens for you.',ago:'40 min ago'},{brand:'Chai Point',lg:'C',bg:'#F59E0B',t:'Masala chai at home',img:'/ugc/ugc-where/home.jpg',pay:1500,chips:['45 sec','Raw footage','At home'],spots:[1,2],fit:true,ago:'1 h ago'},
 {brand:'FitFuel',lg:'F',bg:'#0EA5E9',t:'Protein shake taste test',img:'/ugc/ugc-where/outdoor.jpg',pay:2200,chips:['15 sec','Edited','Outdoor'],spots:[3,4],fit:false,why:'Needs 10K+ followers',how:'This brand wants creators with 10K or more followers.',ago:'3 h ago'},
 {brand:'PetPal',lg:'P',bg:'#7C3AED',t:'Dog treats · first reaction',img:'/ugc/ugc-goal/unbox.jpg',pay:1800,chips:['30 sec','Edited','Free product'],spots:[2,2],fit:false,why:'Your category doesn’t match',how:'This brief is for pet creators. Your profile says beauty and lifestyle.',ago:'5 h ago'}];

function CCancelSheet({grace,value=0,P$=x=>'₹'+x,onKeep,onDone}){const [r,setR]=useState('');const [note,setNote]=useState('');const ok=r&&(r!=='Other'||note.trim().length>=3);
 return html`<h3>Cancel this order?</h3><p class="sd">Tell us why. The brand doesn’t see your reason.</p>
 <div class="cchips">${['Not feeling well','Brief is not what I expected','Product not received','Other'].map(x=>html`<button type="button" class=${r===x?'on':''} onClick=${()=>setR(x)}>${x}</button>`)}</div>
 ${r==='Other'&&html`<input class="inp" style="width:100%;margin-top:10px" placeholder="Tell us briefly what happened" value=${note} onInput=${e=>setNote(e.target.value)}/>`}
 ${value>0&&html`<div class="cwarn"><b>₹${value} (product value) will be cut from your next payment.</b> The product is already with you, so you keep it and its cost is adjusted on your next deal.</div>`}
 <div class=${'cwarn'+(grace?' soft':'')}>${grace?html`You claimed this less than an hour ago, so it <b>won’t count</b> against your profile. You can’t claim this brief again.`:html`This counts like a <b>missed deadline</b> on your profile. No payment for this order, and you can’t claim this brief again.`}</div>
 <div class="btns" style="margin-top:14px"><button type="button" class="btn o" onClick=${onKeep}>Keep order</button><button type="button" class=${'btn r'+(ok?'':' dim')} onClick=${()=>ok&&onDone()}>Cancel order</button></div>`}
function BCancelSheet({onClose}){return html`<h3>Cancel & refund</h3><p class="sd">Your money stays safe in Ybex SafePay. Here’s when you can cancel:</p>
 ${[['Slots no one has claimed','After 24 h from posting · full refund of those slots'],['A claimed order','If the creator sent nothing for 24 h after their timer started · full refund'],['A video was already sent','Can’t cancel — use Ask for changes or Raise an issue']].map((x,i)=>html`<div class="cxterm"><span class="cxi" style=${i===2?'background:#FEF2F2':''}>${I(i===2?'x':'check',15,i===2?'#DC2626':'var(--v)',2.6)}</span><div><b>${x[0]}</b><span>${x[1]}</span></div></div>`)}
 <div class="cwarn soft" style="margin-top:12px">Refunds go to your saved bank / UPI. The Ybex team sends it and shares the UTR.</div>
 <div class="btns" style="margin-top:14px"><button type="button" class="btn o" onClick=${onClose}>Close</button><button type="button" class="btn r dim">Cancel open slots · after 24 h</button></div>`}
function CTabs({go}){const u=ADP.user||{};const [pic,setPic]=useState(u.picture||u.photo||u.profile_image||u.avatar||''); /* v588: same photo as the app's own bar */
 const H=html`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`;
 const tabs=[['/creator/dashboard','Home','nhome'],['/campaigns','Campaigns','compass'],['c_feed','UGC','zap',true],['/creator/inbox','Inbox','nchat'],['/creator/profile','Profile','nuser']];
 return html`<nav class="ctabs">${tabs.map(([id,n,ic,raised],i)=>html`<button type="button" class=${(raised?'on raised':'')} onClick=${()=>id.startsWith('/')?ADP.nav(id):go(id,'f')}>${raised?html`<span class="rb">${I(ic,22,'#fff',2.2)}</span>`:id==='/creator/profile'&&pic?html`<img src=${pic} alt="" style="width:24px;height:24px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 1px #E5E5EA" onError=${()=>setPic('')}/>`:I(ic,22,'currentColor',1.8)}<span>${n}</span></button>`)}</nav>`}

function BCard({o,go,hot,P$}){const left=o.spots[0],all=o.spots[1];
 return html`<button type="button" class=${'bc'+(hot?' hot':'')} onClick=${()=>go('c_brief','f')}>
  <div class="bch"><span class="bclg" style=${o.bg?'background:'+o.bg:''}>${o.logo?html`<img src=${o.logo} alt=""/>`:o.lg}</span><b>${o.brand}</b>${o.ver&&html`<span class="bcv">${I('check',9,'#fff',3.6)}</span>`}<span class="bcago">${o.ago}</span></div>
  <div class="bcm"><div class="bcimg"><img class="bg" src=${o.img} alt=""/><img class="fg" src=${o.img} alt=""/></div>
   <div class="bcc"><div class="bct">${o.t}</div><div class="cxch">${o.chips.map(c=>html`<span class=${c==='Free product'?'g':''}>${c}</span>`)}</div></div></div>
  <div class="bcf"><div><small>You earn</small><b>${P$(o.pay)}${o.prod>0?html`<small class="pprod">+ ${P$(o.prod)} to buy it</small>`:''}</b></div>
   <div class="bcsp"><span>${left} of ${all} spots left</span><i><b style=${'width:'+((all-left)/all*100)+'%'}></b></i></div>
   ${o.fit?html`<span class="bcgo">View ${I('chev',14,'#fff',2.8)}</span>`:o.lock?html`<span class="bclock">${I('lock',12,'#6D28D9',2.6)} ${o.why}</span>`:html`<span class="bcno">${o.why}</span>`}</div></button>`}

function HowSheet({onClose}){return html`<h3>How UGC works</h3><p class="sd">3 simple steps. The money is already with Ybex before you start.</p>
 ${[['search','Pick a brief that fits you','Claim it and sign with an OTP'],['film','Shoot & upload','Follow the shot guide · we check quality first'],['lock','Get paid in 48 hours','Straight to your bank after the brand approves']].map((x,i)=>html`<div class="cxterm"><span class="cxi">${I(x[0],15,'var(--v)',2.2)}</span><div><b>${i+1}. ${x[1]}</b><span>${x[2]}</span></div></div>`)}
 <button type="button" class="btn p" style="width:100%;margin-top:16px" onClick=${onClose}>Got it</button>`}
function CFeed({s,go,open,P$}){const b=cBrief(s);const [f,setF]=useState('fit');
 const mine={brand:'Glow Botanics',logo:'/ugc/ugc-brand/glow-logo.svg',ver:true,t:b.pname+' · '+b.len+' sec Reel',img:'/ugc/ugc-home/v3.jpg',pay:b.payout,chips:[b.edit.n,b.wh.n,...(b.phys?['Free product']:[])],spots:[2,2],fit:true,ago:'12 min ago'};
 const list=f==='fit'?[mine,OTHER[1]]:[mine,...OTHER];
 return html`<div class=${'view enter-'+s.dir} key="cf"><div class="top"><div class="toprow" style="padding-left:4px"><div class="ttl"><b style="font-size:22px">Explore UGC</b><span class="exsub">${I('lock',11,'#059669',2.8)} Payment protected by Ybex</span></div>
  <button type="button" class="icbtn" aria-label="How it works" onClick=${()=>open({render:cl=>html`<${HowSheet} onClose=${cl}/>`})}>${I('info',18)}</button><button type="button" class="icbtn" aria-label="Search">${I('search',18)}</button></div>
  <div class="segx"><button type="button" class="on">Explore</button><button type="button" onClick=${()=>go('c_orders','f')}>Manage orders ${(s.corders||[]).filter(cNeeds).length>0&&html`<i>${(s.corders||[]).filter(cNeeds).length}</i>`}</button></div>
  <div class="cxf">${[['fit','Fits you · 2'],['all','All · 3'],['ugc','UGC only'],['inf','Influencer'],['near','Near me']].map(([k,n])=>html`<button type="button" class=${f===k?'on':''} onClick=${()=>setF(k)}>${n}</button>`)}</div></div>
 <div class="scroll" style="padding-bottom:110px!important">

  ${list.map((o,i)=>html`<${BCard} key=${o.t} o=${o} go=${go} hot=${i===0} P$=${P$}/>`)}
  <div class="psub" style="text-align:center;margin:6px 0 10px">New briefs come in every day. Turn on alerts so you’re first.</div>
 </div><${CTabs} go=${go}/></div>`}

function CBriefDetail({s,go,open,say,P$}){const b=cBrief(s);const [more,setMore]=useState(false);
 const fit=[['KYC','Verified'],['Language',b.lang],['Who',(b.gender==='female'?'Women':'Men')+' · '+b.ages.join(', ')],['Followers',b.plan.who],...(b.green?[['Green screen','Needed at your place']]:[])];
 const claim=()=>open({render:cl=>html`<${ClaimSheet} b=${b} P$=${P$} onDone=${()=>{cl();setTimeout(()=>go('c_claimed','up'),260)}}/>`});
 return html`<div class=${'view enter-'+s.dir} key="cb">${CTop({t:'Brief',sub:'Glow Botanics',back:()=>go('c_feed','b'),right:html`<button type="button" class="icbtn" aria-label="Save" onClick=${()=>say('Saved for later')}>${I('save',18)}</button>`})}
 <div class="scroll">
  <div class="cxhero"><div class="bcimg" style="width:100%;height:200px;border-radius:0"><img class="bg" src="/ugc/ugc-home/v3.jpg" alt=""/><img class="fg" src="/ugc/ugc-home/v3.jpg" alt=""/></div><div class="cxhb"><div class="cxbr"><img src="/ugc/ugc-brand/glow-logo.svg" alt=""/><b>Glow Botanics</b><span class="tag g" style="height:20px">Verified</span></div>
   <div class="cxt" style="font-size:19px">${b.pname}</div>
   <div class="cxpaybig"><div><small>You earn</small><b>${P$(b.payout)}</b></div><div><small>Money</small><b class="g">${I('lock',12,'#059669',2.6)} Held safe</b></div><div><small>Product</small><b>${b.phys?'Free, keep it':'Online'}</b></div></div></div></div>

  <div class="card"><div class="lbl"><b>Do you fit?</b><span class="tag g">${I('check',11,'#059669',3)} Yes, you can claim</span></div>
   ${fit.map(f=>html`<div class="cxrow"><span class="cxok">${I('check',12,'#fff',3.4)}</span><span>${f[0]}</span><b>${f[1]}</b></div>`)}</div>

  <div class="card"><div class="lbl"><b>What to make</b></div>
   <div class="cxwm"><img src=${b.wh.img||'/ugc/ugc-where/any.jpg'} alt=""/><div><b>${b.wh.n}</b><span>${b.wh.s}</span></div></div>
   <div class="cxspec">${[[b.len+' sec','Length'],[b.shape==='portrait'?'9:16':'16:9',b.shape==='portrait'?'Portrait':'Landscape'],[b.lang,'Language'],['1080p','Min. quality']].map(x=>html`<div><b>${x[0]}</b><span>${x[1]}</span></div>`)}</div>
   <div class="cxsend"><span class="cxi">${I(b.edit.ic,16,'var(--v)',2)}</span><div><b>You send: ${b.edit.n}</b><span>${b.edit.id==='raw'?'Just the clips, no editing needed':b.edit.id==='both'?'The final video + all raw clips':'Final video with cuts, captions and music'}</span></div></div>
   ${b.collab?html`<div class="cxsend"><span class="cxi">${I('user',16,'var(--v)',2)}</span><div><b>Also post it as a Collab</b><span>On your Instagram with @glowbotanics, after approval</span></div></div>`
    :html`<div class="cxsend"><span class="cxi" style="background:#ECFDF5">${I('check',16,'#059669',2.4)}</span><div><b>No posting needed</b><span>The brand runs the video as its own ad</span></div></div>`}</div>

  <div class="card"><div class="lbl"><b>Say these lines</b><span class="tag v">Must</span></div>
   ${b.lines.map(l=>html`<div class="cxline">“${l}”</div>`)}
   <button type="button" class="cxlisten" onClick=${()=>say('Playing: “'+b.pname+'”')}>${IF('play',12,'var(--v)')} Hear how to say “${b.pname.split(' ').slice(0,2).join(' ')}”</button>
   <div class="psub" style="margin-top:10px">Talk about: ${b.benefits.join(' · ')}</div></div>

  <div class="card"><div class="lbl"><b>Brand rules</b></div>
   <div class="cxlogo"><div class="cxreel"><span class="cxdot" style=${{'Top left':'left:6px;top:14px','Top right':'right:6px;top:14px','Center':'left:50%;top:40%;transform:translateX(-50%)','End card only':'left:50%;bottom:30px;transform:translateX(-50%)','No logo':'display:none'}[b.pos]||'right:6px;top:14px'}><img src="/ugc/ugc-brand/glow-logo.svg" alt=""/></span></div>
    <div><b>Logo: ${b.pos}</b><span>${b.pos==='No logo'?'Don’t add any logo':'Logo file unlocks when you claim'}</span></div></div>
   <div class="cxdd"><div class="do">${b.dos.map(d=>html`<p>${I('check',13,'#059669',3)} ${d}</p>`)}</div><div class="dont">${b.donts.map(d=>html`<p>${I('x',13,'#DC2626',3)} ${d}</p>`)}</div></div>
   <div class="cxwear"><span>Wear: <b>${b.wear}</b></span>${Object.entries(b.colors).map(([n,st])=>{const hx=(COLORS.find(c=>c[0]===n)||[0,'#ccc'])[1];return html`<span class=${'cxcol '+st}><i style=${'background:'+hx}></i>${st==='avoid'?'No ':''}${n}</span>`})}</div></div>

  <button type="button" class="cxmore" onClick=${()=>setMore(!more)}><span>Deadline, payment & changes</span>${I(more?'up':'down',16,'#6B7280',2.4)}</button>
  ${more&&html`<div class="card enter-up">${[['info',b.deliv+' hours to send the first video',b.phys?'Timer starts when you get the product':'Timer starts when you sign'],['edit','Up to 3 change rounds','Changes outside the brief? You can say no'],['lock','Paid in 48 hours','After the brand approves · straight to your bank']].map(x=>html`<div class="cxterm"><span class="cxi">${I(x[0],15,'var(--v)',2.2)}</span><div><b>${x[1]}</b><span>${x[2]}</span></div></div>`)}</div>`}
 </div>
 <div class="dock d1"><button type="button" class="dest2" onClick=${()=>say('Opening chat with Glow Botanics')}><span class="dl">Have a doubt?</span><b class="damt" style="font-size:15px;color:var(--v)">${I('chat',15,'var(--v)',2.2)} Ask brand</b></button>
  <${Ripple} cls="btn p dnext ready" style="justify-content:center" onClick=${claim}><span style="white-space:nowrap">I commit · claim for ${P$(b.payout)}</span><//></div></div>`}

const RIGHTS={basic:'15 days',pro:'45 days',premium:'6 months'};
function ClaimSheet({b,s,P$,onDone}){const brief=s&&s.real?s.real.brief:null;const user=ADP.user||{};
 const ag=brief?A.creatorAgreement(brief,user):null;
 const [ok,setOk]=useState(false);const [ph,setPh]=useState('terms');const [otp,setOtp]=useState('');const [busy,setBusy]=useState(false);const [err,setErr]=useState('');const [mail,setMail]=useState(user.email||'');const doc=useRef();const [atEnd,setAtEnd]=useState(false);
 useEffect(()=>{if(ph!=='terms')return;const el=doc.current;if(!el)return;let raf,stop=false;const t0=performance.now()+700;const H=()=>el.scrollHeight-el.clientHeight;
  const f=t=>{if(stop)return;const u=Math.max(0,(t-t0)/7000);el.scrollTop=H()*Math.min(1,u*(2-u));if(u<1)raf=requestAnimationFrame(f)};raf=requestAnimationFrame(f);
  const halt=()=>{stop=true};el.addEventListener('pointerdown',halt);el.addEventListener('wheel',halt);return()=>{stop=true;cancelAnimationFrame(raf)}},[ph]);
 const send=async()=>{if(!ok||busy)return;if(!brief){setPh('otp');return}setBusy(true);setErr('');try{const r=await A.sendClaimOtp(brief,user);setMail(r.email);setPh('otp');setOtp('');if(r.testCode)setErr('Test mode: code '+r.testCode)}catch(e){setErr((e&&e.message&&e.message.length<120)?e.message:'Couldn’t send the code. Try again.')}finally{setBusy(false)}};
 const verify=async()=>{if(otp.length<6||busy)return;setBusy(true);setErr('');try{const r=await A.claimBrief(brief,user,otp);setPh('done');setTimeout(()=>onDone(r),1100)}
  catch(e){const d=e&&e.response&&e.response.data;const code=String(d&&d.code||'');setErr(!e||!e.response?'No internet. Check your connection and tap Verify again.':(d&&(d.detail||d.error))||'Wrong or expired code. Tap Resend to get a new one.');if(code==='KYC_REQUIRED')setTimeout(()=>ADP.nav('/creator/kyc'),1500);if(/ALREADY_CLAIMED/.test(code))setTimeout(()=>(ADP.back||ADP.nav)('/creator/ugc/orders'),1500)}finally{setBusy(false)}};
 const dl=e=>{const btn=e.currentTarget;const scr=btn.closest('.screen')||document.body;const sr=scr.getBoundingClientRect(),br=btn.getBoundingClientRect();const sc2=(sr.width/scr.offsetWidth)||1;const d=document.createElement('div');d.className='dlfly';d.innerHTML='<b>PDF</b><i></i><i></i><i></i>';d.style.left=((br.left-sr.left)/sc2+br.width/2-22)+'px';d.style.top=((br.top-sr.top)/sc2-30)+'px';scr.appendChild(d);
  d.animate([{transform:'translateY(0) scale(.6) rotate(0)',opacity:0},{transform:'translateY(-30px) scale(1) rotate(-6deg)',opacity:1,offset:.25},{transform:'translateY(520px) scale(.8) rotate(14deg)',opacity:0}],{duration:1100,easing:'cubic-bezier(.4,0,.6,1)',fill:'forwards'}).onfinish=()=>d.remove();
  if(brief)A.downloadAgreement(brief,user).catch(()=>{})};
 if(ph==='otp'||ph==='done')return html`<h3>${ph==='done'?'Agreement signed':'Enter OTP'}</h3><p class="sd">${ph==='done'?'Brief claimed. Opening your order…':html`We sent a 6-digit code to your email <b>${mail||'your email'}</b>`}</p>
  <label class=${'otp otpin otp6'+(ph==='done'?' ok':'')}>${[0,1,2,3,4,5].map(i=>html`<span class=${(otp[i]?'on':'')+(ph==='otp'&&i===otp.length?' cur':'')}>${otp[i]||''}</span>`)}<input inputmode="numeric" autocomplete="one-time-code" maxlength="6" value=${otp} onInput=${e=>{setOtp(e.target.value.replace(/\D/g,'').slice(0,6));setErr('')}} disabled=${ph==='done'}/></label>
  ${err&&html`<div class="cperr" style="justify-content:center;margin-top:8px">${err}</div>`}
  ${ph==='otp'?html`<button type="button" class=${'btn p'+(otp.length===6?'':' dim')} style="width:100%;margin-top:14px" onClick=${verify}>${busy?html`<span class="spin"></span>`:'Verify & sign'}</button><button type="button" class="cxlink" style="margin-top:6px" onClick=${send}>Resend to email</button>`:html`<div class="agdone">${I('check',26,'#fff',3.4)}</div>`}`;
 const keys=ag?ag.keyPoints.map(k=>[k.label,k.value,k.hint]):[['Payout',P$(b.payout),'Held safe by Ybex'],['Deadline',b.deliv+' hours','From signing']];
 const cl=ag?ag.clauses.map(c=>[c.title,c.body]):[];
 return html`<h3>Creator agreement</h3><p class="sd">Read it once. Your OTP signature is saved with this exact text.</p>
  <div class="agk">${keys.map(k=>html`<div><span>${k[0]}</span><b>${k[1]}</b><small>${k[2]}</small></div>`)}</div>
  <div class="agwrap"><div class="agdoc" ref=${doc} onScroll=${e=>{const el=e.target;if(el.scrollTop+el.clientHeight>=el.scrollHeight-6)setAtEnd(true)}}><div class="agdh"><b>${(ag&&ag.title)||'Creator agreement'} · ${b.pname}</b><small>Ybex Media · ${b.brandName}</small></div>${cl.map((c,i)=>html`<p><b>${i+1}. ${c[0]}</b> ${c[1]}</p>`)}<div class="agend"><span>— End of agreement —</span><button type="button" class="agdl" onClick=${dl}><span style="display:flex;transform:rotate(180deg)">${I('up',14,'#fff',2.6)}</span> Download PDF</button></div></div>${!atEnd&&html`<span class="aghint">Scroll to read ${I('down',12,'var(--v2)',2.6)}</span>`}</div>
  <button type="button" class=${'check'+(ok?' on':'')} style="margin-top:10px" onClick=${()=>setOk(!ok)}><span class="cbox">${I('check',15,'#fff',3.5)}</span><div style="flex:1"><b>I agree to all the terms</b><span>The code goes to your email</span></div></button>
  ${err&&html`<div class="cperr" style="margin-top:8px">${err}</div>`}
  <button type="button" class=${'btn p'+(ok?'':' dim')} style="width:100%;margin-top:12px" onClick=${send}>${busy?html`<span class="spin"></span>`:'Send OTP'}</button>`}

function useCount(on,startSec){const [t,setT]=useState(startSec);useEffect(()=>{if(!on)return;setT(startSec);const end=Date.now()+startSec*1000;const iv=setInterval(()=>setT(Math.max(0,Math.round((end-Date.now())/1000))),1000);return()=>clearInterval(iv)},[on]);return t}
const fmtT=t=>{const d=Math.floor(t/86400),h=Math.floor(t%86400/3600),m=Math.floor(t%3600/60),sec=t%60;return [[d,'d'],[h,'h'],[m,'m'],[sec,'s']]};

function CClaimed({s,up,go,open,say,P$}){const b=cBrief(s);const sh=s.ship;const live=!b.phys||sh.got;const [ntf,setNtf]=useState(false);
 const t=useCount(live,b.deliv*3600);
 useEffect(()=>{if(!live||!b.phys)return;setNtf(true);const to=setTimeout(()=>setNtf(false),3800);return()=>clearTimeout(to)},[live]);
 const setSh=o=>up(x=>({ship:{...x.ship,...o}}));
 const editAddr=()=>open({render:cl=>html`<h3>Ship to</h3><p class="sd">The brand ships the product here.</p><input class="inp" style="width:100%" value="21, Shanti Nagar, Jaipur 302006"/><button type="button" class="btn p" style="width:100%;margin-top:12px" onClick=${()=>{cl();say('Address saved')}}>Save</button>`});
 const stage=!sh.addr?0:!sh.shipped?1:!sh.got?2:3;
 const cancel=()=>open({render:cl=>html`<${CCancelSheet} grace=${stage<2} value=${sh.shipped&&!sh.got||sh.got?s.product.price:0} P$=${P$} onKeep=${cl} onDone=${()=>{cl();say('Order cancelled');setTimeout(()=>go('c_feed','b'),400)}}/>`});
 return html`<div class="view enter-up" key="cc">${ntf&&html`<${Notif} t="Your timer has started" b=${`Product received. Send the first video within ${b.deliv} hours. We’ll remind you before it ends.`}/>`}
 <div class="clhero"><${Confetti}/>
  <div class="clpair"><span class="clav"><img src="/ugc/ugc-creators/c3.jpg" alt=""/></span><span class="cllink">${I('plus',16,'#1A2E05',3)}</span><span class="clav sq"><img src="/ugc/ugc-brand/glow-logo.svg" alt=""/></span></div>
  <div class="clt">Brief claimed!</div><div class="cls">Agreement signed · ${b.pname}</div>
  <div class="pstat" style="margin-top:12px"><b>${P$(b.payout)}</b> in secure payment hold for you</div></div>
 <div class="scroll" style="padding-top:14px">
  <div class=${'card cltimer'+(live?' on':'')}>
   <div class="lbl"><b>${live?'Your timer is running':'Your timer'}</b>${live?html`<span class="tag g"><i class="ldot" style="width:7px;height:7px;background:#10B981"></i> Live</span>`:html`<span class="tag" style="background:#FEF3C7;color:#92400E">Starts when product arrives</span>`}</div>
   <${TimerRing} t=${live?t:b.deliv*3600} total=${b.deliv*3600} live=${live} deliv=${b.deliv}/>
   <div class="psub" style="margin-top:8px">${live?`Send the first video within ${b.deliv} hours. Reminders come to your phone.`	:`Your ${b.deliv} hours start when you get the product (or 2 days after it’s shipped, if you don’t confirm). Nothing is ticking yet.`}</div></div>
  <${Expert} b=${b} say=${say}/>
  ${b.phys&&html`<div class="card"><div class="lbl"><b>Your product</b>${stage<2&&html`<button type="button" class="edit" onClick=${editAddr}>${I('edit',13)} Address</button>`}</div>
   <div class="clship2"><div class="cltrack"><i style=${'width:'+Math.min(100,stage/3*100)+'%'}></i><span class="cltruck" style=${'left:'+Math.min(100,stage/3*100)+'%'}>${stage>=3?'🎁':'🚚'}</span></div><div class="cllab">${['Address','Shipped','Delivered','Started'].map((x,i)=>html`<span class=${stage>i?'on':''}>${x}</span>`)}</div></div>
   <div class="shst">${stage===0?html`${I('pin',15,'var(--v)',2.2)}<span>Ship to: <b>21, Shanti Nagar, Jaipur 302006</b></span>`
    :stage===1?html`${I('info',15,'#B45309',2.2)}<span>Waiting for Glow Botanics to ship. If it isn’t shipped in 3 days, you can cancel free.</span>`
    :stage===2?html`<div class="trk"><div class="trkh"><b>${sh.courier}</b><span>${sh.awb||'Hand delivery'}</span><button type="button" onClick=${()=>say('Opening live tracking')}>Track live</button></div>
     ${[['Out for delivery','Today, 9:12 AM · Jaipur','now'],['Reached Jaipur hub','Yesterday, 8:40 PM','ok'],['Picked up from Glow Botanics','Thu, 11:40 AM','ok']].map(e=>html`<div class=${'trke '+e[2]}><i></i><span><b>${e[0]}</b><small>${e[1]}</small></span></div>`)}
     <p class="trkp">Expected today. Tap “I got the product” when it arrives. If you don’t, your timer starts 2 days after the courier marks it delivered.</p>
     <button type="button" class="trkr" onClick=${()=>open({render:cl=>html`<h3>Problem with the product?</h3><p class="sd">Your timer pauses while Ybex checks. Add a photo or unboxing video.</p>${['Not received yet','Box was empty','Damaged product','Wrong product'].map(x=>html`<button type="button" class="cxterm" style="width:100%;text-align:left;margin-top:8px" onClick=${()=>{cl();say('Reported · timer paused · Ybex will call you')}}><span class="cxi">${I('info',15,'#B45309',2.2)}</span><div><b>${x}</b><span>${x==='Not received yet'?'We’ll check with the courier':'Photo or unboxing video needed'}</span></div></button>`)}`})}>Report a problem</button></div>`
    :html`${I('check',15,'#059669',2.6)}<span>Product received · timer started</span>`}</div>
   ${stage===1&&html`<button type="button" class="cxlink" style="margin:4px 0 0;padding:4px 0" onClick=${()=>go('b_ship','f')}>See brand’s side: ship it →</button>`}</div>`}
  <button type="button" class="cxlink" style="color:#6B7280;font-weight:600;margin-bottom:6px" onClick=${cancel}>${stage<2?'Changed your mind? Cancel':'Can’t do this order? Cancel'}</button>
 </div>
 <div class="bottom"><div class="btns">${stage===0?html`<${Ripple} cls="btn p" onClick=${()=>{setSh({addr:true});say('Address confirmed · brand will ship it')}}>Confirm address<//>`
  :stage===2?html`<${Ripple} cls="btn p" onClick=${()=>{setSh({got:true})}}>${I('check',18)} I got the product<//>`
  :html`<${Ripple} cls=${'btn p'+(stage===1?' dim':'')} onClick=${()=>stage===1?say('You can start once the product arrives','alert'):go('c_ws','f')}>Open shoot guide ${I('chev',18)}<//>`}</div></div></div>`}

/* brand: ship the product (rough) */
function BShip({s,up,go,say}){const b=cBrief(s);const sh=s.ship;const [mode,setMode]=useState('courier');const [c,setC]=useState(sh.courier);const [awb,setAwb]=useState('');const [pack,setPack]=useState(false);const [chk,setChk]=useState(0);
 useEffect(()=>{setChk(0);if(awb.length<8)return;setChk(1);const t=setTimeout(()=>setChk(awb.toUpperCase().startsWith('DLV')||awb.length>=10?2:3),900);return()=>clearTimeout(t)},[awb,c]);
 const ready=mode==='hand'?pack:chk===2;
 const done=()=>{if(!ready)return say(mode==='hand'?'Add a photo of the packed product':'Add a valid tracking number','alert');up(x=>({ship:{...x.ship,shipped:true,courier:mode==='hand'?'Hand delivery':c,awb:mode==='hand'?'':awb,mode,pack}}));say('Marked shipped · Riya is notified');setTimeout(()=>go('c_claimed','b'),500)};
 return html`<div class=${'view enter-'+s.dir} key="bsh">${CTop({t:'Ship to Riya',sub:'Glow Botanics · '+b.pname,back:()=>go('c_claimed','b')})}
 <div class="scroll" style="padding-bottom:120px!important">
  <div class="shdl"><div><small>Ship by</small><b>Sat, 21 Dec</b><span>2 days 23 hrs left</span></div><div class="shdlbar"><i style="width:8%"></i></div><p>Riya’s ${b.deliv}-hour timer starts when the product reaches her. Not shipped in 3 days? She can cancel and the slot opens for others.</p></div>
  <div class="shsec">1 · How will you send it?</div>
  <div class="shmode">${[['courier','🚚','My courier','Delhivery, Blue Dart…'],['hand','🤝','Hand it over','Same city, by hand'],['ybex','📦','Ybex pickup','Coming soon']].map(m=>html`<button type="button" class=${(mode===m[0]?'on':'')+(m[0]==='ybex'?' soon':'')} onClick=${()=>m[0]==='ybex'?say('Ybex pickup is coming soon'):setMode(m[0])}><span>${m[1]}</span><b>${m[2]}</b><small>${m[3]}</small></button>`)}</div>
  <div class="shsec">2 · Send to</div>
  <div class="card shaddr"><div>${I('pin',16,'var(--v)',2.2)}<span><b>Riya Sharma</b>21, Shanti Nagar, Jaipur 302006<small>Phone hidden · courier calls through Ybex</small></span></div><div class="shab"><button type="button" onClick=${()=>say('Address copied')}>Copy</button><button type="button" onClick=${()=>say('Label PDF downloaded')}>Print label</button></div></div>
  <div class="shsec">3 · Pack it</div>
  <div class="card"><div class="cxwm" style="margin:0"><img src="/ugc/ugc-prod/p1.jpg" alt=""/><div><b>${b.pname} × 1</b><span>Value ₹${s.product.price||'799'} · Riya keeps it</span></div></div>
   <button type="button" class=${'shpack'+(pack?' on':'')} onClick=${()=>setPack(!pack)}>${pack?html`<img src="/ugc/ugc-prod/p3.jpg" alt=""/><span><b>Packed photo added</b><small>Protects you if she says the box was empty</small></span>${I('check',16,'#16A34A',3)}`:html`<span class="shcam">📷</span><span><b>Add a photo of the packed product</b><small>${mode==='hand'?'Needed for hand delivery':'Recommended · protects you from fake claims'}</small></span>`}</button></div>
  ${mode==='courier'?html`<div class="shsec">4 · Tracking</div>
  <div class="card"><div class="cchips">${['Delhivery','Blue Dart','DTDC','India Post','Other'].map(x=>html`<button type="button" class=${c===x?'on':''} onClick=${()=>setC(x)}>${x}</button>`)}</div>
   <div class=${'shawb s'+chk}><input class="inp" style="width:100%" placeholder="Tracking / AWB number" value=${awb} onInput=${e=>setAwb(e.target.value.replace(/\s/g,''))}/>${chk===1&&html`<span class="qspin"></span>`}${chk===2&&I('check',16,'#16A34A',3)}</div>
   ${chk===2&&html`<div class="shok">${I('check',13,'#fff',3.4)}<span><b>${c} tracking found</b> · Picked up today, 11:40 AM · Jaipur hub</span></div>`}
   ${chk===3&&html`<div class="shbad">We can’t find this number on ${c}. Check it and try again.</div>`}
   <button type="button" class="cxlink" style="margin:6px 0 0;padding:2px 0" onClick=${()=>setAwb('DLV2041887')}>Use demo number</button></div>`
  :html`<div class="shsec">4 · Handover code</div><div class="card"><div class="psub" style="color:var(--ink)">When you hand it over, ask Riya for her <b>4-digit delivery code</b> from the app and enter it. That proves she got it.</div><div class="otp" style="margin:12px 0 0">${['','','',''].map(()=>html`<span></span>`)}</div></div>`}
  <div class="shsee"><b>What Riya sees</b><span>“Glow Botanics shipped your product · ${mode==='hand'?'Hand delivery':c} · track live”</span></div>
 </div>
 <div class="bottom"><div class="btns"><${Ripple} cls=${'btn p'+(ready?'':' dim')} onClick=${done}>Mark as shipped<//></div></div></div>`}

function CWork({s,go,open,say,P$}){const b=cBrief(s);const [done,setDone]=useState({});const [tips,setTips]=useState(false);const t=useCount(true,(b.deliv-3)*3600+41*60);
 const pn=b.pname.split(' ').slice(-1)[0].toLowerCase();const total=b.deliv*3600;const left=t/total;
 const scenes=[['0–3s','Hook','Hold the '+pn+' close, say why you tried it'],['3–10s','Show it','Label to camera, name readable'],['10–22s','Use it','Apply it, show the result'],['22–27s','Say the line','“'+b.lines[0]+'”',true],['27–30s','Your take','One honest line + smile']];
 const n=Object.values(done).filter(Boolean).length;const H=Math.floor(t/3600),M=Math.floor(t%3600/60);
 const avoid=Object.entries(b.colors).filter(([,v])=>v==='avoid').map(([k])=>'No '+k.toLowerCase());
 const rules=[b.len+' sec',b.shape==='portrait'?'9:16 upright':'16:9 sideways','Logo '+b.pos.toLowerCase(),b.wear,...avoid,b.edit.n];
 return html`<div class=${'view enter-'+s.dir} key="cw">${CTop({t:'Your shoot',sub:'Glow Botanics · '+b.pname,back:()=>go('c_feed','b'),right:html`<button type="button" class="icbtn" aria-label="Chat with brand" onClick=${()=>say('Opening chat')}>${I('chat',18)}</button>`})}
 <div class="scroll" style="padding-bottom:190px!important">
  <div class="wkhero"><img class="wkhimg" src="/ugc/ugc-home/v3.jpg" alt=""/><div class="wkhsh"></div>
   <div class="wkhtop"><span class="wkhlg"><img src="/ugc/ugc-brand/glow-logo.svg" alt=""/></span><span>Glow Botanics</span><span class="wkhpay">${P$(b.payout)}</span></div>
   <div class="wkhmid"><div class="wkring"><svg class="rg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="5"/><circle cx="24" cy="24" r="20" fill="none" stroke="#C6F432" stroke-width="5" stroke-linecap="round" stroke-dasharray="125.7" stroke-dashoffset=${125.7*(1-left)} transform="rotate(-90 24 24)"/></svg>${I('film',16,'#fff',2.2)}</div>
    <div><b class="wkb">${H}h ${M}m left</b><span class="wks">First video due · you’re on track</span></div></div>
   <div class="wkst">${['Signed','Shooting','Review','Paid'].map((x,i)=>html`<span class=${i===0?'done':i===1?'now':''}>${x}</span>`)}</div></div>

  <${Expert} b=${b} say=${say}/>
  <div class="wkhd"><b>Your script</b><span>Say it your way</span></div>
  <div class="cbcard" style="padding:10px"><${Prompter} ro lines=${s.product.script&&s.product.script.lines&&s.product.script.lines.length?s.product.script.lines:scriptsFor(s.product,s.goal)[0].lines} len=${b.len} poster="/ugc/ugc-goal/review.jpg" onEdit=${()=>{}} onRewrite=${()=>{}}/></div>
  <div class="wkhd"><b>Shot list</b><span>${n}/5 shot</span></div>
  <div class="wkl">${scenes.map((x,i)=>html`<button type="button" class=${'wkr'+(done[i]?' on':'')+(x[3]?' must':'')} onClick=${()=>{buzz('tick');setDone({...done,[i]:!done[i]})}}>
   <span class="wkc">${done[i]?I('check',12,'#fff',3.4):i+1}</span>
   <span class="wkt2"><b>${x[1]}</b><small>${x[2]}</small></span>
   ${x[3]?html`<span class="wkcp" role="button" aria-label="Copy line" onClick=${e=>{e.stopPropagation();say('Line copied')}}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" stroke-width="2.4" stroke-linecap="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/></svg></span>`:html`<span class="wktm">${x[0]}</span>`}</button>`)}</div>

  <div class="wkhd"><b>Keep in mind</b></div>
  <div class="wkrules">${rules.map(r=>html`<span>${r}</span>`)}</div>
  <div class="wkdd">${b.dos.map(x=>html`<p class="y">${I('check',13,'#059669',3)} ${x}</p>`)}${b.donts.map(x=>html`<p class="n">${I('x',13,'#DC2626',3)} ${x}</p>`)}</div>

  <div class="wkmore">${[['up','Logo file',()=>say('Logo downloaded')],['film','Full brief',()=>go('c_brief','f')],['info','Shoot tips',()=>setTips(!tips)]].map(x=>html`<button type="button" onClick=${x[2]}>${I(x[0],16,'var(--v)',2.2)}<span>${x[1]}</span></button>`)}</div>
  ${tips&&html`<div class="cxtips enter-up" style="margin-top:10px">${[['Camera','1080p · 30fps'],['Phone',b.shape==='portrait'?'Hold it upright':'Hold it sideways'],['Light','Face a window'],['Sound','Quiet room, no fan']].map(x=>html`<div><span>${x[0]}</span><b>${x[1]}</b></div>`)}</div>`}
  <button type="button" class="cxlink" style="color:#9CA3AF;font-weight:600;text-decoration:none;margin-top:10px" onClick=${()=>open({render:cl=>html`<${CCancelSheet} grace=${false} value=${cBrief(s).phys?s.product.price:0} onKeep=${cl} onDone=${()=>{cl();say('Order cancelled · slot goes back to other creators');setTimeout(()=>go('c_feed','b'),400)}}/>`})}>Can’t do this order? Cancel</button>
 </div>
 <div class="wkdock"><${Ripple} cls="btn p" style="width:100%" onClick=${()=>go('c_upload','f')}>${I('up',18)} Upload video<//></div>
 <${CTabs} go=${go}/></div>`}

function CSent({s,go,P$}){const b=cBrief(s);const [ntf,setNtf]=useState(false);
 useEffect(()=>{const t=setTimeout(()=>setNtf(true),2200);const t2=setTimeout(()=>setNtf(false),6200);return()=>{clearTimeout(t);clearTimeout(t2)}},[]);
 const thumb=(s.up&&s.up.file&&s.up.file.thumb)||(s.real&&s.real.hero)||'/ugc/ugc-home/v3.jpg';
 return html`<div class="view enter-up" key="sent">${ntf&&html`<${Notif} t=${BN(s)+' is watching your video'} b="You’ll hear back soon. Usually within 24 hours."/>`}
 <div class="scroll" style="padding-top:calc(54px + var(--ybt,0px))">
  <div style="position:relative;border-radius:26px;padding:22px 16px 18px;background:linear-gradient(160deg,#F5F3FF 0%,#EDE9FE 55%,#FDF4FF 100%);overflow:hidden">
   <div style="display:flex;align-items:center;justify-content:center;gap:0">
    <div style="position:relative;width:104px;aspect-ratio:9/16;border-radius:18px;overflow:hidden;border:3px solid #fff;box-shadow:0 16px 30px -16px rgba(30,15,69,.65);flex:none;background:#111"><img src=${thumb} alt="Your video" style="width:100%;height:100%;object-fit:cover;display:block"/><span style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:34px;height:34px;border-radius:17px;background:rgba(0,0,0,.35);display:grid;place-items:center">${IF('play',13,'#fff')}</span></div>
    <div aria-hidden="true" style="flex:1;max-width:92px;display:flex;align-items:center;gap:0;margin:0 6px"><i style="flex:1;border-top:2.5px dashed #A78BFA"></i><span style="width:30px;height:30px;border-radius:50%;background:#16A34A;display:grid;place-items:center;flex:none;box-shadow:0 0 0 4px #fff">${I('check',15,'#fff',3.4)}</span><i style="flex:1;border-top:2.5px dashed #A78BFA"></i></div>
    <div class="snto" style="position:static;margin:0;animation:none;width:84px;height:84px;flex:none">${s.real&&!s.real.brandLogo?html`<b style="display:grid;place-items:center;width:100%;height:100%;font:800 34px 'DM Sans';color:#7C3AED">${BN(s).slice(0,1).toUpperCase()}</b>`:html`<img src=${s.real?s.real.brandLogo:'/ugc/ugc-brand/glow-logo.svg'} alt=""/>`}</div>
   </div>
   <div style="display:flex;justify-content:center;gap:0;margin-top:9px;font:700 12px 'DM Sans';color:#6B7280"><span style="width:104px;text-align:center">Your video</span><span style="flex:1;max-width:104px"></span><span style="width:84px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${BN(s)}</span></div>
  </div>
  <div style="text-align:center;margin-top:16px"><div style="font:800 25px 'DM Sans';letter-spacing:-.3px">Sent to ${BN(s)}</div><div class="psub" style="font-size:14px;margin-top:5px">Nice work${ADP.user&&ADP.user.name?', '+String(ADP.user.name).split(' ')[0]:''}. ${s.order&&!s.up.file?'Your video is with the brand.':'Your video passed all checks.'}</div></div>
  <div style="display:flex;align-items:center;gap:12px;margin-top:16px;padding:14px 16px;border-radius:20px;background:linear-gradient(135deg,#F5F3FF,#ECFDF5);border:1.5px solid #DDD6FE"><span style="width:42px;height:42px;border-radius:13px;background:#fff;display:grid;place-items:center;flex:none;box-shadow:0 6px 14px -10px rgba(124,58,237,.6)">${I('lock',19,'#7C3AED',2.4)}</span><span style="flex:1;min-width:0"><small style="display:block;font:600 12px 'DM Sans';color:#5B21B6">Held safely for you</small><b style="display:block;font:800 24px 'DM Sans';letter-spacing:-.3px;color:#047857">${P$(b.payout+(b.prodPay||0))}</b></span><span style="font:600 11.5px/1.35 'DM Sans';color:#6B7280;text-align:right;max-width:112px">In your bank within 48 hrs of approval</span></div>
  <div class="card" style="margin-top:12px"><div class="psub" style="font:700 11.5px 'DM Sans';letter-spacing:.06em;text-transform:uppercase;margin-bottom:2px">What happens next</div><div class="ltl" style="margin:0;padding:0">${[['done','Sent · checks passed',s.up.file&&s.up.file.dur?`${Math.min(s.up.file.w,s.up.file.h)}p · ${s.up.file.dur} sec · ${s.up.file.h>s.up.file.w?'9:16':'16:9'}`:'With the brand'],['cur','Brand reviews it','Usually within 24 hours'],['',`${P$(b.payout+(b.prodPay||0))} to your bank`,'Within 48 hours of approval']].map((x,i,arr)=>html`<div class=${'lrow '+x[0]}><span class="lic">${x[0]==='done'?I('check',13,'#fff',3.4):x[0]==='cur'?html`<i class="ldot"></i>`:i+1}</span>${i<arr.length-1&&html`<span class="lln"></span>`}<div><b>${x[1]}</b><span>${x[2]}</span></div></div>`)}</div></div>
  <div class="snsafe">${I('lock',16,'#047857',2.4)}<div><b>Your video is protected</b><span>The brand sees a watermarked preview and can’t download it until they approve.</span></div></div>
 </div>
 <div class="bottom"><div class="btns">${s.order?html`<button type="button" class="btn o" onClick=${()=>(ADP.back||ADP.nav)('/creator/ugc/orders')}>My orders</button><${Ripple} cls="btn p" onClick=${()=>ADP.nav('/creator/ugc')}>More briefs ${I('chev',17)}<//>`:html`<button type="button" class="btn o" onClick=${()=>go('c_feed','b')}>More briefs</button><${Ripple} cls="btn p" onClick=${()=>go('b_review','f')}>Brand’s view ${I('chev',17)}<//>`}</div></div></div>`}
/* Ravi 21 Dec: creator says no to a change that wasn't in the brief — with what & why. Brand sees the reason; Ybex support checks within 24 hrs. */
function DeclineChangesSheet({s,onClose,onDone}){const [k,setK]=useState([]);const [why,setWhy]=useState('');const [busy,setBusy]=useState(false);const [err,setErr]=useState('');
 const KINDS=['New script or lines','Different place','Extra video or shots','Different product','Other'];
 const tog=t=>setK(x=>x.includes(t)?x.filter(y=>y!==t):[...x,t]);
 const ok=k.length>0&&why.trim().length>=10;
 const send=()=>{if(!ok||busy){if(!busy)setErr(k.length?'Write at least a short line (10+ letters).':'Pick what was outside the brief.');return}setBusy(true);setErr('');
  A.declineChanges(s.order&&s.order.id,'Not in the brief: '+k.join(', ')+'. '+why.trim()).then(onDone).catch(e=>{setErr(A.errText?A.errText(e):(e&&e.message)||'Couldn’t send. Try again.');buzz('err')}).finally(()=>setBusy(false))};
 return html`<h3>This wasn’t in the brief</h3><p class="sd">You don’t have to do work the brand never asked for. Tell them what’s new — Ybex support checks it within 24 hours. Your money stays safe meanwhile.</p>
  <div class="lbl" style="margin:2px 0 8px"><b style="font-size:13.5px">What did they ask that’s new?</b></div>
  <div class="chips">${KINDS.map(t=>html`<button type="button" class=${'chip'+(k.includes(t)?' on':'')} onClick=${()=>tog(t)}>${t}</button>`)}</div>
  <textarea class="inp" rows="3" style="width:100%;margin-top:10px;resize:none" placeholder="e.g. The brief said shoot at home, now they want a café shoot" value=${why} onInput=${e=>setWhy(e.target.value.slice(0,400))}></textarea>
  ${err&&html`<div class="errt" style="margin-top:8px">${I('alert',15)} ${err}</div>`}
  <div class="btns" style="margin-top:14px"><button type="button" class="btn o" onClick=${onClose}>Back</button><button type="button" class=${'btn p'+(ok?'':' dim')} onClick=${send}>${busy?html`<span class="spin"></span>`:'Send reason'}</button></div>`}

function CChanges({s,up,go,open,say}){const b=cBrief(s);const r=s.rv;const asked=r.asked||(s.order?{reasons:[],note:'Open the chat to read what the brand asked for.'}:{reasons:['Logo not clear','Say the product name slowly'],note:'Please hold the bottle closer at 0:05 so the label shows.'});const left=r.asked||s.order?r.rounds:2;
 const real=!!s.order;const decline=()=>open({render:cl=>html`<${DeclineChangesSheet} s=${s} onClose=${cl} onDone=${()=>{cl();buzz('ok');say('Sent · the brand and Ybex support will see your reason');if(real){up(x=>({up:{...x.up,sent:true}}));go('c_upload','f')}else go('c_ws','b')}}/>`});
 return html`<div class=${'view enter-'+s.dir} key="cg">${CTop({t:'Small changes asked',sub:BN(s)+(real?' · '+left+' change round'+(left===1?'':'s')+' left':' · round '+(3-left)+' of 3'),back:()=>real?(ADP.back||ADP.nav)('/creator/ugc/orders'):go('c_ws','b')})}
 <div class="scroll">
  ${!real&&html`<${VPlayer} draft h=${300} logo=${b.pos} markers=${[5,18]} caps=${false}/>`}
  <div class="card" style="margin-top:12px;background:#FFFBEB;border:1px solid #FDE68A"><div class="lbl"><b style="color:#92400E">Fix these ${asked.reasons.length}</b>${!real&&html`<span class="tag" style="background:#FEF3C7;color:#92400E;white-space:nowrap">2 days</span>`}</div>
   ${asked.reasons.map((t,i)=>html`<div class="cxfix"><span class="scno" style="background:#F59E0B">${i+1}</span><b>${t}</b>${i===0&&!real&&html`<span class="tsm">at 0:05</span>`}</div>`)}
   ${asked.note&&html`<div class="cxnote">“${asked.note}”<small>— ${BN(s)}</small></div>`}</div>
  ${!real&&html`<div class="card"><div class="lbl"><b>Keep the rest</b><span class="tag g">Looks good</span></div>
   <div class="cxch">${['Length & shape','Outfit','The must line','Light & sound'].map(t=>html`<span class="g">${I('check',11,'#047857',3)} ${t}</span>`)}</div>
   <div class="psub" style="margin-top:8px">Only fix what’s asked — no need to reshoot everything.</div></div>`}${real&&html`<div class="psub" style="margin:10px 4px">Only fix what’s asked — no need to reshoot everything.</div>`}
  <div class="card"><div class="row"><div class="rowt"><b>Change rounds left: ${left}</b><span>After 3 rounds the brand must approve or cancel</span></div><div class="rounds">${[0,1,2].map(i=>html`<i class=${i<3-left?'used':''}></i>`)}</div></div></div>
  <button type="button" class="cxlink" onClick=${decline}>This wasn’t in the brief</button>${real&&html`<button type="button" class="cxlink" style="color:#6B7280;font-weight:600" onClick=${()=>openChat(s,say)}>Not clear? Ask the brand in chat</button>`}
 </div>
 <div class="bottom"><div class="btns"><${Ripple} cls="btn p" onClick=${()=>{if(real)up(x=>({up:{...x.up,file:null,phase:'',checks:[],ticks:{},sent:false}}));go('c_upload','f')}}>${I('up',18)} Upload fixed video<//></div></div></div>`}

function CPaid({s,go,say,P$}){const b=cBrief(s);const o=s.order;const fix=!!(o&&/LINKS/.test(o.stage||''));const [link,setLink]=useState(fix&&o.liveLink||'');const [posted,setPosted]=useState(o?(!fix&&(!o.needsLink||o.linkSent||o.paid)):!b.collab);const checking=!!(o&&posted&&o.needsLink&&!o.paid);const inBank=o?!!o.bankPaid:true;const [busy,setBusy]=useState(false);
 const fee=Math.round(b.payout*0.07);
 return html`<div class="view enter-up" key="cp">${CTop({t:posted?(checking?'Brand is checking your post':inBank?'You got paid':'Payment on its way'):fix?'Fix your post link':'Approved',sub:BN(s)+' · '+OID(s),back:()=>o?(ADP.back||ADP.nav)('/creator/ugc/orders'):go('c_feed','b')})}
 <div class="scroll" style="padding-bottom:110px!important">
  ${!posted&&fix&&html`<div class="card" style="background:#FFFBEB;border:1.5px solid #FCD34D;box-shadow:none"><b style="display:block;font:800 14.5px 'DM Sans';color:#78350F">${BN(s)} couldn’t accept the link</b><div class="psub" style="color:#92400E;margin-top:3px;white-space:pre-line">${o.linkNote||o.revision||'Open the chat to see what the brand needs.'}</div></div>`}
  ${!posted?html`<div class="card enter-up"><div class="lbl"><b>${fix?'Send the right link':'Approved! Last step: post it'}</b><span class="tag v">Then paid</span></div>
   <div class="psub" style="color:var(--ink);font-size:13.5px;line-height:1.45">The brand asked for a Collab post. Post the approved video on Instagram as a <b>Collab with ${o&&o.brandHandle?'@'+o.brandHandle:o?BN(s):'@glowbotanics'}</b>, then paste the link.</div>
   ${!o&&html`<button type="button" class="cxlisten" style="margin-top:10px" onClick=${()=>say('Video saved to your phone')}>${I('up',13,'var(--v)',2.4)} Save approved video</button>`}
   <input class="inp" style="width:100%;margin-top:10px" placeholder="instagram.com/reel/…" value=${link} onInput=${e=>setLink(e.target.value)}/>
   <button type="button" class=${'btn p'+(link.length>8?'':' dim')} style="width:100%;margin-top:10px" onClick=${()=>{if(link.length<=8)return say('Paste your Reel link','alert');if(!o){setPosted(true);say('Link checked · payment on its way');return}if(busy)return;setBusy(true);A.submitLiveLink(o.id,link.trim()).then(()=>{setPosted(true);say('Link sent · '+BN(s)+' will check your post')}).catch(e=>say(e&&e.message||'Couldn’t send the link. Try again.','alert')).finally(()=>setBusy(false))}}>${busy?html`<span class="spin"></span>`:'Submit link'}</button>
   </div>`
  :checking?html`<div class="card"><div class="lbl"><b>${BN(s)} is checking your post</b><span class="tag v">Usually within a day</span></div><div class="psub" style="overflow-wrap:anywhere">Your link: ${o.liveLink||link}</div><div class="psub" style="margin-top:6px">When they approve, ${P$(b.payout+(b.prodPay||0))} goes to your bank within 48 hours.</div></div>`
  :html`<div class="cxpaid2 enter-up"><div class="coins">${Array.from({length:14},(_,k)=>html`<i style=${`--a:${k*26}deg;--d:${(k%5)*.06}s`}>₹</i>`)}</div><span>${inBank?'Paid to your bank':'Approved · on its way to your bank'}</span><b><${CountUp} to=${o?b.payout+(b.prodPay||0):b.payout-fee} dur=${1400} P$=${P$}/></b>
   ${o?html`<div class="bankc" style="justify-content:center"><small style="margin:0">${inBank?'Sent to your bank'+(o.utr?' · UTR '+o.utr:''):'Goes to your bank within 48 hours'}</small></div>`:html`<div class="bankc"><span class="bkl">HDFC</span><span>•••• 4417</span><small>UTR 4209182736 · today</small></div>`}</div>
   ${o?html`<div class="nxt" onClick=${()=>ADP.nav('/creator/ugc')}><img src="/ugc/ugc-goal/howto.jpg" alt=""/><div><small>Next for you</small><b>See new briefs</b><span>Brands are posting every day</span></div>${I('chev',18,'var(--v)',2.4)}</div>`:html`<div class="nxt" onClick=${()=>go('c_feed','b')}><img src="/ugc/ugc-goal/howto.jpg" alt=""/><div><small>Next for you · 88% match</small><b>Masala chai at home</b><span>You earn ${P$(1500)}</span></div>${I('chev',18,'var(--v)',2.4)}</div>`}
   <div class="card"><div class="pline"><span>Brief payout</span><b>${P$(b.payout)}</b></div>${o&&b.prodPay>0&&html`<div class="pline"><span>Product you bought</span><b>+${P$(b.prodPay)}</b></div>`}${!o&&html`<div class="pline"><span>Convenience fee & TDS</span><b>−${P$(fee)}</b></div>`}
    <div class="pline" style="border-top:1.5px solid #0A0A0A;margin-top:8px;padding-top:10px"><span style="font-weight:800">${inBank?'You got':'You get'}</span><b style="color:#059669;font-size:17px">${P$(o?b.payout+(b.prodPay||0):b.payout-fee)}</b></div>
    ${o?html`<button type="button" class="cxlisten" style="margin-top:10px" onClick=${()=>ADP.nav('/earnings')}>${I('chev',13,'var(--v)',2.4)} See earnings</button>`:html`<button type="button" class="cxlisten" style="margin-top:10px" onClick=${()=>say('Receipt downloaded')}>${I('up',13,'var(--v)',2.4)} Download receipt</button>`}</div>
   ${!o&&html`<div class="card cxrate"><b>How was Glow Botanics?</b><div>${[1,2,3,4,5].map(i=>html`<button type="button" aria-label=${i+' stars'} onClick=${()=>say('Thanks for rating')}>★</button>`)}</div></div>`}`}
 </div><${CTabs} go=${go}/></div>`}

/* brand: approved celebration */
function BApproved({s,go,say}){const b=cBrief(s);
 return html`<div class="view enter-up" key="bap">
 <div class="aph2"><div class="apv2"><img src="/ugc/ugc-goal/review.jpg" alt=""/><span class="apdl">${I('check',13,'#fff',3.4)} Watermark removed</span></div>
  <div class="apok2">${I('check',26,'#fff',3.4)}</div></div>
 <div class="scroll" style="padding-top:18px;padding-bottom:180px!important">
  <div style="font:800 25px/1.2 'DM Sans';letter-spacing:-.4px">Congrats! Your video is ready</div>
  <div class="psub" style="font-size:14.5px;margin-top:6px">Riya made it for ${b.pname}. Payment is released to her — you’re all set.</div>
  <div class="apstats">${[['1080p','Full HD'],['31 sec','9:16 Reel'],[b.edit.n,'You get']].map(x=>html`<div><b>${x[0]}</b><span>${x[1]}</span></div>`)}</div>
  ${b.collab&&html`<div class="snsafe" style="background:#F5F3FF;border-color:#DDD6FE">${I('user',16,'var(--v)',2.2)}<div><b style="color:var(--v2)">Riya will post it as a Collab</b><span>Within 2 days. You’ll get the live link here.</span><button type="button" class="cxlink" style="margin:4px 0 0;padding:2px 0;text-align:left" onClick=${()=>say('Finished without a live post · Riya is paid now')}>Only needed the video? Finish without the post</button></div></div>`}
  <div class="card"><div class="lbl"><b>Use it well</b></div>${[['Run it as a Meta / Instagram ad','Usage rights: 6 months','film'],['Post it on your page','Tag @riya.creates for reach','user']].map(x=>html`<div class="cxterm" style="margin-top:6px"><span class="cxi">${I(x[2]||'film',15,'var(--v)',2.2)}</span><div><b>${x[0]}</b><span>${x[1]}</span></div></div>`)}</div>
  <div class="card cxrate"><b>Rate Riya</b><div>${[1,2,3,4,5].map(i=>html`<button type="button" aria-label=${i+' stars'} onClick=${()=>say('Thanks for rating')}>★</button>`)}</div></div>
 </div>
 <div class="dock"><div class="btns" style="flex-direction:column"><${Ripple} cls="btn p" style="width:100%;flex:none;height:52px" onClick=${()=>say('Downloading video_1080p.mp4')}>${I('up',18)} Download video<//><div class="btns"><button type="button" class="btn o" onClick=${()=>go('c_paid','f')}>Creator side</button><button type="button" class="btn o" onClick=${()=>go('home','b')}>Done</button></div></div></div></div>`}

/* ---------- brand review ---------- */
function BrandReview({s,up,go,open,say,scRef,P$}){
 const b=briefOf(s);const r=s.rv;const setR=f=>up(x=>({rv:{...x.rv,...f}}));const list=checklist(b);
 const [play,setPlay]=useState(false);
 const posCss={'Top left':'left:12px;top:46px','Top right':'right:12px;top:46px','Center':'left:50%;top:30%;transform:translateX(-50%)'}[b.pos];
 const ask=()=>open({render:cl=>html`<${AskSheet} rounds=${r.rounds} onSend=${(reasons,note)=>{cl();setR({rounds:r.rounds-1,asked:{reasons,note}});say('Changes sent to the creator')}}/>`});
 const approve=()=>open({render:cl=>html`<h3>Approve and pay?</h3><p class="sd">${P$(3500)} goes to Riya Sharma. You can download the video right after.</p><div class="btns"><button type="button" class="btn o" onClick=${cl}>Not yet</button><button type="button" class="btn g" onClick=${()=>{cl();setTimeout(()=>go('approved','up'),250)}}>${I('check',18)} Approve & pay</button></div>`});
 return html`<div class=${'view enter-'+s.dir} key="br"><div class="top"><div class="toprow"><button type="button" class="icbtn" aria-label="Back" onClick=${()=>go('home','b')}>${I('back',20)}</button><div class="ttl"><b>Review video</b><span>Riya Sharma · ${b.pname}</span></div><button type="button" class="icbtn" aria-label="Chat">${I('chat',18)}</button></div></div>
 <div class="scroll" ref=${scRef}>
  <${VPlayer} draft logo=${b.pos} h=${440}/>
  <div class="dlock">${I('lock',13,'#6B7280',2.4)} Protected draft · download unlocks when you approve</div>
  ${r.asked&&html`<div class="card enter-up" style="background:#FFFBEB;margin-top:12px"><b style="font:800 14px 'DM Sans';color:#92400E">You asked for changes</b><div class="mchips" style="margin-top:8px">${r.asked.reasons.map(t=>html`<span class="mchip" style="background:#FEF3C7">${t}</span>`)}</div>${r.asked.note&&html`<div class="psub" style="margin-top:8px;color:#78350F">“${r.asked.note}”</div>`}<div class="psub" style="margin-top:8px">Waiting for the new video.</div><button type="button" class="cxlink" style="margin-top:6px;padding:0" onClick=${()=>go('c_changes','f')}>See what the creator sees →</button></div>`}
  <div class="card" style="margin-top:12px"><div class="lbl"><b>Creator confirmed</b><span class="tag g">${list.length}/${list.length}</span></div>
   ${list.map(c=>html`<div class="qc"><span class="st" style="background:#ECFDF5">${I('check',14,'#059669',3)}</span><div style="flex:1">${c[1]}<small>${c[2]}</small></div></div>`)}</div>
  <div class="card"><div class="row"><div class="rowt"><b>Change rounds left</b><span>${r.rounds} of 3</span></div><div class="rounds">${[0,1,2].map(i=>html`<i class=${i<3-r.rounds?'used':''}></i>`)}</div></div></div>
  <button type="button" class="cxlink" style="color:#6B7280;font-weight:600" onClick=${()=>say('Opening Ybex support for this order')}>Something wrong? Raise an issue</button>
 </div>
 <div class="bottom"><div class="btns"><button type="button" class="btn o" disabled=${r.rounds===0||!!r.asked} style=${r.rounds===0||r.asked?'opacity:.45':''} onClick=${()=>{if(!r.asked&&r.rounds>0)ask()}}>${I('edit',17)} Ask for changes</button><${Ripple} cls="btn g" onClick=${approve}>${I('check',18)} Approve & pay<//></div></div></div>`;
}
const LINK_REASONS=['Link doesn’t open','Wrong post linked','Not a collab with us','We’re not tagged','Post is private'];
function AskSheet({rounds,onSend,linkMode}){const [sel,setSel]=useState([]);const [note,setNote]=useState('');const ok=sel.length||note.trim();
 return html`<h3>${linkMode?'What’s wrong with the post?':'What should change?'}</h3><p class="sd">${linkMode?'The creator fixes the post or the link — this doesn’t use a video change round.':`Pick one or more. ${rounds-1} round${rounds-1===1?'':'s'} left after this.`}</p>
 <div class="chips">${(linkMode?LINK_REASONS:REASONS).map(t=>html`<button type="button" class=${'chip'+(sel.includes(t)?' on':'')} onClick=${()=>setSel(sel.includes(t)?sel.filter(x=>x!==t):[...sel,t])}>${sel.includes(t)&&I('check',14)} ${t}</button>`)}</div>
 <textarea class="inp" style="margin-top:12px" placeholder="Add a note (optional), e.g. show the label in the first 3 seconds" value=${note} onInput=${e=>setNote(e.target.value)}></textarea>
 <button type="button" class=${'btn p'+(ok?'':' dim')} style="width:100%;margin-top:12px" onClick=${()=>ok&&onSend(sel,note.trim())}>Send to creator</button>`}


/** Chat → Share script (v2): Upload a file (folder) or Write it here (Notes + pencil → typewriter). */
export function ScriptComposer({initial='',onWrite,onUpload,busy=false}){const [full,setFull]=useState(false);const [host,setHost]=useState(null);
 useEffect(()=>{if(!full)return;const d=document.createElement('div');document.body.appendChild(d);setHost(d);return()=>{d.remove();setHost(null)}},[full]);
 return html`<div class="ybw ybw-inline"><div class="qalt2" style="margin-top:20px">
   <button type="button" class="qfo" aria-label="Upload a file" disabled=${busy} onClick=${()=>onUpload&&onUpload()}><span class="qfob"></span><span class="qfpp a"></span><span class="qfpp b"></span><span class="qff"><b>Upload a file</b><small>Script as PDF or Doc</small></span></button>
   <button type="button" class="qnote" disabled=${busy} onClick=${()=>setFull(true)}><span class="qnh"><i></i>Notes</span><svg class="qwr" viewBox="0 0 78 34" aria-hidden="true"><text x="78" y="25" text-anchor="end">Script</text></svg><b>Write it here</b><small>Type the script yourself</small>${PENCIL}</button></div>
  ${full&&host&&createPortal(html`<div class="ybw ybw-fixed"><div class="screen"><${TypeFull} value=${initial} cta="Send script" onInput=${()=>{}} onClose=${()=>setFull(false)} onNext=${()=>setFull(false)} onSend=${v=>{setFull(false);onWrite&&onWrite(v)}}/></div></div>`,host)}
 </div>`}

export default App;

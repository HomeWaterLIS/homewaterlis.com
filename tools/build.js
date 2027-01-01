#!/usr/bin/env node
// Usage: node tools/build.js
// Run after any change to EVENTS, the header, the footer or the styles in index.html. No installs needed.
// index.html holds the one list of events. This rebuilds everything that depends on it:
//   assets/site.css               the styles, copied out of index.html for the other pages
//   events/index.html             the full calendar, with filters
//   events/<topic>/index.html     the topic pages set in TOPICS below
//   events/<slug>/index.html      one page for each event with slug, venue, addr and about
//   privacy/index.html            what the visitor counts collect
//   the "Coming up" teaser in index.html, and sitemap.xml
// It keeps the page of an event that is over (marked as over) for as long as the event is in EVENTS.
'use strict';
const fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'..'),SITE='https://homewaterlis.com/';
const read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
let home=read('index.html');
const today=process.env.BUILD_DATE||new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(new Date());

/* ---------- the list ---------- */
function literal(name){
  const a=home.indexOf('const '+name+' = ');if(a<0)throw new Error(name+' not found');
  const b=home.slice(a).search(/^[\]}];/m);if(b<0)throw new Error(name+' has no end');
  return new Function(home.slice(a,a+b+2)+';return '+name)();
}
const EVENTS=literal('EVENTS'),TOWNS=literal('REGION_BY_TOWN');
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],W=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const LM=['January','February','March','April','May','June','July','August','September','October','November','December'];
const LW=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const day=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(Date.UTC(y,m-1,d))};
const RN={WCT:'Western CT',ECT:'Eastern CT',NYC:'NYC & Westchester',WLI:'Western LI',ELI:'Eastern LI',LI:'Long Island',CT:'Connecticut',NJ:'New Jersey',RI:'Rhode Island',MA:'Massachusetts',NNE:'VT, NH & Maine',REG:'Regional',Online:'Online'};
const reg=e=>e.reg||TOWNS[e.town]||({NY:'LI',CT:'CT',NJ:'NJ',RI:'RI',MA:'MA',VT:'NNE',NH:'NNE',ME:'NNE'}[e.st]||'Online');
const last=e=>e.end||e.date,over=e=>!e.ongoing&&last(e)<today;
const hasPage=e=>!!(e.slug&&e.venue&&e.addr&&e.about);
for(const e of EVENTS){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(e.date)||!e.title||!/^https?:\/\//.test(e.url||''))throw new Error('Check this event: '+JSON.stringify(e));
  if((e.slug||e.venue||e.addr||e.about)&&!hasPage(e))throw new Error('An event page needs all of slug, venue, addr and about: '+e.title);
  if(e.tbd&&(hasPage(e)||e.ongoing))throw new Error('An event without a set date (tbd) cannot have its own page or be ongoing: '+e.title);
  if(e.slug&&!/^[a-z0-9-]+$/.test(e.slug))throw new Error('Bad slug: '+e.slug);
  if(e.addr&&!/^.+, .+, [A-Z]{2}( \d{5})?$/.test(e.addr))throw new Error('addr must read "Street, Town, ST 00000": '+e.title);
}
const sorted=EVENTS.slice().sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.tbd?1:0)-(b.tbd?1:0)),upcoming=sorted.filter(e=>!over(e));
function dates(e){ // "January 15 to 17, 2027"
  const a=day(e.date),b=day(last(e)),y=b.getUTCFullYear(),A=LM[a.getUTCMonth()]+' '+a.getUTCDate();
  if(e.date===last(e))return LW[a.getUTCDay()]+', '+A+', '+y;
  return A+(a.getUTCFullYear()!==y?', '+a.getUTCFullYear():'')+' to '+(a.getUTCMonth()===b.getUTCMonth()&&a.getUTCFullYear()===y?'':LM[b.getUTCMonth()]+' ')+b.getUTCDate()+', '+y;
}
const when=e=>e.tbd?'Date TBD, usually '+e.tbd+(e.time?' · '+e.time:''):e.ongoing?'Ongoing, end date not posted':e.end?'Through '+M[day(e.end).getUTCMonth()]+' '+day(e.end).getUTCDate()+(e.time?' · '+e.time:''):(e.time||'');
const link=e=>hasPage(e)?'href="/events/'+e.slug+'/"':'href="'+esc(e.url)+'" target="_blank" rel="noopener"';
const who=e=>' data-org="'+esc(e.org)+'" data-title="'+esc(e.title)+'"'; // names the listing for the click counts

/* ---------- shared page parts ---------- */
const grab=(re,what)=>{const m=home.match(re);if(!m)throw new Error(what+' not found in index.html');return m[1]};
const css=grab(/\n<style>\n([\s\S]*?)\n<\/style>/,'The main style block');
const fonts=grab(/(<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>)/,'The font link');
const nav=grab(/(<nav aria-label="Main">[\s\S]*?<\/nav>)/,'The menu').replace(/href="#top"/,'href="/"').replace(/href="#/g,'href="/#').replace('href="/events/"','href="/events/" aria-current="page"');
const footer=grab(/(<footer>[\s\S]*?<\/footer>)/,'The footer');
const counts=grab(/(<script defer src="\/assets\/analytics\.js"><\/script>)/,'The visitor count script');
const jsonld=o=>'<script type="application/ld+json">'+JSON.stringify(o).replace(/</g,'\\u003c')+'</script>';
function page(p){ // p: path, title, desc, crumbs [[name,path]], body, ld [], script
  const url=SITE+p.path,trail=[['Home','']].concat(p.crumbs);
  const crumbLd={'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:trail.map((c,i)=>({'@type':'ListItem',position:i+1,name:c[0],item:SITE+c[1]}))};
  return '<!doctype html>\n<!-- Built by tools/build.js. Edit index.html or tools/build.js, not this file. -->\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'+
  '<title>'+esc(p.title)+'</title>\n<meta name="description" content="'+esc(p.desc)+'">\n<link rel="canonical" href="'+url+'">\n<meta name="robots" content="index,follow,max-image-preview:large">\n<meta name="theme-color" content="#262B33">\n'+
  '<link rel="icon" href="/favicon.svg?v=2" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2">\n'+
  '<meta property="og:type" content="website"><meta property="og:site_name" content="Home Water"><meta property="og:title" content="'+esc(p.title)+'"><meta property="og:description" content="'+esc(p.desc)+'"><meta property="og:url" content="'+url+'"><meta property="og:image" content="'+SITE+'og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">\n'+
  '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'+fonts+'\n<link rel="stylesheet" href="/assets/site.css">\n'+
  [crumbLd].concat(p.ld||[]).map(jsonld).join('\n')+'\n</head><body>\n<header class="hero"><div class="wrap">\n    '+(p.path.startsWith('events/')?nav:nav.replace(' aria-current="page"',''))+'\n</div></header>\n<main>\n<section class="events-page"><div class="wrap">\n'+
  '<p class="crumbs"><a href="/">Home</a>'+p.crumbs.map((c,i)=>' / '+(i===p.crumbs.length-1?'<span aria-current="page">'+esc(c[0])+'</span>':'<a href="/'+c[1]+'">'+esc(c[0])+'</a>')).join('')+'</p>\n'+
  p.body+'\n</div></section>\n</main>\n\n'+footer+'\n'+(p.script?'<script>\n'+p.script+'\n</script>\n':'')+counts+'\n</body></html>\n';
}
function rows(list){
  let out='',month='';
  for(const e of list){
    const a=day(e.date),k=M[a.getUTCMonth()]+' '+a.getUTCFullYear();
    if(k!==month){out+=(month?'</div>\n':'')+'<div class="mo"><h2 class="month">'+k+'</h2>\n';month=k}
    out+='<a class="ev" '+link(e)+who(e)+' data-r="'+reg(e)+'" data-t="'+esc(e.type)+'"'+(e.ongoing?'':' data-end="'+last(e)+'"')+'><div class="d">'+(e.tbd?'<span>'+M[a.getUTCMonth()]+'</span><b class="tbd">TBD</b>':'<span>'+W[a.getUTCDay()]+'</span><b>'+a.getUTCDate()+'</b><span>'+M[a.getUTCMonth()]+'</span>')+'</div><div class="t"><b>'+esc(e.title)+'</b><span>'+
      [e.org,e.town,when(e)].filter(Boolean).map(esc).join(' · ')+'</span><div class="meta"><span class="chip'+(e.type==='Sale'?' sale':e.type==='Fisheries'?' fish':'')+'">'+esc(e.type==='Fisheries'?'Fisheries meeting':e.type)+'</span><span class="chip">'+esc(RN[reg(e)])+'</span>'+
      (e.cost?'<span class="chip'+(e.cost==='Free'?' free':'')+'">'+esc(e.cost)+'</span>':'')+'</div></div><span class="go">'+(hasPage(e)?'Details →':'Details ↗')+'</span></a>\n';
  }
  return '<div id="evList">'+out+(month?'</div>':'')+'<div class="ev-empty" id="evEmpty"'+(list.length?' hidden':'')+'>Nothing listed here right now. New events are added each week.</div></div>\n<p class="ev-foot"><span id="evCount">'+count(list.length)+'</span>. Dates come from each organizer; check their page before you go.</p>';
}
const count=n=>n+' upcoming '+(n===1?'listing':'listings');
// Runs on every list page: hides events that have ended since the last build, and works the filters where there are any.
const LIST_JS=`(function(){
  var rows=[].slice.call(document.querySelectorAll('.ev')),t=new Date(),z=function(n){return String(n).padStart(2,'0')};
  var today=t.getFullYear()+'-'+z(t.getMonth()+1)+'-'+z(t.getDate()),pick={r:'all',t:'all'};
  var TYPES={sale:/^Sale$/,talk:/Talk|Club meeting|Advocacy|Film/,class:/Class/,out:/Walk|Cleanup/,tourn:/Tournament/,fish:/Fisheries/,show:/Show|Fundraiser|Community/};
  function where(r){return pick.r==='all'||pick.r===r||(r==='LI'&&(pick.r==='WLI'||pick.r==='ELI'))||(r==='CT'&&(pick.r==='WCT'||pick.r==='ECT'))}
  function draw(){
    var n=0;
    rows.forEach(function(e){var d=e.dataset,ok=!(d.end&&d.end<today)&&where(d.r)&&(pick.t==='all'||TYPES[pick.t].test(d.t));e.hidden=!ok;if(ok)n++});
    document.querySelectorAll('.mo').forEach(function(m){m.hidden=!m.querySelector('.ev:not([hidden])')});
    document.getElementById('evEmpty').hidden=n>0;
    document.getElementById('evCount').textContent=n+' upcoming '+(n===1?'listing':'listings');
    document.querySelectorAll('.filters button').forEach(function(b){b.setAttribute('aria-pressed',String(pick[b.dataset.k]===b.dataset.v))});
  }
  function fromHash(){ // #ECT/show
    var p=location.hash.slice(1).split('/');
    ['r','t'].forEach(function(k,i){var v=p[i]||'all';pick[k]=document.querySelector('.filters button[data-k="'+k+'"][data-v="'+v.replace(/[^A-Za-z]/g,'')+'"]')?v:'all'});
  }
  document.querySelectorAll('.filters').forEach(function(f){f.addEventListener('click',function(ev){
    var b=ev.target.closest('button');if(!b)return;pick[b.dataset.k]=b.dataset.v;draw();
    history.replaceState(null,'',pick.r==='all'&&pick.t==='all'?location.pathname:'#'+pick.r+'/'+pick.t);
  })});
  window.addEventListener('hashchange',function(){fromHash();draw()});
  fromHash();draw();
})();`;
const WHERE=[['all','Everywhere'],['WCT','Western CT'],['ECT','Eastern CT'],['NYC','NYC & Westchester'],['WLI','Western LI'],['ELI','Eastern LI'],['NJ','New Jersey'],['RI','Rhode Island'],['MA','Massachusetts'],['NNE','VT, NH & Maine'],['Online','Online']];
const WHAT=[['all','Everything'],['sale','Shop sales'],['talk','Talks & meetings'],['class','Classes'],['out','Outdoors'],['tourn','Tournaments'],['fish','Fisheries meetings'],['show','Shows & fundraisers']];
const buttons=(k,o)=>o.map(f=>'<button type="button" data-k="'+k+'" data-v="'+f[0]+'" aria-pressed="'+(f[0]==='all')+'">'+esc(f[1])+'</button>').join('');

/* ---------- topic pages ---------- */
const showYear=(upcoming.find(e=>e.type==='Show')||{date:today}).date.slice(0,4);
const TOPICS=[
  {slug:'fishing-shows',name:'Fishing shows',h1:showYear+' fishing shows, New Jersey to Maine',title:showYear+' Fishing Shows & Expos: CT, NY, NJ & New England | Home Water',
    desc:'Dates, hours, locations and admission for '+showYear+' fishing shows, fly fishing expos, tackle flea markets and boat shows in Connecticut, Long Island, New Jersey, Rhode Island, Massachusetts and northern New England.',
    intro:'Saltwater expos, fly fishing shows, surfcasting days, tackle flea markets and boat shows within a drive of Long Island Sound. Each one is checked against the organizer\'s own page.',test:e=>e.type==='Show'},
  {slug:'connecticut',name:'Connecticut',h1:'Connecticut fishing events',title:'Connecticut Fishing Events: Shows, Clubs & Classes | Home Water',
    desc:'Upcoming fishing events in Connecticut: fishing shows, fly tying classes, club meetings, conservation talks and cleanups from Greenwich to Stonington.',
    intro:'Shows, club nights, fly tying, conservation talks and fisheries meetings across Connecticut, from Greenwich to Stonington and up the rivers that feed the Sound.',test:e=>['WCT','ECT','CT'].includes(reg(e))},
  {slug:'long-island',name:'Long Island & New York',h1:'Long Island & New York fishing events',title:'Long Island Fishing Events: Shows, Clubs & Seminars | Home Water',
    desc:'Upcoming fishing events on Long Island and around New York City: fishing shows, tackle flea markets, fly tying nights, club meetings and seminars from City Island to Montauk.',
    intro:'Shows, tackle flea markets, club meetings, fly tying and talks from New York City and Westchester out through Nassau and Suffolk to Montauk.',test:e=>['NYC','WLI','ELI','LI'].includes(reg(e))},
  {slug:'fly-fishing',name:'Fly fishing',h1:'Fly fishing events around the Sound',title:'Fly Fishing Events & Fly Tying Classes: CT & Long Island | Home Water',
    desc:'Upcoming fly fishing shows, fly tying classes and demos, Trout Unlimited meetings and talks in Connecticut, Long Island and the Northeast.',
    intro:'Fly tying classes and demos, fly fishing shows, Trout Unlimited and fly club nights, for salt and fresh water.',test:e=>!/Community|Advocacy|Fisheries|Sale/.test(e.type)&&/\bfly|flies|\btrout\b|\bTU\b|flyrodders/i.test(e.title+' '+e.org)}
];
const topicLinks=skip=>'<p class="topics"><span class="label">Browse</span>'+[{slug:'',name:'All events'}].concat(TOPICS).filter(t=>t.slug!==skip).map(t=>'<a href="/events/'+(t.slug?t.slug+'/':'')+'">'+esc(t.name)+'</a>').join('')+'</p>';
const reserved=new Set(TOPICS.map(t=>t.slug));
const head=(h1,sub)=>'<div class="ev-head"><p class="label">Around the Sound</p><h1>'+esc(h1)+'</h1><p class="sub">'+esc(sub)+'</p></div>\n';
const out={};
out['events/']=page({path:'events/',title:'Long Island Sound Fishing Events Calendar: CT & NY | Home Water',
  desc:'A weekly updated calendar of fishing events around Long Island Sound: shows, club meetings, fly tying classes, conservation talks, fisheries meetings, tournaments and tackle sales in Connecticut and New York.',
  crumbs:[['Events','events/']],script:LIST_JS,
  body:head('Events calendar','Talks, club nights, cleanups, fisheries meetings, saltwater tournaments and shop sales from both shores, from Greenwich and City Island out to Stonington and Montauk, plus fishing and boat shows from New Jersey to Maine.')+topicLinks('')+
  '\n<div class="ev-filters">\n<div class="frow"><span class="flabel" id="whereL">Where</span><div class="filters" role="group" aria-labelledby="whereL">'+buttons('r',WHERE)+'</div></div>\n<div class="frow"><span class="flabel" id="whatL">What</span><div class="filters" role="group" aria-labelledby="whatL">'+buttons('t',WHAT)+'</div></div>\n</div>\n'+rows(upcoming)});
for(const t of TOPICS)out['events/'+t.slug+'/']=page({path:'events/'+t.slug+'/',title:t.title,desc:t.desc,crumbs:[['Events','events/'],[t.name,'events/'+t.slug+'/']],script:LIST_JS,
  body:head(t.h1,t.intro)+topicLinks(t.slug)+'\n'+rows(upcoming.filter(t.test))});

/* ---------- event pages ---------- */
const bySlug={};
for(const e of sorted.filter(hasPage)){if(reserved.has(e.slug))throw new Error('Slug is a topic page: '+e.slug);bySlug[e.slug]=e} // a later year replaces an earlier one
for(const e of Object.values(bySlug)){
  const [,street,city,st,zip]=e.addr.match(/^(.+), ([^,]+), ([A-Z]{2})(?: (\d{5}))?$/),year=e.date.slice(0,4),p='events/'+e.slug+'/',done=over(e);
  const named=e.title.includes(year)?e.title:e.title+' '+year;
  const desc=named+': '+dates(e)+' at '+e.venue+', '+city+', '+st+'. '+(e.time?'Hours, ':'')+(e.cost?'admission, ':'')+'directions and what to expect.';
  const ld={'@context':'https://schema.org','@type':'Event',name:e.title,description:e.about,startDate:e.date,endDate:last(e),eventStatus:'https://schema.org/EventScheduled',eventAttendanceMode:'https://schema.org/OfflineEventAttendanceMode',
    url:SITE+p,image:[SITE+'og.png'],location:{'@type':'Place',name:e.venue,address:Object.assign({'@type':'PostalAddress',streetAddress:street,addressLocality:city,addressRegion:st},zip?{postalCode:zip}:{},{addressCountry:'US'})},organizer:{'@type':'Organization',name:e.org,url:e.url}};
  const price=(e.cost||'').match(/^\$(\d+(?:\.\d\d)?)( at the door| a day)?$/);
  if(e.cost==='Free')ld.isAccessibleForFree=true;
  if(price)ld.offers={'@type':'Offer',price:price[1],priceCurrency:'USD',url:e.url};
  const gap=x=>Math.abs(day(x.date)-day(e.date));
  const near=upcoming.filter(x=>x!==e&&!x.tbd&&x.type==='Show').sort((a,b)=>gap(a)-gap(b)).slice(0,4).sort((a,b)=>a.date<b.date?-1:1);
  const fact=(k,v)=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>';
  out[p]=page({path:p,title:named+': Dates, Hours & Location | Home Water',desc,crumbs:[['Events','events/'],['Fishing shows','events/fishing-shows/'],[e.title,p]],ld:done?[]:[ld],
    body:'<div class="ev-head"><p class="label">'+esc(RN[reg(e)])+'</p><h1>'+esc(named)+'</h1></div>\n'+(done?'<p class="ev-empty">This one is over. The next dates will go here once the organizer posts them.</p>\n':'')+
    '<dl class="facts-list">'+fact('When',dates(e))+(e.time?fact('Hours',esc(e.time)):'')+fact('Where',esc(e.venue)+'<br>'+esc(e.addr)+'<br><a href="https://www.google.com/maps/search/?api=1&amp;query='+encodeURIComponent(e.venue+', '+e.addr)+'" target="_blank" rel="noopener">Directions ↗</a>')+(e.cost?fact('Admission',esc(e.cost)):'')+'</dl>\n'+
    '<p class="about-ev">'+esc(e.about)+'</p>\n<p><a class="btn" href="'+esc(e.url)+'" target="_blank" rel="noopener"'+who(e)+'>Organizer\'s page ↗</a></p>\n<p class="ev-foot">Details come from the organizer. Check their page before you go.</p>\n'+
    (near.length?'<h2 class="month">More shows around then</h2>\n'+near.map(x=>'<a class="ev" '+link(x)+who(x)+'><div class="d"><span>'+W[day(x.date).getUTCDay()]+'</span><b>'+day(x.date).getUTCDate()+'</b><span>'+M[day(x.date).getUTCMonth()]+'</span></div><div class="t"><b>'+esc(x.title)+'</b><span>'+esc(x.town)+(when(x)?' · '+esc(when(x)):'')+'</span></div><span class="go">'+(hasPage(x)?'Details →':'Details ↗')+'</span></a>').join('\n'):'')+'\n'+topicLinks()});
}

/* ---------- privacy ---------- */
// Google Analytics requires this page. Keep it true to assets/analytics.js.
const ext=(u,t)=>'<a href="'+u+'" target="_blank" rel="noopener">'+t+'</a>';
out['privacy/']=page({path:'privacy/',title:'Privacy | Home Water',desc:'What homewaterlis.com counts about visits, the cookies it uses, and how to opt out.',crumbs:[['Privacy','privacy/']],
  body:'<div class="ev-head"><h1>Privacy</h1><p class="sub">What this site counts, and how to say no.</p></div>\n<div class="about-ev">\n'+[
  'This site uses Google Analytics to count visits. It tells us how many people come by, roughly where they are (down to the town or city), how they found us, what kind of device they use, which pages they read, and which links they follow to shops, clubs, shows and Substack.',
  'To do that, Google Analytics sets cookies: small files that let it recognize the same browser on a later visit. It doesn\'t set them for visitors in the European Economic Area, the UK or Switzerland. We don\'t use it for advertising, and we don\'t send it your name or email address. Google explains '+ext('https://policies.google.com/technologies/partner-sites','how it uses information from sites like this one')+'.',
  'We may share totals with shops and other sponsors, such as how many people visited in a month. Totals never identify you.',
  'If you sign up by email, you do that on Substack, under '+ext('https://substack.com/privacy','Substack\'s privacy policy')+'. The fonts on this site come from Google\'s servers.'
  ].map(t=>'<p>'+t+'</p>').join('\n')+'\n</div>\n<p><button class="btn" type="button" id="countToggle">Don\'t count my visits</button></p>\n<p class="ev-foot"><span id="countState" role="status"></span> This choice is kept in this browser only.</p>'});

/* ---------- write ---------- */
const write=(f,s)=>{const full=path.join(ROOT,f);if(fs.existsSync(full)&&fs.readFileSync(full,'utf8')===s)return false;fs.mkdirSync(path.dirname(full),{recursive:true});fs.writeFileSync(full,s);return true};
write('assets/site.css','/* Built by tools/build.js from index.html. */\n*[hidden]{display:none!important}\nbody{margin:0;padding:0}\nimg{max-width:100%}\n'+css+'\n');
const once=(re,fn)=>{if((home.match(new RegExp(re.source,re.flags+'g'))||[]).length!==1)throw new Error(re+' should match once in index.html');home=home.replace(re,fn)};
const teaser=upcoming.filter(e=>!e.ongoing&&!e.tbd&&e.date>=today).slice(0,4).map(e=>{const a=day(e.date);return '<a class="up" '+link(e)+who(e)+'><span class="when">'+W[a.getUTCDay()]+' '+M[a.getUTCMonth()]+' '+a.getUTCDate()+(e.time?' · '+esc(e.time):'')+'</span><b>'+esc(e.title)+'</b><span class="o">'+esc(e.org)+' · '+esc(RN[reg(e)])+'</span></a>'}).join('');
once(/(<div id="upList"[^>]*>)[^\n]*?(<\/div>)(?=\n)/,(m,a,z)=>a+teaser+z);
const old={};for(const m of read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc><lastmod>(.*?)<\/lastmod>/g))old[m[1]]=m[2];
const stamp={'':write('index.html',home)};
for(const p in out)stamp[p]=write(p+'index.html',out[p]);
for(const d of fs.readdirSync(path.join(ROOT,'events'),{withFileTypes:true}))if(d.isDirectory()&&!out['events/'+d.name+'/'])fs.rmSync(path.join(ROOT,'events',d.name),{recursive:true});
write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+Object.keys(stamp).map(p=>'  <url><loc>'+SITE+p+'</loc><lastmod>'+(stamp[p]||!old[SITE+p]?today:old[SITE+p])+'</lastmod></url>').join('\n')+'\n</urlset>\n');
console.log(today+': '+upcoming.length+' upcoming events, '+Object.keys(out).length+' other pages ('+Object.keys(bySlug).length+' for single events)');

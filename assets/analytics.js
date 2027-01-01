// Visitor counts with Google Analytics. Loaded by every page.
// Nothing is loaded or sent until ID holds the site's measurement ID ("G-..."), or for anyone who opted out on /privacy/.
// Never send anything a visitor typed. If what is collected changes, change the privacy page in tools/build.js too.
(function(){
  var ID='G-R1R7QRLF3K';
  var KEY='hw-no-count',off=false;
  try{off=localStorage.getItem(KEY)==='1'}catch(e){}

  // The opt-out button on /privacy/
  var b=document.getElementById('countToggle');
  function label(){b.textContent=off?'Count my visits again':"Don't count my visits";document.getElementById('countState').textContent=off?'Visits from this browser are not counted.':'Visits from this browser are counted.'}
  if(b){label();b.addEventListener('click',function(){
    off=!off;try{off?localStorage.setItem(KEY,'1'):localStorage.removeItem(KEY)}catch(e){}
    if(ID)window['ga-disable-'+ID]=off;label();
  })}
  if(!ID||off)return;

  window.dataLayer=window.dataLayer||[];
  function gtag(){dataLayer.push(arguments)}
  // No advertising use anywhere. No cookies in Europe, where they need a yes first.
  gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});
  gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',
    region:['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','GB','CH']});
  gtag('js',new Date());
  gtag('config',ID,{allow_google_signals:false,allow_ad_personalization_signals:false});
  var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+ID;document.head.appendChild(s);

  function clicked(e){
    if(e.type==='auxclick'&&e.button!==1)return; // middle click opens a tab, right click doesn't
    var t=e.target.closest&&e.target.closest('a,button');if(!t)return;
    if(t.closest('.filters'))return gtag('event','calendar_filter');
    if(!t.hostname||t.hostname===location.hostname)return; // our own pages are counted as visits
    if(t.hostname==='homewaterlis.substack.com')return gtag('event','substack_click');
    if(t.dataset.org)gtag('event','organizer_click',{organizer:t.dataset.org,listing:t.dataset.title}); // a shop, club or show
  }
  document.addEventListener('click',clicked,true);
  document.addEventListener('auxclick',clicked,true);
  // A rejected email address is already cancelled by the time this runs.
  document.addEventListener('submit',function(e){if(e.target.id==='signup'&&!e.defaultPrevented)gtag('event','substack_subscribe')});
})();

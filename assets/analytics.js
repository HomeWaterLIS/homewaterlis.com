// Named counts shown on the GoatCounter dashboard beside page visits. Loaded by every page.
// Never send anything a visitor typed.
(function(){
  function count(name,title){if(window.goatcounter&&goatcounter.count)goatcounter.count({path:name,title:title,event:true})}
  function text(el){return el?el.textContent:''}
  function clicked(e){
    if(e.type==='auxclick'&&e.button!==1)return; // middle click opens a tab, right click doesn't
    var t=e.target.closest&&e.target.closest('a,button');if(!t)return;
    if(t.closest('.filters'))return count('calendar-filter','Events calendar filter used');
    if(!t.hostname||t.hostname===location.hostname)return; // our own pages are counted as visits
    if(t.hostname==='homewaterlis.substack.com')return count('substack-link','Link to Substack clicked');
    // Out to an organizer: from a list, from the home page, or from the event's own page
    var name=t.matches('.ev')?text(t.querySelector('.t b')):t.matches('.up')?text(t.querySelector('b')):t.matches('.events-page a.btn')?text(document.querySelector('.crumbs [aria-current]')):'';
    if(name)count('organizer-opened: '+name,'Organizer page opened');
  }
  document.addEventListener('click',clicked,true);
  document.addEventListener('auxclick',clicked,true);
  // A rejected email address is already cancelled by the time this runs.
  document.addEventListener('submit',function(e){if(e.target.id==='signup'&&!e.defaultPrevented)count('substack-subscribe','Subscribe form sent to Substack')});
})();

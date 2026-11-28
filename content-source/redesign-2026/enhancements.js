/* Production resilience, without changing the source content or enquiry routing. */
(() => {
 const video=document.querySelector('#dealtailor-overview');
 if(video){
   let triedFallback=false;
   const local=video.dataset.fallbackVideo,primary=video.dataset.primaryVideo;
   video.addEventListener('error',()=>{if(!triedFallback){triedFallback=true;video.src=local;video.load();video.play().catch(()=>{});}});
   // Media stays on R2 after upload. The included same-video fallback supports review before upload.
   if(['www.bluzee.xyz','bluzee.xyz'].includes(location.hostname))video.src=primary;
 }
 // Keep menu keyboard focus within the visible mobile panel.
 const burger=document.querySelector('#burger'),menu=document.querySelector('#mnav');
 document.addEventListener('keydown',e=>{
   if(e.key!=='Tab'||!document.documentElement.classList.contains('m-open'))return;
   const nodes=[burger,...menu.querySelectorAll('a[href]')],first=nodes[0],last=nodes[nodes.length-1];
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
 });
 // Keep old shared section links useful after the redesign.
 const aliases={'participant-voices':'voices','event-gallery':'gallery','recordings':'recordings','vision-mission':'purpose'};
 const id=decodeURIComponent(location.hash.slice(1));
 if(id&&!document.getElementById(id)&&aliases[id])document.getElementById(aliases[id])?.scrollIntoView();
})();
(() => {const form=document.querySelector('#enquiry-form');if(form)new IntersectionObserver(([e])=>document.body.classList.toggle('enquiry-in-view',e.isIntersecting),{threshold:.05}).observe(form);})();

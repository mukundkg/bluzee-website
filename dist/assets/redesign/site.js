/* Bluzee November 2026 refresh: motion and interaction layer.
   The page is fully readable and usable without this file. */
(() => {
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const hasGsap = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  let motionOff = root.classList.contains('motion-off');
  const animate = hasGsap && !motionOff;
  if (hasGsap) gsap.registerPlugin(ScrollTrigger);

  /* ---------- Smooth scroll (Lenis) ---------- */
  let lenis = null;
  const scrollTo = (target, offset = -90) => {
    if (lenis) lenis.scrollTo(target, { offset, duration: 1.4 });
    else window.scrollTo({ top: (typeof target === 'number' ? target : target.getBoundingClientRect().top + scrollY + offset), behavior: motionOff ? 'auto' : 'smooth' });
  };
  const lockScroll = on => { if (lenis) on ? lenis.stop() : lenis.start(); document.body.style.overflow = on ? 'hidden' : ''; };

  /* ---------- Word splitting ---------- */
  function split(el, cls) {
    if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    const walk = node => [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(p => {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
          const o = document.createElement('span'); o.className = cls; o.setAttribute('aria-hidden', 'true');
          if (node.hasAttribute && node.hasAttribute('data-g')) o.dataset.g = '1';
          const i = document.createElement('span'); i.textContent = p;
          if (cls === 'wm' && node.classList && node.classList.contains('grad')) i.className = 'grad';
          o.appendChild(i); frag.appendChild(o);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
    walk(el);
    // gradient now lives on each word; drop it from the wrapper so it doesn't hide them
    $$('.grad', el).forEach(g => { if (g.querySelector('.wm')) g.classList.remove('grad'); });
  }
  $$('.split').forEach(el => split(el, 'wm'));
  $$('[data-words]').forEach(el => split(el, 'w'));

  /* Decode effect for mono labels (timer based, so it also finishes in throttled tabs) */
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/+#';
  function scramble(el) {
    const final = el.textContent; el.setAttribute('aria-label', final); if (!final.trim() || motionOff || el.children.length) return;
    let f = 0; const total = 20;
    (function tick() {
      f++; const p = f / total;
      el.textContent = [...final].map((c, i) => (c === ' ' || i / final.length < p) ? c : GLYPHS[Math.random() * GLYPHS.length | 0]).join('');
      if (f < total) setTimeout(tick, 30); else el.textContent = final;
    })();
  }

  /* Lightweight animated horizon when a device cannot provide WebGL. */
  function planarField(original) {
    const cv=document.createElement('canvas');cv.id=original.id;cv.setAttribute('aria-hidden','true');original.replaceWith(cv);
    const ctx=cv.getContext('2d');if(!ctx)return null;
    const st={intro:animate?0:1,running:false,visible:true,raf:0,mouse:[0,0],target:[0,0],t0:performance.now()};
    let w=0,h=0,dpr=1;
    function size(){w=cv.clientWidth;h=cv.clientHeight;dpr=Math.min(devicePixelRatio||1,1.5);cv.width=w*dpr;cv.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);}
    function draw(now){
      ctx.clearRect(0,0,w,h);const t=motionOff?8:(now-st.t0)/1000;
      st.mouse[0]+=(st.target[0]-st.mouse[0])*.035;
      const cols=w<700?36:62,rows=17;
      for(let row=0;row<rows;row++){
        const depth=row/(rows-1),spread=.22+depth*.85;
        for(let col=0;col<cols;col++){
          const u=col/(cols-1)*2-1,x=w/2+u*w*.65*spread+st.mouse[0]*depth*12;
          const wave=Math.sin(u*4+t*.55+depth*5)*12+Math.cos(u*7-t*.4)*5;
          const y=h*.61+depth*depth*h*.36+wave*depth;
          ctx.fillStyle=`rgba(${120+row*3},${175+row*3},255,${(.06+depth*.32)*st.intro})`;
          ctx.beginPath();ctx.arc(x,y,.5+depth*1.1,0,Math.PI*2);ctx.fill();
        }
      }
    }
    function loop(now){draw(now);if(st.running)st.raf=requestAnimationFrame(loop);}
    function start(){if(st.running||motionOff||!st.visible||document.hidden)return;st.running=true;st.raf=requestAnimationFrame(loop);}
    function stop(){st.running=false;cancelAnimationFrame(st.raf);draw(performance.now());}
    size();addEventListener('resize',()=>{size();draw(performance.now());});
    cv.parentElement.addEventListener('pointermove',e=>{st.target[0]=e.clientX/innerWidth*2-1;});
    new IntersectionObserver(([e])=>{st.visible=e.isIntersecting;st.visible?start():stop();}).observe(cv);
    document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
    draw(performance.now());start();return {st,start,stop,draw};
  }

  /* ---------- WebGL light-point horizon ---------- */
  const field = (() => {
    const cv = $('#field'); if (!cv) return null;
    const gl = cv.getContext('webgl', { antialias: true, premultipliedAlpha: true, alpha: true });
    if (!gl) return planarField(cv);
    const vs = `attribute vec2 a;uniform float t;uniform vec2 m;uniform float asp;uniform float dpr;uniform float intro;uniform float sc;
varying float va;varying float vx;varying float vh;
void main(){
 float x=a.x;float z=a.y;float wx=x*7.0;float wz=mix(0.8,16.0,z*z*0.6+z*0.4);
 float h=sin(wx*0.55+t*0.55+wz*0.35)*0.32+sin(wx*1.3-t*0.4+wz*0.9)*0.12+cos(wz*0.7-t*0.7)*0.18;
 vec2 mp=vec2(m.x*4.0,mix(2.2,7.0,m.y*0.5+0.5));float d=length(vec2(wx,wz)-mp);
 h+=exp(-d*0.35)*0.32*sin(d*1.6-t*2.4);
 h*=intro;
 float y=-1.35+h-sc*0.7;
 gl_Position=vec4((wx/(wz*0.9))/asp,y/(wz*0.9)+0.1,0.0,1.0);
 gl_PointSize=max(1.0,(3.0/wz)*dpr*2.0);
 va=smoothstep(16.0,3.5,wz)*smoothstep(0.75,1.6,wz)*intro;vx=x;vh=h;}`;
    const fs = `precision mediump float;varying float va;varying float vx;varying float vh;
void main(){vec2 c=gl_PointCoord-0.5;float r=length(c);if(r>0.5)discard;float k=smoothstep(0.5,0.0,r);
 vec3 cy=vec3(0.62,0.78,1.0),az=vec3(0.18,0.42,1.0),vi=vec3(0.09,0.28,0.84);
 vec3 col=mix(cy,az,smoothstep(-0.7,0.2,vx));col=mix(col,vi,smoothstep(0.2,1.0,vx));
 col+=vec3(0.9,0.94,1.0)*smoothstep(0.2,0.55,vh)*0.8;
 float al=k*va;gl_FragColor=vec4(col*al,al);}`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return planarField(cv);
    gl.useProgram(pr);
    const small = innerWidth < 700;
    const C = small ? 85 : 180, R = small ? 50 : 100, pts = new Float32Array(C * R * 2);
    let k = 0;
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { pts[k++] = i / (C - 1) * 2 - 1; pts[k++] = j / (R - 1); }
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(pr, n);
    const u = { t: U('t'), m: U('m'), asp: U('asp'), dpr: U('dpr'), intro: U('intro'), sc: U('sc') };
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 0);
    const st = { intro: animate ? 0 : 1, mouse: [0, -.2], target: [0, -.2], scroll: 0, running: false, visible: true, raf: 0, t0: performance.now() };
    let dpr = 1;
    const size = () => { dpr = Math.min(devicePixelRatio || 1, 1.75); cv.width = cv.clientWidth * dpr; cv.height = cv.clientHeight * dpr; gl.viewport(0, 0, cv.width, cv.height); };
    size(); addEventListener('resize', () => { size(); draw(performance.now()); });
    function draw(now) {
      st.mouse[0] += (st.target[0] - st.mouse[0]) * .05; st.mouse[1] += (st.target[1] - st.mouse[1]) * .05;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(u.t, motionOff ? 8 : (now - st.t0) / 1000 + 8);
      gl.uniform2f(u.m, st.mouse[0], st.mouse[1]);
      gl.uniform1f(u.asp, cv.width / cv.height);
      gl.uniform1f(u.dpr, dpr);
      gl.uniform1f(u.intro, st.intro);
      gl.uniform1f(u.sc, st.scroll);
      gl.drawArrays(gl.POINTS, 0, C * R);
    }
    function loop(now) { draw(now); if (st.running) st.raf = requestAnimationFrame(loop); }
    const start = () => { if (st.running || motionOff || !st.visible) return; st.running = true; st.raf = requestAnimationFrame(loop); };
    const stop = () => { st.running = false; cancelAnimationFrame(st.raf); draw(performance.now()); };
    new IntersectionObserver(([e]) => { st.visible = e.isIntersecting; st.visible ? start() : stop(); }).observe(cv);
    cv.parentElement.addEventListener('pointermove', e => { st.target = [e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)]; });
    draw(performance.now()); start();
    return { st, start, stop, draw };
  })();

  /* ---------- Preloader / page curtain + hero intro ---------- */
  const pre = $('#pre'), curtain = $('#curtain');
  let seen = false;
  try { seen = sessionStorage.getItem('bz-seen') === '1'; sessionStorage.setItem('bz-seen', '1'); } catch (e) {}
  if (curtain) curtain.style.animation = 'none'; // JS owns the curtain now (CSS auto-hides it if this file never runs)
  function heroIntro() {
    if (!animate) { if (field) { field.st.intro = 1; field.draw(performance.now()); } return; }
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    if (field) tl.to(field.st, { intro: 1, duration: 2.6, ease: 'power3.out' }, 0);
    tl.from('#hero h1 .hl > span', { yPercent: 120, rotate: 4, duration: 1.5, stagger: .1 }, .1)
      .from('#hero [data-in]', { y: 30, opacity: 0, filter: 'blur(8px)', duration: 1.3, stagger: .1 }, .4);
    if ($('.hud')) tl.from('.hud', { opacity: 0, duration: 1.2 }, 1);
    // If frames are throttled (background tab, slow device), finish the intro rather than leave it half-drawn.
    setTimeout(() => { if (tl.progress() < 1) tl.progress(1); }, 4500);
  }
  const lift = () => { if (curtain) curtain.classList.add('off'); };
  if (animate && pre && !seen) {
    if (curtain) curtain.style.transition = 'none'; // the preloader covers the first visit; hide the curtain instantly
    lift();
    const n = { v: 0 }, count = $('#preCount');
    gsap.timeline()
      .to(n, { v: 100, duration: 1.4, ease: 'power2.inOut', onUpdate: () => { count.textContent = String(Math.round(n.v)).padStart(3, '0'); } })
      .to('#preBar', { scaleX: 1, duration: 1.4, ease: 'power2.inOut' }, 0)
      .to(pre, { clipPath: 'inset(0 0 100% 0)', duration: 1, ease: 'expo.inOut', onStart: heroIntro }, '+=.1')
      .set(pre, { display: 'none' });
    setTimeout(() => { if (pre.isConnected && getComputedStyle(pre).display !== 'none') { pre.remove(); gsap.set('.hero h1 .hl > span, [data-in], .hud', { clearProps: 'all' }); if (field) field.st.intro = 1; } }, 4000);
  } else {
    pre && pre.remove();
    if (animate && curtain) { requestAnimationFrame(lift); setTimeout(lift, 80); setTimeout(heroIntro, 280); }
    else { lift(); heroIntro(); }
  }

  /* Page-to-page transition: the curtain sweeps up from the bottom, then the next page lifts it away. */
  const leave = href => {
    if (!curtain || motionOff || !animate) { location.href = href; return; }
    curtain.style.transition = ''; curtain.classList.remove('off'); curtain.classList.add('enter'); void curtain.offsetWidth; curtain.classList.remove('enter');
    let gone = false; const go = () => { if (!gone) { gone = true; location.href = href; } };
    curtain.addEventListener('transitionend', go, { once: true }); setTimeout(go, 400);
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if ((a.target && a.target !== '_self') || a.hasAttribute('download') || a.hasAttribute('data-img')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || /\.(pdf|jpe?g|png|webp|mp4)$/i.test(url.pathname)) return;
    const samePage = url.pathname.replace(/index\.html$/, '') === location.pathname.replace(/index\.html$/, '') && url.search === location.search;
    if (samePage && url.hash) { const t = document.getElementById(decodeURIComponent(url.hash.slice(1))); if (t) { e.preventDefault(); scrollTo(t); history.replaceState(null, '', url.hash); } return; }
    e.preventDefault(); leave(url.href);
  });
  addEventListener('pageshow', e => { if (e.persisted) lift(); });

  /* ---------- Nav ---------- */
  const nav = $('#nav'), prog = $('#progress');
  let lastY = 0;
  function onScroll(y) {
    const max = document.documentElement.scrollHeight - innerHeight;
    prog.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
    nav.classList.toggle('solid', y > 40);
    const busy = root.classList.contains('m-open') || $('#dd').classList.contains('open');
    if (!busy) { if (y > 700 && y > lastY + 3) nav.classList.add('hide'); else if (y < lastY - 3 || y < 700) nav.classList.remove('hide'); }
    lastY = y;
    if (field && $('#hero')) { const h = $('#hero').offsetHeight; field.st.scroll = Math.min(1, y / h); }
  }
  if (lenis) lenis.on('scroll', e => onScroll(e.scroll)); else addEventListener('scroll', () => onScroll(scrollY), { passive: true });
  onScroll(scrollY);

  // hover highlight that glides between menu items
  const menu = $('#menu'), hl = $('#menuHl');
  if (menu && hl) {
    $$('#menu > a, #menu > .dd > button').forEach(a => a.addEventListener('pointerenter', () => {
      const r = a.getBoundingClientRect(), mr = menu.getBoundingClientRect();
      hl.style.left = (r.left - mr.left) + 'px'; hl.style.width = r.width + 'px'; hl.style.opacity = 1;
    }));
    menu.addEventListener('pointerleave', () => { hl.style.opacity = 0; });
  }
  const dd = $('#dd'), ddBtn = $('button', dd);
  let ddT;
  const setDd = o => { dd.classList.toggle('open', o); ddBtn.setAttribute('aria-expanded', o); if (o) nav.classList.remove('hide'); };
  if (fine) { dd.addEventListener('pointerenter', () => { clearTimeout(ddT); ddT = setTimeout(() => setDd(true), 80); }); dd.addEventListener('pointerleave', () => { clearTimeout(ddT); ddT = setTimeout(() => setDd(false), 200); }); }
  ddBtn.addEventListener('click', () => setDd(!dd.classList.contains('open')));
  dd.addEventListener('focusout', e => { if (!dd.contains(e.relatedTarget)) setDd(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && dd.classList.contains('open')) { setDd(false); ddBtn.focus(); } });

  const burger = $('#burger');
  const setM = o => {
    root.classList.toggle('m-open', o); burger.setAttribute('aria-expanded', o); burger.setAttribute('aria-label', o ? 'Close menu' : 'Open menu'); lockScroll(o);
    $('#main').inert=o; $('#footer').inert=o; if(o)requestAnimationFrame(()=>$('#mnav a').focus()); else burger.focus();
    if (o && animate) gsap.from('#mnav > a, #mnav .sub a', { y: 40, opacity: 0, duration: .9, stagger: .035, ease: 'expo.out', delay: .3 });
  };
  addEventListener('keydown',e=>{if(e.key==='Escape'&&root.classList.contains('m-open'))setM(false);});
  burger.addEventListener('click', () => setM(!root.classList.contains('m-open')));
  $$('#mnav a').forEach(a => a.addEventListener('click', () => setM(false)));

  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href'); if (id.length < 2) return;
    const t = $(id); if (!t) return; e.preventDefault(); scrollTo(t);
  }));

  /* ---------- Cursor ---------- */
  const cur = $('#cursor');
  if (fine && !motionOff && cur) {
    const ring = $('.ring', cur), dot = $('.dot', cur), lbl = $('.lbl', cur);
    let mx = -100, my = -100, rx = -100, ry = -100;
    addEventListener('pointermove', e => {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate(${mx}px,${my}px)`; lbl.style.left = mx + 'px'; lbl.style.top = my + 'px';
      const t = e.target, img = t.closest('[data-img]'), view = !!(t.closest('.vid') || (img && !img.classList.contains('btn')));
      if (view) lbl.textContent = img ? 'VIEW' : 'PLAY';
      cur.classList.toggle('view', view);
      cur.classList.toggle('hover', !view && !!t.closest('a,button,select,input,textarea,label'));
    });
    addEventListener('pointerdown', () => cur.classList.add('press'));
    addEventListener('pointerup', () => cur.classList.remove('press'));
    document.addEventListener('pointerleave', () => { mx = my = -100; });
    (function tick() { rx += (mx - rx) * .16; ry += (my - ry) * .16; ring.style.transform = `translate(${rx}px,${ry}px)`; requestAnimationFrame(tick); })();
  } else if (cur) cur.remove();

  /* ---------- Magnetic ---------- */
  if (fine) $$('.mag').forEach(el => {
    el.addEventListener('pointermove', e => {
      if (motionOff) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', ((e.clientX - r.left - r.width / 2) * .25).toFixed(1) + 'px');
      el.style.setProperty('--my', ((e.clientY - r.top - r.height / 2) * .35).toFixed(1) + 'px');
    });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--mx', '0px'); el.style.setProperty('--my', '0px'); });
  });

  /* Spotlight on bento cells */
  $$('.glow').forEach(c => c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); c.style.setProperty('--sx', (e.clientX - r.left) + 'px'); c.style.setProperty('--sy', (e.clientY - r.top) + 'px'); }));

  /* ---------- Scroll choreography ---------- */
  const words = $$('[data-words] .w');
  const steps = $$('.step');
  if (animate) {
    gsap.to('.hero-in', { yPercent: -18, opacity: 0, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } });

    $$('.split').forEach(el => gsap.from($$('.wm > span', el), { yPercent: 115, rotate: 3, duration: 1.3, ease: 'expo.out', stagger: .03, scrollTrigger: { trigger: el, start: 'top 86%', once: true } }));
    ScrollTrigger.batch('.reveal', { start: 'top 90%', once: true, onEnter: els => gsap.from(els, { y: 36, opacity: 0, filter: 'blur(6px)', duration: 1.2, ease: 'expo.out', stagger: .08 }) });
    ScrollTrigger.batch('.reveal-up', { start: 'top 92%', once: true, onEnter: els => gsap.from(els, { y: 90, opacity: 0, scale: .96, duration: 1.4, ease: 'expo.out', stagger: .1 }) });
    $$('.reveal-clip').forEach(el => gsap.fromTo(el, { clipPath: 'inset(10% 7% 10% 7% round 40px)' }, { clipPath: 'inset(0% 0% 0% 0% round 32px)', ease: 'none', scrollTrigger: { trigger: el, start: 'top 95%', end: 'top 30%', scrub: .7 } }));
    $$('[data-px]').forEach(img => gsap.fromTo(img, { yPercent: 0 }, { yPercent: parseFloat(img.dataset.px), ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));

    if (words.length) ScrollTrigger.create({ trigger: '[data-words]', start: 'top 82%', end: 'bottom 40%', scrub: true,
      onUpdate: s => { const n = Math.round(s.progress * words.length); words.forEach((w, i) => { w.classList.toggle('on', i < n); w.classList.toggle('g', !!w.dataset.g); }); } });

    // grids that the filters also animate
    ScrollTrigger.batch('.ogrid > *, .egrid > *', { start: 'top 94%', once: true, onEnter: els => gsap.fromTo(els, { y: 60, opacity: 0 }, { y: 0, opacity: 1, scale: 1, duration: 1.2, ease: 'expo.out', stagger: .07, overwrite: true }) });

    const mm = gsap.matchMedia();
    // horizontal pillars on wide screens
    if ($('#track')) mm.add('(min-width: 961px)', () => {
      const track = $('#track');
      const dist = () => track.scrollWidth - document.documentElement.clientWidth;
      const tw = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '#pillars', start: 'top top+=10', end: () => '+=' + dist(), pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1 } });
      $$('.pcard .bg img', track).forEach(img => gsap.fromTo(img, { xPercent: 6 }, { xPercent: -6, ease: 'none', scrollTrigger: { trigger: img.closest('.pcard'), containerAnimation: tw, start: 'left right', end: 'right left', scrub: true } }));
      return () => gsap.set(track, { clearProps: 'transform' });
    });
    // point-of-view cards: each one settles back as the next slides over it
    const scards = $$('.scard');
    if (scards.length) mm.add('(min-width: 961px)', () => {
      scards.slice(0, -1).forEach((c, i) => gsap.to(c, { scale: .93, opacity: .4, ease: 'none', scrollTrigger: { trigger: scards[i + 1], start: 'top 85%', end: 'top 200px', scrub: true } }));
    });

    // ERP timeline
    if ($('#timeline')) gsap.to('#tlFill', { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '#timeline', start: 'top 62%', end: 'bottom 62%', scrub: true } });
    steps.forEach(s => ScrollTrigger.create({ trigger: s, start: 'top 62%', onEnter: () => s.classList.add('on'), onLeaveBack: () => s.classList.remove('on') }));

    // mono labels decode as they arrive
    $$('main .tag').forEach(t => { if (t.closest('[data-in]') || t.hasAttribute('data-in')) return; ScrollTrigger.create({ trigger: t, start: 'top 92%', once: true, onEnter: () => scramble(t) }); });
  } else {
    words.forEach(w => { w.classList.add('on'); if (w.dataset.g) w.classList.add('g'); });
    steps.forEach(s => s.classList.add('on'));
    const f = $('#tlFill'); if (f) f.style.transform = 'scaleY(1)';
  }

  /* ---------- Kinetic rows (scroll-velocity driven) ---------- */
  const krows = $$('.krow');
  const kin = { x: krows.map(() => 0), raf: 0, last: performance.now(), lastY: scrollY, v: 0 };
  function kinLoop(now) {
    const dt = Math.min(.05, (now - kin.last) / 1000); kin.last = now;
    const y = lenis ? lenis.scroll : scrollY; const inst = (y - kin.lastY) / (dt || .016); kin.lastY = y;
    kin.v += (inst - kin.v) * .1;
    krows.forEach((row, i) => {
      const dir = +row.dataset.dir || 1, half = row.scrollWidth / 2;
      kin.x[i] += dir * (40 + Math.min(Math.abs(kin.v) * .35, 900)) * dt;
      if (kin.x[i] <= -half) kin.x[i] += half; if (kin.x[i] > 0) kin.x[i] -= half;
      row.style.transform = `translate3d(${kin.x[i]}px,0,0) skewX(${Math.max(-8, Math.min(8, -kin.v * .006 * dir)).toFixed(2)}deg)`;
    });
    if (!motionOff) kin.raf = requestAnimationFrame(kinLoop);
  }
  if (krows.length) { krows.forEach((r, i) => { kin.x[i] = (+r.dataset.dir === 1) ? -r.scrollWidth / 4 : 0; }); if (!motionOff) kin.raf = requestAnimationFrame(kinLoop); else kinLoop(performance.now()); }

  /* ---------- DealTailor illustrative chat ---------- */
  const msgs = $('#msgs'), stages = $$('.stage');
  const SCRIPT = [
    { who: 'in', text: 'Hi, we get a lot of website enquiries. Can you help us respond faster?', s: 0 },
    { who: 'out', text: 'Of course. What kind of enquiries come in most often?', s: 1 },
    { who: 'in', text: 'Mostly pricing questions about our services.', s: 1 },
    { who: 'out', text: 'Understood. I’ll capture the details and route qualified leads to your sales team.', s: 2 },
    { who: 'sys', text: 'Qualified · handed to sales', s: 2 }
  ];
  const chat = { i: 0, timer: 0, visible: false };
  const setStage = s => stages.forEach(x => x.classList.toggle('on', +x.dataset.s === s));
  const addMsg = m => { const d = document.createElement('div'); d.className = 'msg ' + m.who; d.textContent = m.text; msgs.appendChild(d); setStage(m.s); while (msgs.children.length > 5) msgs.firstChild.remove(); };
  function chatStep() {
    if (!chat.visible || motionOff) return;
    if (chat.i >= SCRIPT.length) { chat.timer = setTimeout(() => { msgs.innerHTML = ''; chat.i = 0; chatStep(); }, 3200); return; }
    const m = SCRIPT[chat.i++];
    if (m.who === 'out') {
      const ty = document.createElement('div'); ty.className = 'typing'; ty.innerHTML = '<i></i><i></i><i></i>'; msgs.appendChild(ty);
      chat.timer = setTimeout(() => { ty.remove(); addMsg(m); chat.timer = setTimeout(chatStep, 1500); }, 1100);
    } else { addMsg(m); chat.timer = setTimeout(chatStep, m.who === 'sys' ? 1200 : 1400); }
  }
  function chatStatic() { msgs.innerHTML = ''; SCRIPT.forEach(addMsg); }
  if (msgs) {
    if (motionOff) chatStatic();
    new IntersectionObserver(([e]) => {
      chat.visible = e.isIntersecting; clearTimeout(chat.timer);
      if (chat.visible && !motionOff) { if (!msgs.children.length || msgs.querySelector('.typing')) { msgs.innerHTML = ''; chat.i = 0; } chatStep(); }
    }, { threshold: .3 }).observe(msgs);
  }

  /* ---------- Dimaq decision graph ---------- */
  const graph = (() => {
    const cv = $('#graph'); if (!cv) return null;
    const ctx = cv.getContext('2d'); let W, H, d;
    const N = 26, nodes = [];
    const size = () => { d = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; };
    size(); addEventListener('resize', size);
    for (let i = 0; i < N; i++) nodes.push({ x: Math.random(), y: Math.random(), vx: (Math.random() - .5) * .0009, vy: (Math.random() - .5) * .0009, key: i < 4 });
    let raf = 0, running = false, pulse = 0, path = [0, 1, 2, 3];
    function draw() {
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, W, H);
      const P = nodes.map(n => [12 + n.x * (W - 24), 12 + n.y * (H - 24)]);
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
        const dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1], dist = Math.hypot(dx, dy);
        if (dist < 110) { ctx.strokeStyle = `rgba(170,195,255,${(1 - dist / 110) * .35})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(P[i][0], P[i][1]); ctx.lineTo(P[j][0], P[j][1]); ctx.stroke(); }
      }
      // decision path
      ctx.strokeStyle = 'rgba(125,178,255,.55)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]); ctx.beginPath();
      path.forEach((k, i) => i ? ctx.lineTo(P[k][0], P[k][1]) : ctx.moveTo(P[k][0], P[k][1])); ctx.stroke(); ctx.setLineDash([]);
      const seg = Math.floor(pulse) % (path.length - 1), f = pulse % 1, a = P[path[seg]], b = P[path[seg + 1]];
      const px = a[0] + (b[0] - a[0]) * f, py = a[1] + (b[1] - a[1]) * f;
      const g = ctx.createRadialGradient(px, py, 0, px, py, 14); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(125,178,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, 14, 0, 7); ctx.fill();
      nodes.forEach((n, i) => {
        const [x, y] = P[i];
        ctx.fillStyle = n.key ? '#7DB2FF' : 'rgba(195,203,230,.6)';
        ctx.beginPath(); ctx.arc(x, y, n.key ? 3.6 : 1.8, 0, 7); ctx.fill();
        if (n.key) { ctx.strokeStyle = 'rgba(125,178,255,.3)'; ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.stroke(); }
      });
    }
    function loop() {
      nodes.forEach(n => { n.x += n.vx; n.y += n.vy; if (n.x < 0 || n.x > 1) n.vx *= -1; if (n.y < 0 || n.y > 1) n.vy *= -1; });
      pulse += .012; draw(); if (running) raf = requestAnimationFrame(loop);
    }
    const start = () => { if (running || motionOff) return; running = true; raf = requestAnimationFrame(loop); };
    const stop = () => { running = false; cancelAnimationFrame(raf); draw(); };
    new IntersectionObserver(([e]) => e.isIntersecting ? start() : stop()).observe(cv);
    draw();
    return { start, stop };
  })();

  /* ---------- Recordings slider ---------- */
  const slider = $('#slider');
  if (slider) {
    const by = () => slider.firstElementChild.getBoundingClientRect().width + 19;
    $('#prev').addEventListener('click', () => slider.scrollBy({ left: -by(), behavior: motionOff ? 'auto' : 'smooth' }));
    $('#next').addEventListener('click', () => slider.scrollBy({ left: by(), behavior: motionOff ? 'auto' : 'smooth' }));
    let down = false, sx = 0, sl = 0, moved = 0;
    slider.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = true; moved = 0; sx = e.clientX; sl = slider.scrollLeft; slider.classList.add('drag'); });
    addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - sx; moved = Math.max(moved, Math.abs(dx)); slider.scrollLeft = sl - dx; });
    addEventListener('pointerup', () => { if (!down) return; down = false; slider.classList.remove('drag'); });
    slider.addEventListener('click', e => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); moved = 0; } }, true);
  }

  /* ---------- Guide viewer ---------- */
  const PDF = '/resources/Bluzee_ERP_Implementation_Methodology_Guide_July_2024.pdf';
  const doc = $('#doc');
  let turning = false;
  function openPage(btn) {
    if (btn.classList.contains('on') || turning) return;
    $$('.topic').forEach(b => b.classList.toggle('on', b === btn));
    const p = btn.dataset.page, url = `${PDF}#page=${p}`;
    doc.href = url; doc.setAttribute('aria-label', `Read page ${p} of the ERP guide`);
    $('#pageLink').href = url; $('#pageNo').textContent = `Inside the guide / Page ${p}`;
    const old = $('.page', doc), fresh = document.createElement('div');
    fresh.className = 'page'; fresh.innerHTML = `<img src="${btn.dataset.img}" alt="${btn.dataset.alt}">`;
    doc.insertBefore(fresh, old);
    if (motionOff) { old.remove(); return; }
    turning = true; old.classList.add('out');
    doc.classList.remove('scan'); void doc.offsetWidth; doc.classList.add('scan');
    const done = () => { if (old.isConnected) old.remove(); turning = false; };
    old.addEventListener('animationend', done, { once: true }); setTimeout(done, 900);
  }
  $$('.topic').forEach(b => { b.addEventListener('click', () => openPage(b)); if (fine) b.addEventListener('pointerenter', () => openPage(b)); const im = new Image(); im.src = b.dataset.img; });
  const v = $('#viewer');
  if (fine && hasGsap && v && doc) {
    v.addEventListener('pointermove', e => { if (motionOff) return; const r = v.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; gsap.to(doc, { rotateY: -10 + x * 18, rotateX: 5 - y * 12, duration: .7, ease: 'power3.out' }); });
    v.addEventListener('pointerleave', () => gsap.to(doc, { rotateY: -16, rotateX: 6, duration: 1.2, ease: 'expo.out' }));
  }

  /* Accessible native media dialog. Original recording links remain available. */
  const lb = $('#lb'), lbv = $('#lbVideo'), lbc = $('#lbClose'), lbi = $('#lbImg'), lbo = $('#lbOrig');
  let lastF = null;
  function openLb(card, img) {
    lastF=card; $('#lbTitle').textContent=card.dataset.title || card.getAttribute('aria-label') || 'Bluzee recording';
    lbv.hidden=!!img; lbi.hidden=!img;
    const source=img || card.dataset.video;
    lbo.hidden=false; lbo.href=source;
    if(img){lbi.src=img;lbi.alt=card.dataset.title || 'Original event photograph';}
    else {lbv.src=source;lbv.load();}
    lb.showModal();lb.classList.add('open');lockScroll(true);lbc.focus();
    if(!img)lbv.play().catch(()=>{});
  }
  function closeLb(){lb.close();}
  lb.addEventListener('close',()=>{lb.classList.remove('open');lbv.pause();lbv.removeAttribute('src');lbv.load();lbi.removeAttribute('src');lockScroll(false);lastF?.focus();});
  $$('[data-video]').forEach(c=>c.addEventListener('click',e=>{e.preventDefault();openLb(c);}));
  $$('[data-img]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();openLb(a,a.href);}));
  lbc.addEventListener('click',closeLb);
  lb.addEventListener('click',e=>{if(e.target===lb)closeLb();});
  lbv.addEventListener('error',()=>{let message=$('#videoError');if(!message){message=document.createElement('p');message.id='videoError';message.setAttribute('role','status');lbv.after(message);}message.textContent='This video could not be loaded. Use Open original, or contact Bluzee for the recording.';});
  lb.addEventListener('close',()=>$('#videoError')?.remove());

  /* ---------- Copy ---------- */
  $$('.copy').forEach(b => b.addEventListener('click', async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(b.dataset.copy); ok = true; } catch (e) {
      const ta = document.createElement('textarea'); ta.value = b.dataset.copy; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (_) {} ta.remove();
    }
    b.textContent = ok ? 'Copied' : 'Select it'; b.classList.toggle('done', ok);
    setTimeout(() => { b.textContent = 'Copy'; b.classList.remove('done'); }, 1800);
  }));

  /* ---------- Contact orb + footer wordmark ---------- */
  const orb = $('#orb'), contact = orb && orb.parentElement;
  if (orb && contact) {
    const o = { x: .45, y: .55, tx: .45, ty: .55 };
    const place = () => { orb.style.transform = `translate(${o.x * contact.clientWidth}px,${o.y * contact.clientHeight}px)`; };
    contact.addEventListener('pointermove', e => { const r = contact.getBoundingClientRect(); o.tx = (e.clientX - r.left) / r.width; o.ty = (e.clientY - r.top) / r.height; });
    (function t() { o.x += (o.tx - o.x) * .04; o.y += (o.ty - o.y) * .04; place(); if (!motionOff) requestAnimationFrame(t); })();
  }
  const wm = $('#wordmark');
  if (wm) {
    let wmFrame = 0, wmPoint = null;
    const clearWordmark = () => {
      cancelAnimationFrame(wmFrame); wmFrame = 0; wmPoint = null;
      wm.style.setProperty('--wm-light', '0');
    };
    wm.addEventListener('pointermove', e => {
      if (motionOff) return;
      wmPoint = { x: e.clientX, y: e.clientY };
      if (wmFrame) return;
      wmFrame = requestAnimationFrame(() => {
        wmFrame = 0;
        if (!wmPoint || motionOff) return;
        const r = wm.getBoundingClientRect();
        wm.style.setProperty('--wx', (wmPoint.x - r.left) + 'px');
        wm.style.setProperty('--wy', (wmPoint.y - r.top) + 'px');
        wm.style.setProperty('--wm-light', '1');
      });
    });
    wm.addEventListener('pointerleave', clearWordmark);
    wm.addEventListener('pointercancel', clearWordmark);
    wm.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') clearWordmark(); });
  }

  /* ---------- Accordion (About: full vision) ---------- */
  $$('.acc').forEach(b => {
    const p = document.getElementById(b.getAttribute('aria-controls')), lab = $('span', b), base = lab.textContent;
    b.addEventListener('click', () => {
      const open = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', open); lab.textContent = open ? 'Show less' : base;
      const refresh = () => hasGsap && ScrollTrigger.refresh();
      if (!hasGsap || motionOff) { p.hidden = !open; refresh(); return; }
      if (open) { p.hidden = false; gsap.fromTo(p, { height: 0, opacity: 0 }, { height: 'auto', opacity: 1, duration: .8, ease: 'expo.out', onComplete: refresh }); }
      else gsap.to(p, { height: 0, opacity: 0, duration: .5, ease: 'power3.inOut', onComplete: () => { p.hidden = true; p.style.height = ''; refresh(); } });
    });
  });

  /* ---------- Portraits drift against the pointer ---------- */
  $$('button.ph[data-portrait]').forEach(button => {
    const name = $('img', button).alt;
    button.addEventListener('click', () => {
      const selected = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(selected));
      button.setAttribute('aria-label', (selected ? 'Deselect colour portrait of ' : 'Show colour portrait of ') + name);
    });
  });
  if (fine) $$('.person').forEach(c => {
    const ph = $('.ph', c);
    c.addEventListener('pointermove', e => {
      if (motionOff) return;
      const r = c.getBoundingClientRect();
      ph.style.setProperty('--tx', (((e.clientX - r.left) / r.width - .5) * -16).toFixed(1) + 'px');
      ph.style.setProperty('--ty', (((e.clientY - r.top) / r.height - .5) * -16).toFixed(1) + 'px');
    });
    c.addEventListener('pointerleave', () => { ph.style.setProperty('--tx', '0px'); ph.style.setProperty('--ty', '0px'); });
  });

  /* ---------- Filter + search grids (Offerings, Events) ---------- */
  $$('[data-filter]').forEach(bar => {
    const key = bar.dataset.filter, grid = $(`[data-grid="${key}"]`); if (!grid) return;
    const items = [...grid.children], chips = $$('.fchip', bar), input = $('input', bar), sec = bar.closest('section');
    const count = $('[data-count]', sec), empty = $('[data-empty]', sec);
    let cat = 'All', t;
    const apply = () => {
      const q = input.value.trim().toLowerCase(), shown = [];
      items.forEach(it => {
        const ok = (cat === 'All' || it.dataset.cat.split(' ').includes(cat)) && (!q || it.textContent.toLowerCase().includes(q));
        it.hidden = !ok; if (ok) shown.push(it);
      });
      count.textContent = shown.length; empty.hidden = shown.length > 0;
      if (animate && !motionOff) gsap.fromTo(shown, { y: 34, opacity: 0, scale: .97 }, { y: 0, opacity: 1, scale: 1, duration: .75, ease: 'expo.out', stagger: .045, overwrite: true });
      if (hasGsap) ScrollTrigger.refresh();
    };
    const setCat = c => { cat = c; chips.forEach(ch => { const on = ch.dataset.cat === c; ch.classList.toggle('on', on); ch.setAttribute('aria-pressed', on); }); apply(); };
    chips.forEach(ch => ch.addEventListener('click', () => setCat(ch.dataset.cat)));
    input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(apply, 140); });
    $$('[data-jump]').forEach(a => a.addEventListener('click', () => setCat(a.dataset.jump)));
    // keeps existing deep links working, e.g. offerings/index.html?category=ERP
    const qc = (new URLSearchParams(location.search).get('category') || '').toLowerCase();
    const hit = chips.find(ch => ch.dataset.cat.toLowerCase() === qc);
    if (hit) setCat(hit.dataset.cat);
  });

  /* ---------- Partner logo belt (seamless loop) ---------- */
  $$('.belt').forEach(b => [...b.children].forEach(li => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); $('img', c).alt = ''; b.appendChild(c); }));

  /* ---------- Offices globe ---------- */
  const globe = (() => {
    const cv = $('#globe'); if (!cv) return null;
    const ctx = cv.getContext('2d'); let W, H, d, R;
    const size = () => { d = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; R = Math.min(W, H) * .4; };
    size(); addEventListener('resize', () => { size(); draw(performance.now()); });
    const pts = [], N = 1100;
    for (let i = 0; i < N; i++) { const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.39996; pts.push([Math.cos(th) * r, y, Math.sin(th) * r]); }
    const ll = (lat, lon) => { const p = lat * Math.PI / 180, l = lon * Math.PI / 180; return [Math.cos(p) * Math.sin(l), Math.sin(p), Math.cos(p) * Math.cos(l)]; };
    const pins = [ll(25.2, 55.27), ll(9.99, 76.3), ll(27.5, 41.7), ll(51.51, -0.12)];
    const st = { active: -1, running: false, raf: 0, t0: performance.now() };
    let rot = .87; const tilt = .5;
    const proj = v => {
      const cy = Math.cos(rot), sy = Math.sin(rot), x = v[0] * cy - v[2] * sy, z = v[0] * sy + v[2] * cy;
      const cx = Math.cos(tilt), sx = Math.sin(tilt), y2 = v[1] * cx - z * sx, z2 = v[1] * sx + z * cx;
      return [W / 2 + x * R, H / 2 - y2 * R, z2];
    };
    const along = (a, b, f) => { let v = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; const L = Math.hypot(...v), up = 1 + Math.sin(f * Math.PI) * .2; return proj(v.map(c => c / L * up)); };
    function draw(now) {
      const t = (now - st.t0) / 1000;
      rot = .87 + (motionOff ? 0 : Math.sin(t * .22) * .42);
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(125,178,255,.22)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(W / 2, H / 2, R, 0, 7); ctx.stroke();
      for (const v of pts) { const [x, y, z] = proj(v); if (z < 0) continue; ctx.fillStyle = `rgba(200,214,240,${(.14 + z * .62).toFixed(3)})`; ctx.fillRect(x - .9, y - .9, 1.8, 1.8); }
      [[0, 1], [0, 2], [0, 3], [2, 3]].forEach(([i, j], k) => {
        const hot = st.active === i || st.active === j;
        ctx.strokeStyle = hot ? 'rgba(255,255,255,.9)' : 'rgba(47,107,255,.75)'; ctx.lineWidth = hot ? 1.8 : 1.2; ctx.beginPath();
        for (let s = 0; s <= 30; s++) { const [x, y] = along(pins[i], pins[j], s / 30); s ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
        if (!motionOff) { const [px, py] = along(pins[i], pins[j], (t * .35 + k * .27) % 1); const g = ctx.createRadialGradient(px, py, 0, px, py, 9); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(125,178,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, 9, 0, 7); ctx.fill(); }
      });
      pins.forEach((p, i) => {
        const [x, y, z] = proj(p); if (z < 0) return;
        const on = st.active === i, pr = motionOff ? .5 : (t * .6 + i * .25) % 1;
        ctx.strokeStyle = `rgba(125,178,255,${(1 - pr).toFixed(2)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 4 + pr * (on ? 28 : 16), 0, 7); ctx.stroke();
        ctx.fillStyle = on ? '#fff' : '#7DB2FF'; ctx.beginPath(); ctx.arc(x, y, on ? 5.5 : 3.6, 0, 7); ctx.fill();
      });
    }
    const loop = now => { draw(now); if (st.running) st.raf = requestAnimationFrame(loop); };
    const start = () => { if (st.running || motionOff) return; st.running = true; st.raf = requestAnimationFrame(loop); };
    const stop = () => { st.running = false; cancelAnimationFrame(st.raf); draw(performance.now()); };
    new IntersectionObserver(([e]) => e.isIntersecting ? start() : stop()).observe(cv);
    $$('.office').forEach(o => {
      o.addEventListener('pointerenter', () => { st.active = +o.dataset.pin; o.classList.add('on'); if (!st.running) draw(performance.now()); });
      o.addEventListener('pointerleave', () => { st.active = -1; o.classList.remove('on'); if (!st.running) draw(performance.now()); });
    });
    draw(performance.now());
    return { start, stop };
  })();

  /* ---------- Motion toggle ---------- */
  const mt = $('#mtoggle'), ml = $('#mlabel');
  function applyMotion() {
    root.classList.toggle('motion-off', motionOff);
    mt.setAttribute('aria-pressed', motionOff); ml.textContent = motionOff ? 'Play motion' : 'Pause motion';
    if (hasGsap) motionOff ? gsap.globalTimeline.pause() : gsap.globalTimeline.resume();
    if (motionOff) {
      if (lenis) { lenis.destroy(); lenis = null; }
      field && field.stop(); graph && graph.stop(); globe && globe.stop(); clearTimeout(chat.timer); msgs && chatStatic(); cancelAnimationFrame(kin.raf);
      words.forEach(w => { w.classList.add('on'); if (w.dataset.g) w.classList.add('g'); });
    } else {
      field && field.start(); graph && graph.start(); globe && globe.start(); kin.raf = requestAnimationFrame(kinLoop);
      if (msgs && chat.visible) { clearTimeout(chat.timer); msgs.innerHTML = ''; chat.i = 0; chatStep(); }
    }
  }
  function setMotion(off){
    motionOff=off;
    try{localStorage.setItem('bz-motion',off?'off':'on');}catch(e){}
    applyMotion();
    mt.setAttribute('aria-label',off?'Play motion':'Pause motion');
    if(off&&hasGsap){
      ScrollTrigger.getAll().forEach(st=>st.kill(true));
      gsap.globalTimeline.getChildren(true,true,true).forEach(t=>{if(t.repeat&&t.repeat()!==-1){try{t.progress(1);}catch(e){}}});
      gsap.set('.reveal,.reveal-up,.split .wm>span,[data-in],.hero-in,.hud,.track,.scard,[data-px],.ogrid>*,.egrid>*',{clearProps:'all'});
      if(curtain)curtain.classList.add('off');
    }
  }
  mt.addEventListener('click',()=>setMotion(!motionOff));
  mt.setAttribute('aria-label',motionOff?'Play motion':'Pause motion');
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>setMotion(e.matches));
  document.addEventListener('visibilitychange',()=>{[field,graph,globe].forEach(x=>{if(x)document.hidden?x.stop():(!motionOff&&x.start());});});
  mt.setAttribute('aria-pressed', motionOff); ml.textContent = motionOff ? 'Play motion' : 'Pause motion';

  // Existing detail-page tabs keep their keyboard behaviour.
  $$('[data-tabs]').forEach(group=>{const tabs=$$('[role=tab]',group);function activate(tab){tabs.forEach(t=>{const on=t===tab;t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;const panel=document.getElementById(t.getAttribute('aria-controls'));if(panel)panel.hidden=!on;});}tabs.forEach((t,i)=>{t.addEventListener('click',()=>activate(t));t.addEventListener('keydown',e=>{let n;if(e.key==='ArrowRight')n=(i+1)%tabs.length;if(e.key==='ArrowLeft')n=(i-1+tabs.length)%tabs.length;if(e.key==='Home')n=0;if(e.key==='End')n=tabs.length-1;if(n!==undefined){e.preventDefault();activate(tabs[n]);tabs[n].focus();}});});});
  const enquiry=$('[data-enquiry-config]');if(enquiry){const message=$('[name=message]',enquiry),count=$('[data-cnt]',enquiry);message.addEventListener('input',()=>{if(count)count.textContent=message.value.length+' / 2000';});}
  addEventListener('load', () => hasGsap && ScrollTrigger.refresh());
  document.fonts && document.fonts.ready.then(() => hasGsap && ScrollTrigger.refresh());
})();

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

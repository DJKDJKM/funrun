window.Game = window.Game || {};
(() => {
  // ---------- mode + skin perks ----------
  let currentModeId = 'classic';
  let skinMods = { coinValue:1, multBoost:0, hover:1, jump:1, dashTime:1 };
  function modeCfg(){ return Game.modes.byId(currentModeId).cfg; }

  // ---------- canvas + dpr ----------
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  let DPR = Math.min(window.devicePixelRatio || 1, 2);
  let W = 0, H = 0, GROUND_Y = 0;
  function resize(){
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cvs.width = W * DPR; cvs.height = H * DPR;
    cvs.style.width = W + 'px'; cvs.style.height = H + 'px';
    ctx.setTransform(DPR,0,0,DPR,0,0);
    GROUND_Y = Math.floor(H * 0.78);
  }
  window.addEventListener('resize', resize); resize();

  // ---------- audio ----------
  let actx = null, muted = (localStorage.getItem('nd_muted') === '1'), masterGain;
  function audioInit(){
    if (actx) return;
    actx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = actx.createGain();
    masterGain.gain.value = muted ? 0 : 0.4;
    masterGain.connect(actx.destination);
  }
  function blip(freq, dur=0.08, type='square', vol=0.25, slide=0){
    if (!actx || muted) return;
    const t = actx.currentTime;
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(masterGain);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur=0.2, vol=0.3, freq=800){
    if (!actx || muted) return;
    const t = actx.currentTime;
    const buf = actx.createBuffer(1, Math.floor(actx.sampleRate * dur), actx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i=0;i<d.length;i++) d[i] = (Math.random()*2-1) * (1 - i/d.length);
    const s = actx.createBufferSource(); s.buffer = buf;
    const g = actx.createGain(); g.gain.value = vol;
    const f = actx.createBiquadFilter(); f.type='lowpass'; f.frequency.value = freq;
    s.connect(f); f.connect(g); g.connect(masterGain);
    s.start(t);
  }
  const sfx = {
    jump:    () => blip(520, 0.10, 'square', 0.22, 240),
    djump:   () => { blip(720, 0.08, 'square', 0.20, 320); setTimeout(()=>blip(960,0.06,'square',0.18,200),40); },
    slide:   () => noise(0.12, 0.18, 1200),
    coin:    () => { blip(880, 0.06, 'triangle', 0.28); setTimeout(()=>blip(1320,0.08,'triangle',0.24),50); },
    powerup: () => { blip(440,0.08,'sawtooth',0.22,200); setTimeout(()=>blip(660,0.08,'sawtooth',0.22,300),60); setTimeout(()=>blip(990,0.12,'sawtooth',0.24,400),120); },
    hit:     () => { noise(0.4, 0.5, 600); blip(120, 0.3, 'sawtooth', 0.35, -60); },
    combo:   (n) => blip(440 + n*30, 0.06, 'triangle', 0.18),
    trick:   () => { blip(700,0.06,'triangle',0.2,300); setTimeout(()=>blip(1100,0.06,'triangle',0.2,400),50); setTimeout(()=>blip(1500,0.1,'triangle',0.22,600),100); },
    biome:   () => { blip(220,0.18,'sawtooth',0.2,100); setTimeout(()=>blip(330,0.18,'sawtooth',0.2,150),100); setTimeout(()=>blip(440,0.25,'triangle',0.24,200),200); },
    dash:    () => { noise(0.18, 0.35, 1600); blip(220,0.18,'square',0.22,400); },
    near:    () => blip(1400, 0.04, 'sine', 0.12),
  };

  // ---------- input ----------
  const pressed = new Set();
  const keys = { jump:false, slide:false };
  let jumpEdge = false;
  let dashEdge = false;
  window.addEventListener('keydown', e => {
    audioInit();
    if (e.repeat) return;
    if (e.code==='Space'||e.code==='ArrowUp'||e.code==='KeyW'){ e.preventDefault(); pressed.add('jump'); jumpEdge=true; keys.jump=true; }
    else if (e.code==='ArrowDown'||e.code==='KeyS'||e.code==='ShiftLeft'||e.code==='ShiftRight'){ e.preventDefault(); pressed.add('slide'); keys.slide=true; }
    else if (e.code==='KeyF'||e.code==='KeyE'||e.code==='KeyX'){ e.preventDefault(); dashEdge=true; }
    else if (e.code==='KeyP'){ togglePause(); }
    else if (e.code==='KeyM'){ muted = !muted; if (masterGain) masterGain.gain.value = muted?0:0.4; }
    else if (e.code==='Escape'){ if (state.mode==='play' || state.mode==='paused' || state.mode==='dead') Game.game.returnToDashboard(); }
    else if (state.mode==='dead'){ jumpEdge = true; } // any key restarts
  });
  window.addEventListener('keyup', e => {
    if (e.code==='Space'||e.code==='ArrowUp'||e.code==='KeyW'){ pressed.delete('jump'); keys.jump=false; }
    else if (e.code==='ArrowDown'||e.code==='KeyS'||e.code==='ShiftLeft'||e.code==='ShiftRight'){ pressed.delete('slide'); keys.slide=false; }
  });
  let touchY0 = 0, touchActive = false;
  function startTouch(e){
    audioInit();
    touchY0 = e.clientY; touchActive = true;
    pressed.add('jump'); jumpEdge=true; keys.jump=true;
  }
  function endTouch(){
    touchActive = false;
    pressed.delete('jump'); keys.jump=false;
    pressed.delete('slide'); keys.slide=false;
  }
  // Listen on window so clicks anywhere (incl. over title overlay) start the game
  window.addEventListener('pointerdown', startTouch);
  window.addEventListener('pointermove', e => {
    if (touchActive && e.clientY - touchY0 > 40){ pressed.add('slide'); keys.slide=true; }
  });
  window.addEventListener('pointerup', endTouch);
  window.addEventListener('pointercancel', endTouch);

  // Surface any uncaught error so it's visible instead of silently freezing
  window.addEventListener('error', ev => {
    try {
      ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(0,0,W,H);
      ctx.fillStyle = '#ff5577'; ctx.font = 'bold 14px Segoe UI'; ctx.textAlign='left';
      ctx.fillText('JS ERROR: ' + ev.message, 20, 40);
      ctx.fillStyle = '#fff'; ctx.font = '12px monospace';
      ctx.fillText((ev.filename||'') + ':' + ev.lineno + ':' + ev.colno, 20, 62);
    } catch(_){}
  });

  // ---------- biomes ----------
  const biomes = [
    { name:'NEON CITY', col:'#7df9ff', skyTop:'#0a0c22', skyBot:'#22134a', sunCol:'#ffd5ff', sunOn:true,
      hueFar:[200,40], hueMid:[280,40], hueNear:[320,30], groundCol:'#0a0e1f', accent:'#7df9ff', shape:'box',
      weather:{type:'rain', col:'#7df9ff', rate:60, lightning:true} },
    { name:'CYBER FOREST', col:'#7dff9b', skyTop:'#022014', skyBot:'#0a4a30', sunCol:'#a8ffe0', sunOn:true,
      hueFar:[140,40], hueMid:[160,40], hueNear:[100,40], groundCol:'#0a1f12', accent:'#7dff9b', shape:'tree',
      weather:{type:'fireflies', col:'#fcff67', rate:14, lightning:false} },
    { name:'SUNSET HIGHWAY', col:'#ff9e3a', skyTop:'#3a0a30', skyBot:'#ff5a3a', sunCol:'#fff0a0', sunOn:true,
      hueFar:[20,30], hueMid:[330,30], hueNear:[350,30], groundCol:'#1f0a14', accent:'#ff9e3a', shape:'palm',
      weather:{type:'dust', col:'#ffd5a8', rate:18, lightning:false} },
    { name:'DEEP SPACE', col:'#c0a8ff', skyTop:'#000010', skyBot:'#100a30', sunCol:'#ffffff', sunOn:false,
      hueFar:[260,40], hueMid:[230,30], hueNear:[280,40], groundCol:'#0a0a1f', accent:'#c0a8ff', shape:'rock',
      weather:{type:'shooting', col:'#ffffff', rate:1.2, lightning:false} },
    { name:'LAVA RUSH', col:'#ff5533', skyTop:'#1a0000', skyBot:'#5a1a00', sunCol:'#ffaa44', sunOn:true,
      hueFar:[10,30], hueMid:[20,30], hueNear:[0,30], groundCol:'#1f0a00', accent:'#ff7733', shape:'rock',
      weather:{type:'embers', col:'#ff8844', rate:50, lightning:false} },
    { name:'CANDY DREAM', col:'#ff7df9', skyTop:'#3a1a4a', skyBot:'#ff8acc', sunCol:'#fff7ff', sunOn:true,
      hueFar:[300,30], hueMid:[280,40], hueNear:[330,40], groundCol:'#3a0a2a', accent:'#ff7df9', shape:'box',
      weather:{type:'hearts', col:'#ff9ed7', rate:12, lightning:false} },
    { name:'UNDERWATER', col:'#7df9ff', skyTop:'#001428', skyBot:'#005577', sunCol:'#a0e8ff', sunOn:false,
      hueFar:[200,30], hueMid:[180,30], hueNear:[210,30], groundCol:'#001a30', accent:'#7df9ff', shape:'rock',
      weather:{type:'fireflies', col:'#a0e8ff', rate:18, lightning:false} },
    { name:'FROZEN TUNDRA', col:'#bff5ff', skyTop:'#1a3a5a', skyBot:'#7da8c0', sunCol:'#ffffff', sunOn:true,
      hueFar:[200,20], hueMid:[210,20], hueNear:[220,20], groundCol:'#0a1a2a', accent:'#bff5ff', shape:'tree',
      weather:{type:'dust', col:'#ffffff', rate:24, lightning:false} },
  ];
  // current biome state — interpolated for smooth transitions
  const biomeState = {
    idx: 0,
    nextIdx: 0,
    transition: 1, // 1 = fully in current biome, 0 = mid-transition (we always lerp toward next idx)
    skyTop: '#0a0c22', skyBot: '#22134a', accent: '#7df9ff', col: '#7df9ff',
  };

  // ---------- game state ----------
  const state = {
    mode: 'title', // title | play | dead | paused
    t: 0,
    speed: 480,
    targetSpeed: 480,
    distance: 0,
    score: 0,
    coins: 0,
    best: +localStorage.getItem('neondash_best') || 0,
    bestDist: +localStorage.getItem('neondash_bestDist') || 0,
    shake: 0,
    flashTime: 0,
    timeScale: 1,    // for hit-stop and slowmo
    hitStop: 0,
    combo: 0,
    comboTimer: 0,
    comboMax: 0,
    multiplier: 1,
    nearMissCD: 0,
    nextMilestone: 100,
    nextBiomeAt: 600,   // distance in meters (1m == 10 world px)
    nextBossAt: 1500,
    biomeI: 0,
    bannerT: 0,
    bannerName: '',
    bannerCol: '#7df9ff',
    bannerLabel: 'WELCOME TO',
    comboCallout: { t:0, text:'', col:'#fff' },
    lastComboTier: 0,
    dashTime: 0,
    obstaclesCleared: 0,
    aerialCoins: 0,           // coins collected since last grounded
    camZoom: 1,
    camZoomTarget: 1,
    lightningT: 0,            // current lightning flash strength
    lightningCD: 6 + Math.random()*8,
    coinChainT: 99,           // time since last coin (large = no chain active)
    coinChainN: 0,
    // ----- MEGA EVENT -----
    megaType: null,           // 'rocket' | 'storm' | 'giant' | null
    megaT: 0,
    megaDur: 0,
    fireworks: [],            // bg fireworks bursts
    stylishT: 0,              // cinematic slow-mo timer
  };

  // boss state
  const boss = {
    active: false,
    phase: 'idle',
    phaseT: 0,
    t: 0,
    duration: 13,
    x: 0, y: 0,
    attackCD: 1.5,
    attacks: [],
    hp: 1,
  };

  // player
  const player = {
    x: 160, baseX: 160, y: 0, vy: 0,
    w: 40, h: 56, baseH: 56,
    onGround: true,
    jumps: 0,
    sliding: false,
    slideT: 0,
    invuln: 0,
    shield: 0,
    magnet: 0,
    double: 0,
    slowmoT: 0,
    trailT: 0,
    deathT: 0,
    spin: 0,
    spinV: 0,
    trickArmed: false,
    trickCleared: 0,
    // ----- stunt state -----
    airDashUsed: false,
    airDashT: 0,
    airDashDir: 'forward',  // 'forward' or 'down'
    wallBounceUsed: false,
    gotTripleJump: false,
    onRail: null,
    railT: 0,
    fastFallT: 0,
    stompChain: 0,
    hoverMeter: 1,
    hovering: false,
    chargeT: 0,
    chargeReady: false,
    stuntsThisAir: 0,       // # of stunts performed in current airstretch
  };
  function resetPlayer(){
    player.x = player.baseX;
    player.y = GROUND_Y - player.h;
    player.vy = 0; player.jumps = 0; player.onGround = true;
    player.sliding = false; player.slideT = 0;
    player.invuln = 0; player.shield = 0; player.magnet = 0;
    player.double = 0; player.slowmoT = 0; player.h = player.baseH;
    player.spin = 0; player.spinV = 0; player.trickArmed = false; player.trickCleared = 0;
    player.airDashUsed = false; player.airDashT = 0; player.airDashDir='forward';
    player.wallBounceUsed = false; player.gotTripleJump = false;
    player.onRail = null; player.railT = 0;
    player.fastFallT = 0; player.stompChain = 0;
    player.hoverMeter = 1; player.hovering = false;
    player.chargeT = 0; player.chargeReady = false;
    player.stuntsThisAir = 0;
    player.revives = 0;
  }

  // companion drone
  const buddy = {
    x: 70, y: 0, vy: 0,
    bob: 0,
  };

  // entities
  let obstacles = [], coins = [], powerups = [], particles = [], floats = [];
  let weatherP = [];
  let bgStars = [], bgFar = [], bgMid = [], bgNear = [];
  let groundOffset = 0;
  let weatherSpawnAcc = 0;

  function initBG(){
    bgStars = []; bgFar = []; bgMid = []; bgNear = [];
    for (let i=0;i<160;i++) bgStars.push({x:Math.random()*W, y:Math.random()*H*0.7, r:Math.random()*1.4+.2, p:Math.random()*0.6+.4, twinkle:Math.random()*Math.PI*2});
    for (let i=0;i<10;i++)  bgFar.push({x:Math.random()*W*1.2, y:GROUND_Y - 120 - Math.random()*180, w:120+Math.random()*180, h:60+Math.random()*120, seed:Math.random()});
    for (let i=0;i<12;i++) bgMid.push({x:Math.random()*W*1.2, y:GROUND_Y - 60 - Math.random()*100, w:80+Math.random()*120, h:40+Math.random()*80, seed:Math.random()});
    for (let i=0;i<8;i++)  bgNear.push({x:Math.random()*W*1.2, y:GROUND_Y - 40 - Math.random()*70, w:60+Math.random()*90, h:30+Math.random()*50, seed:Math.random()});
  }
  initBG();

  // ---------- spawning ----------
  let spawnCD = 1.4;
  let coinCD = 0.7;
  let powerCD = 9;

  const obstacleTypes = {
    spike:  { kind:'spike',  w:36, h:36, ground:true,  col:'#ff5577' },
    spike2: { kind:'spike2', w:60, h:36, ground:true,  col:'#ff5577' },
    spike3: { kind:'spike3', w:96, h:36, ground:true,  col:'#ff5577' },
    wall:   { kind:'wall',   w:34, h:90, ground:true,  col:'#ff7a44' },
    tall:   { kind:'tall',   w:34, h:130, ground:true, col:'#ff944a' },
    drone:  { kind:'drone',  w:54, h:30, ground:false, col:'#ffe066', y:90 },
    drone2: { kind:'drone2', w:54, h:30, ground:false, col:'#ffe066', y:60 },
    bird:   { kind:'bird',   w:44, h:26, ground:false, col:'#ff88cc', y:110, drift:true },
    rail:   { kind:'rail',   w:280, h:8,  ground:false, col:'#fcff67', y:140 },
  };

  function spawnObstacle(){
    // Slower ramp — easy starter, gradually harder. Reaches max difficulty at ~2 minutes.
    const diff = Math.min(1, state.t / 120);
    // chance for a rail spawn (skips normal obstacle this tick)
    if (diff > 0.20 && Math.random() < 0.14){
      const r = obstacleTypes.rail;
      obstacles.push({ ...r, x: W + 40, y: GROUND_Y - r.h - (r.y + (Math.random()*40-20)), alive:true, passed:false, cleared:false });
      // sometimes pair rail with low spike under it
      if (Math.random() < 0.5){
        const s = obstacleTypes.spike;
        obstacles.push({ ...s, x: W + 40 + 80, y: GROUND_Y - s.h, alive:true, passed:false, cleared:false });
      }
      return;
    }
    const pool = ['spike','spike','wall'];
    if (diff > 0.10) pool.push('drone');
    if (diff > 0.20) pool.push('spike2');
    if (diff > 0.32) pool.push('tall','drone2');
    if (diff > 0.45) pool.push('bird','wall');
    if (diff > 0.60) pool.push('spike3','tall');
    if (diff > 0.75) pool.push('drone2','bird');
    const k = pool[Math.floor(Math.random()*pool.length)];
    const t = obstacleTypes[k];
    const ob = { ...t, x: W + 40, alive:true, passed:false, cleared:false };
    if (ob.ground) ob.y = GROUND_Y - ob.h;
    else ob.y = GROUND_Y - ob.h - (t.y || 80);
    obstacles.push(ob);

    // slide-then-jump combo
    if (diff > 0.35 && Math.random() < 0.18){
      const extra = obstacleTypes.drone;
      obstacles.push({ ...extra, x: W + 40 + 240, y: GROUND_Y - extra.h - extra.y, alive:true, passed:false, cleared:false });
    }
    // wall + flying combo
    if (diff > 0.55 && Math.random() < 0.10 && k !== 'tall'){
      const extra = obstacleTypes.bird;
      obstacles.push({ ...extra, x: W + 40 + 360, y: GROUND_Y - extra.h - extra.y, alive:true, passed:false, cleared:false });
    }
  }

  function spawnCoinRun(){
    const n = 4 + Math.floor(Math.random()*5);
    const pattern = Math.random();
    const baseX = W + 40;
    const baseY = GROUND_Y - 50;
    for (let i=0;i<n;i++){
      let cx = baseX + i*36, cy;
      if (pattern < 0.4){ // arc
        const k = (i - (n-1)/2) / ((n-1)/2 || 1);
        cy = baseY - 110 + k*k*100;
      } else if (pattern < 0.7){ // wave
        cy = baseY - 60 + Math.sin(i*0.8)*40;
      } else if (pattern < 0.88){ // line
        cy = baseY - (Math.random()<0.4 ? 80 : 0);
      } else { // diagonal climb
        cy = baseY - i*14;
      }
      coins.push({x:cx, y:cy, r:10, alive:true, t:Math.random()*Math.PI*2});
    }
  }

  function spawnPowerup(){
    const _allowMystery = modeCfg().allowMystery;
    // Heart appears about 8% of spawns — rare second-life pickup.
    const heartRoll = Math.random() < 0.08 ? ['heart'] : [];
    const kinds = _allowMystery
      ? ['shield','magnet','double','slowmo','dash','dash','mystery'].concat(heartRoll)
      : ['shield','magnet','double','slowmo','dash'].concat(heartRoll);
    const kind = kinds[Math.floor(Math.random()*kinds.length)];
    powerups.push({
      x: W + 40,
      y: GROUND_Y - 70 - Math.random()*120,
      r: 18, kind, alive:true, t:0
    });
  }

  // ---------- particles ----------
  function spawnParticles(x,y, opts={}){
    const n = opts.n || 14;
    for (let i=0;i<n;i++){
      const a = Math.random()*Math.PI*2;
      const sp = (opts.spMin||60) + Math.random()*((opts.spMax||220)-(opts.spMin||60));
      particles.push({
        x, y,
        vx: Math.cos(a)*sp + (opts.vx||0),
        vy: Math.sin(a)*sp + (opts.vy||0),
        life: (opts.life||0.6) * (0.6+Math.random()*0.6),
        maxLife: opts.life||0.6,
        size: (opts.size||3) * (0.6+Math.random()*0.8),
        col: opts.col || '#7df9ff',
        g: opts.g != null ? opts.g : 320,
        drag: opts.drag || 0.92,
        glow: opts.glow || false,
      });
    }
  }
  function spawnFloat(x,y,text,col,big){
    floats.push({x,y, vy:-50, life:1.0, text, col:col||'#fff', big:big||false});
  }

  // ---------- stunt log ----------
  function logStunt(name, col){
    const el = document.getElementById('stuntlog');
    if (!el) return;
    const item = document.createElement('div');
    item.className = 'item';
    item.style.color = col || '#7df9ff';
    item.style.borderColor = col || '#7df9ff';
    item.textContent = name;
    el.insertBefore(item, el.firstChild);
    setTimeout(() => { try { item.remove(); } catch(_){} }, 1700);
    while (el.children.length > 6) el.removeChild(el.lastChild);
    player.stuntsThisAir++;
    // bump lifetime stunt counter
    if (Game.storage && Game.storage.bumpStat) Game.storage.bumpStat('totalStunts', 1);
  }

  // ---------- weather ----------
  function spawnWeather(){
    const w = biomes[biomeState.idx].weather;
    if (!w) return;
    const t = w.type;
    if (t === 'rain'){
      weatherP.push({type:t, x:Math.random()*W*1.2, y:-20, vx:-220, vy:900, life:H/900, col:w.col, size:1.5});
    } else if (t === 'fireflies'){
      weatherP.push({type:t, x:Math.random()*W, y:GROUND_Y - 20 - Math.random()*GROUND_Y*0.6, vx:-60+Math.random()*40-20, vy:-30+Math.random()*60-30, life:5+Math.random()*4, maxLife:7, col:w.col, size:2.5+Math.random()*1.5, phase:Math.random()*Math.PI*2});
    } else if (t === 'dust'){
      weatherP.push({type:t, x:W+10, y:Math.random()*GROUND_Y, vx:-80-Math.random()*40, vy:Math.random()*20-10, life:8, maxLife:8, col:w.col, size:1.5+Math.random()*1.5});
    } else if (t === 'shooting'){
      weatherP.push({type:t, x:W+50, y:Math.random()*GROUND_Y*0.6, vx:-700-Math.random()*500, vy:200+Math.random()*200, life:2, maxLife:2, col:w.col, size:2.5});
    } else if (t === 'embers'){
      weatherP.push({type:t, x:Math.random()*W, y:GROUND_Y+10, vx:-60+Math.random()*40-20, vy:-80-Math.random()*60, life:3+Math.random()*2, maxLife:5, col:w.col, size:2+Math.random()*2, phase:Math.random()*Math.PI*2});
    } else if (t === 'hearts'){
      weatherP.push({type:t, x:Math.random()*W, y:-20, vx:-30, vy:60+Math.random()*40, life:H/80, maxLife:H/80, col:w.col, size:6, phase:Math.random()*Math.PI*2});
    }
  }
  function updateWeather(dt){
    const w = biomes[biomeState.idx].weather;
    if (w){
      weatherSpawnAcc += w.rate * dt;
      while (weatherSpawnAcc > 1){ spawnWeather(); weatherSpawnAcc -= 1; }
    }
    for (const p of weatherP){
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.type === 'fireflies'){
        p.vx += (Math.sin(state.t*2 + p.phase)*40 - p.vx) * dt;
        p.vy += (Math.cos(state.t*1.7 + p.phase)*30 - p.vy) * dt;
      } else if (p.type === 'embers'){
        p.vx += Math.sin(state.t*3 + p.phase)*20*dt;
        p.vy += -10*dt; // upward acceleration
      } else if (p.type === 'hearts'){
        p.x += Math.sin(state.t*2 + p.phase)*30*dt;
      }
      p.life -= dt;
    }
    weatherP = weatherP.filter(p => p.life > 0 && p.x > -50 && p.y < H+50 && p.y > -50);
    if (weatherP.length > 220) weatherP.splice(0, weatherP.length - 220);
  }
  function drawWeather(){
    for (const p of weatherP){
      const a = p.maxLife ? Math.max(0, Math.min(1, p.life / p.maxLife * 1.5)) : 1;
      ctx.globalAlpha = a;
      if (p.type === 'rain'){
        ctx.strokeStyle = p.col; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.vx*0.012, p.y + p.vy*0.012); ctx.stroke();
      } else if (p.type === 'fireflies'){
        const glow = 0.5 + Math.sin(state.t*4 + p.phase)*0.5;
        ctx.shadowColor = p.col; ctx.shadowBlur = 14*glow;
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size*(0.7+glow*0.5), 0, Math.PI*2); ctx.fill();
        ctx.shadowBlur = 0;
      } else if (p.type === 'dust'){
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI*2); ctx.fill();
      } else if (p.type === 'shooting'){
        ctx.strokeStyle = p.col; ctx.lineWidth = 2;
        ctx.shadowColor = p.col; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.vx*0.04, p.y + p.vy*0.04); ctx.stroke();
        ctx.shadowBlur = 0;
      } else if (p.type === 'embers'){
        ctx.shadowColor = p.col; ctx.shadowBlur = 8;
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI*2); ctx.fill();
        ctx.shadowBlur = 0;
      } else if (p.type === 'hearts'){
        ctx.fillStyle = p.col;
        ctx.shadowColor = p.col; ctx.shadowBlur = 8;
        const s = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + s*0.3);
        ctx.bezierCurveTo(p.x, p.y, p.x - s, p.y, p.x - s, p.y + s*0.3);
        ctx.bezierCurveTo(p.x - s, p.y + s*0.7, p.x, p.y + s, p.x, p.y + s*1.2);
        ctx.bezierCurveTo(p.x, p.y + s, p.x + s, p.y + s*0.7, p.x + s, p.y + s*0.3);
        ctx.bezierCurveTo(p.x + s, p.y, p.x, p.y, p.x, p.y + s*0.3);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- boss ----------
  function startBoss(){
    boss.active = true; boss.phase='warning'; boss.phaseT=1.6; boss.t=0;
    boss.x = W + 120; boss.y = H*0.25;
    boss.attackCD = 1.4; boss.attacks = []; boss.hp = 1;
    flash(0.4); state.shake = 14; state.camZoomTarget = 1.06;
    showBanner('!! INTRUDER !!', '#ff5577', 1.6);
    sfx.biome();
    // pause normal spawning briefly
    spawnCD = Math.max(spawnCD, 2.5);
  }
  function endBoss(){
    boss.active = false; boss.phase='idle'; boss.attacks=[];
    // Post-boss breather: 3s of no obstacle spawning so the player can grab the coin shower.
    spawnCD = Math.max(spawnCD, 3.0);
    // stats: boss defeated
    if (Game.storage && Game.storage.bumpStat) Game.storage.bumpStat('bossesBeaten', 1);
    state.camZoomTarget = 1;
    state.score += 1500;
    addCombo(10);
    spawnFloat(W*0.5, H*0.4, 'BOSS DEFEATED! +1500', '#fcff67', true);
    flash(0.6); state.shake = 18;
    spawnParticles(boss.x, boss.y, {n:80, col:'#ff5577', size:6, life:1.4, glow:true, spMax:520});
    spawnParticles(boss.x, boss.y, {n:40, col:'#fcff67', size:5, life:1.2, glow:true, spMax:400});
    // shower of coins
    for (let i=0;i<8;i++){
      coins.push({x:boss.x + (Math.random()-0.5)*120, y:boss.y + (Math.random()-0.5)*60, r:10, alive:true, t:Math.random()*Math.PI*2});
    }
    sfx.powerup();
  }
  function updateBoss(dt){
    if (!boss.active) return;
    boss.t += dt;
    boss.phaseT -= dt;
    if (boss.phase === 'warning'){
      // hover off-screen, ominous
      boss.x += -120*dt;
      if (boss.phaseT <= 0){
        boss.phase = 'fight';
        boss.phaseT = boss.duration;
        boss.attackCD = 1.0;
      }
    } else if (boss.phase === 'fight'){
      const targetX = W * 0.78;
      const targetY = H * 0.22 + Math.sin(boss.t*0.9)*46;
      boss.x += (targetX - boss.x) * Math.min(1, dt*2);
      boss.y += (targetY - boss.y) * Math.min(1, dt*3);
      boss.attackCD -= dt;
      if (boss.attackCD <= 0){
        // Target the player's column so the danger zone actually overlaps the player.
        // Two altitude bands force alternating jump / slide dodges.
        const tx = player.x + (Math.random()*60 - 30);
        const aimHigh = Math.random() < 0.5;
        const ty = aimHigh
          ? GROUND_Y - 100 - Math.random()*60   // high band — slide / stay grounded
          : GROUND_Y - 20  - Math.random()*40;  // low band  — jump over
        boss.attacks.push({ x:tx, y:ty, t:0, warnTime:0.85, boomTime:0.35, r:48 });
        // Tighter cadence late in the fight (1.2s → 0.55s).
        boss.attackCD = Math.max(0.55, 1.2 - (boss.duration - boss.phaseT) * 0.05);
        // Late-phase second shot at the opposite altitude band → must chain dodges.
        if (boss.phaseT < 4){
          setTimeout(() => {
            if (boss.active && boss.phase === 'fight'){
              const tx2 = player.x + (Math.random()*60 - 30);
              const ty2 = aimHigh
                ? GROUND_Y - 20  - Math.random()*40
                : GROUND_Y - 100 - Math.random()*60;
              boss.attacks.push({ x:tx2, y:ty2, t:0, warnTime:0.7, boomTime:0.35, r:48 });
            }
          }, 380);
        }
        sfx.near();
      }
      // update attacks
      for (const a of boss.attacks){ a.t += dt; }
      boss.attacks = boss.attacks.filter(a => a.t < a.warnTime + a.boomTime + 0.25);
      if (boss.phaseT <= 0) endBoss();
    } else if (boss.phase === 'leaving'){
      boss.x += 600*dt;
    }
  }
  function bossAttacksHit(){
    for (const a of boss.attacks){
      if (a.t >= a.warnTime && a.t < a.warnTime + a.boomTime){
        const dx = a.x - player.x;
        const dy = a.y - (player.y + player.h/2);
        if (Math.hypot(dx, dy) < a.r){
          return true;
        }
      }
    }
    return false;
  }
  function drawBoss(){
    if (!boss.active) return;
    const x = boss.x, y = boss.y;
    // attack telegraphs (under boss)
    for (const a of boss.attacks){
      if (a.t < a.warnTime){
        const p = a.t / a.warnTime;
        ctx.strokeStyle = `rgba(255,85,119,${0.4 + p*0.6})`;
        ctx.lineWidth = 2 + p*4;
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI*2); ctx.stroke();
        ctx.fillStyle = `rgba(255,85,119,${p*0.3})`;
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r*p, 0, Math.PI*2); ctx.fill();
        // crosshair
        ctx.strokeStyle = `rgba(255,255,255,${0.3+p*0.4})`; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a.x - a.r, a.y); ctx.lineTo(a.x + a.r, a.y);
        ctx.moveTo(a.x, a.y - a.r); ctx.lineTo(a.x, a.y + a.r);
        ctx.stroke();
      } else {
        const ageInBoom = a.t - a.warnTime;
        const r = a.r + ageInBoom * 120;
        const op = Math.max(0, 1 - ageInBoom / a.boomTime);
        const eg = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, r);
        eg.addColorStop(0, `rgba(255,255,255,${op})`);
        eg.addColorStop(0.4, `rgba(255,200,100,${op*0.85})`);
        eg.addColorStop(1, `rgba(255,85,119,0)`);
        ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, Math.PI*2); ctx.fill();
      }
    }
    // boss glow
    const g = ctx.createRadialGradient(x, y, 0, x, y, 160);
    g.addColorStop(0, 'rgba(255,85,119,0.45)');
    g.addColorStop(1, 'rgba(255,85,119,0)');
    ctx.fillStyle = g; ctx.fillRect(x-160, y-160, 320, 320);
    // tentacles
    ctx.strokeStyle = '#ff5577'; ctx.lineWidth = 5;
    for (let i=0;i<10;i++){
      const a = i/10 * Math.PI*2 + boss.t*0.3;
      const r0 = 60, r1 = 130;
      const wob1 = Math.sin(boss.t*3 + i)*14;
      const wob2 = Math.sin(boss.t*4 + i*1.7)*18;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a)*r0, y + Math.sin(a)*r0);
      ctx.quadraticCurveTo(
        x + Math.cos(a)*(r0+30) + wob1, y + Math.sin(a)*(r0+30) + wob2,
        x + Math.cos(a)*r1, y + Math.sin(a)*r1 + wob2
      );
      ctx.stroke();
    }
    // body
    ctx.fillStyle = '#1a0512';
    ctx.beginPath(); ctx.arc(x, y, 78, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#ff5577';
    ctx.beginPath(); ctx.arc(x, y, 64, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#ff8aa6';
    ctx.beginPath(); ctx.arc(x-10, y-12, 30, 0, Math.PI*2); ctx.fill();
    // iris tracking player
    const dx = (player.x) - x, dy = (player.y + player.h/2) - y;
    const ang = Math.atan2(dy, dx);
    const irisX = x + Math.cos(ang) * 22;
    const irisY = y + Math.sin(ang) * 22;
    ctx.fillStyle = '#1a0512';
    ctx.beginPath(); ctx.arc(irisX, irisY, 32, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#fcff67';
    ctx.beginPath(); ctx.arc(irisX, irisY, 18, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(irisX, irisY, 9, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(irisX-3, irisY-3, 3, 0, Math.PI*2); ctx.fill();

    // boss HP / timer bar (only during fight)
    if (boss.phase === 'fight'){
      const total = boss.duration;
      const remain = Math.max(0, boss.phaseT);
      const barW = Math.min(420, W*0.5);
      const bx = (W - barW)/2, by = 24;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(bx-2, by-2, barW+4, 12);
      ctx.fillStyle = '#ff5577'; ctx.fillRect(bx, by, barW * (remain/total), 8);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Segoe UI'; ctx.textAlign='center';
      ctx.fillText('SURVIVE THE OVERSEER', W/2, by - 6);
    } else if (boss.phase === 'warning'){
      ctx.fillStyle = `rgba(255,85,119,${0.3 + Math.sin(boss.t*20)*0.2})`;
      ctx.fillRect(0,0,W,H);
    }
  }

  // ---------- MEGA EVENTS ----------
  function startMega(type){
    state.megaType = type;
    state.megaT = 0;
    if (type === 'rocket'){
      state.megaDur = 5;
      state.dashTime = Math.max(state.dashTime, 5);
      state.camZoomTarget = 1.08;
      showBanner('🚀 ROCKET MODE!', '#ff5577', 1.6);
    } else if (type === 'storm'){
      state.megaDur = 7;
      state.camZoomTarget = 1.04;
      showBanner('💰 COIN STORM!', '#fcff67', 1.6);
    } else if (type === 'giant'){
      state.megaDur = 5;
      player.w = 76; player.h = 100; player.baseH = 100;
      player.y = GROUND_Y - player.h;
      state.camZoomTarget = 1.05;
      showBanner('GIANT MODE!', '#ff9e3a', 1.6);
    }
    flash(0.55); state.shake = 22;
    sfx.powerup();
    spawnFireworks(W*0.5, H*0.4, 3);
  }
  function endMega(){
    if (state.megaType === 'giant'){
      player.w = 40; player.h = 56; player.baseH = 56;
      player.y = GROUND_Y - player.h;
    }
    state.megaType = null;
    state.megaT = 0;
  }
  function updateMega(dt){
    if (!state.megaType) return;
    state.megaT += dt;
    if (state.megaType === 'storm'){
      // sky-rain coins
      if (Math.random() < 14*dt){
        coins.push({
          x: Math.random()*W + 100, y: -20, r: 10, alive:true, t:Math.random()*Math.PI*2,
          vx: -50, vy: 220 + Math.random()*240, falling:true
        });
      }
    } else if (state.megaType === 'rocket'){
      // big trail
      if (Math.random() < 80*dt){
        spawnParticles(player.x - player.w/2, player.y + player.h/2 + (Math.random()-0.5)*player.h*0.6,
          {n:1, col: Math.random()<0.5?'#ff5577':'#fcff67', size: 8, life: 0.4, glow: true, vx:-220-Math.random()*200, vy:0, g:0});
      }
    } else if (state.megaType === 'giant'){
      // shake the ground
      state.shake = Math.max(state.shake, 4 + Math.sin(state.megaT*16)*2);
    }
    if (state.megaT >= state.megaDur) endMega();
  }
  // ---------- fireworks ----------
  function spawnFireworks(x, y, count){
    for (let k=0; k<count; k++){
      setTimeout(() => {
        const fx = x + (Math.random()-0.5)*W*0.4;
        const fy = y + (Math.random()-0.5)*H*0.2;
        const hue = Math.floor(Math.random()*360);
        const col1 = `hsl(${hue} 100% 70%)`;
        const col2 = `hsl(${(hue+40)%360} 100% 70%)`;
        for (let i=0;i<32;i++){
          const a = (i/32)*Math.PI*2;
          const sp = 220 + Math.random()*140;
          particles.push({
            x:fx, y:fy, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp,
            life:1.2, maxLife:1.2, size:5, col: i%2===0?col1:col2,
            g:80, drag:0.94, glow:true,
          });
        }
        sfx.coin();
      }, k * 220);
    }
  }

  // ---------- ground pound ----------
  function doGroundPound(){
    const radius = 150;
    let broken = 0;
    for (const o of obstacles){
      if (!o.alive) continue;
      const cx = o.x + o.w/2;
      const dx = cx - player.x;
      // affect things within horizontal radius and at-or-near ground
      if (Math.abs(dx) < radius && (o.y + o.h) > GROUND_Y - 80){
        o.alive = false; broken++;
        spawnParticles(cx, o.y + o.h/2, {n:18, col:o.col, size:5, life:0.7, glow:true});
      }
    }
    state.shake = Math.max(state.shake, 24);
    flash(0.4);
    state.camZoomTarget = Math.max(state.camZoomTarget, 1.07);
    if (broken > 0){
      const pts = broken * 200 * state.multiplier;
      state.score += pts;
      addCombo(broken*2);
      spawnFloat(player.x, GROUND_Y - 100, 'GROUND POUND x'+broken+'! +'+Math.floor(pts), '#ff5577', true);
      logStunt('GROUND POUND x'+broken, '#ff5577');
      if (broken >= 2) superStunt(0.7 + Math.min(0.6, broken*0.15));
    } else {
      spawnFloat(player.x, GROUND_Y - 100, 'GROUND POUND!', '#ff5577');
      addCombo(1);
      logStunt('GROUND POUND', '#ff5577');
    }
    // shockwave ring particles
    for (let i=0;i<24;i++){
      const a = Math.PI + (i/23)*Math.PI; // outward arc on ground
      const sp = 280 + Math.random()*220;
      particles.push({ x:player.x, y:GROUND_Y, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp*0.4, life:0.55, maxLife:0.55, size:6, col:'#fff', g:300, drag:0.92, glow:true });
    }
    spawnParticles(player.x, GROUND_Y, {n:18, col:biomeState.accent, size:6, life:0.6, glow:true, spMin:120, spMax:300, vy:-100});
    sfx.dash();
  }

  // ---------- generic banner ----------
  function showBanner(text, col, dur){
    state.bannerName = text;
    state.bannerCol = col || '#fff';
    state.bannerLabel = '';
    state.bannerT = dur || 1.6;
    const el = document.getElementById('biomeBanner');
    document.getElementById('biomeBannerName').textContent = text;
    el.style.color = col || '#fff';
    el.querySelector('.label').textContent = '';
    el.classList.add('on');
  }

  // ---------- collision ----------
  function aabb(a,b){
    return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
  }
  function playerBox(){
    return { x:player.x - player.w/2 + 4, y:player.y + 4, w:player.w - 8, h:player.h - 8 };
  }

  // ---------- game flow ----------
  function reset(){
    const _initCfg = Game.modes.byId(currentModeId).cfg;
    state.t = 0;
    state.speed = _initCfg.startSpeed; state.targetSpeed = _initCfg.startSpeed;
    state.distance = 0; state.score = 0; state.coins = 0;
    state.shake = 0; state.flashTime = 0; state.timeScale = 1; state.hitStop = 0;
    state.combo = 0; state.comboTimer = 0; state.comboMax = 0;
    state.multiplier = 1; state.nearMissCD = 0;
    state.nextMilestone = 100;
    state.nextBiomeAt = _initCfg.biomeInterval || 600;
    state.nextBossAt  = _initCfg.bossInterval  || 1500;
    state.biomeI = 0; state.bannerT = 0; state.lastComboTier = 0;
    state.comboCallout.t = 0; state.dashTime = 0;
    state.obstaclesCleared = 0; state.aerialCoins = 0;
    state.camZoom = 1; state.camZoomTarget = 1;
    state.lightningT = 0; state.lightningCD = 6 + Math.random()*8;
    state.megaType = null; state.megaT = 0; state.megaDur = 0; state.stylishT = 0;
    state.nextMegaCycleAt = 0;
    state.nextBlitzAt = (Game.modes.byId(currentModeId).cfg.blitzInterval) || 0;
    player.w = 40; player.h = 56; player.baseH = 56;
    boss.active = false; boss.phase='idle'; boss.attacks = [];
    biomeState.idx = 0; biomeState.nextIdx = 0; biomeState.transition = 1;
    setBiomeColors(0,0,1);
    obstacles.length = 0; coins.length = 0; powerups.length = 0;
    particles.length = 0; floats.length = 0; weatherP.length = 0;
    spawnCD = 1.8; coinCD = 0.7; powerCD = 9;
    resetPlayer();
    document.getElementById('biomeName').textContent = biomes[0].name;
  }
  function startGame(){
    audioInit(); reset(); state.mode='play';
    document.getElementById('title').classList.add('hidden');
    document.getElementById('dead').classList.add('hidden');
    showBiomeBanner(0, 'WELCOME TO');
  }
  function die(){
    if (player.invuln > 0) return;
    if (modeCfg().noDeath){
      // Zen: bounce instead of dying. Reset position, brief shield.
      player.invuln = 1.0;
      state.shake = 8;
      flash(0.2);
      return;
    }
    if (player.shield > 0){
      player.shield = 0; player.invuln = 0.9;
      state.shake = 14; sfx.powerup();
      spawnParticles(player.x, player.y + player.h/2, {n:30, col:'#7df9ff', size:5, life:0.8});
      spawnFloat(player.x, player.y - 20, 'SAVED!', '#7df9ff');
      return;
    }
    // Heart revive — second chance, consumes one stored heart.
    if (player.revives && player.revives > 0){
      player.revives--;
      player.invuln = 1.4;
      state.shake = 18; flash(0.5); sfx.powerup();
      spawnParticles(player.x, player.y + player.h/2, {n:50, col:'#ff6688', size:6, life:1.0, glow:true, spMax:420});
      spawnFloat(player.x, player.y - 28, '♥ REVIVED!', '#ff6688', true);
      return;
    }
    state.mode = 'dead'; player.deathT = 0;
    state.shake = 30; flash(0.6); sfx.hit();
    state.hitStop = 0.18;
    spawnParticles(player.x, player.y + player.h/2, {n:90, col:'#ff5577', size:6, life:1.4, spMax:520});
    spawnParticles(player.x, player.y + player.h/2, {n:50, col:'#fff', size:3, life:1.0, spMax:380});
    spawnParticles(player.x, player.y + player.h/2, {n:30, col:'#fcff67', size:5, life:1.2, spMax:440});
    if (state.score > state.best){
      state.best = state.score;
      localStorage.setItem('neondash_best', Math.floor(state.best));
    }
    if (state.distance > state.bestDist){
      state.bestDist = state.distance;
      localStorage.setItem('neondash_bestDist', Math.floor(state.bestDist));
    }
    // bank wallet + per-mode best
    if (state.coins > 0) Game.storage.addCoins(state.coins);
    const _modeCfg = Game.modes.byId(currentModeId).cfg;
    if (currentModeId === 'coinRush'){
      Game.storage.setBest(currentModeId, state.coins);
    } else if (_modeCfg.bestIsTime){
      // speedrun: only update best on win path (handled where the win fires)
    } else {
      Game.storage.setBest(currentModeId, Math.floor(state.score));
    }

    // ---- lifetime stats + per-run highs ----
    const distM = state.distance / 10;
    Game.storage.bumpStat('totalRuns', 1);
    Game.storage.bumpStat('totalDist', Math.floor(distM));
    // (totalCoins is tracked centrally in storage.addCoins so daily rewards count too)
    Game.storage.maxStat('maxRunDist', Math.floor(distM));
    Game.storage.maxStat('maxRunCoins', state.coins);

    // ---- check achievements + toast ----
    if (Game.achievements){
      const newly = Game.achievements.checkAll();
      for (const ach of newly){
        if (Game.dashboard && Game.dashboard.toastAchievement){
          Game.dashboard.toastAchievement(ach);
        }
      }
    }
    document.getElementById('finalScore').textContent = Math.floor(state.score);
    document.getElementById('best').textContent = Math.floor(state.best);
    document.getElementById('deadStats').textContent =
      `${Math.floor(state.distance/10)}m · ${state.coins} coins · max combo x${state.comboMax}`;
    setTimeout(()=> document.getElementById('dead').classList.remove('hidden'), 700);
  }
  function togglePause(){
    if (state.mode==='play'){ state.mode='paused'; }
    else if (state.mode==='paused'){ state.mode='play'; lastT = performance.now(); }
  }
  function flash(amt){ state.flashTime = amt; }

  // Super-stunt cinematic — universal slow-mo + chromatic vignette + zoom punch + flash
  function superStunt(intensity = 1){
    state.hitStop      = Math.max(state.hitStop,      0.18 * intensity);
    state.stylishT     = Math.max(state.stylishT,     0.35 * intensity);
    state.camZoomTarget= Math.max(state.camZoomTarget,1 + 0.07 * intensity);
    flash(Math.min(0.5, 0.25 * intensity));
  }

  function setBiomeColors(fromI, toI, t){
    const a = biomes[fromI], b = biomes[toI];
    biomeState.skyTop = lerpHex(a.skyTop, b.skyTop, t);
    biomeState.skyBot = lerpHex(a.skyBot, b.skyBot, t);
    biomeState.accent = lerpHex(a.accent, b.accent, t);
    biomeState.col = lerpHex(a.col, b.col, t);
  }
  function showBiomeBanner(i, label){
    const el = document.getElementById('biomeBanner');
    document.getElementById('biomeBannerName').textContent = biomes[i].name;
    el.style.color = biomes[i].col;
    el.querySelector('.label').textContent = label;
    el.classList.add('on');
    state.bannerT = 2.4;
    state.bannerName = biomes[i].name;
    state.bannerCol = biomes[i].col;
    state.bannerLabel = label;
    document.getElementById('biomeName').textContent = biomes[i].name;
    sfx.biome();
  }

  // ---------- update ----------
  function update(dt){
    if (state.mode==='title' || state.mode==='paused'){
      groundOffset = (groundOffset + 80*dt) % 80;
      bgStars.forEach(s => { s.x -= 8*dt; if (s.x<0) s.x = W; s.twinkle += dt*3; });
      jumpEdge = false; dashEdge = false;
      return;
    }
    if (state.mode==='dead'){
      player.deathT += dt;
      updateParticles(dt);
      groundOffset = (groundOffset + state.speed*0.3*dt) % 80;
      // Update floats during death
      for (const f of floats){ f.y += f.vy*dt; f.vy += -20*dt; f.life -= dt; }
      floats = floats.filter(f => f.life > 0);
      if (jumpEdge){ jumpEdge=false; Game.game.startMode(currentModeId); }
      return;
    }

    const justJumped = jumpEdge;
    jumpEdge = false;

    // hit-stop / time scale
    if (state.hitStop > 0){ state.hitStop -= dt; dt *= 0.05; }
    state.t += dt;

    // ---- difficulty ramp (mode-driven; cap lowered to stretch longer runs) ----
    const _cfg = modeCfg();
    state.targetSpeed = _cfg.startSpeed + Math.min(720, state.t * _cfg.ramp);
    state.speed += (state.targetSpeed - state.speed) * Math.min(1, dt*1.5);
    if (player.slowmoT > 0){
      player.slowmoT -= dt;
      state.timeScale += (0.45 - state.timeScale) * Math.min(1, dt*4);
    } else state.timeScale += (1 - state.timeScale) * Math.min(1, dt*4);

    // dash boost
    if (state.dashTime > 0){ state.dashTime -= dt; }
    const dashBoost = state.dashTime > 0 ? 1.7 : 1;
    const eff = state.speed * state.timeScale * dashBoost;
    state.distance += eff * dt;
    state.score += eff * dt * 0.04 * state.multiplier;

    // shake / flash decay
    state.shake *= Math.pow(0.001, dt);
    if (state.flashTime > 0) state.flashTime = Math.max(0, state.flashTime - dt*2.5);

    // milestones every 100m
    const distM = state.distance / 10;
    while (distM >= state.nextMilestone){
      const m = state.nextMilestone;
      spawnFloat(W*0.5, H*0.35, m + 'm', '#fcff67', true);
      addCombo(2);
      state.score += m;
      state.nextMilestone += 100;
      sfx.combo(state.combo);
      if (m % 500 === 0){
        state.camZoomTarget = 1.05;
        spawnFireworks(W*0.5, H*0.35, 4);
        showBanner(m+'m MILESTONE!', '#fcff67', 1.4);
      }
    }

    // boss spawn (mode-gated)
    if (_cfg.allowBoss && _cfg.bossInterval > 0 && !boss.active && distM >= state.nextBossAt){
      startBoss();
      state.nextBossAt += _cfg.bossInterval;
    }

    // SPEEDRUN — win on reaching distance
    if (_cfg.winDist && distM >= _cfg.winDist && state.mode==='play'){
      const finishTime = state.t;
      state.score += Math.max(0, 100000 - finishTime*1000) | 0;  // bonus for fast finish
      spawnFloat(W*0.5, H*0.4, 'VICTORY! ' + finishTime.toFixed(1) + 's', '#fcff67', true);
      flash(0.6); state.shake = 22;
      spawnFireworks(W*0.5, H*0.4, 6);
      // store best time (smaller = better) — bypass setBest's "max" logic
      const prev = +localStorage.getItem('nd_best_speedrun');
      if (!prev || finishTime < prev) localStorage.setItem('nd_best_speedrun', String(finishTime));
      die(); // reuse death flow to surface stats
    }

    // BLITZ — periodic speed bumps
    if (_cfg.blitzInterval && state.t >= state.nextBlitzAt){
      state.speed *= _cfg.blitzMult;
      state.targetSpeed = state.speed;
      state.nextBlitzAt = state.t + _cfg.blitzInterval;
      flash(0.3); state.shake = 10;
      state.camZoomTarget = Math.max(state.camZoomTarget, 1.06);
      spawnFloat(W*0.5, H*0.4, 'SPEED UP!', '#ff5577', true);
      sfx.dash();
    }

    // DISCO — biome interval override
    if (_cfg.biomeInterval) state.nextBiomeAt = Math.min(state.nextBiomeAt, distM + _cfg.biomeInterval);
    updateBoss(dt);
    if (boss.active && boss.phase==='fight' && bossAttacksHit()) die();

    // weather + mega events
    updateWeather(dt);
    updateMega(dt);
    // Chaos mode: rotate mega events automatically
    if (_cfg.megaCycle > 0 && !state.megaType && !boss.active){
      if (state.t >= state.nextMegaCycleAt && state.t > 4){
        const choices = ['rocket','storm','giant'];
        startMega(choices[Math.floor(Math.random()*choices.length)]);
        state.nextMegaCycleAt = state.t + _cfg.megaCycle;
      }
    }
    if (state.stylishT > 0) state.stylishT = Math.max(0, state.stylishT - dt*1.6);

    // lightning (biome-gated)
    const wcfg = biomes[biomeState.idx].weather;
    if (wcfg && wcfg.lightning){
      state.lightningCD -= dt;
      if (state.lightningCD <= 0){
        state.lightningT = 0.7;
        state.lightningCD = 8 + Math.random()*14;
        sfx.dash();
      }
    }
    if (state.lightningT > 0) state.lightningT = Math.max(0, state.lightningT - dt*1.6);

    // camera zoom punch decay
    state.camZoomTarget += (1 - state.camZoomTarget) * Math.min(1, dt*1.4);
    state.camZoom += (state.camZoomTarget - state.camZoom) * Math.min(1, dt*8);

    // coin chain decay
    state.coinChainT += dt;
    if (state.coinChainT > 0.5) state.coinChainN = 0;

    // biome transitions
    const biomeStep = _cfg.biomeInterval || 600;
    if (distM >= state.nextBiomeAt){
      state.biomeI++;
      const next = state.biomeI % biomes.length;
      biomeState.idx = biomeState.nextIdx;
      biomeState.nextIdx = next;
      biomeState.transition = 0;
      state.nextBiomeAt += biomeStep;
      showBiomeBanner(next, 'ENTERING');
      // bonus
      state.score += 200;
      addCombo(3);
    }
    // smooth lerp
    if (biomeState.transition < 1){
      biomeState.transition = Math.min(1, biomeState.transition + dt*0.5);
      setBiomeColors(biomeState.idx, biomeState.nextIdx, biomeState.transition);
      if (biomeState.transition >= 1){ biomeState.idx = biomeState.nextIdx; }
    }

    // banner timer
    if (state.bannerT > 0){
      state.bannerT -= dt;
      if (state.bannerT <= 0) document.getElementById('biomeBanner').classList.remove('on');
    }

    // combo decay
    if (state.combo > 0){
      state.comboTimer -= dt;
      if (state.comboTimer <= 0){ state.combo = 0; state.multiplier = 1; state.lastComboTier = 0; }
      else state.multiplier = 1 + state.combo * 0.1 + skinMods.multBoost;
    } else state.multiplier = 1 + skinMods.multBoost;
    state.nearMissCD = Math.max(0, state.nearMissCD - dt);

    // ---- player ----
    const G = 2300;
    const maxJumps = 2;

    // ---- CHARGE JUMP ---- (grounded + holding jump = charging)
    if (player.onGround && keys.jump && player.jumps === 0 && !player.sliding){
      player.chargeT += dt;
      if (player.chargeT > 0.35 && !player.chargeReady){
        player.chargeReady = true;
        spawnParticles(player.x, player.y + player.h, {n:6, col:'#fcff67', size:3, life:0.4, glow:true, vy:-30, spMax:120});
      }
      if (player.chargeReady && Math.random() < 30*dt){
        spawnParticles(player.x + (Math.random()-0.5)*30, player.y + player.h - 4, {n:1, col:'#fcff67', size:3, life:0.3, glow:true, vy:-100, g:0});
      }
    }
    // Released charge → super jump
    if (!keys.jump && player.chargeReady && player.onGround){
      const power = Math.min(1.55, 1 + player.chargeT * 0.6);
      player.vy = -880 * power;
      player.jumps = 1;
      player.onGround = false;
      player.chargeT = 0; player.chargeReady = false;
      flash(0.25); state.shake = Math.max(state.shake, 6);
      spawnParticles(player.x, player.y + player.h, {n:22, col:'#fcff67', size:4, life:0.6, glow:true, spMax:300});
      logStunt('CHARGE JUMP!', '#fcff67');
      state.score += 80 * state.multiplier;
      addCombo(2);
      sfx.djump();
    }
    if (!keys.jump || !player.onGround){ player.chargeT = 0; player.chargeReady = false; }

    // Rail launch: tap jump while grinding
    if (justJumped && player.onRail){
      player.vy = -1000;
      player.onGround = false;
      player.jumps = 1;
      spawnParticles(player.x, player.y + player.h, {n:18, col:'#fcff67', size:4, life:0.7, glow:true, spMin:80, spMax:240});
      state.score += 100 * state.multiplier; addCombo(2);
      player.onRail = null;
      logStunt('RAIL LAUNCH!', '#fcff67');
      sfx.djump();
    } else if (justJumped && player.jumps < maxJumps){
      // SLIDE JUMP — jump while sliding = long low arc, brief invuln
      if (player.sliding && player.onGround){
        player.vy = -560;
        player.jumps = 1;
        player.onGround = false;
        player.invuln = Math.max(player.invuln, 0.25);
        // stay short while sliding-jumping
        spawnParticles(player.x - 8, player.y + player.h, {n:18, col:biomeState.accent, size:4, life:0.5, glow:true, vx:-200, spMax:300});
        logStunt('SLIDE JUMP!', '#a0e9ff');
        state.score += 60 * state.multiplier;
        addCombo(1);
        sfx.djump();
      } else if (!player.sliding) {
        player.vy = (player.jumps===0 ? -880 : -780) * skinMods.jump;
        if (player.double>0) player.vy *= 1.08;
        player.jumps++;
        player.onGround = false;
        if (player.jumps===2){
          player.trickArmed = true;
          player.trickCleared = 0;
          player.spinV = -10;
          player.gotTripleJump = false;
          logStunt('DOUBLE JUMP', '#7df9ff');
          sfx.djump();
        } else sfx.jump();
        spawnParticles(player.x, player.y + player.h, {n:12, col:biomeState.accent, vy:0, g:0, life:0.4, size:2.5, spMin:30, spMax:120});
      }
    }

    // ---- AIR DASH / DIVE ----
    if (dashEdge && !player.onGround && !player.airDashUsed && state.dashTime <= 0 && !player.onRail){
      player.airDashUsed = true;
      const diving = keys.slide;
      player.airDashDir = diving ? 'down' : 'forward';
      player.airDashT = (diving ? 0.20 : 0.22) * skinMods.dashTime;
      player.invuln = Math.max(player.invuln, 0.22);
      flash(0.2);
      state.shake = Math.max(state.shake, 8);
      state.camZoomTarget = Math.max(state.camZoomTarget, 1.05);
      if (diving){
        player.vy = 1700;
        spawnParticles(player.x, player.y, {n:24, col:'#ff5577', size:5, life:0.5, glow:true, spMin:100, spMax:260});
        logStunt('DIVE BOMB!', '#ff5577');
      } else {
        player.vy = 0;
        spawnParticles(player.x, player.y + player.h/2, {n:24, col:'#7df9ff', size:5, life:0.5, glow:true, spMin:100, spMax:260});
        logStunt('AIR DASH!', '#7df9ff');
      }
      state.score += 60 * state.multiplier;
      addCombo(1);
      sfx.dash();
    }
    dashEdge = false;
    if (player.airDashT > 0){
      player.airDashT -= dt;
      if (player.airDashDir === 'down'){
        player.vy = 1800;
        // upward trail
        particles.push({ x:player.x, y:player.y, vx:0, vy:-220, life:0.4, maxLife:0.4, size:8, col:'#ff5577', g:0, drag:0.94, glow:true });
        particles.push({ x:player.x-4, y:player.y, vx:-50, vy:-180, life:0.4, maxLife:0.4, size:7, col:'#ff7df9', g:0, drag:0.94, glow:true });
      } else {
        player.vy = -40;
        player.x += 320 * dt;
        particles.push({ x:player.x-12, y:player.y+player.h/2, vx:-200, vy:0, life:0.35, maxLife:0.35, size:8, col:'#ff4ff7', g:0, drag:0.94, glow:true });
        particles.push({ x:player.x-6,  y:player.y+player.h/2, vx:-180, vy:0, life:0.35, maxLife:0.35, size:8, col:'#7df9ff', g:0, drag:0.94, glow:true });
      }
    }
    // ease back to base x
    if (player.airDashT <= 0 && player.x > player.baseX){
      player.x = Math.max(player.baseX, player.x - 360 * dt);
    }

    // ---- HOVER ---- (hold jump in air with available meter, near apex/descending)
    if (keys.jump && !player.onGround && !player.onRail && player.airDashT <= 0
        && player.hoverMeter > 0 && player.vy > -120 && player.jumps >= 1){
      player.hovering = true;
      player.vy = Math.min(player.vy, 80);
      player.hoverMeter = Math.max(0, player.hoverMeter - dt * 1.4);
      if (Math.random() < 40*dt){
        particles.push({ x:player.x + (Math.random()-0.5)*22, y:player.y + player.h, vx:-80+Math.random()*40-20, vy:30+Math.random()*40, life:0.4, maxLife:0.4, size:3, col:'#7df9ff', g:0, drag:0.92, glow:true });
      }
      if (!player._hovLogged){ player._hovLogged = true; logStunt('HOVER', '#7df9ff'); }
    } else { player.hovering = false; }
    if (player.onGround) {
      player.hoverMeter = Math.min(skinMods.hover, player.hoverMeter + dt * 0.7);
      player._hovLogged = false;
    }

    // slide
    if (keys.slide && player.onGround && !player.sliding){
      player.sliding = true; player.slideT = 0; player.h = 32;
      player.y = GROUND_Y - player.h;
      sfx.slide();
      spawnParticles(player.x, player.y+player.h, {n:14, col:biomeState.accent, vy:-30, g:200, life:0.4, size:3, spMax:200});
    }
    if (player.sliding){
      player.slideT += dt;
      if ((!keys.slide && player.slideT > 0.18) || player.slideT > 1.1){
        player.sliding = false; player.h = player.baseH;
        player.y = GROUND_Y - player.h;
      } else if (player.onGround){
        if (Math.random()<0.5) spawnParticles(player.x - 14, player.y+player.h, {n:1, col:biomeState.accent, vy:-20, g:100, life:0.3, size:2, spMax:60});
      }
    }

    // gravity (skip while grinding)
    if (!player.onRail){
      player.vy += G * dt;
      if (keys.slide && !player.onGround){
        player.vy += G*0.55*dt;
        player.fastFallT += dt;
      } else player.fastFallT = 0;
      player.y += player.vy * dt;
    }

    // Triple-jump unlock — full rotation during trick
    if (player.trickArmed && !player.gotTripleJump && Math.abs(player.spin) >= Math.PI*2){
      player.gotTripleJump = true;
      player.jumps = 1;
      superStunt(1.0);
      spawnParticles(player.x, player.y + player.h/2, {n:22, col:'#ff7df9', size:5, life:0.7, glow:true});
      spawnFloat(player.x, player.y - 24, 'TRIPLE!', '#ff7df9', true);
      logStunt('TRIPLE!', '#ff7df9');
      sfx.trick();
    }

    if (player.y + player.h >= GROUND_Y){
      const wasAir = !player.onGround;
      const dived = player.airDashDir === 'down' && player.airDashUsed && wasAir;
      const fellHard = wasAir && ((player.vy > 1100 && player.fastFallT > 0.12) || dived);
      if (wasAir && player.vy > 200){
        spawnParticles(player.x, GROUND_Y, {n:14, col:biomeState.accent, vy:-50, g:250, life:0.5, size:3, spMax:240});
        state.shake = Math.max(state.shake, Math.min(6, player.vy*0.008));
      }
      // GROUND POUND on hard fast-fall / dive landing
      if (fellHard) doGroundPound();
      // track lifetime max stunt chain
      if (wasAir && Game.storage && Game.storage.maxStat){
        Game.storage.maxStat('maxStuntChain', player.stuntsThisAir);
      }
      // STUNT CHAIN bonus
      if (wasAir && player.stuntsThisAir >= 3){
        const bonus = (player.stuntsThisAir-1) * 200 * state.multiplier;
        state.score += bonus;
        addCombo(player.stuntsThisAir);
        const titles = {3:'TRIPLE STUNT!', 4:'QUAD STUNT!', 5:'STUNT FRENZY!', 6:'STUNTASTIC!'};
        const ti = Math.min(6, player.stuntsThisAir);
        spawnFloat(player.x, player.y - 50, (titles[ti]||'MEGA STUNT!')+' +'+Math.floor(bonus), '#ff7df9', true);
        superStunt(1 + Math.min(0.5, (player.stuntsThisAir-3)*0.15));
        spawnParticles(player.x, player.y + player.h/2, {n:30, col:'#ff7df9', size:5, life:0.9, glow:true, spMax:380});
        sfx.trick();
      }
      // resolve trick
      if (player.trickArmed && player.trickCleared > 0){
        const bonus = 100 * player.trickCleared * state.multiplier;
        state.score += bonus;
        addCombo(2 * player.trickCleared);
        const tricklbl = player.trickCleared===1 ? 'TRICK!' :
                         player.trickCleared===2 ? 'DOUBLE TRICK!' :
                                                   'INSANE x'+player.trickCleared+'!';
        spawnFloat(player.x, player.y - 20, tricklbl+' +'+Math.floor(bonus), '#fcff67', true);
        spawnParticles(player.x, player.y + player.h/2, {n:30, col:'#fcff67', size:4, life:0.8, glow:true});
        flash(0.25);
        logStunt(tricklbl, '#fcff67');
        sfx.trick();
      }
      player.y = GROUND_Y - player.h;
      player.vy = 0;
      player.onGround = true;
      player.jumps = 0;
      player.trickArmed = false;
      player.trickCleared = 0;
      player.spin = 0; player.spinV = 0;
      state.aerialCoins = 0;
      player.airDashUsed = false;
      player.airDashT = 0;
      player.airDashDir = 'forward';
      player.wallBounceUsed = false;
      player.gotTripleJump = false;
      player.stompChain = 0;
      player.fastFallT = 0;
      player.stuntsThisAir = 0;
      player._hovLogged = false;
    } else player.onGround = false;

    // spin in air
    if (!player.onGround) player.spin += player.spinV * dt;

    // trail
    player.trailT -= dt;
    if (player.trailT <= 0){
      player.trailT = 0.018;
      const useRainbow = state.combo >= 10 || state.dashTime > 0;
      const hue = useRainbow ? (state.t*240)%360 : 190;
      const sat = useRainbow ? 100 : 70;
      particles.push({
        x: player.x - player.w*0.4, y: player.y + player.h*0.5 + (Math.random()-0.5)*8,
        vx: -state.speed*0.05, vy: 0,
        life: useRainbow ? 0.6 : 0.45, maxLife: useRainbow ? 0.6 : 0.45,
        size: useRainbow ? 7 : 6,
        col: useRainbow ? `hsl(${hue} ${sat}% 65%)` : biomeState.accent,
        g: 0, drag: 0.94, glow:true,
      });
    }

    // dash particles
    if (state.dashTime > 0){
      spawnParticles(player.x - 10, player.y + player.h/2, {n:2, col:'#fff', size:5, life:0.3, g:0, drag:0.9, vx:-200, glow:true});
    }

    // timers
    player.invuln = Math.max(0, player.invuln - dt);
    player.shield = Math.max(0, player.shield - dt);
    player.magnet = Math.max(0, player.magnet - dt);
    player.double = Math.max(0, player.double - dt);

    // ---- buddy ----
    buddy.bob += dt*4;
    const targetBy = (player.y + player.h*0.3) - 20 + Math.sin(buddy.bob)*8;
    buddy.x += ((player.x - 80) - buddy.x) * Math.min(1, dt*4);
    buddy.y += (targetBy - buddy.y) * Math.min(1, dt*5);

    // ---- spawn (mode-gated) ----
    const bossActive = boss.active && (boss.phase==='warning' || boss.phase==='fight');
    const stormActive = state.megaType === 'storm' || _cfg.coinStorm;
    spawnCD -= dt;
    if (_cfg.allowObstacles && spawnCD <= 0 && !bossActive && !stormActive){
      spawnObstacle();
      // Gap: starts ~1.7s and gradually shrinks; floor at 0.6s. Newcomers get breathing room.
      const minGap = Math.max(0.6, 1.7 - state.t*0.007);
      spawnCD = minGap + Math.random()*0.7;
    } else if (bossActive || stormActive || !_cfg.allowObstacles) spawnCD = Math.max(spawnCD, 0.5);
    coinCD -= dt;
    if (coinCD <= 0){
      spawnCoinRun();
      coinCD = (_cfg.coinStorm ? 0.6 : 1.5) + Math.random()*(_cfg.coinStorm ? 0.5 : 1.6);
    }
    // continuous coin rain in coinRush
    if (_cfg.coinStorm && Math.random() < 18*dt){
      coins.push({x: Math.random()*W + 100, y: -20, r: 10, alive:true, t:Math.random()*Math.PI*2,
                  vx:-50, vy: 220+Math.random()*240, falling:true});
    }
    powerCD -= dt;
    if (_cfg.allowPowerups && powerCD <= 0 && !bossActive){ spawnPowerup(); powerCD = 10 + Math.random()*7; }
    else if (!_cfg.allowPowerups) powerCD = 99;
    // time limit (Coin Rush)
    if (_cfg.timeLimit > 0 && state.t >= _cfg.timeLimit){
      die();
    }

    // ---- move world ----
    const dx = eff * dt;
    obstacles.forEach(o => {
      o.x -= dx;
      if (o.kind==='bird' && o.drift) o.y += Math.sin(state.t*2 + o.x*0.01) * 30 * dt;
    });
    coins.forEach(c => {
      c.x -= dx; c.t += dt*6;
      if (c.falling){
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += 280 * dt;
      }
    });
    powerups.forEach(p => { p.x -= dx; p.t += dt*4; });

    // bg parallax
    bgStars.forEach(s => { s.x -= s.r*40*dt; if (s.x < -4) s.x = W+4; s.twinkle += dt*3; });
    bgFar.forEach(o => { o.x -= eff*0.05*dt; if (o.x + o.w < 0){ o.x = W + Math.random()*W*0.5; o.seed = Math.random(); } });
    bgMid.forEach(o => { o.x -= eff*0.18*dt; if (o.x + o.w < 0){ o.x = W + Math.random()*W*0.5; o.seed = Math.random(); } });
    bgNear.forEach(o => { o.x -= eff*0.45*dt; if (o.x + o.w < 0){ o.x = W + Math.random()*W*0.5; o.seed = Math.random(); } });
    groundOffset = (groundOffset + eff*dt) % 80;

    // ---- collisions ----
    const pb = playerBox();

    // obstacles
    let stillOnRail = false;
    const breakMode = state.dashTime > 0 || player.airDashT > 0;
    for (const o of obstacles){
      if (!o.alive) continue;
      const ob = { x:o.x, y:o.y, w:o.w, h:o.h };

      // RAIL — grindable platform
      if (o.kind==='rail'){
        const overlapX = player.x + player.w/2 > o.x && player.x - player.w/2 < o.x + o.w;
        if (overlapX){
          const playerBottom = player.y + player.h;
          // snapping: descending and just above the rail top
          if (!player.onRail && player.vy >= 0 && playerBottom <= o.y + 14 && playerBottom >= o.y - 4){
            player.onRail = o; player.railT = 0;
            player.y = o.y - player.h;
            player.vy = 0; player.jumps = 0; player.onGround = false;
            player.airDashUsed = false; player.airDashT = 0;
            player.trickArmed = false; player.spin = 0; player.spinV = 0;
            spawnFloat(o.x + o.w/2, o.y - 16, 'GRIND!', '#fcff67');
            sfx.coin();
          }
          if (player.onRail === o){
            stillOnRail = true;
            player.y = o.y - player.h;
            player.vy = 0;
            player.railT += dt;
            // grind score per second + sparks
            state.score += 80 * state.multiplier * dt;
            if (Math.random() < 18*dt){
              particles.push({ x:player.x + (Math.random()-0.5)*16, y:o.y, vx:-200-Math.random()*100, vy:-Math.random()*150, life:0.35, maxLife:0.35, size:3, col:'#fcff67', g:600, drag:0.9, glow:true });
            }
          }
        }
        // didn't snap: rails are non-deadly if you fall past them, just skip collision
        if (!o.passed && o.x + o.w < player.x){ o.passed = true; }
        continue;
      }

      const giantMode = state.megaType === 'giant';
      if (breakMode || giantMode){
        if (aabb(pb, ob)){
          o.alive = false;
          state.score += 80 * state.multiplier;
          addCombo(1);
          state.shake = Math.max(state.shake, 10);
          spawnParticles(o.x+o.w/2, o.y+o.h/2, {n:20, col:o.col, size:5, life:0.8, glow:true});
          spawnFloat(o.x+o.w/2, o.y, giantMode ? 'STOMP!' : 'BREAK!', '#fff');
          continue;
        }
      } else if (aabb(pb, ob)){
        // STOMP — descending onto top of a flying enemy
        const flying = (o.kind==='drone' || o.kind==='drone2' || o.kind==='bird');
        if (flying && player.vy > 150){
          const playerBottom = player.y + player.h;
          if (playerBottom < o.y + o.h * 0.55){
            o.alive = false;
            player.stompChain++;
            player.vy = -780;                    // bounce
            player.jumps = Math.min(player.jumps, 1);
            player.airDashUsed = false;          // reward: refresh dash
            const pts = 150 * player.stompChain * state.multiplier;
            state.score += pts;
            addCombo(2);
            spawnParticles(o.x+o.w/2, o.y, {n:18, col:o.col, size:4, life:0.6, glow:true});
            spawnFloat(o.x+o.w/2, o.y - 12, player.stompChain>1 ? `STOMP x${player.stompChain}! +${pts|0}` : 'STOMP! +'+(pts|0), '#fcff67');
            logStunt(player.stompChain>1 ? 'STOMP x'+player.stompChain : 'STOMP!', '#fcff67');
            sfx.djump();
            continue;
          }
        }
        // SPIN ATTACK — during trick spin, smash flying enemies
        if (flying && player.trickArmed){
          o.alive = false;
          player.trickCleared++;
          const pts = 120 * state.multiplier;
          state.score += pts;
          addCombo(2);
          spawnParticles(o.x+o.w/2, o.y+o.h/2, {n:14, col:o.col, size:4, life:0.6, glow:true});
          spawnFloat(o.x+o.w/2, o.y - 8, 'SPIN HIT!', '#fcff67');
          logStunt('SPIN HIT!', '#fcff67');
          sfx.coin();
          continue;
        }
        // WALL BOUNCE — hit side of a tall wall mid-air, get bounced + jump back
        if ((o.kind==='wall' || o.kind==='tall') && !player.wallBounceUsed && !player.onGround){
          // verify it's a side-hit (player coming in from left)
          const playerRight = pb.x + pb.w;
          if (playerRight > o.x && playerRight - o.x < 22){
            player.wallBounceUsed = true;
            player.x = Math.max(player.baseX, o.x - player.w/2 - 18);
            player.vy = -700;
            player.jumps = 1;          // refresh a jump
            player.airDashUsed = false;
            player.invuln = 0.25;
            state.shake = Math.max(state.shake, 10);
            spawnParticles(o.x, player.y + player.h/2, {n:22, col:'#fff', size:5, life:0.6, glow:true, spMax:300});
            spawnFloat(player.x, player.y - 12, 'WALL BOUNCE!', '#7df9ff');
            logStunt('WALL BOUNCE!', '#7df9ff');
            addCombo(2);
            sfx.djump();
            continue;
          }
        }
        die(); break;
      }
      // passed?
      if (!o.passed && o.x + o.w < player.x){
        o.passed = true;
        state.obstaclesCleared++;
        if (player.trickArmed){
          player.trickCleared++;
        }
      }
      // near miss
      if (state.nearMissCD<=0 && !o.cleared && o.x + o.w < player.x && o.x + o.w > player.x - 30){
        // compute true vertical gap (no overlap when we get here)
        const pTop = player.y, pBot = player.y + player.h;
        const oTop = o.y, oBot = o.y + o.h;
        let gap = 9999;
        if (pBot <= oTop) gap = oTop - pBot;
        else if (pTop >= oBot) gap = pTop - oBot;
        if (gap < 80){
          o.cleared = true;
          state.nearMissCD = 0.35;
          addCombo(1);
          if (gap < 14){
            // STYLISH! cinematic slow-mo + bonus
            spawnFloat(player.x, player.y - 22, 'STYLISH! +'+Math.floor(300*state.multiplier), '#ff7df9', true);
            state.score += 300 * state.multiplier;
            addCombo(2);
            state.hitStop = 0.22;
            state.stylishT = 0.4;
            state.camZoomTarget = Math.max(state.camZoomTarget, 1.09);
            flash(0.3);
            spawnParticles(player.x+10, player.y + player.h/2, {n:24, col:'#ff7df9', size:5, life:0.8, glow:true});
            logStunt('STYLISH!', '#ff7df9');
            sfx.trick();
          } else {
            spawnFloat(player.x, player.y - 10, 'NEAR MISS!', '#fcff67');
            spawnParticles(player.x+10, player.y + player.h/2, {n:10, col:'#fcff67', size:3, life:0.5, glow:true});
            state.hitStop = 0.05;
            sfx.near();
          }
        }
      }
    }
    if (player.onRail && !stillOnRail){
      // fell off rail end
      player.onRail = null;
      player.vy = 200; // light forward fall
    }
    obstacles = obstacles.filter(o => o.alive && o.x + o.w > -50);

    // coins
    for (const c of coins){
      if (!c.alive) continue;
      // buddy slight pull
      {
        const dxm = buddy.x - c.x, dym = buddy.y - c.y;
        const d = Math.hypot(dxm, dym);
        if (d < 90){
          const f = (1 - d/90) * 320 * dt;
          c.x += dxm/d * f; c.y += dym/d * f;
        }
      }
      // magnet pull
      if (player.magnet > 0){
        const dxm = player.x - c.x, dym = (player.y+player.h/2) - c.y;
        const d = Math.hypot(dxm, dym);
        if (d < 280){
          const f = (1 - d/280) * 1000 * dt;
          c.x += dxm/d * f; c.y += dym/d * f;
        }
      }
      const dxc = player.x - c.x, dyc = (player.y+player.h/2) - c.y;
      if (Math.hypot(dxc, dyc) < c.r + 22){
        c.alive = false;
        state.coins++;
        addCombo(1);
        const pts = 25 * state.multiplier * (player.double>0 ? 2 : 1) * skinMods.coinValue;
        state.score += pts;
        spawnFloat(c.x, c.y, '+'+Math.floor(pts), '#fcff67');
        spawnParticles(c.x, c.y, {n:10, col:'#fcff67', size:3, life:0.5, g:0, drag:0.9, glow:true});
        sfx.coin();
        // COIN CHAIN
        if (state.coinChainT < 0.5) state.coinChainN++; else state.coinChainN = 1;
        state.coinChainT = 0;
        if (state.coinChainN === 3){
          const bonus = 200 * state.multiplier;
          state.score += bonus;
          addCombo(3);
          spawnFloat(player.x, player.y - 30, 'CHAIN x3! +'+(bonus|0), '#fcff67', true);
          state.dashTime = Math.max(state.dashTime, 0.6);
          flash(0.2);
          logStunt('COIN CHAIN x3', '#fcff67');
        } else if (state.coinChainN === 6){
          const bonus = 600 * state.multiplier;
          state.score += bonus;
          addCombo(5);
          spawnFloat(player.x, player.y - 30, 'CHAIN x6!! +'+(bonus|0), '#ff4ff7', true);
          state.dashTime = Math.max(state.dashTime, 1.0);
          superStunt(0.9);
          logStunt('COIN CHAIN x6!', '#ff4ff7');
        } else if (state.coinChainN === 10){
          const bonus = 1500 * state.multiplier;
          state.score += bonus;
          addCombo(8);
          spawnFloat(player.x, player.y - 30, 'CHAIN x10!!! +'+(bonus|0), '#ff7df9', true);
          state.dashTime = Math.max(state.dashTime, 1.6);
          superStunt(1.3);
          logStunt('COIN CHAIN x10!!', '#ff7df9');
        }
        if (!player.onGround){
          state.aerialCoins++;
          if (state.aerialCoins === 3 || state.aerialCoins === 5 || state.aerialCoins === 8){
            const labels = {3:'AERIAL COMBO!', 5:'SKY MASTER!', 8:'STRATOSPHERIC!'};
            const bonus = state.aerialCoins * 80 * state.multiplier;
            state.score += bonus;
            addCombo(state.aerialCoins);
            spawnFloat(player.x, player.y - 30, labels[state.aerialCoins]+' +'+Math.floor(bonus), '#ff7df9', true);
            spawnParticles(player.x, player.y + player.h/2, {n:24, col:'#ff7df9', size:4, life:0.8, glow:true});
            superStunt(state.aerialCoins >= 5 ? 1.2 : 0.7);
            logStunt(labels[state.aerialCoins], '#ff7df9');
            sfx.trick();
          }
        }
      }
    }
    coins = coins.filter(c => c.alive && c.x > -40);

    // powerups
    for (const p of powerups){
      if (!p.alive) continue;
      const dxp = player.x - p.x, dyp = (player.y+player.h/2) - p.y;
      if (Math.hypot(dxp, dyp) < p.r + 24){
        p.alive = false;
        applyPowerup(p.kind);
        spawnParticles(p.x, p.y, {n:36, col:powerupColor(p.kind), size:5, life:1.0, glow:true});
        flash(0.35); state.shake = Math.max(state.shake, 6);
        sfx.powerup();
      }
    }
    powerups = powerups.filter(p => p.alive && p.x > -40);

    // particles & floats
    updateParticles(dt);
    for (const f of floats){
      f.x -= dx*0.3; f.y += f.vy*dt; f.vy += -20*dt; f.life -= dt;
    }
    floats = floats.filter(f => f.life > 0);

    // combo callouts on threshold cross
    const tier = comboTier(state.combo);
    if (tier > state.lastComboTier){
      state.lastComboTier = tier;
      const cfg = COMBO_TIERS[tier-1];
      state.comboCallout = { t: 1.6, text: cfg.label, col: cfg.col };
      spawnParticles(player.x, player.y + player.h/2, {n:20, col:cfg.col, size:5, life:0.9, glow:true});
      flash(0.2);
      state.camZoomTarget = Math.min(1.08, 1.02 + tier*0.012);
    }
    if (state.comboCallout.t > 0) state.comboCallout.t -= dt;
  }

  function updateParticles(dt){
    for (const p of particles){
      p.x += p.vx*dt; p.y += p.vy*dt;
      p.vy += p.g*dt;
      p.vx *= Math.pow(p.drag, dt*60);
      p.vy *= Math.pow(p.drag, dt*60);
      p.life -= dt;
    }
    particles = particles.filter(p => p.life > 0);
  }

  const COMBO_TIERS = [
    { th:5,  label:'NICE!',     col:'#7df9ff' },
    { th:10, label:'COOL!',     col:'#a0ff7d' },
    { th:15, label:'RAD!',      col:'#fcff67' },
    { th:20, label:'SICK!',     col:'#ff9e3a' },
    { th:25, label:'WILD!',     col:'#ff7df9' },
    { th:35, label:'GODLIKE!',  col:'#ff4ff7' },
    { th:50, label:'LEGENDARY', col:'#ff5577' },
    { th:75, label:'UNREAL!',   col:'#ffffff' },
    { th:100,label:'IMMORTAL',  col:'#ffd5ff' },
  ];
  function comboTier(c){
    let t = 0;
    for (let i=0;i<COMBO_TIERS.length;i++) if (c >= COMBO_TIERS[i].th) t = i+1; else break;
    return t;
  }

  function powerupColor(k){
    return k==='shield' ? '#7df9ff'
         : k==='magnet' ? '#ff4ff7'
         : k==='double' ? '#fcff67'
         : k==='dash'   ? '#ff5577'
         : k==='mystery'? '#ffffff'
         : k==='heart'  ? '#ff6688'
                        : '#a0ff7d';
  }
  function powerupLabel(k){
    return k==='shield'?'S':k==='magnet'?'M':k==='double'?'2x':k==='dash'?'»':k==='mystery'?'?':k==='heart'?'♥':'⏱';
  }
  function applyPowerup(k){
    if (k==='shield'){ player.shield = 999; spawnFloat(player.x, player.y-10, 'SHIELD','#7df9ff'); }
    else if (k==='magnet'){ player.magnet = 8; spawnFloat(player.x, player.y-10, 'MAGNET','#ff4ff7'); }
    else if (k==='double'){ player.double = 10; spawnFloat(player.x, player.y-10, '2X SCORE','#fcff67'); }
    else if (k==='slowmo'){ player.slowmoT = 4; spawnFloat(player.x, player.y-10, 'SLOWMO','#a0ff7d'); }
    else if (k==='dash'){ state.dashTime = 2.0 * skinMods.dashTime; spawnFloat(player.x, player.y-10, 'DASH!','#ff5577'); state.shake = Math.max(state.shake, 10); sfx.dash(); }
    else if (k==='mystery'){
      const choices = ['rocket','storm','giant'];
      startMega(choices[Math.floor(Math.random()*choices.length)]);
    }
    else if (k==='heart'){
      // Stack one revive — used once next time you would die.
      player.revives = (player.revives || 0) + 1;
      spawnFloat(player.x, player.y-10, 'EXTRA LIFE!','#ff6688');
      flash(0.3);
    }
    addCombo(2);
  }
  function addCombo(n){
    state.combo += n;
    state.comboTimer = 3.2;
    if (state.combo > state.comboMax) state.comboMax = state.combo;
    if (state.combo % 5 === 0) sfx.combo(state.combo);
    // lifetime max combo
    if (Game.storage && Game.storage.maxStat) Game.storage.maxStat('maxCombo', state.combo);
  }

  // ---------- color utils ----------
  function hexToRgb(h){
    h = h.replace('#','');
    if (h.length===3) h = h.split('').map(c=>c+c).join('');
    const n = parseInt(h,16);
    return [(n>>16)&255, (n>>8)&255, n&255];
  }
  function lerpHex(a,b,t){
    const A=hexToRgb(a), B=hexToRgb(b);
    const r = Math.round(A[0] + (B[0]-A[0])*t);
    const g = Math.round(A[1] + (B[1]-A[1])*t);
    const bl= Math.round(A[2] + (B[2]-A[2])*t);
    return `rgb(${r},${g},${bl})`;
  }

  // ---------- rendering ----------
  function render(){
    const sx = (Math.random()-0.5) * state.shake;
    const sy = (Math.random()-0.5) * state.shake;
    ctx.save();
    // camera zoom punch (around screen center)
    if (state.camZoom !== 1){
      ctx.translate(W/2, H/2);
      ctx.scale(state.camZoom, state.camZoom);
      ctx.translate(-W/2, -H/2);
    }
    ctx.translate(sx, sy);

    // sky
    const grd = ctx.createLinearGradient(0,0,0,GROUND_Y);
    grd.addColorStop(0, biomeState.skyTop);
    grd.addColorStop(1, biomeState.skyBot);
    ctx.fillStyle = grd; ctx.fillRect(-20,-20,W+40,GROUND_Y+20);

    // sun/moon
    const a = biomes[biomeState.idx], b = biomes[biomeState.nextIdx];
    const sunOn = biomeState.transition < 0.5 ? a.sunOn : b.sunOn;
    if (sunOn){
      const sunCol = lerpHex(a.sunCol, b.sunCol, biomeState.transition);
      const sunColA = sunCol.replace('rgb(', 'rgba(').replace(')', ',0.8)');
      const sunX = W*0.78, sunY = H*0.28;
      const sunG = ctx.createRadialGradient(sunX,sunY,0,sunX,sunY,260);
      sunG.addColorStop(0, sunColA);
      sunG.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sunG; ctx.fillRect(0,0,W,GROUND_Y);
      ctx.fillStyle = sunCol;
      ctx.beginPath(); ctx.arc(sunX,sunY,52,0,Math.PI*2); ctx.fill();
    }

    // stars
    for (const s of bgStars){
      const tw = 0.6 + Math.sin(s.twinkle)*0.4;
      ctx.globalAlpha = s.p * tw;
      ctx.fillStyle = '#dff';
      ctx.fillRect(s.x|0, s.y|0, s.r, s.r);
    }
    ctx.globalAlpha = 1;

    // background layers
    drawBgLayer(bgFar,  biomes[biomeState.idx].hueFar,  biomes[biomeState.nextIdx].hueFar,  0.5, biomes[biomeState.idx].shape, biomes[biomeState.nextIdx].shape);
    drawBgLayer(bgMid,  biomes[biomeState.idx].hueMid,  biomes[biomeState.nextIdx].hueMid,  0.7, biomes[biomeState.idx].shape, biomes[biomeState.nextIdx].shape);
    drawBgLayer(bgNear, biomes[biomeState.idx].hueNear, biomes[biomeState.nextIdx].hueNear, 0.9, biomes[biomeState.idx].shape, biomes[biomeState.nextIdx].shape);

    // ground glow
    const accentRgb = biomeState.accent;
    const groundG = ctx.createLinearGradient(0,GROUND_Y-30,0,GROUND_Y+10);
    groundG.addColorStop(0,'rgba(0,0,0,0)');
    groundG.addColorStop(1, accentRgb);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = groundG; ctx.fillRect(0, GROUND_Y-30, W, 40);
    ctx.globalAlpha = 1;

    // ground fill
    ctx.fillStyle = lerpHex(biomes[biomeState.idx].groundCol, biomes[biomeState.nextIdx].groundCol, biomeState.transition);
    ctx.fillRect(0, GROUND_Y, W, H-GROUND_Y);

    // ground stripe
    ctx.strokeStyle = accentRgb;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, GROUND_Y+1); ctx.lineTo(W, GROUND_Y+1); ctx.stroke();

    // scrolling stripes
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let x = -groundOffset; x < W; x += 80){
      ctx.fillRect(x, GROUND_Y+10, 40, 4);
    }
    // perspective lines
    ctx.strokeStyle = accentRgb; ctx.globalAlpha = 0.18;
    ctx.lineWidth = 1;
    const vp = { x: W*0.5, y: GROUND_Y - 80 };
    for (let i=-6;i<=6;i++){
      ctx.beginPath();
      ctx.moveTo(vp.x + i*80, GROUND_Y);
      ctx.lineTo(vp.x + i*8, vp.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // weather (atmospheric — above buildings, behind world)
    drawWeather();

    // particles behind
    drawParticles(p => p.size <= 4);

    // coins
    for (const c of coins){
      const pulse = 1 + Math.sin(c.t)*0.15;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(pulse, 1);
      const cg = ctx.createRadialGradient(0,0,0,0,0,c.r*2.4);
      cg.addColorStop(0,'rgba(252,255,103,0.8)');
      cg.addColorStop(1,'rgba(252,255,103,0)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0,0,c.r*2.4,0,Math.PI*2); ctx.fill();
      ctx.fillStyle = '#fcff67';
      ctx.beginPath(); ctx.arc(0,0,c.r,0,Math.PI*2); ctx.fill();
      ctx.fillStyle = '#fff7a8';
      ctx.beginPath(); ctx.arc(-c.r*0.3,-c.r*0.3,c.r*0.4,0,Math.PI*2); ctx.fill();
      ctx.restore();
    }

    // powerups
    for (const p of powerups){
      const col = powerupColor(p.kind);
      const r = p.r + Math.sin(p.t*2)*3;
      ctx.save();
      ctx.translate(p.x, p.y);
      const pg = ctx.createRadialGradient(0,0,0,0,0,r*3);
      pg.addColorStop(0, col);
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(0,0,r*3,0,Math.PI*2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.rotate(p.t);
      ctx.fillStyle = col;
      ctx.beginPath();
      for (let i=0;i<6;i++){
        const a2 = i/6 * Math.PI*2;
        const rr = i%2===0 ? r : r*0.55;
        ctx.lineTo(Math.cos(a2)*rr, Math.sin(a2)*rr);
      }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px Segoe UI';
      ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.rotate(-p.t);
      ctx.fillText(powerupLabel(p.kind), 0, 1);
      ctx.restore();
    }

    // obstacles
    for (const o of obstacles) drawObstacle(o);

    // boss
    drawBoss();

    // buddy drone
    drawBuddy();

    // player
    drawPlayer();

    // particles in front
    drawParticles(p => p.size > 4);

    // floats
    for (const f of floats){
      ctx.globalAlpha = Math.min(1, f.life*1.3);
      ctx.fillStyle = f.col;
      ctx.font = f.big ? 'bold 28px Segoe UI' : 'bold 16px Segoe UI';
      ctx.textAlign='center';
      ctx.fillText(f.text, f.x, f.y);
      ctx.globalAlpha = 1;
    }

    // combo callout center
    if (state.comboCallout.t > 0){
      const t = state.comboCallout.t;
      const fadeIn = Math.min(1, (1.6 - t) * 6);
      const fadeOut = Math.min(1, t * 2);
      const a = Math.min(fadeIn, fadeOut);
      const scale = 1 + (1 - fadeIn) * 0.4;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(W/2, H*0.35);
      ctx.scale(scale, scale);
      ctx.font = 'bold 56px Segoe UI';
      ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillStyle = '#000'; ctx.fillText(state.comboCallout.text, 3, 3);
      ctx.fillStyle = state.comboCallout.col;
      ctx.shadowColor = state.comboCallout.col; ctx.shadowBlur = 30;
      ctx.fillText(state.comboCallout.text, 0, 0);
      ctx.restore();
    }

    // vignette
    const vg = ctx.createRadialGradient(W/2,H/2, Math.min(W,H)*0.3, W/2,H/2, Math.max(W,H)*0.7);
    vg.addColorStop(0,'rgba(0,0,0,0)');
    vg.addColorStop(1,'rgba(0,0,0,0.55)');
    ctx.fillStyle = vg; ctx.fillRect(0,0,W,H);

    // Nightmare spotlight — dark overlay with circular cutout around player
    if (modeCfg().darkMode && state.mode === 'play'){
      const px = player.x, py = player.y + player.h/2;
      // outer dark layer
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0,0,W,H);
      // spotlight (lighten via destination-out then redraw thin)
      const spot = ctx.createRadialGradient(px, py, 60, px, py, 240);
      spot.addColorStop(0, 'rgba(255,85,119,0.0)');
      spot.addColorStop(0.5, 'rgba(0,0,0,0.0)');
      spot.addColorStop(1, 'rgba(0,0,0,0.85)');
      ctx.fillStyle = spot;
      ctx.fillRect(0,0,W,H);
      // edge red glow
      ctx.fillStyle = 'rgba(255,85,119,0.06)';
      ctx.fillRect(0,0,W,H);
    }

    // speed lines
    if (state.speed > 700 || state.dashTime > 0){
      const a = state.dashTime > 0 ? 0.3 : Math.min(0.18, (state.speed-700)/2000);
      ctx.strokeStyle = `rgba(255,255,255,${a})`;
      ctx.lineWidth = 1;
      for (let i=0;i<18;i++){
        const y = (state.t*1400 + i*73) % H;
        ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(180 + Math.sin(i)*40, y); ctx.stroke();
      }
    }

    // pause overlay
    if (state.mode === 'paused'){
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0,0,W,H);
      ctx.fillStyle = '#7df9ff';
      ctx.font = 'bold 64px Segoe UI'; ctx.textAlign='center';
      ctx.fillText('PAUSED', W/2, H/2);
    }

    if (state.flashTime > 0){
      ctx.fillStyle = `rgba(255,255,255,${state.flashTime})`;
      ctx.fillRect(0,0,W,H);
    }

    // lightning flash
    if (state.lightningT > 0){
      ctx.fillStyle = `rgba(220,235,255,${state.lightningT})`;
      ctx.fillRect(0,0,W,H);
    }

    // STYLISH cinematic chromatic vignette
    if (state.stylishT > 0){
      const a = state.stylishT;
      const cg = ctx.createRadialGradient(W/2,H/2, Math.min(W,H)*0.2, W/2,H/2, Math.max(W,H)*0.7);
      cg.addColorStop(0, `rgba(255,125,249,0)`);
      cg.addColorStop(1, `rgba(255,125,249,${a*0.6})`);
      ctx.fillStyle = cg; ctx.fillRect(0,0,W,H);
      const cg2 = ctx.createRadialGradient(W/2,H/2, Math.min(W,H)*0.3, W/2,H/2, Math.max(W,H)*0.85);
      cg2.addColorStop(0, `rgba(125,249,255,0)`);
      cg2.addColorStop(1, `rgba(125,249,255,${a*0.4})`);
      ctx.fillStyle = cg2; ctx.fillRect(0,0,W,H);
      ctx.fillStyle = `rgba(255,255,255,${a*0.15})`;
      ctx.fillRect(0,0,W,H);
    }

    // mega event tint
    if (state.megaType === 'rocket'){
      ctx.fillStyle = `rgba(255,85,119,${0.10 + Math.sin(state.t*12)*0.04})`;
      ctx.fillRect(0,0,W,H);
    } else if (state.megaType === 'storm'){
      ctx.fillStyle = `rgba(252,255,103,0.06)`;
      ctx.fillRect(0,0,W,H);
    } else if (state.megaType === 'giant'){
      ctx.fillStyle = `rgba(255,158,58,0.08)`;
      ctx.fillRect(0,0,W,H);
    }
    // mega event timer bar at top
    if (state.megaType){
      const remain = Math.max(0, state.megaDur - state.megaT);
      const barW = Math.min(420, W*0.55);
      const bx = (W - barW)/2, by = 14;
      const col = state.megaType==='rocket'?'#ff5577':state.megaType==='storm'?'#fcff67':'#ff9e3a';
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(bx-2, by-2, barW+4, 12);
      ctx.fillStyle = col; ctx.fillRect(bx, by, barW * (remain/state.megaDur), 8);
      ctx.shadowColor = col; ctx.shadowBlur = 14;
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Segoe UI'; ctx.textAlign='center';
      const labels = {rocket:'ROCKET MODE', storm:'COIN STORM', giant:'GIANT MODE'};
      ctx.fillText(labels[state.megaType], W/2, by - 6);
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  function drawBgLayer(arr, hueFromArr, hueToArr, alpha, shapeFrom, shapeTo){
    const tt = biomeState.transition;
    const hue = hueFromArr[0] + (hueToArr[0]-hueFromArr[0])*tt;
    const range = hueFromArr[1] + (hueToArr[1]-hueFromArr[1])*tt;
    const shape = tt < 0.5 ? shapeFrom : shapeTo;
    ctx.globalAlpha = alpha;
    for (const b of arr){
      const h = (hue + b.seed*range)|0;
      if (shape === 'box'){
        ctx.fillStyle = `hsl(${h} 60% 18%)`;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        const tg = ctx.createLinearGradient(0,b.y,0,b.y+10);
        tg.addColorStop(0, `hsl(${h} 90% 60%)`);
        tg.addColorStop(1, `hsl(${h} 60% 18%)`);
        ctx.fillStyle = tg; ctx.fillRect(b.x, b.y, b.w, 4);
        ctx.fillStyle = `hsla(${h+40} 100% 70% / 0.55)`;
        for (let y=b.y+10; y<b.y+b.h-4; y+=10){
          for (let x=b.x+4; x<b.x+b.w-4; x+=10){
            if (((x*7 + y*13) % 11) < 5) ctx.fillRect(x,y,3,3);
          }
        }
      } else if (shape === 'tree'){
        // glowing trunk
        ctx.fillStyle = `hsl(${h} 50% 14%)`;
        ctx.fillRect(b.x + b.w*0.4, b.y + b.h*0.5, b.w*0.2, b.h*0.5);
        // foliage
        ctx.fillStyle = `hsl(${h} 70% 30%)`;
        ctx.beginPath();
        ctx.ellipse(b.x + b.w*0.5, b.y + b.h*0.4, b.w*0.6, b.h*0.6, 0, 0, Math.PI*2);
        ctx.fill();
        // glow blobs
        ctx.fillStyle = `hsla(${h+20} 90% 70% / 0.7)`;
        for (let i=0;i<5;i++){
          const ax = b.x + b.w*(0.2 + 0.6*((i*0.37)%1));
          const ay = b.y + b.h*(0.2 + 0.5*((i*0.59)%1));
          ctx.fillRect(ax, ay, 3, 3);
        }
      } else if (shape === 'palm'){
        ctx.fillStyle = `hsl(${h} 70% 14%)`;
        ctx.fillRect(b.x + b.w*0.45, b.y + b.h*0.3, b.w*0.1, b.h*0.7);
        ctx.fillStyle = `hsl(${h+20} 80% 30%)`;
        // fronds
        for (let i=0;i<5;i++){
          const ang = -Math.PI/2 + (i-2)*0.4;
          const fx = b.x + b.w*0.5 + Math.cos(ang)*b.w*0.5;
          const fy = b.y + b.h*0.3 + Math.sin(ang)*b.h*0.4;
          ctx.beginPath();
          ctx.ellipse(fx, fy, b.w*0.3, 6, ang, 0, Math.PI*2);
          ctx.fill();
        }
      } else if (shape === 'rock'){
        ctx.fillStyle = `hsl(${h} 30% 22%)`;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y+b.h);
        ctx.lineTo(b.x + b.w*0.2, b.y + b.h*0.4);
        ctx.lineTo(b.x + b.w*0.5, b.y);
        ctx.lineTo(b.x + b.w*0.8, b.y + b.h*0.3);
        ctx.lineTo(b.x + b.w, b.y + b.h);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = `hsla(${h+30} 80% 60% / 0.4)`;
        ctx.beginPath();
        ctx.moveTo(b.x + b.w*0.5, b.y);
        ctx.lineTo(b.x + b.w*0.3, b.y + b.h*0.5);
        ctx.lineTo(b.x + b.w*0.55, b.y + b.h*0.4);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawObstacle(o){
    ctx.save();
    const accent = biomeState.accent;
    if (o.kind==='spike' || o.kind==='spike2' || o.kind==='spike3'){
      const n = o.kind==='spike' ? 2 : o.kind==='spike2' ? 3 : 5;
      ctx.fillStyle = '#0a0e1f'; ctx.fillRect(o.x, o.y+o.h-6, o.w, 6);
      for (let i=0;i<n;i++){
        const sx2 = o.x + (i+0.5)*(o.w/n);
        ctx.fillStyle = o.col;
        ctx.beginPath();
        ctx.moveTo(sx2 - o.w/(n*2), o.y+o.h);
        ctx.lineTo(sx2, o.y);
        ctx.lineTo(sx2 + o.w/(n*2), o.y+o.h);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.beginPath();
        ctx.moveTo(sx2 - o.w/(n*4), o.y+o.h*0.6);
        ctx.lineTo(sx2, o.y + o.h*0.15);
        ctx.lineTo(sx2 + 2, o.y + o.h*0.6);
        ctx.closePath(); ctx.fill();
      }
      const gl = ctx.createRadialGradient(o.x+o.w/2, o.y+o.h, 0, o.x+o.w/2, o.y+o.h, 60);
      gl.addColorStop(0,'rgba(255,85,119,0.5)'); gl.addColorStop(1,'rgba(255,85,119,0)');
      ctx.fillStyle = gl; ctx.fillRect(o.x-30, o.y+o.h-10, o.w+60, 30);
    } else if (o.kind==='wall' || o.kind==='tall'){
      const grd = ctx.createLinearGradient(o.x,o.y,o.x,o.y+o.h);
      grd.addColorStop(0, '#ffd07a'); grd.addColorStop(0.4, o.col); grd.addColorStop(1, '#a83b1c');
      ctx.fillStyle = grd; ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 2; ctx.strokeRect(o.x+0.5, o.y+0.5, o.w-1, o.h-1);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      for (let y=o.y+8; y<o.y+o.h-8; y+=14){
        ctx.fillRect(o.x+4, y, o.w-8, 4);
      }
      ctx.fillStyle = '#fff';
      ctx.fillRect(o.x + o.w/2 - 1, o.y - 8, 2, 8);
      // pulse top
      const pulse = 0.4 + Math.sin(state.t*4 + o.x*0.02)*0.4;
      ctx.fillStyle = `rgba(255,200,100,${pulse})`;
      ctx.fillRect(o.x + o.w/2 - 3, o.y - 12, 6, 4);
    } else if (o.kind==='drone' || o.kind==='drone2'){
      const cx = o.x + o.w/2, cy = o.y + o.h/2 + Math.sin(state.t*6 + o.x*0.01)*3;
      const dg = ctx.createRadialGradient(cx,cy,0,cx,cy,80);
      dg.addColorStop(0,'rgba(255,224,102,0.4)'); dg.addColorStop(1,'rgba(255,224,102,0)');
      ctx.fillStyle = dg; ctx.fillRect(o.x-30,o.y-30,o.w+60,o.h+60);
      ctx.fillStyle = o.col;
      ctx.beginPath();
      ctx.ellipse(cx, cy, o.w/2, o.h/2, 0, 0, Math.PI*2);
      ctx.fill();
      ctx.fillStyle = '#3b1d00';
      ctx.beginPath(); ctx.arc(cx + o.w*0.18, cy - 3, 5, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#ff5577';
      ctx.beginPath(); ctx.arc(cx + o.w*0.2, cy - 3, 2, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = '#3b1d00'; ctx.lineWidth = 2;
      const wf = Math.sin(state.t*30) * 6;
      ctx.beginPath(); ctx.moveTo(cx - o.w*0.3, cy - 4); ctx.lineTo(cx - o.w*0.5, cy - 12 - wf); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + o.w*0.1, cy - 4); ctx.lineTo(cx + o.w*0.05, cy - 12 - wf); ctx.stroke();
    } else if (o.kind==='rail'){
      // glow underline
      const rg = ctx.createLinearGradient(o.x, o.y, o.x, o.y + o.h + 14);
      rg.addColorStop(0, 'rgba(252,255,103,0.0)');
      rg.addColorStop(1, 'rgba(252,255,103,0.55)');
      ctx.fillStyle = rg; ctx.fillRect(o.x, o.y, o.w, o.h + 14);
      // rail bar
      const rbar = ctx.createLinearGradient(o.x, o.y, o.x, o.y + o.h);
      rbar.addColorStop(0, '#fff8c4');
      rbar.addColorStop(0.5, '#fcff67');
      rbar.addColorStop(1, '#c0a830');
      ctx.fillStyle = rbar; ctx.fillRect(o.x, o.y, o.w, o.h);
      // end caps
      ctx.fillStyle = '#1a1a0a';
      ctx.fillRect(o.x - 4, o.y - 4, 6, o.h + 8);
      ctx.fillRect(o.x + o.w - 2, o.y - 4, 6, o.h + 8);
      // shimmer
      const shim = (state.t * 240 + o.x*0.3) % (o.w + 80) - 40;
      const sg = ctx.createLinearGradient(o.x + shim - 30, o.y, o.x + shim + 30, o.y);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.5, 'rgba(255,255,255,0.7)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg; ctx.fillRect(o.x, o.y, o.w, o.h);
      // hovering supports
      ctx.fillStyle = 'rgba(252,255,103,0.5)';
      for (let sxp = o.x + 30; sxp < o.x + o.w - 30; sxp += 60){
        ctx.fillRect(sxp - 1, o.y + o.h, 2, 18);
      }
    } else if (o.kind==='bird'){
      const cx = o.x + o.w/2, cy = o.y + o.h/2;
      ctx.fillStyle = o.col;
      ctx.beginPath();
      ctx.ellipse(cx, cy, o.w/2, o.h/2, 0, 0, Math.PI*2);
      ctx.fill();
      // wings flap
      const flap = Math.sin(state.t*16);
      ctx.strokeStyle = '#ff5599'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - o.w*0.4, cy);
      ctx.quadraticCurveTo(cx - o.w*0.7, cy - 12 - flap*8, cx - o.w*0.9, cy);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + o.w*0.4, cy);
      ctx.quadraticCurveTo(cx + o.w*0.7, cy - 12 - flap*8, cx + o.w*0.9, cy);
      ctx.stroke();
      // beak/eye
      ctx.fillStyle = '#ffe066';
      ctx.beginPath(); ctx.moveTo(cx - o.w*0.45, cy); ctx.lineTo(cx - o.w*0.6, cy - 3); ctx.lineTo(cx - o.w*0.6, cy + 3); ctx.fill();
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(cx - o.w*0.3, cy - 3, 2, 0, Math.PI*2); ctx.fill();
    }
    ctx.restore();
  }

  function drawBuddy(){
    if (state.mode!=='play' && state.mode!=='paused') return;
    const x = buddy.x, y = buddy.y;
    // glow
    const g = ctx.createRadialGradient(x,y,0,x,y,40);
    g.addColorStop(0, 'rgba(255,79,247,0.5)');
    g.addColorStop(1, 'rgba(255,79,247,0)');
    ctx.fillStyle = g; ctx.fillRect(x-40,y-40,80,80);
    // body
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(buddy.bob)*0.15);
    ctx.fillStyle = '#3a1d4a';
    ctx.beginPath(); ctx.ellipse(0,0,14,10,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = '#ff4ff7';
    ctx.beginPath(); ctx.arc(3, -1, 4, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(4, -2, 1.5, 0, Math.PI*2); ctx.fill();
    // antenna
    ctx.strokeStyle = '#ff4ff7'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0,-9); ctx.lineTo(0,-15); ctx.stroke();
    ctx.fillStyle = '#fcff67';
    ctx.beginPath(); ctx.arc(0,-16,2,0,Math.PI*2); ctx.fill();
    // little hover trail
    ctx.fillStyle = 'rgba(255,79,247,0.4)';
    ctx.beginPath(); ctx.arc(-6, 8 + Math.sin(buddy.bob*2)*2, 3, 0, Math.PI*2); ctx.fill();
    ctx.restore();
  }

  function drawPlayer(){
    if (state.mode==='dead' && player.deathT > 0.3) return;
    const x = player.x, y = player.y;
    const w = player.w, h = player.h;

    // shadow
    const shadowR = Math.max(8, 24 - (GROUND_Y - (y+h)) * 0.05);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.ellipse(x, GROUND_Y+2, shadowR, 5, 0, 0, Math.PI*2);
    ctx.fill();

    // shield ring
    if (player.shield > 0){
      const rr = 38 + Math.sin(state.t*6)*3;
      ctx.strokeStyle = '#7df9ff'; ctx.lineWidth = 3;
      ctx.globalAlpha = 0.7;
      ctx.beginPath(); ctx.arc(x, y+h/2, rr, 0, Math.PI*2); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // dash glow
    if (state.dashTime > 0){
      const dg = ctx.createRadialGradient(x,y+h/2,0,x,y+h/2,90);
      dg.addColorStop(0, 'rgba(255,85,119,0.7)');
      dg.addColorStop(1, 'rgba(255,85,119,0)');
      ctx.fillStyle = dg; ctx.fillRect(x-90, y+h/2-90, 180, 180);
    }

    // base glow
    const g = ctx.createRadialGradient(x, y+h/2, 0, x, y+h/2, 70);
    g.addColorStop(0, 'rgba(125,249,255,0.45)');
    g.addColorStop(1, 'rgba(125,249,255,0)');
    ctx.fillStyle = g; ctx.fillRect(x-70, y+h/2-70, 140, 140);

    // find closest obstacle ahead for eye tracking
    let lookX = 0, lookY = 0, alarmed = false;
    let nearestDx = Infinity;
    for (const o of obstacles){
      if (o.kind === 'rail') continue;
      if (o.x > x - 30 && o.x - x < 500){
        const d = o.x - x;
        if (d < nearestDx){
          nearestDx = d;
          const cx = o.x + o.w/2, cy = o.y + o.h/2;
          const ddx = cx - x, ddy = cy - (y + h/2);
          const dn = Math.hypot(ddx, ddy);
          lookX = ddx/dn * 2.4;
          lookY = ddy/dn * 2.4;
          if (d < 120) alarmed = true;
        }
      }
    }

    ctx.save();
    ctx.translate(x, y+h/2);
    const lean = Math.max(-0.18, Math.min(0.25, player.vy*0.0004));
    if (player.trickArmed){
      ctx.rotate(player.spin);
    } else {
      ctx.rotate(lean);
    }
    const flick = player.invuln > 0 && Math.floor(state.t*30)%2===0;
    if (!flick){
      const skin = Game.skins.current();
      const isMega = state.megaType==='rocket' || state.megaType==='giant';
      const bodyOuter = state.megaType==='rocket' ? '#ff5577' : state.megaType==='giant' ? '#ff9e3a' : (state.dashTime>0 ? '#ff5577' : skin.glow);
      ctx.shadowColor = bodyOuter;
      ctx.shadowBlur = isMega ? 30 : 22;
      const grd = ctx.createLinearGradient(0,-h/2,0,h/2);
      if (state.megaType==='rocket' || state.dashTime > 0){
        grd.addColorStop(0,'#ffd0e0'); grd.addColorStop(0.6,'#ff5577'); grd.addColorStop(1,'#9a1a3a');
      } else if (state.megaType==='giant'){
        grd.addColorStop(0,'#fff0c4'); grd.addColorStop(0.6,'#ff9e3a'); grd.addColorStop(1,'#a85a1a');
      } else {
        // skin-aware gradient: light → body → dark
        grd.addColorStop(0, skin.glow); grd.addColorStop(0.6, skin.body); grd.addColorStop(1, skin.visor);
      }
      ctx.fillStyle = grd;
      roundRect(-w/2, -h/2, w, h, Math.max(8, w*0.16)); ctx.fill();
      ctx.shadowBlur = 0;
      // helmet visor area (darker band)
      const visorY = -h/2 + h*0.18;
      const visorH = h*0.28;
      ctx.fillStyle = skin.visor;
      roundRect(-w/2 + w*0.12, visorY, w*0.76, visorH, Math.min(8, visorH*0.4)); ctx.fill();
      // eyes — two glowing circles that look at nearest obstacle
      const eyeR = Math.max(3, w*0.08);
      const pupilR = Math.max(1.5, eyeR*0.5);
      const eyeY = visorY + visorH*0.5;
      const eyeXL = -w*0.18, eyeXR = w*0.18;
      const eyeCol = state.megaType==='giant' ? '#ff9e3a' : state.megaType==='rocket' ? '#fcff67' : (player.double>0?'#fcff67':skin.eye);
      ctx.fillStyle = eyeCol;
      ctx.shadowColor = eyeCol; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(eyeXL, eyeY, eyeR, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(eyeXR, eyeY, eyeR, 0, Math.PI*2); ctx.fill();
      ctx.shadowBlur = 0;
      // pupils with look offset; alarmed = bigger eyes
      const lk = alarmed ? 1.4 : 1;
      ctx.fillStyle = '#0b1430';
      ctx.beginPath(); ctx.arc(eyeXL + lookX*lk, eyeY + lookY*lk, pupilR, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(eyeXR + lookX*lk, eyeY + lookY*lk, pupilR, 0, Math.PI*2); ctx.fill();
      // tiny mouth (smile during high combo, frown when alarmed, default flat)
      ctx.strokeStyle = '#0b1430'; ctx.lineWidth = Math.max(1.4, w*0.04);
      const mouthY = h*0.22, mouthW = w*0.26;
      ctx.beginPath();
      if (alarmed) {
        ctx.arc(0, mouthY+5, 4, 0, Math.PI, true); // little O of surprise
      } else if (state.combo >= 10) {
        ctx.arc(0, mouthY-2, mouthW*0.5, 0, Math.PI, false); // smile
      } else {
        ctx.moveTo(-mouthW*0.4, mouthY); ctx.lineTo(mouthW*0.4, mouthY);
      }
      ctx.stroke();
      // chest light
      ctx.fillStyle = state.megaType==='rocket' ? '#fcff67' : (player.double>0 ? '#fcff67' : skin.accent);
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(0, h*0.05, Math.max(3, w*0.08), 0, Math.PI*2); ctx.fill();
      ctx.shadowBlur = 0;
      // legs
      ctx.fillStyle = skin.visor;
      ctx.fillRect(-w/2 + w*0.15, h/2-h*0.14, w*0.16, h*0.14);
      ctx.fillRect(w/2 - w*0.31, h/2-h*0.14, w*0.16, h*0.14);
      // rocket flames during rocket mode
      if (state.megaType === 'rocket'){
        ctx.fillStyle = '#fcff67';
        ctx.beginPath();
        ctx.moveTo(-w/2 - 4, h*0.05);
        ctx.lineTo(-w/2 - 26 - Math.random()*10, h*0.0);
        ctx.lineTo(-w/2 - 4, h*0.18);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.moveTo(-w/2 - 4, h*0.07);
        ctx.lineTo(-w/2 - 14 - Math.random()*6, h*0.07);
        ctx.lineTo(-w/2 - 4, h*0.14);
        ctx.fill();
      }
    }
    ctx.restore();

    // magnet aura
    if (player.magnet > 0){
      ctx.strokeStyle = 'rgba(255,79,247,0.4)';
      ctx.lineWidth = 2;
      const r = 90 + Math.sin(state.t*3)*8;
      ctx.beginPath(); ctx.arc(x, y+h/2, r, 0, Math.PI*2); ctx.stroke();
    }
  }

  function drawParticles(filter){
    for (const p of particles){
      if (filter && !filter(p)) continue;
      const a = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.globalAlpha = a;
      if (p.glow){ ctx.shadowColor = p.col; ctx.shadowBlur = 12; }
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + a*0.5), 0, Math.PI*2);
      ctx.fill();
      if (p.glow) ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
  }
  function roundRect(x,y,w,h,r){
    ctx.beginPath();
    ctx.moveTo(x+r,y);
    ctx.arcTo(x+w,y,x+w,y+h,r);
    ctx.arcTo(x+w,y+h,x,y+h,r);
    ctx.arcTo(x,y+h,x,y,r);
    ctx.arcTo(x,y,x+w,y,r);
    ctx.closePath();
  }

  // ---------- HUD ----------
  const elDist = document.getElementById('dist');
  const elCoin = document.getElementById('coin');
  const elMult = document.getElementById('mult');
  const elScore = document.getElementById('score');
  const elBest = document.getElementById('best');
  const elCombo = document.getElementById('combo');
  const elCx = document.getElementById('cx');
  const elCf = document.getElementById('cf');
  const elPU = document.getElementById('powerups');
  document.getElementById('best').textContent = Math.floor(state.best);
  function updateHUD(){
    elDist.textContent = Math.floor(state.distance/10) + 'm';
    elCoin.textContent = state.coins;
    elMult.textContent = state.multiplier.toFixed(1);
    elScore.textContent = Math.floor(state.score);

    // Time-limit modes — show ticking countdown
    const _hudCfg = Game.modes.byId(currentModeId).cfg;
    const tlBox = document.getElementById('timeLeftBox');
    const tlEl  = document.getElementById('timeLeft');
    if (tlBox && tlEl){
      if (_hudCfg.timeLimit > 0 && state.mode === 'play'){
        const left = Math.max(0, _hudCfg.timeLimit - state.t);
        tlEl.textContent = left.toFixed(1) + 's';
        tlEl.style.color = left < 10 ? '#ff5577' : '#fcff67';
        tlBox.classList.remove('hidden');
      } else tlBox.classList.add('hidden');
    }
    if (state.combo >= 2){
      elCombo.classList.add('on');
      elCx.textContent = state.combo;
      elCf.style.width = (state.comboTimer/3.2*100) + '%';
    } else elCombo.classList.remove('on');

    // active powerups
    const buf = [];
    if (player.shield > 0) buf.push(['S','#7df9ff', 1]);
    if (player.magnet > 0) buf.push(['M','#ff4ff7', player.magnet/8]);
    if (player.double > 0) buf.push(['2x','#fcff67', player.double/10]);
    if (player.slowmoT > 0) buf.push(['⏱','#a0ff7d', player.slowmoT/4]);
    if (state.dashTime > 0) buf.push(['»','#ff5577', state.dashTime/2]);
    if (player.revives > 0) buf.push(['♥'+(player.revives>1?'×'+player.revives:''),'#ff6688', 1]);
    elPU.innerHTML = buf.map(([t,c,r]) =>
      `<div class="pu" style="border-color:${c};color:${c};box-shadow:0 0 12px ${c}55">${t}<div class="t" style="background:${c};width:${r*100}%"></div></div>`).join('');

    // hover meter
    const hv = document.getElementById('hovermeter');
    const hvf = document.getElementById('hoverfill');
    if (state.mode==='play' && (player.hovering || player.hoverMeter < 0.99)){
      hv.classList.add('on');
      hvf.style.width = (player.hoverMeter*100) + '%';
    } else hv.classList.remove('on');

    // charge meter
    const ch = document.getElementById('chargemeter');
    const chf = document.getElementById('chargefill');
    if (state.mode==='play' && player.chargeT > 0.05){
      ch.classList.add('on');
      const p = Math.min(1, player.chargeT / 0.6);
      chf.style.width = (p*100) + '%';
      chf.style.background = player.chargeReady ? 'linear-gradient(90deg,#ff7df9,#fcff67)' : 'linear-gradient(90deg,#fcff67,#ff7df9)';
    } else ch.classList.remove('on');
  }

  // ---------- main loop ----------
  let lastT = performance.now();
  function frame(now){
    const dt = Math.min(0.05, (now - lastT)/1000);
    lastT = now;
    // Pause work entirely while the dashboard is showing — saves CPU/GPU
    const dashEl = document.getElementById('dashboard');
    const dashboardVisible = dashEl && !dashEl.classList.contains('hidden');
    if (!dashboardVisible){
      if (state.mode==='play' || state.mode==='dead' || state.mode==='title') update(dt);
      render();
      updateHUD();
    }
    requestAnimationFrame(frame);
  }
  player.y = GROUND_Y - player.h;
  buddy.y = player.y - 20;
  setBiomeColors(0,0,1);
  requestAnimationFrame((t)=>{ lastT=t; frame(t); });

  window.addEventListener('resize', () => {
    player.y = GROUND_Y - player.h;
    initBG();
  });

  // ---------- Public API for dashboard ----------
  Game.game = {
    startMode(modeId){
      currentModeId = modeId || 'classic';
      skinMods = Game.skins.buildPerkMods();
      audioInit();
      // mark mode as played (for Mode Master achievement)
      if (Game.storage && Game.storage.markSetStat){
        Game.storage.markSetStat('modesPlayed', currentModeId);
      }
      reset();
      // initial hover meter scaled to skin cap
      player.hoverMeter = skinMods.hover;
      state.mode = 'play';
      // show mode banner
      const m = Game.modes.byId(currentModeId);
      showBanner(m.name, '#fcff67', 1.6);
      // hide dashboard, show game canvas
      Game.dashboard.hide();
      // hide title/dead overlays from old code path
      const t = document.getElementById('title'); if (t) t.classList.add('hidden');
      const d = document.getElementById('dead');  if (d) d.classList.add('hidden');
    },
    returnToDashboard(){
      const wasPlaying = state.mode === 'play' || state.mode === 'paused';
      // bank coins from this run, save best
      if (state.coins > 0) Game.storage.addCoins(state.coins);
      const _modeCfg = Game.modes.byId(currentModeId).cfg;
      if (currentModeId === 'coinRush'){
        Game.storage.setBest(currentModeId, state.coins);
      } else if (!_modeCfg.bestIsTime){
        Game.storage.setBest(currentModeId, Math.floor(state.score));
      }
      // count this as a run (so zen-mode and live-leave runs still progress stats)
      if (wasPlaying){
        const distM = state.distance / 10;
        Game.storage.bumpStat('totalRuns', 1);
        Game.storage.bumpStat('totalDist', Math.floor(distM));
        Game.storage.bumpStat('totalCoins', state.coins);
        Game.storage.maxStat('maxRunDist', Math.floor(distM));
        Game.storage.maxStat('maxRunCoins', state.coins);
        if (Game.achievements){
          const newly = Game.achievements.checkAll();
          for (const ach of newly){
            if (Game.dashboard && Game.dashboard.toastAchievement) Game.dashboard.toastAchievement(ach);
          }
        }
      }
      state.mode = 'title';
      Game.dashboard.show();
      const dd = document.getElementById('dead'); if (dd) dd.classList.add('hidden');
    },
    getCurrentModeId(){ return currentModeId; },
    setMuted(m){
      muted = !!m;
      if (masterGain) masterGain.gain.value = muted ? 0 : 0.4;
    },
  };
})();

// Dashboard — Minecraft-launcher style hub. Loads on page open; click a tile to play.
window.Game = window.Game || {};
Game.dashboard = (() => {

  function show(){
    const root = document.getElementById('dashboard');
    if (!root) return;
    root.classList.remove('hidden');
    document.getElementById('gameview').classList.add('hidden');
    render();
    maybeShowDailyReward();
  }
  function hide(){
    document.getElementById('dashboard').classList.add('hidden');
    document.getElementById('gameview').classList.remove('hidden');
  }

  function render(){
    renderHeader();
    renderQuests();
    renderTiles();
  }
  function renderQuests(){
    const panel = document.getElementById('questsPanel');
    if (!panel || !Game.quests) return;
    const quests = Game.quests.get();
    panel.innerHTML = `<div class="questsHeader">DAILY QUESTS</div>` + quests.map(q => {
      const prog = Game.quests.progressOf(q);
      const pct = Math.min(100, (prog/q.target) * 100);
      const done = prog >= q.target;
      const action = q.claimed ? 'CLAIMED' : (done ? 'CLAIM +'+q.reward : prog+' / '+q.target);
      const cls = q.claimed ? 'claimed' : (done ? 'ready' : '');
      return `
        <div class="quest ${cls}" data-id="${q.id}">
          <div class="qDesc">${q.desc}</div>
          <div class="qBar"><div class="qFill" style="width:${pct}%"></div></div>
          <button class="qAction" ${q.claimed?'disabled':''}>${action}</button>
        </div>
      `;
    }).join('');
    panel.querySelectorAll('.quest').forEach(el => {
      const id = el.dataset.id;
      const q = quests.find(x => x.id === id);
      el.querySelector('.qAction').addEventListener('click', e => {
        e.stopPropagation();
        if (Game.quests.claim(q)){
          confettiBurst({count:30});
          renderHeader();
          renderQuests();
        }
      });
    });
  }
  function renderHeader(){
    document.getElementById('walletCoins').textContent = Game.storage.getCoins().toLocaleString();
    const skin = Game.skins.current();
    const sb = document.getElementById('skinButton');
    sb.style.background = `linear-gradient(135deg, ${skin.body}, ${skin.glow})`;
    sb.querySelector('.skinName').textContent = skin.name;

    const dailyState = Game.storage.getDailyState();
    const db = document.getElementById('dailyButton');
    if (dailyState.claimable){
      db.classList.add('on');
      db.querySelector('.label').textContent = 'CLAIM DAILY';
    } else {
      db.classList.remove('on');
      db.querySelector('.label').textContent = 'DAILY · STREAK ' + dailyState.streak;
    }

    // Stats button — show achievement progress count
    const sb2 = document.getElementById('statsButton');
    if (sb2 && Game.achievements){
      const earned = Game.storage.getAchievements().length;
      const total  = Game.achievements.list.length;
      sb2.querySelector('.label').textContent = `STATS · ${earned}/${total}`;
    }
  }
  function renderTiles(){
    const grid = document.getElementById('tileGrid');
    grid.innerHTML = '';
    Game.modes.list.forEach(mode => {
      const tile = document.createElement('div');
      tile.className = 'tile';
      tile.style.background = `linear-gradient(135deg, ${mode.gradient[0]}33, ${mode.gradient[1]}33)`;
      tile.style.borderColor = mode.gradient[0];
      const best = Game.storage.getBest(mode.id);
      tile.innerHTML = `
        <div class="art art-${mode.art}" style="--g1:${mode.gradient[0]};--g2:${mode.gradient[1]}"></div>
        <div class="tileBody">
          <div class="tileName" style="color:${mode.gradient[0]}">${mode.name}</div>
          <div class="tileTag">${mode.tag}</div>
          <div class="tileFoot">
            <span class="bestLabel">${mode.bestLabel}</span>
            <span class="bestVal" style="color:${mode.gradient[1]}">${best ? mode.bestFmt(best) : '—'}</span>
          </div>
          <div class="playBtn" style="background:${mode.gradient[0]};color:#000">▶ PLAY</div>
        </div>
      `;
      // 3D tilt on mouse move (rAF-throttled, one update per frame)
      let tiltPending = false, tiltX = 0, tiltY = 0;
      tile.addEventListener('mousemove', e => {
        const r = tile.getBoundingClientRect();
        tiltX = (e.clientX - r.left) / r.width  - 0.5;
        tiltY = (e.clientY - r.top)  / r.height - 0.5;
        if (!tiltPending){
          tiltPending = true;
          requestAnimationFrame(() => {
            tiltPending = false;
            tile.style.transform = `translateY(-4px) rotateY(${tiltX*6}deg) rotateX(${-tiltY*6}deg)`;
          });
        }
      });
      tile.addEventListener('mouseleave', () => { tile.style.transform = ''; });
      tile.addEventListener('click', e => {
        // ripple
        const r = tile.getBoundingClientRect();
        const ripple = document.createElement('div');
        ripple.className = 'ripple';
        ripple.style.left = (e.clientX - r.left) + 'px';
        ripple.style.top  = (e.clientY - r.top)  + 'px';
        ripple.style.width = '40px'; ripple.style.height = '40px';
        ripple.style.background = `radial-gradient(circle, ${mode.gradient[0]} 0%, transparent 70%)`;
        tile.appendChild(ripple);
        setTimeout(() => ripple.remove(), 850);
        // tiny delay to let ripple breathe
        setTimeout(() => Game.game.startMode(mode.id), 120);
      });
      grid.appendChild(tile);
    });
  }

  // ---------- Confetti ----------
  function confettiBurst(opts = {}){
    let layer = document.getElementById('confetti');
    if (!layer){
      layer = document.createElement('div');
      layer.id = 'confetti';
      document.body.appendChild(layer);
    }
    const colors = opts.colors || ['#ff4ff7','#7df9ff','#fcff67','#a0ff7d','#ff7df9','#ff5577','#c0a8ff','#fff'];
    const n = opts.count || 80;
    for (let i=0;i<n;i++){
      const p = document.createElement('div');
      p.className = 'confetti-piece';
      p.style.left = (Math.random()*100) + 'vw';
      p.style.background = colors[Math.floor(Math.random()*colors.length)];
      p.style.animationDelay = (Math.random()*0.4) + 's';
      p.style.animationDuration = (1.8 + Math.random()*1.4) + 's';
      p.style.transform = `rotate(${Math.random()*360}deg)`;
      layer.appendChild(p);
      setTimeout(() => p.remove(), 3500);
    }
  }

  // ---------- Skin modal ----------
  let skinFilter = 'all';  // 'all' | 'owned' | 'locked'
  function openSkinModal(){
    const m = document.getElementById('skinModal');
    m.classList.remove('hidden');
    renderSkinModal();
  }
  function closeSkinModal(){
    document.getElementById('skinModal').classList.add('hidden');
    renderHeader(); // reflect change
  }
  function renderSkinModal(){
    const list = document.getElementById('skinList');
    list.innerHTML = '';

    // Filter bar
    const owned = Game.storage.getUnlockedSkins().length;
    const total = Game.skins.list.length;
    const filterBar = document.createElement('div');
    filterBar.className = 'skinFilter';
    filterBar.innerHTML = `
      <div class="filterCount">${owned} / ${total} OWNED</div>
      <div class="filterTabs">
        <button data-f="all" class="${skinFilter==='all'?'active':''}">ALL</button>
        <button data-f="owned" class="${skinFilter==='owned'?'active':''}">OWNED</button>
        <button data-f="locked" class="${skinFilter==='locked'?'active':''}">LOCKED</button>
      </div>
    `;
    list.appendChild(filterBar);
    filterBar.querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => { skinFilter = b.dataset.f; renderSkinModal(); });
    });

    const equipped = Game.storage.getEquippedSkin();
    Game.skins.list.forEach(skin => {
      const unlocked = Game.storage.isSkinUnlocked(skin.id) || skin.cost === 0;
      // Apply filter
      if (skinFilter === 'owned' && !unlocked) return;
      if (skinFilter === 'locked' && unlocked) return;
      const isEquipped = skin.id === equipped;
      const card = document.createElement('div');
      card.className = 'skinCard' + (isEquipped ? ' equipped' : '') + (!unlocked ? ' locked' : '');
      card.style.borderColor = skin.glow;
      const perk = skin.perk ? skin.perk.label : 'NO PERK';
      const action = isEquipped
        ? 'EQUIPPED'
        : unlocked
          ? 'EQUIP'
          : (skin.achievementOnly ? 'LOCKED · ACHIEVEMENT' : `UNLOCK · ${skin.cost}💰`);
      const rainbowClass = skin.rainbow ? ' rainbow' : '';
      card.innerHTML = `
        <div class="skinPreview" style="background:radial-gradient(circle at 50% 50%, ${skin.glow}55, transparent 70%);">
          <div class="skinAvatar${rainbowClass}" style="background:linear-gradient(180deg,${skin.body},${skin.visor});box-shadow:0 0 20px ${skin.glow}">
            <div class="eye" style="background:${skin.eye};box-shadow:0 0 10px ${skin.eye}"></div>
            <div class="eye right" style="background:${skin.eye};box-shadow:0 0 10px ${skin.eye}"></div>
          </div>
        </div>
        <div class="skinName" style="color:${skin.glow}">${skin.name}</div>
        <div class="skinPerk">${perk}</div>
        <button class="skinAction" style="background:${unlocked?skin.glow:'#444'};color:#000">${action}</button>
      `;
      card.querySelector('.skinAction').addEventListener('click', e => {
        e.stopPropagation();
        if (isEquipped) return;
        if (skin.achievementOnly && !unlocked) return; // can't buy
        if (unlocked){
          Game.storage.setEquippedSkin(skin.id);
          renderSkinModal();
        } else {
          if (Game.storage.spendCoins(skin.cost)){
            Game.storage.unlockSkin(skin.id);
            Game.storage.setEquippedSkin(skin.id);
            renderSkinModal();
          } else {
            const btn = card.querySelector('.skinAction');
            btn.textContent = 'NOT ENOUGH COINS';
            btn.style.background = '#ff5577';
            setTimeout(renderSkinModal, 900);
          }
        }
      });
      list.appendChild(card);
    });
  }

  // ---------- Daily reward popup ----------
  function maybeShowDailyReward(){
    const s = Game.storage.getDailyState();
    if (!s.claimable) return;
    // Only auto-show once per session (don't pester on tile click backs)
    if (sessionStorage.getItem('shownDaily') === '1') return;
    sessionStorage.setItem('shownDaily','1');
    setTimeout(() => openDailyModal(), 250);
  }
  function openDailyModal(){
    const s = Game.storage.getDailyState();
    if (!s.claimable){
      // already claimed today, just close
      return;
    }
    const m = document.getElementById('dailyModal');
    m.classList.remove('hidden');
    const reward = Game.storage.dailyReward(s.nextStreak);
    m.querySelector('.streakText').textContent = 'DAY ' + s.nextStreak + ' STREAK';
    m.querySelector('.rewardAmt').textContent = '+' + reward + ' COINS';
    const btn = m.querySelector('.claimBtn');
    btn.disabled = false;
    btn.textContent = 'CLAIM';
    btn.onclick = () => {
      btn.disabled = true;
      btn.textContent = 'CLAIMED!';
      const before = Game.storage.getCoins();
      Game.storage.claimDaily();
      const after  = Game.storage.getCoins();
      animateCoins(before, after, 700);
      confettiBurst({ count: 50 });
      setTimeout(renderHeader, 750);
      setTimeout(() => m.classList.add('hidden'), 1100);
    };
  }
  function animateCoins(from, to, duration){
    const el = document.getElementById('walletCoins');
    if (!el) return;
    const t0 = performance.now();
    function step(now){
      const t = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.floor(from + (to - from) * eased).toLocaleString();
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function closeDailyModal(){
    document.getElementById('dailyModal').classList.add('hidden');
  }

  // ---------- Stats / Achievements modal ----------
  function openStatsModal(){
    const m = document.getElementById('statsModal');
    if (!m) return;
    m.classList.remove('hidden');
    renderStatsModal();
  }
  function closeStatsModal(){
    document.getElementById('statsModal').classList.add('hidden');
  }
  function renderStatsModal(){
    const stats = Game.storage.getStats();
    // ---- top stats grid ----
    const sg = document.getElementById('statsGrid');
    const numModesPlayed = Object.keys(stats.modesPlayed||{}).length;
    const items = [
      ['TOTAL RUNS',     (stats.totalRuns||0).toLocaleString()],
      ['DISTANCE',       (stats.totalDist||0).toLocaleString() + 'm'],
      ['COINS EARNED',   (stats.totalCoins||0).toLocaleString()],
      ['STUNTS PULLED',  (stats.totalStunts||0).toLocaleString()],
      ['BOSSES BEATEN',  (stats.bossesBeaten||0).toLocaleString()],
      ['MODES PLAYED',   numModesPlayed + ' / 11'],
      ['LONGEST RUN',    (stats.maxRunDist||0).toLocaleString() + 'm'],
      ['BIGGEST COMBO',  'x' + (stats.maxCombo||0)],
      ['BEST CHAIN',     'x' + (stats.maxStuntChain||0)],
    ];
    sg.innerHTML = items.map(([l,v]) => `
      <div class="statBox">
        <div class="statLabel">${l}</div>
        <div class="statValue">${v}</div>
      </div>
    `).join('');

    // ---- achievements grid ----
    const al = document.getElementById('achList');
    const grouped = {};
    for (const a of Game.achievements.list){
      grouped[a.group] = grouped[a.group] || [];
      grouped[a.group].push(a);
    }
    al.innerHTML = '';
    Object.keys(grouped).forEach(group => {
      const section = document.createElement('div');
      section.className = 'achGroup';
      section.innerHTML = `<div class="achGroupName">${group}</div>` + grouped[group].map(a => {
        const unlocked = Game.storage.isAchievementUnlocked(a.id);
        const prog = a.progress(stats);
        const pct = Math.min(100, (prog/a.goal) * 100);
        return `
          <div class="achievement ${unlocked?'done':''}">
            <div class="achInfo">
              <div class="achName">${a.name}</div>
              <div class="achDesc">${a.desc}</div>
              <div class="achBar"><div class="achFill" style="width:${pct}%"></div></div>
            </div>
            <div class="achReward">${unlocked ? '✓' : '+' + a.reward}</div>
          </div>
        `;
      }).join('');
      al.appendChild(section);
    });
  }

  // ---------- Achievement toast ----------
  function toastAchievement(ach){
    let host = document.getElementById('toasts');
    if (!host){
      host = document.createElement('div');
      host.id = 'toasts';
      document.body.appendChild(host);
    }
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = `
      <div class="toastIcon">🏆</div>
      <div class="toastBody">
        <div class="toastTitle">ACHIEVEMENT UNLOCKED</div>
        <div class="toastName">${ach.name}</div>
        <div class="toastReward">+${ach.reward} 💰${ach.skinUnlock ? ' · NEW SKIN!' : ''}</div>
      </div>
    `;
    host.appendChild(t);
    setTimeout(() => { try { t.classList.add('out'); } catch(_){} }, 2800);
    setTimeout(() => { try { t.remove(); } catch(_){} }, 3400);
  }

  // ---------- Tutorial (first visit) ----------
  function maybeShowTutorial(){
    if (localStorage.getItem('nd_seenTutorial') === '1') return;
    const m = document.getElementById('tutorialModal');
    if (!m) return;
    m.classList.remove('hidden');
  }
  function closeTutorial(){
    const m = document.getElementById('tutorialModal');
    if (m) m.classList.add('hidden');
    localStorage.setItem('nd_seenTutorial','1');
  }

  // ---------- Settings ----------
  function openSettings(){
    const m = document.getElementById('settingsModal');
    if (!m) return;
    m.classList.remove('hidden');
    document.getElementById('muteToggle').checked = localStorage.getItem('nd_muted') === '1';
  }
  function closeSettings(){
    document.getElementById('settingsModal').classList.add('hidden');
  }
  function toggleMute(e){
    const muted = e.target.checked;
    localStorage.setItem('nd_muted', muted ? '1' : '0');
    if (Game.game && Game.game.setMuted) Game.game.setMuted(muted);
  }
  function resetProgress(){
    if (!confirm('Wipe all coins, skins, achievements, and bests? This cannot be undone.')) return;
    const keys = Object.keys(localStorage).filter(k => k.startsWith('nd_') || k.startsWith('neondash_'));
    for (const k of keys) localStorage.removeItem(k);
    sessionStorage.removeItem('shownDaily');
    closeSettings();
    render();
  }

  // ---------- Wire up event handlers ----------
  function init(){
    document.getElementById('skinButton').addEventListener('click', openSkinModal);
    document.getElementById('skinModalClose').addEventListener('click', closeSkinModal);
    document.getElementById('dailyButton').addEventListener('click', openDailyModal);
    document.getElementById('dailyModalClose').addEventListener('click', closeDailyModal);
    const sb = document.getElementById('statsButton');
    if (sb) sb.addEventListener('click', openStatsModal);
    const sc = document.getElementById('statsModalClose');
    if (sc) sc.addEventListener('click', closeStatsModal);
    const settingsBtn = document.getElementById('settingsButton');
    if (settingsBtn) settingsBtn.addEventListener('click', openSettings);
    const settingsClose = document.getElementById('settingsModalClose');
    if (settingsClose) settingsClose.addEventListener('click', closeSettings);
    const muteEl = document.getElementById('muteToggle');
    if (muteEl) muteEl.addEventListener('change', toggleMute);
    const resetEl = document.getElementById('resetBtn');
    if (resetEl) resetEl.addEventListener('click', resetProgress);
    const tutClose = document.getElementById('tutorialClose');
    if (tutClose) tutClose.addEventListener('click', closeTutorial);
    document.getElementById('backToDash').addEventListener('click', () => {
      if (Game.game.returnToDashboard) Game.game.returnToDashboard();
      show();
    });
    // Show tutorial on first ever visit
    setTimeout(maybeShowTutorial, 350);
  }

  return { show, hide, render, init, openSkinModal, openStatsModal, toastAchievement };
})();

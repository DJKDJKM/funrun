// Storage — localStorage helpers for wallet, skins, daily streak, mode bests
window.Game = window.Game || {};
Game.storage = (() => {
  const KEY = {
    WALLET:    'nd_wallet',
    EQUIPPED:  'nd_equippedSkin',
    UNLOCKED:  'nd_unlockedSkins',
    LASTCLAIM: 'nd_lastClaim',
    STREAK:    'nd_streak',
    BEST:      'nd_best_',           // appended with modeId
    LEGACY_BEST: 'neondash_best',    // pre-refactor key, used as classic fallback
    LEGACY_DIST: 'neondash_bestDist',
  };

  const getNum = (k, d=0) => { const v = +localStorage.getItem(k); return isFinite(v) ? v : d; };
  const setNum = (k, v) => localStorage.setItem(k, String(Math.floor(v)));

  function getCoins(){ return getNum(KEY.WALLET, 0); }
  function addCoins(n){
    if (!n) return getCoins();
    const c = getCoins() + n;
    setNum(KEY.WALLET, c);
    // Lifetime totalCoins ticks up only on positive gains (not on spend).
    if (n > 0){
      try {
        const s = JSON.parse(localStorage.getItem('nd_stats')||'{}') || {};
        s.totalCoins = (s.totalCoins||0) + n;
        localStorage.setItem('nd_stats', JSON.stringify(s));
      } catch {}
    }
    return c;
  }
  function spendCoins(n){
    const c = getCoins();
    if (c < n) return false;
    setNum(KEY.WALLET, c - n);
    return true;
  }

  function getEquippedSkin(){ return localStorage.getItem(KEY.EQUIPPED) || 'cyan'; }
  function setEquippedSkin(id){ localStorage.setItem(KEY.EQUIPPED, id); }

  function getUnlockedSkins(){
    try {
      const raw = localStorage.getItem(KEY.UNLOCKED);
      const arr = raw ? JSON.parse(raw) : ['cyan'];
      return Array.isArray(arr) ? arr : ['cyan'];
    } catch { return ['cyan']; }
  }
  function isSkinUnlocked(id){ return getUnlockedSkins().indexOf(id) !== -1; }
  function unlockSkin(id){
    const arr = getUnlockedSkins();
    if (arr.indexOf(id) === -1){ arr.push(id); localStorage.setItem(KEY.UNLOCKED, JSON.stringify(arr)); }
  }

  function getBest(modeId){
    const v = getNum(KEY.BEST + modeId, 0);
    if (v) return v;
    if (modeId === 'classic') return getNum(KEY.LEGACY_BEST, 0); // legacy fallback
    return 0;
  }
  function setBest(modeId, v){
    if (v > getBest(modeId)) setNum(KEY.BEST + modeId, v);
  }

  // Daily reward
  function getDailyState(){
    const last   = getNum(KEY.LASTCLAIM, 0);
    const streak = getNum(KEY.STREAK, 0);
    const now = Date.now();
    const elapsed = last ? now - last : Infinity;
    const DAY = 24 * 60 * 60 * 1000;
    const TWO_DAYS = 48 * 60 * 60 * 1000;
    const claimable = !last || elapsed >= DAY;
    let nextStreak = streak;
    if (claimable){
      nextStreak = (!last || elapsed > TWO_DAYS) ? 1 : Math.min(streak + 1, 7);
    }
    return { claimable, streak, nextStreak, last };
  }
  function dailyReward(streak){
    const table = { 1:100, 2:200, 3:300, 4:400, 5:600, 6:800, 7:1500 };
    return table[Math.min(streak, 7)] || 100;
  }
  function claimDaily(){
    const s = getDailyState();
    if (!s.claimable) return null;
    const reward = dailyReward(s.nextStreak);
    setNum(KEY.STREAK, s.nextStreak);
    setNum(KEY.LASTCLAIM, Date.now());
    addCoins(reward);
    return { streak: s.nextStreak, reward };
  }

  // ---------- Stats (lifetime + per-run-best totals) ----------
  function getStats(){
    try { return JSON.parse(localStorage.getItem('nd_stats')||'{}') || {}; }
    catch { return {}; }
  }
  function setStats(s){ localStorage.setItem('nd_stats', JSON.stringify(s)); }
  function bumpStat(key, n=1){ const s=getStats(); s[key]=(s[key]||0)+n; setStats(s); return s[key]; }
  function maxStatF(key, v){ const s=getStats(); if((s[key]||0) < v){ s[key]=v; setStats(s); } return s[key]||0; }
  function markSetStat(parent, key){ const s=getStats(); s[parent]=s[parent]||{}; s[parent][key]=true; setStats(s); }

  // ---------- Achievements ----------
  function getAchievements(){
    try { return JSON.parse(localStorage.getItem('nd_achievements')||'[]') || []; }
    catch { return []; }
  }
  function isAchievementUnlocked(id){ return getAchievements().indexOf(id) !== -1; }
  function unlockAchievement(id){
    const list = getAchievements();
    if (list.indexOf(id) === -1){
      list.push(id);
      localStorage.setItem('nd_achievements', JSON.stringify(list));
      return true;
    }
    return false;
  }

  // ---------- Quests ----------
  function getQuestState(){
    try { return JSON.parse(localStorage.getItem('nd_quests')||'null'); }
    catch { return null; }
  }
  function setQuestState(s){ localStorage.setItem('nd_quests', JSON.stringify(s)); }

  return {
    getCoins, addCoins, spendCoins,
    getEquippedSkin, setEquippedSkin,
    getUnlockedSkins, isSkinUnlocked, unlockSkin,
    getBest, setBest,
    getDailyState, dailyReward, claimDaily,
    getStats, setStats, bumpStat, maxStat:maxStatF, markSetStat,
    getAchievements, isAchievementUnlocked, unlockAchievement,
    getQuestState, setQuestState,
  };
})();

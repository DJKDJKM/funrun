// Achievements — milestones tracked in storage.getStats(). Unlock = reward + maybe a skin.
window.Game = window.Game || {};
Game.achievements = (() => {
  const list = [
    // ---- Distance ----
    { id:'dist_100',  name:'First Steps',     desc:'Reach 100m in one run',                reward:50,   group:'Distance',  check: s => (s.maxRunDist||0) >= 100,  progress: s => Math.min(100, s.maxRunDist||0), goal:100  },
    { id:'dist_500',  name:'Halfway Hero',    desc:'Reach 500m in one run',                reward:200,  group:'Distance',  check: s => (s.maxRunDist||0) >= 500,  progress: s => Math.min(500, s.maxRunDist||0), goal:500  },
    { id:'dist_1k',   name:'Marathoner',      desc:'Reach 1,000m in one run',              reward:500,  group:'Distance',  check: s => (s.maxRunDist||0) >= 1000, progress: s => Math.min(1000, s.maxRunDist||0), goal:1000 },
    { id:'dist_5k',   name:'5K Club',         desc:'Reach 5,000m in one run · unlock 5K LEGEND', reward:2500, group:'Distance', skinUnlock:'legend5k', check: s => (s.maxRunDist||0) >= 5000, progress: s => Math.min(5000, s.maxRunDist||0), goal:5000 },

    // ---- Coins ----
    { id:'coin_50',   name:'Pocket Change',   desc:'Collect 50 coins in one run',          reward:100,  group:'Coins',     check: s => (s.maxRunCoins||0) >= 50,  progress: s => Math.min(50,  s.maxRunCoins||0), goal:50 },
    { id:'coin_200',  name:'Rich Runner',     desc:'Collect 200 coins in one run',         reward:500,  group:'Coins',     check: s => (s.maxRunCoins||0) >= 200, progress: s => Math.min(200, s.maxRunCoins||0), goal:200 },
    { id:'coin_1k',   name:'Coin Hoarder',    desc:'Earn 1,000 coins lifetime',            reward:300,  group:'Coins',     check: s => (s.totalCoins||0) >= 1000, progress: s => Math.min(1000, s.totalCoins||0), goal:1000 },

    // ---- Stunts ----
    { id:'stunt_50',  name:'Stunt Apprentice',desc:'Pull off 50 stunts (lifetime)',        reward:200,  group:'Stunts',    check: s => (s.totalStunts||0) >= 50,   progress: s => Math.min(50,  s.totalStunts||0), goal:50 },
    { id:'stunt_500', name:'Stunt Master',    desc:'Pull off 500 stunts (lifetime)',       reward:1500, group:'Stunts',    check: s => (s.totalStunts||0) >= 500,  progress: s => Math.min(500, s.totalStunts||0), goal:500 },
    { id:'chain_6',   name:'Stuntastic',      desc:'Land a 6+ stunt chain',                reward:500,  group:'Stunts',    check: s => (s.maxStuntChain||0) >= 6,  progress: s => Math.min(6, s.maxStuntChain||0), goal:6 },

    // ---- Bosses ----
    { id:'boss_1',    name:'First Blood',     desc:'Defeat 1 boss',                        reward:300,  group:'Bosses',    check: s => (s.bossesBeaten||0) >= 1,   progress: s => Math.min(1, s.bossesBeaten||0), goal:1 },
    { id:'boss_10',   name:'Boss Hunter',     desc:'Defeat 10 bosses · unlock BOSS SLAYER',reward:1500, group:'Bosses',    skinUnlock:'bossSlayer', check: s => (s.bossesBeaten||0) >= 10, progress: s => Math.min(10, s.bossesBeaten||0), goal:10 },

    // ---- Modes ----
    { id:'modes_5',   name:'Mode Curious',    desc:'Try 5 different modes',                reward:300,  group:'Modes',     check: s => Object.keys(s.modesPlayed||{}).length >= 5, progress: s => Math.min(5, Object.keys(s.modesPlayed||{}).length), goal:5 },
    { id:'modes_all', name:'Mode Master',     desc:'Try every mode · unlock MODE MASTER',  reward:1000, group:'Modes',     skinUnlock:'modeMaster', check: s => Object.keys(s.modesPlayed||{}).length >= 11, progress: s => Math.min(11, Object.keys(s.modesPlayed||{}).length), goal:11 },

    // ---- Combo ----
    { id:'combo_25',  name:'Combo Builder',   desc:'Reach combo x25',                      reward:500,  group:'Combo',     check: s => (s.maxCombo||0) >= 25,      progress: s => Math.min(25, s.maxCombo||0), goal:25 },
    { id:'combo_50',  name:'Combo Legend',    desc:'Reach combo x50',                      reward:1500, group:'Combo',     check: s => (s.maxCombo||0) >= 50,      progress: s => Math.min(50, s.maxCombo||0), goal:50 },
  ];

  function checkAll(){
    const stats = Game.storage.getStats();
    const newly = [];
    for (const a of list){
      if (Game.storage.isAchievementUnlocked(a.id)) continue;
      if (a.check(stats)){
        Game.storage.unlockAchievement(a.id);
        Game.storage.addCoins(a.reward);
        if (a.skinUnlock) Game.storage.unlockSkin(a.skinUnlock);
        newly.push(a);
      }
    }
    return newly;
  }

  return { list, checkAll };
})();

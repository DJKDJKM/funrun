// Daily Quests — three random quests per day. Refresh at midnight.
window.Game = window.Game || {};
Game.quests = (() => {
  // Each pool entry generates a quest. `per:'best'` checks against a per-run-best stat.
  // `per:'delta'` snapshots the lifetime stat at quest creation; progress = current - snapshot.
  const pool = [
    { tplFn: x => `Reach ${x.toLocaleString()}m in one run`,         pickTarget: () => pick([200,400,800,1500]),  stat:'maxRunDist',  per:'best',  rewardF: t => 60  + (t * 0.4 |0) },
    { tplFn: x => `Collect ${x} coins in one run`,                   pickTarget: () => pick([20,50,100,200]),     stat:'maxRunCoins', per:'best',  rewardF: t => 80  + t*2 },
    { tplFn: x => `Pull off ${x} stunts (today)`,                    pickTarget: () => pick([10,25,50,100]),       stat:'totalStunts', per:'delta', rewardF: t => 80  + t*4 },
    { tplFn: x => `Complete ${x} runs (today)`,                      pickTarget: () => pick([3,5,10]),             stat:'totalRuns',   per:'delta', rewardF: t => 100 + t*30 },
    { tplFn: x => `Defeat ${x} boss${x>1?'es':''} (today)`,           pickTarget: () => pick([1,3,5]),              stat:'bossesBeaten',per:'delta', rewardF: t => 200 + t*120 },
    { tplFn: x => `Earn ${x.toLocaleString()} coins (today)`,        pickTarget: () => pick([100,300,600]),        stat:'totalCoins',  per:'delta', rewardF: t => Math.max(60, t*0.5|0) },
    { tplFn: x => `Reach combo x${x}`,                                pickTarget: () => pick([10,25,50]),           stat:'maxCombo',    per:'best',  rewardF: t => 80  + t*8 },
  ];
  function pick(arr){ return arr[Math.floor(Math.random()*arr.length)]; }
  function todayKey(){
    const d = new Date();
    return d.getFullYear() + '-' + (d.getMonth()+1) + '-' + d.getDate();
  }

  function get(){
    const state = Game.storage.getQuestState();
    if (!state || state.day !== todayKey()){
      return generate();
    }
    return state.quests;
  }
  function generate(){
    const stats = Game.storage.getStats();
    const used = new Set();
    const quests = [];
    let safety = 30;
    while (quests.length < 3 && safety-- > 0){
      const idx = Math.floor(Math.random() * pool.length);
      if (used.has(idx)) continue;
      used.add(idx);
      const def = pool[idx];
      const target = def.pickTarget();
      const reward = def.rewardF(target);
      const baseValue = def.per === 'delta' ? (stats[def.stat] || 0) : 0;
      quests.push({
        id: 'q_' + idx + '_' + target,
        desc: def.tplFn(target),
        target, reward, stat: def.stat, per: def.per, baseValue,
        claimed: false,
      });
    }
    Game.storage.setQuestState({ day: todayKey(), quests });
    return quests;
  }
  function progressOf(q){
    const stats = Game.storage.getStats();
    const v = stats[q.stat] || 0;
    if (q.per === 'best') return Math.min(q.target, v);
    return Math.max(0, Math.min(q.target, v - q.baseValue));
  }
  function isComplete(q){ return progressOf(q) >= q.target; }
  function claim(q){
    if (q.claimed || !isComplete(q)) return false;
    const all = Game.storage.getQuestState();
    if (!all) return false;
    const target = (all.quests || []).find(x => x.id === q.id);
    if (!target || target.claimed) return false;
    target.claimed = true;
    q.claimed = true;
    Game.storage.setQuestState(all);
    Game.storage.addCoins(q.reward);
    return true;
  }

  return { get, generate, progressOf, isComplete, claim };
})();

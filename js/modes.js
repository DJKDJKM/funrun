// Modes — sorted easy → hard so newcomers start gentle and ramp up.
window.Game = window.Game || {};
Game.modes = (() => {
  const list = [
    // ---- Tier 1: warmup ----
    {
      id:'zen',
      name:'ZEN MODE',
      tag:'No obstacles. No death. Learn the controls in peace.',
      gradient:['#a0ff7d','#7df9ff'],
      art:'zen',
      bestLabel:'BEST DIST',
      bestFmt: v => Math.floor(v/10) + 'm',
      cfg: {
        startSpeed: 360, ramp: 0,
        allowPowerups: false, allowMystery: false,
        allowObstacles: false, allowBoss: false,
        bossInterval: 0, timeLimit: 0, coinStorm: false,
        noDeath: true,
      },
    },
    {
      id:'coinRush',
      name:'COIN RUSH',
      tag:'60 seconds. No obstacles. Sky rains coins.',
      gradient:['#fcff67','#ff7df9'],
      art:'coin',
      bestLabel:'BEST COINS',
      bestFmt: v => Math.floor(v) + ' coins',
      cfg: {
        startSpeed: 540, ramp: 0,
        allowPowerups: false, allowMystery: false,
        allowObstacles: false, allowBoss: false,
        bossInterval: 0, timeLimit: 60, coinStorm: true,
      },
    },
    // ---- Tier 2: standard ----
    {
      id:'classic',
      name:'CLASSIC DASH',
      tag:'The full ride — all biomes, bosses, mega events.',
      gradient:['#7df9ff','#ff4ff7'],
      art:'classic',
      bestLabel:'BEST',
      bestFmt: v => Math.floor(v).toLocaleString(),
      cfg: {
        startSpeed: 460, ramp: 5,
        allowPowerups: true, allowMystery: true,
        allowObstacles: true, allowBoss: true,
        bossInterval: 1500, timeLimit: 0, coinStorm: false,
      },
    },
    {
      id:'marathon',
      name:'MARATHON',
      tag:'3 minutes. One huge run. Stack as much score as possible.',
      gradient:['#7df9ff','#a0ff7d'],
      art:'marathon',
      bestLabel:'BEST',
      bestFmt: v => Math.floor(v).toLocaleString(),
      cfg: {
        startSpeed: 460, ramp: 4,
        allowPowerups: true, allowMystery: true,
        allowObstacles: true, allowBoss: true,
        bossInterval: 1500, timeLimit: 180, coinStorm: false,
      },
    },
    {
      id:'disco',
      name:'DISCO',
      tag:'Biome flips every 100m. Dancefloor for the eyes.',
      gradient:['#ff7df9','#7df9ff'],
      art:'disco',
      bestLabel:'BEST',
      bestFmt: v => Math.floor(v).toLocaleString(),
      cfg: {
        startSpeed: 500, ramp: 5,
        allowPowerups: true, allowMystery: true,
        allowObstacles: true, allowBoss: true,
        bossInterval: 1500, timeLimit: 0, coinStorm: false,
        biomeInterval: 100,
      },
    },
    // ---- Tier 3: skill checks ----
    {
      id:'speedrun',
      name:'SPEEDRUN',
      tag:'Race to 2,000m. How fast can you finish?',
      gradient:['#fcff67','#a0ff7d'],
      art:'speedrun',
      bestLabel:'BEST TIME',
      bestFmt: v => v ? (v).toFixed(1) + 's' : '—',
      cfg: {
        startSpeed: 560, ramp: 5,
        allowPowerups: true, allowMystery: true,
        allowObstacles: true, allowBoss: false,
        bossInterval: 0, timeLimit: 0, coinStorm: false,
        winDist: 2000, bestIsTime: true,
      },
    },
    {
      id:'bossRush',
      name:'BOSS RUSH',
      tag:'Boss every 300m. How many can you survive?',
      gradient:['#ff5577','#ff9e3a'],
      art:'boss',
      bestLabel:'BEST',
      bestFmt: v => Math.floor(v).toLocaleString(),
      cfg: {
        startSpeed: 520, ramp: 7,
        allowPowerups: true, allowMystery: true,
        allowObstacles: true, allowBoss: true,
        bossInterval: 300, timeLimit: 0, coinStorm: false,
      },
    },
    // ---- Tier 4: chaos ----
    {
      id:'chaos',
      name:'CHAOS',
      tag:'A mega event every 12 seconds. Total chaos.',
      gradient:['#ff4ff7','#fcff67'],
      art:'chaos',
      bestLabel:'BEST',
      bestFmt: v => Math.floor(v).toLocaleString(),
      cfg: {
        startSpeed: 540, ramp: 6,
        allowPowerups: true, allowMystery: true,
        allowObstacles: true, allowBoss: true,
        bossInterval: 2200, timeLimit: 0, coinStorm: false,
        megaCycle: 12,
      },
    },
    {
      id:'blitz',
      name:'BLITZ',
      tag:'Speed jumps +40% every 25 seconds. Bring it.',
      gradient:['#ff5577','#fcff67'],
      art:'blitz',
      bestLabel:'BEST',
      bestFmt: v => Math.floor(v).toLocaleString(),
      cfg: {
        startSpeed: 520, ramp: 8,
        allowPowerups: true, allowMystery: false,
        allowObstacles: true, allowBoss: true,
        bossInterval: 1500, timeLimit: 0, coinStorm: false,
        blitzInterval: 25, blitzMult: 1.4,
      },
    },
    // ---- Tier 5: brutal ----
    {
      id:'hardcore',
      name:'HARDCORE',
      tag:'Fast from the jump. No powerups. No shield. Pure skill.',
      gradient:['#ff5577','#5a1a4a'],
      art:'hardcore',
      bestLabel:'BEST',
      bestFmt: v => Math.floor(v).toLocaleString(),
      cfg: {
        startSpeed: 720, ramp: 14,
        allowPowerups: false, allowMystery: false,
        allowObstacles: true, allowBoss: true,
        bossInterval: 1500, timeLimit: 0, coinStorm: false,
      },
    },
    {
      id:'nightmare',
      name:'NIGHTMARE',
      tag:'Pitch black. Brutal speed. Only your spotlight to see.',
      gradient:['#ff5577','#1a0014'],
      art:'nightmare',
      bestLabel:'BEST',
      bestFmt: v => Math.floor(v).toLocaleString(),
      cfg: {
        startSpeed: 800, ramp: 16,
        allowPowerups: false, allowMystery: false,
        allowObstacles: true, allowBoss: true,
        bossInterval: 800, timeLimit: 0, coinStorm: false,
        darkMode: true,
      },
    },
  ];

  function byId(id){ return list.find(m => m.id === id) || list[0]; }

  return { list, byId };
})();

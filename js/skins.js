// Skins — visual + small-perk character variants
window.Game = window.Game || {};
Game.skins = (() => {
  // Sorted ascending by cost — easy starter unlocks, gradual ramp to premium tiers.
  const list = [
    // ---- Tier 1: free + cheap starters (50–250) ----
    { id:'cyan',     name:'CYAN BOT',     cost:0,    perk:null,                                                            body:'#46d1ff', glow:'#7df9ff', eye:'#7df9ff', visor:'#0b1430', accent:'#ff4ff7' },
    { id:'crimson',  name:'CRIMSON',      cost:50,   perk:{kind:'coinValue', v:0.10, label:'+10% COIN VALUE'},             body:'#ff5577', glow:'#ff5577', eye:'#fcff67', visor:'#1a0512', accent:'#fcff67' },
    { id:'ghost',    name:'NEON GHOST',   cost:120,  perk:{kind:'hover',     v:0.25, label:'+25% HOVER METER'},            body:'#1a1a3a', glow:'#7df9ff', eye:'#7df9ff', visor:'#000',    accent:'#7df9ff' },
    { id:'hacker',   name:'HACKER',       cost:200,  perk:{kind:'coinValue', v:0.15, label:'+15% COIN VALUE'},             body:'#0a3a0a', glow:'#7dff7d', eye:'#7dff7d', visor:'#000',    accent:'#7dff7d' },
    // ---- Tier 2: low (300–700) ----
    { id:'astro',    name:'ASTRO BOT',    cost:350,  perk:{kind:'jump',      v:0.06, label:'+6% JUMP HEIGHT'},             body:'#c0a8ff', glow:'#c0a8ff', eye:'#fcff67', visor:'#10082a', accent:'#fcff67' },
    { id:'vapor',    name:'VAPOR WAVE',   cost:500,  perk:{kind:'coinValue', v:0.20, label:'+20% COIN VALUE'},             body:'#ff7df9', glow:'#7df9ff', eye:'#7df9ff', visor:'#3a0a4a', accent:'#fcff67' },
    { id:'samurai',  name:'CYBER SAMURAI',cost:700,  perk:{kind:'dashTime',  v:0.30, label:'+30% DASH DURATION'},          body:'#c4c4c4', glow:'#ff5577', eye:'#ff5577', visor:'#3a0a14', accent:'#ff5577' },
    // ---- Tier 3: mid (900–1700) ----
    { id:'ninja',    name:'NINJA',        cost:900,  perk:{kind:'hover',     v:0.50, label:'+50% HOVER METER'},            body:'#222',    glow:'#ff4ff7', eye:'#ff4ff7', visor:'#000',    accent:'#ff4ff7' },
    { id:'glitch',   name:'GLITCH',       cost:1100, perk:{kind:'jump',      v:0.10, label:'+10% JUMP HEIGHT'},            body:'#1a1a1a', glow:'#7dff9b', eye:'#7dff9b', visor:'#000',    accent:'#fcff67' },
    { id:'gold',     name:'GOLD BOT',     cost:1300, perk:{kind:'multBoost', v:0.15, label:'+15% SCORE MULT'},             body:'#fcff67', glow:'#ffe066', eye:'#fff',    visor:'#3a2a00', accent:'#ff5577' },
    { id:'dj',       name:'DJ BOT',       cost:1600, perk:{kind:'multBoost', v:0.18, label:'+18% SCORE MULT'},             body:'#ff4ff7', glow:'#7df9ff', eye:'#fcff67', visor:'#0a0a3a', accent:'#fcff67' },
    // ---- Tier 4: high (2000–3500) ----
    { id:'lava',     name:'LAVA BOT',     cost:2000, perk:{kind:'dashTime',  v:0.50, label:'+50% DASH DURATION'},          body:'#ff7733', glow:'#ff5533', eye:'#fcff67', visor:'#2a0500', accent:'#fcff67' },
    { id:'phantom',  name:'PHANTOM',      cost:2400, perk:{kind:'hover',     v:0.40, label:'+40% HOVER METER'},            body:'#dddddd', glow:'#fff',    eye:'#7df9ff', visor:'#0a0a1a', accent:'#7df9ff' },
    { id:'royal',    name:'ROYAL',        cost:2800, perk:{kind:'multBoost', v:0.22, label:'+22% SCORE MULT'},             body:'#9e3aff', glow:'#fcff67', eye:'#fcff67', visor:'#2a0a4a', accent:'#fcff67' },
    { id:'dragon',   name:'DRAGON',       cost:3300, perk:{kind:'jump',      v:0.12, label:'+12% JUMP HEIGHT'},            body:'#ff5533', glow:'#fcff67', eye:'#fcff67', visor:'#3a0a00', accent:'#ff5577' },
    // ---- Tier 5: premium (4000+) ----
    { id:'cosmic',   name:'COSMIC',       cost:4000, perk:{kind:'dashTime',  v:0.60, label:'+60% DASH DURATION'},          body:'#3a0a4a', glow:'#c0a8ff', eye:'#fcff67', visor:'#000',    accent:'#c0a8ff' },
    { id:'void',     name:'VOID',         cost:4800, perk:{kind:'hover',     v:0.80, label:'+80% HOVER METER'},            body:'#0a0a0a', glow:'#9e3aff', eye:'#9e3aff', visor:'#000',    accent:'#9e3aff' },
    { id:'rainbow',  name:'RAINBOW',      cost:5500, perk:{kind:'multBoost', v:0.30, label:'+30% SCORE MULT'},             body:'#ff7df9', glow:'#fcff67', eye:'#7df9ff', visor:'#1a0a3a', accent:'#a0ff7d', rainbow:true },
    { id:'angel',    name:'ANGEL',        cost:6500, perk:{kind:'multBoost', v:0.35, label:'+35% SCORE MULT'},             body:'#ffffff', glow:'#fcff67', eye:'#fcff67', visor:'#3a3a4a', accent:'#fcff67' },
    { id:'demon',    name:'DEMON',        cost:6500, perk:{kind:'jump',      v:0.15, label:'+15% JUMP + DARK AURA'},       body:'#000000', glow:'#ff5577', eye:'#ff5577', visor:'#000',    accent:'#ff5577' },
    { id:'galaxy',   name:'GALAXY',       cost:9000, perk:{kind:'multBoost', v:0.50, label:'+50% SCORE MULT — TOP TIER'},  body:'#0a0a2a', glow:'#c0a8ff', eye:'#fcff67', visor:'#000',    accent:'#7df9ff', rainbow:true },
    // ---- Cheap extras ----
    { id:'jade',     name:'JADE',         cost:180,  perk:{kind:'jump',      v:0.05, label:'+5% JUMP HEIGHT'},             body:'#0a4a3a', glow:'#7dffa0', eye:'#fcff67', visor:'#000',    accent:'#fcff67' },
    { id:'comet',    name:'COMET',        cost:450,  perk:{kind:'dashTime',  v:0.20, label:'+20% DASH DURATION'},          body:'#3a3a8a', glow:'#7df9ff', eye:'#fff',    visor:'#000',    accent:'#fcff67' },
    // ---- Achievement-only (cost 0, but locked unless achievement unlocks them) ----
    { id:'legend5k', name:'5K LEGEND',    cost:0,    perk:{kind:'multBoost', v:0.40, label:'+40% SCORE MULT — REACH 5km'}, body:'#fcff67', glow:'#ff5577', eye:'#fff',    visor:'#3a0a00', accent:'#fff', achievementOnly:true },
    { id:'bossSlayer',name:'BOSS SLAYER', cost:0,    perk:{kind:'jump',      v:0.18, label:'+18% JUMP — DEFEAT 10 BOSSES'},body:'#5a0a14', glow:'#ff5577', eye:'#fcff67', visor:'#000',    accent:'#fcff67', achievementOnly:true },
    { id:'modeMaster',name:'MODE MASTER', cost:0,    perk:{kind:'coinValue', v:0.30, label:'+30% COIN VALUE — TRY ALL MODES'},body:'#1a3a5a', glow:'#fcff67', eye:'#7df9ff', visor:'#000',    accent:'#a0ff7d', achievementOnly:true },
    // ---- More variety ----
    { id:'bunny',    name:'BUNNY',        cost:240,  perk:{kind:'jump',      v:0.07, label:'+7% JUMP HEIGHT'},             body:'#ffd5e8', glow:'#ff7df9', eye:'#ff5577', visor:'#3a2a30', accent:'#ff7df9' },
    { id:'koi',      name:'KOI',          cost:650,  perk:{kind:'coinValue', v:0.18, label:'+18% COIN VALUE'},             body:'#ff7733', glow:'#fcff67', eye:'#fff',    visor:'#5a1a00', accent:'#fcff67' },
    { id:'wizard',   name:'WIZARD',       cost:1450, perk:{kind:'multBoost', v:0.20, label:'+20% SCORE MULT'},             body:'#3a1a8a', glow:'#c0a8ff', eye:'#fcff67', visor:'#000',    accent:'#c0a8ff' },
  ];

  function byId(id){ return list.find(s => s.id === id) || list[0]; }
  function current(){ return byId(Game.storage.getEquippedSkin()); }

  // Apply skin perks to player/state. Called once at game start by game.js.
  // Returns a perk-modifier bag the engine reads.
  function buildPerkMods(){
    const skin = current();
    const mods = { coinValue:1, multBoost:0, hover:1, jump:1, dashTime:1 };
    if (skin.perk){
      const k = skin.perk.kind, v = skin.perk.v;
      if (k === 'coinValue') mods.coinValue = 1 + v;
      else if (k === 'multBoost') mods.multBoost = v;
      else if (k === 'hover') mods.hover = 1 + v;
      else if (k === 'jump') mods.jump = 1 + v;
      else if (k === 'dashTime') mods.dashTime = 1 + v;
    }
    return mods;
  }

  return { list, byId, current, buildPerkMods };
})();

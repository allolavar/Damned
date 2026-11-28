/* Identity, starting positions and visual assets are independent of chess roles. */
(() => {
  const roster = Object.freeze({
    slenth: Object.freeze({name:"Slenth", startFile:4, floats:false}),
    piz: Object.freeze({name:"Piz", startFile:3, floats:true}),
    shalan: Object.freeze({name:"Shalan", startFile:2, tokenOnly:true}),
    leonen: Object.freeze({name:"Léonen", startFile:5, tokenOnly:true}),
    jokash: Object.freeze({name:"Jokash", startFile:1, tokenOnly:true}),
    ritchard: Object.freeze({name:"Ritchard", startFile:6, tokenOnly:true})
  });
  const clips = Object.freeze({
    idle: {label:"Repos", ms:0},
    move: {label:"Déplacement", ms:330},
    attack: {label:"Attaque", ms:380},
    hit: {label:"Impact", ms:280},
    death: {label:"Défaite", ms:550},
    skill: {label:"Compétence", ms:520},
    promotion: {label:"Promotion", ms:650},
    victory: {label:"Victoire", ms:840}
  });
  const poses = Object.freeze(Object.keys(clips));
  const MAX_LEVEL = 3;
  const assets = new URL("assets/heroes/", document.currentScript.src);
  const src = (id, pose = "idle") => new URL(id + "-" + pose + ".webp", assets).href;
  const get = piece => roster[piece.heroId];

  function place(pieces, {tokens=false}={}) {
    for (const [id, hero] of Object.entries(roster)) {
      if(hero.tokenOnly&&!tokens)continue;
      const pawn = pieces.find(p => p.side === "w" && p.t === "P" && p.r === 6 && p.c === hero.startFile);
      if (pawn) {
        pawn.heroId = id;
        pawn.heroXp = 0;
      }
    }
  }

  function awardElimination(piece) {
    if (piece.lvl >= MAX_LEVEL) return false;
    piece.lvl++;
    if (get(piece)) piece.heroXp = piece.lvl - 1;
    piece.max += 2;
    piece.hp = Math.min(piece.max, piece.hp + 2);
    piece.atk++;
    return true;
  }

  function promotePawn(piece, queen) {
    if (piece.t !== "P" || piece.r !== (piece.side === "w" ? 0 : 7)) return false;
    if (!get(piece)) piece.lvl = 1;
    const bonus = piece.lvl - 1;
    piece.t = "Q";
    piece.hp = piece.max = queen.hp + bonus * 2;
    piece.atk = queen.atk + bonus;
    piece.cd = 0;
    return true;
  }

  function experience(piece) {
    const xp = piece.heroXp ?? piece.lvl - 1;
    return xp === MAX_LEVEL - 1 ? xp + " XP · Max" : xp + " XP · Prochain niveau à " + (xp + 1) + " XP";
  }

  function cue(events, piece, type, to) {
    if (get(piece)) events.push({id:piece.id, heroId:piece.heroId, r:piece.r, c:piece.c, type, to});
  }

  function victory(battle) {
    if (!battle.winner || battle.heroVictoryPlayed) return false;
    battle.heroVictoryPlayed = true;
    for (const piece of battle.pieces) if (piece.side === battle.winner) cue(battle.fx, piece, "victory");
    return battle.fx.some(event => event.type === "victory");
  }

  function image(id, className = "") {
    return '<img class="' + className + '" alt="" src="' + src(id) + '" draggable="false">';
  }

  function token(piece, hp) {
    const hero = get(piece);
    const percent = hp == null ? "" : '<span class="hero-health"><i style="width:' + (Math.max(0, Math.min(1, hp)) * 100) + '%"></i></span>';
    return '<span class="hero-token ' + piece.side + (hero.floats ? ' hero-floating' : '') + '">' +
      '<span class="hero-shadow"></span>' + image(piece.heroId, "hero-art") + percent + '</span>';
  }

  function animate(events, cell) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const delays = new Map();
    for (const event of events) {
      const pose = event.type === "lunge" ? "attack" : event.type;
      const hero = roster[event.heroId];
      if (!hero || !clips[pose]?.ms) continue;
      const origin = cell(event.r, event.c);
      const destination = event.to && cell(event.to.r, event.to.c);
      if (!origin) continue;
      const from = origin.getBoundingClientRect();
      const to = destination?.getBoundingClientRect();
      const backwards = event.type === "move";
      const anchor = backwards && destination ? destination : origin;
      const liveArt = anchor.querySelector(".hero-art");
      const dx = to ? (to.left - from.left) * (backwards ? -1 : .38) : 0;
      const dy = to ? (to.top - from.top) * (backwards ? -1 : .38) : 0;
      // Position the pose outside the transformed board so the cell geometry
      // and sprite remain aligned in both top-down and isometric views.
      const art = document.createElement("img");
      art.src = src(event.heroId, pose);
      art.className = "hero-motion";
      art.alt = "";
      const rect = liveArt?.getBoundingClientRect() || from;
      const width = liveArt ? rect.width : from.width * 1.6;
      const height = liveArt ? rect.height : width * 1.2;
      Object.assign(art.style, {
        left: (rect.left + (rect.width - width) / 2) + "px",
        top: (liveArt ? rect.top : from.bottom - height) + "px",
        width: width + "px",
        height: height + "px"
      });
      const start = {transform:"translate(0,0)"};
      const travel = {transform:"translate(" + dx + "px," + dy + "px)"};
      const frames = {
        move: [travel, start],
        lunge: [start, travel, start],
        hit: [start, {transform:"translateX(5px) rotate(6deg)"}, start],
        death: [start, {transform:"translateY(25%) rotate(58deg)", opacity:0}],
        skill: [start, {filter:"drop-shadow(0 0 9px #9cddff)", transform:"scale(1.05)"}, start],
        promotion: [start, {filter:"drop-shadow(0 0 12px #ffd571)", transform:"translateY(-8%)"}, start],
        victory: [start, {transform:"translateY(-11%)"}, start]
      };
      if (liveArt && event.type !== "death") liveArt.style.visibility = "hidden";
      const delay = delays.get(event.id) || 0;
      const duration = clips[pose].ms;
      delays.set(event.id, delay + duration);
      art.style.opacity = "0";
      document.body.append(art);
      const keyframes = frames[event.type] || frames[pose];
      const animation = art.animate(keyframes.map(frame => ({opacity:1, ...frame})), {delay, duration, easing:"ease-in-out"});
      animation.finished.catch(() => {}).finally(() => {
        art.remove();
        if (liveArt && delays.get(event.id) === delay + duration) liveArt.style.visibility = "";
      });
    }
  }

  function preload() {
    for (const id of Object.keys(roster)) {
      if(roster[id].tokenOnly)continue;
      for (const pose of poses) new Image().src = src(id, pose);
    }
  }
  window.DBCHeroes = {roster, poses, clips, MAX_LEVEL, src, get, place, awardElimination, promotePawn, experience, cue, victory, image, token, animate, preload};
})();

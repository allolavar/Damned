/* Identity, starting positions and visual assets are independent of chess roles. */
(() => {
  const roster = Object.freeze({
    slenth: Object.freeze({name:"Slenth", startFile:4, floats:false}),
    piz: Object.freeze({name:"Piz", startFile:3, floats:true})
  });
  const roles = Object.freeze(["P", "N", "B", "R", "Q"]);
  const poses = Object.freeze(["idle", "move", "attack", "hit"]);
  const assets = new URL("assets/heroes/", document.currentScript.src);
  const src = (id, pose = "idle") => new URL(id + "-" + pose + ".webp", assets).href;
  const get = piece => roster[piece.heroId];

  function place(pieces) {
    for (const [id, hero] of Object.entries(roster)) {
      const pawn = pieces.find(p => p.side === "w" && p.t === "P" && p.r === 6 && p.c === hero.startFile);
      if (pawn) {
        pawn.heroId = id;
        pawn.evolutionStage = 0;
        pawn.evolutionChoices = [];
      }
    }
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
    const motion = {move: "move", lunge: "attack", hit: "hit", death: "hit"};
    for (const event of events) {
      const pose = motion[event.type];
      const hero = roster[event.heroId];
      if (!hero || !pose) continue;
      const origin = cell(event.r, event.c);
      const destination = event.to && cell(event.to.r, event.to.c);
      if (!origin) continue;
      const piece = {heroId:event.heroId, side:event.side};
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
      art.src = src(piece.heroId, pose);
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
        death: [start, {transform:"translateY(25%) rotate(72deg)", opacity:0}]
      };
      if (liveArt && event.type !== "death") liveArt.style.visibility = "hidden";
      document.body.append(art);
      const animation = art.animate(frames[event.type], {duration:event.type === "death" ? 510 : 330, easing:"ease-in-out"});
      animation.finished.catch(() => {}).finally(() => {
        art.remove();
        if (liveArt) liveArt.style.visibility = "";
      });
    }
  }

  function preload() {
    for (const id of Object.keys(roster)) {
      for (const pose of poses) new Image().src = src(id, pose);
    }
  }
  window.DBCHeroes = {roster, roles, poses, src, get, place, image, token, animate, preload};
})();

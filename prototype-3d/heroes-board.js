/* Transparent character art shares the board renderer with every other piece. */
(() => {
  const H = window.DBCHeroes;
  const textures = new Map();
  const loader = new THREE.TextureLoader();

  function texture(id, pose) {
    const url = H.src(id, pose);
    if (!textures.has(url)) {
      const map = loader.load(url);
      textures.set(url, map);
    }
    return textures.get(url);
  }

  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 64;
  const ctx = shadowCanvas.getContext("2d");
  const gradient = ctx.createRadialGradient(32, 32, 6, 32, 32, 31);
  gradient.addColorStop(0, "rgba(9,13,13,.82)");
  gradient.addColorStop(1, "rgba(9,13,13,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const shadowMaterial = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(shadowCanvas), transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1
  });
  const shadowPlane = new THREE.PlaneGeometry(.85, .65);

  function create(piece) {
    const id = piece.heroId;
    const height = 1.46;
    for (const pose of H.poses) texture(id, pose);
    const art = new THREE.Sprite(new THREE.SpriteMaterial({
      map:texture(id, "idle"), alphaTest:.42, transparent:false
    }));
    const spriteRaycast = art.raycast;
    art.raycast = function(raycaster, hits) {
      const candidates = [];
      spriteRaycast.call(this, raycaster, candidates);
      const hit = candidates[0];
      const uv = hit?.uv;
      if (hit && (!uv || (uv.x > .34 && uv.x < .66 && uv.y > .06 && uv.y < .96))) hits.push(hit);
    };
    // Keep the pivot on the bottom of the sprite so aviation, hits and falling
    // never shift the square's selection ring or the projected shadow.
    art.center.set(.5, .045);
    const shadow = new THREE.Mesh(shadowPlane, shadowMaterial);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = .075;
    return {id, art, shadow, height, floats:H.roster[id].floats, pose:"idle", age:0};
  }

  function play(state, pose, duration) {
    if (!state) return;
    state.pose = pose;
    state.age = 0;
    state.duration = duration;
  }

  function update(state, {dt, t, face, camera, motion, death, reduce}) {
    state.age += dt;
    if (state.pose !== "idle" && state.age >= state.duration && !death) state.pose = "idle";
    const art = state.art;
    art.material.map = texture(state.id, death ? "hit" : state.pose);
    const hover = state.floats ? .28 + (reduce ? 0 : Math.sin(t * 2.7) * .055) : 0;
    const breath = reduce || state.pose !== "idle" ? 0 : Math.sin(t * 2.7) * .012;
    const fall = death ? Math.min(1, death / .55) : 0;
    const progress = state.duration ? state.age / state.duration : 0;
    const impact = state.pose === "hit" ? Math.sin(Math.min(1, progress) * Math.PI) : 0;
    const screenRight = face.dc * Math.cos(camera.az) - face.dr * Math.sin(camera.az);
    const direction = screenRight < -.08 ? -1 : 1;
    art.scale.set(state.height, state.height + breath, 1);
    art.position.set(motion.x, .12 + hover * (1 - fall) + motion.y - fall * .15, motion.z);
    art.material.rotation = reduce ? 0 : direction * (-fall * 1.25 + impact * .12 + (state.pose === "move" ? .10 : 0) + (state.floats ? breath : 0));
  }

  window.DBCHeroBoard = {create, play, update};
})();

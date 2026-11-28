/* Illustrated counters for the overhead board and the HTML fallback. */
(() => {
  const portraits = new Map([
    ["slenth", "slenth-medallion.webp"],
    ["piz", "piz-medallion.webp"],
    ["shalan", "shalan-medallion.webp"],
    ["leonen", "leonen-medallion.webp"],
    ["jokash", "jokash-medallion.webp"],
    ["ritchard", "ritchard-medallion.webp"]
  ]);
  const components = new URL("assets/", document.currentScript.src);
  const E=window.DBCEquipment;
  const faces = new Map();
  const discGeometry = new THREE.CylinderGeometry(.425,.451,.064,32);
  const faceGeometry = new THREE.PlaneGeometry(.91,.91).rotateX(-Math.PI/2);
  const marker = new THREE.Shape();
  marker.moveTo(0,-.48);
  marker.lineTo(.085,-.378);
  marker.lineTo(-.085,-.378);
  marker.closePath();
  const markerGeometry = new THREE.ShapeGeometry(marker).rotateX(-Math.PI/2);
  const markerMaterial = new THREE.MeshBasicMaterial({color:0xffe199,side:THREE.DoubleSide});
  const sides = new Map();

  const equippedHeroes = new Set(portraits.keys());
  const artworkLevel = (id,lvl) => equippedHeroes.has(id) ? Math.min(3,Math.max(1,lvl||1)) : 1;
  const portraitUrl = (id,lvl) => {
    if(!portraits.has(id))return null;
    const level=artworkLevel(id,lvl);
    return new URL(level===1?portraits.get(id):id+"-portrait-"+level+".webp",components).href;
  };
  const fullArt = (id,lvl,gear) => equippedHeroes.has(id) ?
    new URL(id+"-full-"+artworkLevel(id,gear?1:lvl)+".webp",components).href : null;
  const rgb = color => "#" + color.toString(16).padStart(6,"0");

  function circle(ctx,x,y,r) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
  }

  function fillCircle(ctx,x,y,r,fill) {
    circle(ctx,x,y,r);
    ctx.fillStyle=fill;
    ctx.fill();
  }

  function lettering(ctx,text,x,y,size) {
    ctx.font = size + 'px Georgia, "DejaVu Sans", serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(3,size*.062);
    ctx.strokeStyle = "#111919";
    ctx.strokeText(text,x,y);
    ctx.fillStyle = "#fff4d7";
    ctx.fillText(text,x,y);
  }

  function paint(ctx,glyph,color,heroId,portrait,parts=[]) {
    const center=128;
    const ring=ctx.createLinearGradient(30,12,230,248);
    for(const [at,shade] of [[0,"#fce7b0"],[.24,"#ad8553"],[.42,"#e8c997"],[.69,"#422c21"],[1,"#dab775"]]) ring.addColorStop(at,shade);
    ctx.clearRect(0,0,256,256);
    fillCircle(ctx,center,center,125,"#191715");
    fillCircle(ctx,center,center,121,ring);
    fillCircle(ctx,center,center,113,"#2a2420");
    fillCircle(ctx,center,center,109,rgb(color));
    fillCircle(ctx,center,center,98,"#161a1b");
    ctx.save();
    circle(ctx,center,center,94);
    ctx.clip();
    const inset=ctx.createRadialGradient(92,62,10,128,140,110);
    inset.addColorStop(0,rgb(color));
    inset.addColorStop(1,"#151d24");
    fillCircle(ctx,center,center,94,inset);
    if(portrait){ctx.drawImage(portrait,34,34,188,188);E.paint(ctx,parts,34,188)}
    else lettering(ctx,glyph,center,center+7,130);
    ctx.restore();
    circle(ctx,center,center,96);
    ctx.strokeStyle="#d8bd8c";
    ctx.lineWidth=3;
    ctx.stroke();
    if(heroId&&portrait){
      fillCircle(ctx,196,194,28,ring);
      fillCircle(ctx,196,194,24,"#242321");
      lettering(ctx,glyph,196,196,38);
    }
  }

  function face(piece,glyph,color){
    const custom=Boolean(piece.gear);
    const key=[piece.heroId||"",artworkLevel(piece.heroId,piece.lvl),glyph,color].join("/");
    if(!custom&&faces.has(key))return faces.get(key);
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=256;
    const ctx=canvas.getContext("2d");
    const map=new THREE.CanvasTexture(canvas);
    map.anisotropy=4;
    const material=new THREE.MeshBasicMaterial({map,alphaTest:.22});
    material.userData.custom=custom;
    const url=portraitUrl(piece.heroId,custom?1:piece.lvl);
    paint(ctx,glyph,color,piece.heroId);
    if(url)Promise.all([E.image(url),E.load(piece.heroId,piece.gear)]).then(([image,parts])=>{
      if(!image||material.userData.released)return;
      paint(ctx,glyph,color,piece.heroId,image,parts);
      map.needsUpdate=true;
    });
    if(!custom)faces.set(key,material);
    return material;
  }

  function release(material){
    if(!material.userData.custom)return;
    material.userData.released=true;
    material.map.dispose();
    material.dispose();
  }

  function create(piece,glyph,color){
    if(!sides.has(color)){
      sides.set(color,new THREE.MeshStandardMaterial({color,roughness:.7,metalness:.18}));
    }
    const body=new THREE.Group();
    const disc=new THREE.Mesh(discGeometry,sides.get(color));
    disc.position.y=.043;
    disc.castShadow=true;
    const top=new THREE.Mesh(faceGeometry,face(piece,glyph,color));
    top.position.y=.077;
    const direction=new THREE.Mesh(markerGeometry,markerMaterial);
    direction.visible=piece.t!=="P";
    direction.position.y=.09;
    // The board's existing, larger interaction proxy handles picking.
    for(const mesh of [disc,top,direction])mesh.raycast=()=>{};
    body.add(disc,top,direction);
    return {body,top,direction};
  }

  function update(token,piece,glyph,color){
    release(token.top.material);
    token.top.material=face(piece,glyph,color);
    token.direction.visible=piece.t!=="P";
  }

  function markup(piece,glyph,{color,hp,mini=false}={}){
    const url=portraitUrl(piece.heroId,piece.gear?1:piece.lvl);
    const edge=color==null?"":` style="--coin-edge:${rgb(color)}"`;
    const art=url?`<span class="coin-portrait"><img class="equipment-base" src="${url}" alt="" draggable="false">${E.markup(piece.heroId,piece.gear,"portrait")}</span>${glyph?`<i class="coin-role">${glyph}</i>`:""}`:`<i class="coin-glyph">${glyph}</i>`;
    const bar=hp==null?"":`<b class="coin-health"><i style="width:${Math.max(0,Math.min(1,hp))*100}%"></i></b>`;
    return `<span class="board-coin ${piece.side}${mini?" mini-coin":""}" aria-hidden="true"${edge}>${art}${bar}</span>`;
  }

  window.DBCBoardTokens={create,update,markup,fullArt,dispose:token=>release(token.top.material)};
})();

/* Three real mesh environments around the same unobstructed gameplay grid. */
(() => {
  const assetDir = new URL("assets/", document.currentScript.src);
  const loader = new THREE.TextureLoader().setCrossOrigin(undefined);
  const tileMaterials = new Map();
  const palettes = {
    foret: {air:0x1c2d29, floor:0x303e32, mottled:0x53613b, rim:0x354339, trim:0xb39762, tile:[0xbbba93,0x657b63], maps:[0,1]},
    volcan: {air:0x362324, floor:0x2a2528, mottled:0x493039, rim:0x383036, trim:0xc18d58, tile:[0x9b8084,0x59494e], maps:[3,3]},
    neige: {air:0x829fae, floor:0x9db8c3, mottled:0xcbd9df, rim:0x58717c, trim:0xc2dadd, tile:[0xc6d4da,0x7e9cae], maps:[0,2]}
  };
  const orb = new THREE.IcosahedronGeometry(1,1);
  const rock = new THREE.DodecahedronGeometry(1);
  const twig = new THREE.CylinderGeometry(.09,.15,1,7);
  const pine = new THREE.ConeGeometry(1,1,9);
  const spire = new THREE.CylinderGeometry(.06,.48,1,5);
  const drift = new THREE.SphereGeometry(1,12,7);
  const coordinateGeometry = new THREE.PlaneGeometry(8.6,8.6).rotateX(-Math.PI/2);
  const frameMaterials = new Map();
  const stoneGeometry = new THREE.BoxGeometry(.984,.20,.984);
  const position = new THREE.Object3D();
  const color = new THREE.Color();
  let coordinateMaterial;

  function random(seed) {
    return () => {
      seed = seed * 16807 % 2147483647;
      return (seed-1)/2147483646;
    };
  }

  function material(tint, extras) {
    return new THREE.MeshStandardMaterial({color:tint,roughness:.87,...extras});
  }

  function slabs(theme) {
    if(tileMaterials.has(theme))return tileMaterials.get(theme);
    const p=palettes[theme];
    const mats=p.tile.map((tint,i)=>{
      const map=loader.load(new URL("stone-"+p.maps[i]+".webp",assetDir).href);
      const m=material(tint,{map});
      map.anisotropy=4;
      return m;
    });
    tileMaterials.set(theme,mats);
    return mats;
  }

  function standing(x,z) {
    const d=Math.max(Math.abs(x),Math.abs(z));
    const amplitude=Math.min(1,Math.max(0,d-4.6)/3.4);
    return -.53+amplitude*(Math.sin(x*.7-z*.82)*.12+Math.sin(z*.6+x*.44)*.22);
  }

  function earth(p) {
    const geometry=new THREE.PlaneGeometry(78,78,78,78).rotateX(-Math.PI/2);
    const xyz=geometry.attributes.position,tints=[];
    const lo=new THREE.Color(p.floor),hi=new THREE.Color(p.mottled);
    for(let i=0;i<xyz.count;i++){
      const x=xyz.getX(i),z=xyz.getZ(i),y=standing(x,z);
      xyz.setY(i,y);
      const factor=.40+.21*Math.sin(x*1.72+z*.93)+.20*Math.sin(x*.33-z*1.48);
      color.copy(lo).lerp(hi,factor);
      tints.push(color.r,color.g,color.b);
    }
    geometry.setAttribute("color",new THREE.Float32BufferAttribute(tints,3));
    geometry.computeVertexNormals();
    const floor=new THREE.Mesh(geometry,material(0xffffff,{vertexColors:true}));
    floor.receiveShadow=true;
    return floor;
  }

  function beveled(width, depth, height, bevel) {
    const shape=new THREE.Shape();
    shape.moveTo(-width/2,-depth/2);shape.lineTo(width/2,-depth/2);
    shape.lineTo(width/2,depth/2);shape.lineTo(-width/2,depth/2);shape.closePath();
    return new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,steps:1}).rotateX(-Math.PI/2);
  }

  const lowerFrame=beveled(9.28,9.28,.25,.12);
  const upperFrame=beveled(8.89,8.89,.10,.05);
  const fineRail=new THREE.BoxGeometry(.035,.022,8.64);
  const cornerPin=new THREE.CylinderGeometry(.085,.12,.07,8);

  function board(group,theme,tiles) {
    const p=palettes[theme];
    if(!frameMaterials.has(theme))frameMaterials.set(theme,{
      dark:material(p.rim), top:material(p.rim,{roughness:.75}),
      metal:material(p.trim,{roughness:.42,metalness:.18})
    });
    const mats=frameMaterials.get(theme);
    function add(geometry,mat,x,y,z){
      const m=new THREE.Mesh(geometry,mat);m.position.set(x,y,z);
      m.receiveShadow=true;group.add(m);return m;
    }
    add(lowerFrame,mats.dark,0,-.32,0);
    add(upperFrame,mats.top,0,.033,0);
    for(const side of [-1,1]){
      add(fineRail,mats.metal,side*4.32,.221,0);
      add(fineRail,mats.metal,0,.221,side*4.32).rotation.y=Math.PI/2;
      for(const z of [-4.32,4.32])add(cornerPin,mats.metal,side*4.32,.22,z).rotation.y=Math.PI/8;
    }
    const surface=slabs(theme);
    for(let r=0;r<8;r++)for(let c=0;c<8;c++){
      const tile=add(stoneGeometry,surface[(r+c)%2],c-3.5,.1,r-3.5);
      tile.userData.cell={r,c};
      tiles.push(tile);
    }
    if(!coordinateMaterial)coordinateMaterial=makeCoordinates();
    add(coordinateGeometry,coordinateMaterial,0,.226,0);
  }

  function makeCoordinates(){
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=1024;
    const ctx=canvas.getContext("2d");
    ctx.font="bold 22px system-ui";
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    ctx.fillStyle="#f1d8aa";
    for(let i=0;i<8;i++){
      const at=95+i*119;
      ctx.fillText(String.fromCharCode(97+i),at,1004);
      ctx.fillText(String(8-i),19,at);
    }
    return new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false});
  }

  function cluster(items, x, y, z, sx, sy, sz, tint, yaw=0, tilt=0) {
    items.push({x,y,z,sx,sy,sz,tint,yaw,tilt});
  }

  function batches(group, geometry, items, extras) {
    if(!items.length)return;
    const mesh=new THREE.InstancedMesh(geometry,material(0xffffff,extras),items.length);
    for(const [i,o] of items.entries()){
      position.position.set(o.x,o.y,o.z);
      position.rotation.set(0,o.yaw,o.tilt);
      position.scale.set(o.sx,o.sy,o.sz);
      position.updateMatrix();
      mesh.setMatrixAt(i,position.matrix);
      mesh.setColorAt(i,color.set(o.tint));
    }
    mesh.frustumCulled=false;
    mesh.receiveShadow=true;
    group.add(mesh);
  }

  function surrounds(group,theme,R){
    const leaves=[], bark=[], stones=[], peaks=[], frost=[], lights=[];
    const woodland=[0x244e3e,0x3a6850,0x5c7842,0x365c58,0x75874c];
    const snow=[0x829fad,0xbdd5df,0xd9e5e9,0xa1b9c3];
    const ember=[0x803736,0xba5143,0xde8050,0x742928];
    function edge(count,near,far,fn){
      for(let i=0;i<count;i++){
        const a=(i/count+R()/count)*Math.PI*2;
        const radius=(near+(far-near)*R())/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)));
        const x=Math.cos(a)*radius,z=Math.sin(a)*radius;
        fn(x,standing(x,z),z,R());
      }
    }
    edge(32,5.3,9.8,(x,y,z,s)=>{
      if(theme==="volcan"){
        cluster(peaks,x,y+.6+s*.7,z,.78+s*.42,1.4+s*2.1,.82+s*.38,0x363039,s*9,(s-.45)*.49);
        cluster(stones,x+.34,y+.25,z-.17,.62,.43,.50,0x695258,s*9);
        if(s>.2)cluster(lights,x+.72,y+.15,z-.35,.38,.07,.20,ember[Math.floor(s*4)],s*4);
      }else{
        const snowy=theme==="neige",h=1.35+s*1.02;
        cluster(bark,x,y+h*.42,z,1+s*.5,h,1+s*.5,snowy?0x4c5258:0x442e24,s*4,(s-.5)*.23);
        if(snowy){
          for(let row=0;row<3;row++){
            const radius=(1.01-row*.22)*(.74+s*.25);
            cluster(peaks,x,y+h*.74+row*.43,z,radius,1.35-row*.10,radius,0x587786,s*6);
            cluster(peaks,x,y+h*.74+.28+row*.43,z,radius*.79,.88,radius*.79,snow[(row+1)%4],s*6);
          }
        }else{
          for(let k=0;k<5;k++){
            const a=s*7+k*Math.PI*2/5;
            const radius=k===4?.12:.52;
            cluster(leaves,x+Math.cos(a)*radius,y+h+.26+(k%2)*.22,z+Math.sin(a)*radius,
              .64+s*.24,.53+s*.18,.68+s*.20,woodland[(k+Math.floor(s*5))%5],a);
          }
        }
      }
    });

    edge(54,4.9,7.9,(x,y,z,s)=>{
      const tint=theme==="volcan"?0x5a4449:theme==="neige"?0xa9c2cb:0x505e4b;
      cluster(stones,x,y+.09,z,.16+s*.39,.10+s*.21,.18+s*.33,tint,s*8);
      if(theme==="volcan")cluster(lights,x-.17,y+.04,z+.33,.43+s*.55,.029,.16+s*.21,ember[Math.floor(s*4)],s*14);
      else cluster(frost,x+.23,y+.08,z+.15,.27+s*.21,.06+s*.10,.23+s*.21,
        theme==="neige"?snow[Math.floor(s*4)]:woodland[Math.floor(s*5)],s*4);
    });

    if(theme==="volcan"){
      // Incandescent channel, made from overlapping shallow pools and ripples.
      for(let i=0;i<44;i++){
        const z=(i-22)*.33,x=6.48+Math.sin(z*.60)*.85;
        const y=standing(x,z);
        cluster(lights,x,y+.05,z,.42+R()*.21,.047,.36,ember[i%4],R());
      }
    }else if(theme==="neige"){
      edge(14,5.08,6.8,(x,y,z,s)=>{
        cluster(peaks,x,y+.35,z,.33,.85+s*.89,.32,0x82b6cf,s*7,.40);
        cluster(peaks,x+.20,y+.15,z-.14,.17,.47,.21,0xb8dce7,s*9,-.32);
      });
    }else{
      // Warm lantern pools on the four corners outside the board's rails.
      for(const x of [-4.75,4.75])for(const z of [-4.75,4.75]){
        const y=standing(x,z);
        cluster(stones,x,y+.11,z,.25,.21,.25,0x5e5940);
        cluster(bark,x,y+.31,z,1.01,.57,1.01,0x574633);
        cluster(lights,x,y+.62,z,.14,.21,.14,0xf0c47b);
        cluster(stones,x,y+.82,z,.23,.11,.23,0x54483d,.8);
      }
    }
    batches(group,orb,leaves);
    batches(group,twig,bark);
    batches(group,rock,stones);
    batches(group,theme==="neige"?pine:spire,peaks);
    batches(group,drift,frost);
    batches(group,rock,lights,{emissive:theme==="volcan"?0xec4420:0xffbd5a,emissiveIntensity:.46});
  }

  function build(world,theme,tiles){
    const sceneSet=new THREE.Group();
    sceneSet.name="Terrain "+theme;
    const floor=earth(palettes[theme]);
    floor.userData.disposeWithTerrain=true;
    sceneSet.add(floor);
    board(sceneSet,theme,tiles);
    surrounds(sceneSet,theme,random(223+theme.length*11));
    world.add(sceneSet);
    return sceneSet;
  }

  function dispose(sceneSet){
    if(!sceneSet)return;
    sceneSet.traverse(mesh=>{
      if(mesh.isInstancedMesh){mesh.material.dispose();mesh.dispose()}
      else if(mesh.userData.disposeWithTerrain){mesh.geometry.dispose();mesh.material.dispose()}
    });
  }

  window.DBCBoardScenery={build,dispose,palettes};
})();

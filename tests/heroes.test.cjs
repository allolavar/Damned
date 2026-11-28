const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {test} = require("node:test");
const vm = require("node:vm");

const sandbox = {document:{currentScript:{src:"https://example.test/prototype/heroes.js"}}, window:{}, URL};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../prototype/heroes.js"),"utf8"), sandbox);
const H = sandbox.window.DBCHeroes;

const pawn = (id, c, side = "w") => ({id, c, r:6, side, t:"P", lvl:1, hp:8, max:8, atk:3});
const queen = {hp:18, atk:11};

test("only playable heroes are assigned to their starting pawns", () => {
  const slenth = pawn(1,4), piz = pawn(2,3), generic = pawn(3,2);
  H.place([slenth,piz,generic]);
  assert.equal(slenth.heroId,"slenth");
  assert.equal(piz.heroId,"piz");
  assert.equal(piz.heroXp,0);
  assert.equal(generic.heroId,undefined);
});

test("each credited elimination grants the existing level bonus up to level three", () => {
  const slenth = pawn(1,4);
  H.place([slenth]);
  slenth.hp = 4;
  assert.equal(H.awardElimination(slenth),true);
  assert.equal(slenth.heroXp,1);
  assert.equal(slenth.lvl,2);
  assert.equal(slenth.hp,6);
  assert.equal(slenth.max,10);
  assert.equal(slenth.atk,4);
  assert.equal(H.awardElimination(slenth),true);
  assert.equal(H.awardElimination(slenth),false);
  assert.equal(slenth.lvl,3);
  assert.equal(slenth.heroXp,2);
});

test("promotion preserves the hero and carries the level bonus into the new role", () => {
  const piz = pawn(2,3);
  H.place([piz]);
  H.awardElimination(piz);
  assert.equal(H.promotePawn(piz,queen),false);
  piz.r = 0;
  assert.equal(H.promotePawn(piz,queen),true);
  assert.equal(piz.t,"Q");
  assert.equal(piz.heroId,"piz");
  assert.equal(piz.heroXp,1);
  assert.equal(piz.max,20);
  assert.equal(piz.atk,12);
  assert.equal(H.promotePawn(piz,queen),false);
});

test("promotion of a generic pawn still resets its level", () => {
  const generic = pawn(3,2,"b");
  H.awardElimination(generic);
  generic.r = 7;
  H.promotePawn(generic,queen);
  assert.equal(generic.lvl,1);
  assert.equal(generic.max,18);
  assert.equal(generic.atk,11);
});

test("victory plays once per surviving hero of the winning side", () => {
  const slenth = pawn(1,4), piz = pawn(2,3), generic = pawn(3,2);
  H.place([slenth,piz,generic]);
  piz.side = "b";
  const battle = {winner:"w", pieces:[slenth,piz,generic], fx:[]};
  assert.equal(H.victory(battle),true);
  assert.equal(H.victory(battle),false);
  assert.equal(battle.fx.length,1);
  assert.equal(battle.fx[0].heroId,"slenth");
  assert.equal(battle.fx[0].type,"victory");
});

test("both playable heroes have a WebP for every declared pose", () => {
  for (const id of Object.keys(H.roster).filter(id=>!H.roster[id].tokenOnly)) {
    for (const pose of H.poses) {
      const asset = path.join(__dirname,`../prototype/assets/heroes/${id}-${pose}.webp`);
      const bytes = fs.readFileSync(asset);
      assert.equal(bytes.toString("ascii",8,12),"WEBP",asset);
    }
  }
});


test("the token board assigns all six heroes to distinct first-line squares", () => {
  const pawns=Array.from({length:8},(_,c)=>pawn(c+1,c));
  H.place(pawns,{tokens:true});
  const placed=pawns.filter(piece=>piece.heroId);
  assert.equal(placed.length,6);
  for(const piece of placed){
    assert.equal(piece.c,H.roster[piece.heroId].startFile);
    assert.equal(piece.t,"P");
    for(const level of [1,2,3]){
      const filename=path.join(__dirname,`../prototype-3d/assets/${piece.heroId}-full-${level}.webp`);
      assert.equal(fs.readFileSync(filename).toString("ascii",8,12),"WEBP");
      const suffix=level===1?"medallion":`portrait-${level}`;
      const portrait=path.join(__dirname,`../prototype-3d/assets/${piece.heroId}-${suffix}.webp`);
      assert.equal(fs.readFileSync(portrait).toString("ascii",8,12),"WEBP");
    }
  }
});

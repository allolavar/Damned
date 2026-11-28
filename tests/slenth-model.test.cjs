const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {test} = require("node:test");

const bytes = fs.readFileSync(path.join(__dirname, "../prototype-3d/assets/slenth-trial.glb"));

test("the Slenth GLB includes weighted geometry and every gameplay animation", () => {
  assert.equal(bytes.toString("ascii", 0, 4), "glTF");
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const manifest = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
  assert.equal(manifest.skins.length, 1);
  const joints = manifest.skins[0].joints.map(index => manifest.nodes[index].name);
  for (const joint of ["Hips", "Spine", "Chest", "Neck", "Head", "Hand.L", "Hand.R", "Shin.L", "Shin.R"]) {
    assert.ok(joints.includes(joint), joint);
  }
  for (const mesh of manifest.meshes) {
    for (const primitive of mesh.primitives) {
      assert.ok(Number.isInteger(primitive.attributes.JOINTS_0));
      assert.ok(Number.isInteger(primitive.attributes.WEIGHTS_0));
    }
  }
  for (const name of ["idle", "move", "attack", "hit", "death", "skill", "promotion", "victory"]) {
    const clip = manifest.animations.find(animation => animation.name === name);
    assert.ok(clip?.channels.some(channel => channel.target.path === "rotation"), name);
  }
  assert.ok(bytes.length < 250_000, "GLB size budget");
});

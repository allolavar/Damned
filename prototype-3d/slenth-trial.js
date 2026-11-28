/* Optional skinned Slenth, drawn in the existing board scene. */
(() => {
  const directory = new URL("./", document.currentScript.src);
  const fallbackRequested = new URLSearchParams(location.search).get("slenth") === "sprite";
  let asset;
  const preparedMaterials = new WeakSet();

  function loadAsset() {
    if (fallbackRequested || !window.THREE?.GLTFLoader || !THREE.SkeletonUtils) {
      return Promise.resolve(null);
    }
    asset ??= import(new URL("vendor/meshopt_decoder.1.3.0.mjs", directory).href)
      .then(({MeshoptDecoder}) => new THREE.GLTFLoader()
        .setMeshoptDecoder(MeshoptDecoder)
        .loadAsync(new URL("assets/slenth-trial.glb", directory).href))
      .catch(error => {
        console.info("Slenth 3D indisponible, utilisation du sprite.", error.message);
        return null;
      });
    return asset;
  }

  function attach(state) {
    const mount = new THREE.Group();
    mount.name = "Slenth 3D mount";
    mount.visible = false;
    loadAsset().then(gltf => {
      if (!gltf || state.disposed) return;
      const model = THREE.SkeletonUtils.clone(gltf.scene);
      model.scale.setScalar(.76);
      model.traverse(object => {
        if (!object.isMesh) return;
        object.castShadow = true;
        object.frustumCulled = false; // Bounds of the rest pose exclude animated limbs.
        object.raycast = () => {}; // The combat square keeps its normal hit target.
        for (const material of [object.material].flat()) {
          if (preparedMaterials.has(material)) continue;
          preparedMaterials.add(material);
          // The existing board is rendered in linear output. Adapt this
          // asset to that lighting without recoloring the environment.
          const brighter = material.color.clone().convertLinearToSRGB();
          material.color.lerp(brighter,.78);
          material.emissive.copy(material.color);
          material.emissiveIntensity = .13;
        }
      });
      mount.add(model);
      state.model = {
        model, mount, mixer: new THREE.AnimationMixer(model),
        clips: new Map(gltf.animations.map(clip => [clip.name, clip])),
        action: null, currentPose: null, currentRevision: null, yaw: .42
      };
      mount.visible = true;
      state.art.visible = false;
    });
    return mount;
  }

  function step(state, {dt, face, motion, reduce, death}) {
    const item = state.model;
    if (!item) return;
    const pose = death ? "death" : state.pose;
    if (item.currentPose !== pose || item.currentRevision !== state.poseRevision) {
      const clip = item.clips.get(pose);
      if (clip) {
        const action = item.mixer.clipAction(clip);
        if (item.action && item.action !== action) item.action.fadeOut(.08);
        action.reset().setLoop(pose === "idle" ? THREE.LoopRepeat : THREE.LoopOnce, pose === "idle" ? Infinity : 1);
        action.clampWhenFinished = pose !== "idle";
        action.setEffectiveTimeScale(state.duration && pose !== "idle" ? clip.duration / state.duration : 1);
        if (reduce) action.time = pose === "death" ? clip.duration : pose === "idle" ? 0 : clip.duration * .38;
        else action.fadeIn(.08);
        action.play();
        item.action = action;
      }
      item.currentPose = pose;
      item.currentRevision = state.poseRevision;
    }
    if (pose === "move" || pose === "attack") item.yaw = Math.atan2(face.dc, face.dr);
    const delta = Math.atan2(Math.sin(item.yaw - item.mount.rotation.y), Math.cos(item.yaw - item.mount.rotation.y));
    item.mount.rotation.y += delta * (reduce ? 1 : Math.min(1,dt*18));
    item.mount.position.set(motion.x,.165 + motion.y,motion.z);
    item.mixer.update(reduce ? 0 : dt);
  }

  function dispose(state) {
    state.disposed = true;
    if (!state.model) return;
    const {mixer, model, mount} = state.model;
    mixer.stopAllAction();
    mixer.uncacheRoot(model);
    mount.remove(model);
  }

  window.DBCSlenthTrial = {attach, step, dispose};
})();

// 振った強さで出る「技」。強さは、剣の向きの変わる速さ(ラジアン/秒)で決める。
// 画面側だけで計算するので、iPhoneからは今までの傾きデータだけで足りる。
import * as THREE from '../lib/three.module.js';

const LEVELS = [
  { name: 'ざんっ！', color: 0x66e0ff, size: 1.0, life: 0.35 },
  { name: 'はやい！！', color: 0xffe14d, size: 1.5, life: 0.45 },
  { name: 'すごい！！！', color: 0xff4df0, size: 2.3, life: 0.65 },
];

export function createEffects(scene, sword, labelEl, params) {
  const th = [Number(params.get('t1') || 4), Number(params.get('t2') || 7.5), Number(params.get('t3') || 11)];
  const slashes = [];
  const prev = new THREE.Quaternion().copy(sword.quaternion);
  let omega = 0, peak = 0, cooldown = 0, lastTip = new THREE.Vector3(), haveTip = false;
  let armed = true;                        // 1回振るごとに1回だけ技を出す（振りおわって速さが落ちるまで次は出さない）
  const vel = new THREE.Vector3();         // 剣先の動きの向き（少しならして、1コマのぶれに引っぱられないようにする）
  const instV = new THREE.Vector3();
  const tmp = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), x = new THREE.Vector3();
  const arcGeo = new THREE.RingGeometry(0.55, 0.62, 48, 1, 0, Math.PI * 0.9);

  function spawn(level) {
    const L = LEVELS[level];
    sword.getWorldPosition(tmp);
    b.set(0, 1, 0).applyQuaternion(sword.quaternion);
    const tip = tmp.clone().addScaledVector(b, 0.88);
    d.copy(tip).sub(lastTip).normalize();
    n.crossVectors(b, d);
    if (n.lengthSq() < 1e-6) n.set(0, 0, 1);
    n.normalize();
    const y = b.clone().normalize();
    x.crossVectors(y, n).normalize();
    const mat = new THREE.Matrix4().makeBasis(x, y, n);
    const mesh = new THREE.Mesh(arcGeo, new THREE.MeshBasicMaterial({
      color: L.color, transparent: true, opacity: 1, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    mesh.quaternion.setFromRotationMatrix(mat);
    mesh.position.copy(tmp).addScaledVector(b, 0.45);
    mesh.scale.setScalar(L.size);
    scene.add(mesh);
    slashes.push({ mesh, age: 0, life: L.life, vel: new THREE.Vector3(0, 0, -(2 + level * 2)), grow: 1.2 + level * 0.5 });
    if (level >= 1) {
      // 強いときは同じ形をもう1枚(ずらして)重ねる
      const m2 = mesh.clone(); m2.material = mesh.material.clone(); m2.scale.multiplyScalar(0.8); m2.rotateZ(0.12); scene.add(m2);
      slashes.push({ mesh: m2, age: 0, life: L.life, vel: new THREE.Vector3(0, 0, -(3 + level * 2)), grow: 1.0 + level * 0.4 });
    }
    labelEl.textContent = L.name;
    labelEl.style.color = '#' + L.color.toString(16).padStart(6, '0');
    labelEl.style.opacity = 1; labelEl.style.transform = `scale(${1 + level * 0.35})`;
    labelEl._t = 0.7;
  }

  const api = {
    onSlash: null,
    thresholds: th,
    get omega() { return omega; }, get peak() { return peak; },
    update(dt) {
      // 剣の向きの変わる速さ
      const ang = 2 * Math.acos(Math.min(1, Math.abs(prev.dot(sword.quaternion))));
      const inst = dt > 0 ? ang / dt : 0;
      omega += (inst - omega) * Math.min(1, dt * 25);
      prev.copy(sword.quaternion);
      peak = Math.max(peak * Math.exp(-dt * 0.5), omega);
      sword.getWorldPosition(tmp);
      b.set(0, 1, 0).applyQuaternion(sword.quaternion);
      const tipNow = tmp.clone().addScaledVector(b, 0.88);
      if (haveTip && dt > 0) { instV.copy(tipNow).sub(lastTip).divideScalar(dt); vel.lerp(instV, 1 - Math.exp(-dt * 30)); }
      cooldown -= dt;
      if (omega < th[0] * 0.55) armed = true;          // 速さが落ちたら、つぎの1振りを受けつける
      if (cooldown <= 0 && armed) {
        const level = omega >= th[2] ? 2 : omega >= th[1] ? 1 : omega >= th[0] ? 0 : -1;
        if (level >= 0 && haveTip) {
          d.copy(vel).normalize();                     // spawn() が使う向き
          spawn(level); cooldown = 0.3; armed = false;
          // 横ぎり/たてぎり: 剣先が左右に動いたなら「よこ」、上下・前後(ふりおろし)に動いたなら「たて」
          const ax = Math.abs(vel.x), ay = Math.hypot(vel.y, vel.z);
          const axis = ax > ay ? 'h' : 'v';
          if (api.onSlash) api.onSlash({ level, dir: vel.clone().normalize(), omega, x: tmp.x, axis });
        }
      }
      lastTip.copy(tipNow); haveTip = true;
      for (let i = slashes.length - 1; i >= 0; i--) {
        const s = slashes[i]; s.age += dt;
        const k = s.age / s.life;
        if (k >= 1) { scene.remove(s.mesh); s.mesh.material.dispose(); slashes.splice(i, 1); continue; }
        s.mesh.material.opacity = 1 - k;
        s.mesh.scale.multiplyScalar(1 + s.grow * dt);
        s.mesh.position.addScaledVector(s.vel, dt);
      }
      if (labelEl._t > 0) { labelEl._t -= dt; if (labelEl._t <= 0) labelEl.style.opacity = 0; }
    },
  };
  return api;
}

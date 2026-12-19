// 一人称の「剣だけ」シーン。外から setTarget(quaternion) で向きを渡す。
import * as THREE from '../lib/three.module.js';

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1020);
  scene.fog = new THREE.Fog(0x0b1020, 6, 30);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 60);
  camera.position.set(0, 1.4, 0);

  scene.add(new THREE.HemisphereLight(0xbcd4ff, 0x203040, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(2, 4, 1);
  scene.add(sun);

  // ゆか と まわりの目じるし（剣が動いたのが分かりやすいように）
  const floor = new THREE.GridHelper(60, 60, 0x4a6fa5, 0x23324d);
  scene.add(floor);
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x3a4a6b, roughness: 0.8 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const h = 1.5 + (i % 3);
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, h, 0.6), pillarMat);
    p.position.set(Math.sin(a) * 8, h / 2, -Math.cos(a) * 8);
    scene.add(p);
  }

  // 剣（つかの中心が回転の中心。刃は +y 方向）
  const swords = [];
  function addSword(x, steelColor = 0xdfe8f5, guardColor = 0xd9a928) {
    const sword = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: steelColor, metalness: 0.35, roughness: 0.35, emissive: 0x2a3550 });
    const gold = new THREE.MeshStandardMaterial({ color: guardColor, metalness: 0.8, roughness: 0.35 });
    const leather = new THREE.MeshStandardMaterial({ color: 0x5a2f1a, roughness: 0.9 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.8, 0.016), steel);
    blade.position.y = 0.4 + 0.04;
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0, 0.0495, 0.1, 4), steel);
    tip.rotation.y = Math.PI / 4; tip.scale.set(1, 1, 0.23);
    tip.position.y = 0.84 + 0.05;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.035, 0.05), gold);
    guard.position.y = 0.0175;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 12), leather);
    grip.position.y = -0.1;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), gold);
    pommel.position.y = -0.21;
    sword.add(blade, tip, guard, grip, pommel);
    sword.position.set(x, 0.85, -0.85);       // 目の前の右下(または左下)あたりに持っている感じ
    scene.add(sword);
    const o = { sword, target: new THREE.Quaternion(), current: new THREE.Quaternion(), setTarget(q) { o.target.copy(q); } };
    swords.push(o);
    return o;
  }
  const main = addSword(0.28);
  let smooth = 40;   // 大きいほど素直(遅れが少ない)、小さいほどなめらか
  let onFrame = null;

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();

  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    if (onFrame) onFrame(dt, now);
    for (const o of swords) {
      if (smooth > 0) o.current.slerp(o.target, 1 - Math.exp(-dt * smooth)); else o.current.copy(o.target);
      o.sword.quaternion.copy(o.current);
    }
    renderer.render(scene, camera);
  });

  return {
    setTarget(q) { main.setTarget(q); },
    addSword,
    setSmooth(v) { smooth = v; },
    set onFrame(fn) { onFrame = fn; },
    sword: main.sword, target: main.target, scene,
  };
}

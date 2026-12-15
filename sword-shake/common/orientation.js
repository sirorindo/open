// DeviceOrientation(alpha/beta/gamma) を three.js の向き(クォータニオン)に直す計算。
// 画面がタテのまま、スマホの「上のふち」が剣の先になる持ち方を前提にしています。
import * as THREE from '../lib/three.module.js';

const DEG = Math.PI / 180;
// 地図の座標(東・北・上)を three.js の座標(右・上・手前)に直す: x軸まわりに -90度
const ENU_TO_THREE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

export function quatFromOrientation(alpha, beta, gamma, out = new THREE.Quaternion()) {
  // W3C の決まり: R = Rz(alpha) * Rx(beta) * Ry(gamma)  → three.js の Euler 'ZXY'
  const e = new THREE.Euler(beta * DEG, gamma * DEG, alpha * DEG, 'ZXY');
  out.setFromEuler(e);
  return out.premultiply(ENU_TO_THREE);
}

// いまの向きの「前」にあたる方向を、画面の正面(-z)に合わせるための、たて軸まわりの回転を返す
export function yawOffsetFor(q) {
  const blade = new THREE.Vector3(0, 1, 0).applyQuaternion(q);       // 剣の先
  const back = new THREE.Vector3(0, 0, -1).applyQuaternion(q);       // スマホの裏側
  const f = Math.hypot(blade.x, blade.z) > 0.5 ? blade : back;       // 剣が立っているときは裏側を「前」とみなす
  const heading = Math.atan2(f.x, -f.z);                             // 正面(-z)からのずれ
  return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -heading);
}

// iPhoneの傾きを、同じWi-Fiの中のPC画面に中継する小さなサーバー。
//  - http  :8080  … PC自身が画面(ビューア)を開く用 / iPhoneに「証明書」を渡す用
//  - https :8443  … iPhoneが開く用（iOSの動きセンサーは https でないと許可できないため）
//  - どちらも /ws に WebSocket をつなぎ、届いたメッセージを他の全員にそのまま配る
// インターネットには出ません（ルーターのポート開放をしない限り、家の外からは届きません）。
'use strict';
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const forge = require('node-forge');
const { WebSocketServer } = require('ws');

const HTTP_PORT = Number(process.env.HTTP_PORT || 8080);
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 8443);
const ROOT = path.resolve(__dirname, '..');           // sword-shake フォルダ
const CERT_DIR = path.join(__dirname, 'certs');

// ---------- 家のWi-FiでのPCのIPアドレスをさがす ----------
function lanIPs() {
  if (process.env.LAN_IP) return process.env.LAN_IP.split(',');   // うまく見つからないとき用に手で指定できる
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) out.push(i.address);
  }
  // 家庭用のアドレス(192.168.x.x など)を先に
  return out.sort((a, b) => Number(/^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))/.test(b)) - Number(/^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))/.test(a)));
}

// ---------- 証明書づくり（自分専用の「認証局」→ サーバー証明書） ----------
const pki = forge.pki, asn1 = forge.asn1;
function rsaPair() {
  const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const priv = pki.privateKeyFromPem(privateKey.export({ type: 'pkcs1', format: 'pem' }));
  return { privateKey: priv, publicKey: pki.setRsaPublicKey(priv.n, priv.e) };
}
const ipBytes = (s) => String.fromCharCode(...s.split('.').map(Number));
// 認証局が「この住所の証明書しか発行できない」ように制限する(万一盗まれても悪用されにくい)
function nameConstraintsDer() {
  const ctx = (tag, bytes) => asn1.create(asn1.Class.CONTEXT_SPECIFIC, tag, false, bytes);
  const subtree = (gn) => asn1.create(asn1.Class.UNIVERSAL, asn1.Type.SEQUENCE, true, [gn]);
  const net = (addr, mask) => subtree(ctx(7, ipBytes(addr) + ipBytes(mask)));
  const permitted = asn1.create(asn1.Class.CONTEXT_SPECIFIC, 0, true, [
    net('10.0.0.0', '255.0.0.0'), net('172.16.0.0', '255.240.0.0'),
    net('192.168.0.0', '255.255.0.0'), net('127.0.0.1', '255.255.255.255'),
    subtree(ctx(2, 'localhost')),
  ]);
  return asn1.toDer(asn1.create(asn1.Class.UNIVERSAL, asn1.Type.SEQUENCE, true, [permitted])).getBytes();
}
function randSerial() { return '01' + forge.util.bytesToHex(forge.random.getBytesSync(8)); }

function ensureCA() {
  const keyF = path.join(CERT_DIR, 'ca.key.pem'), crtF = path.join(CERT_DIR, 'ca.crt.pem');
  if (fs.existsSync(keyF) && fs.existsSync(crtF)) {
    const crt = pki.certificateFromPem(fs.readFileSync(crtF, 'utf8'));
    if (crt.validity.notAfter.getTime() > Date.now() + 30 * 864e5) return { key: pki.privateKeyFromPem(fs.readFileSync(keyF, 'utf8')), crt };
  }
  console.log('・自分専用の認証局をつくっています（最初の1回だけ）…');
  const kp = rsaPair(), c = pki.createCertificate();
  c.publicKey = kp.publicKey; c.serialNumber = randSerial();
  c.validity.notBefore = new Date(Date.now() - 864e5);
  c.validity.notAfter = new Date(Date.now() + 5 * 365 * 864e5);
  const attrs = [{ name: 'commonName', value: 'sword-shake home CA' }, { name: 'organizationName', value: 'sword-shake (home only)' }];
  c.setSubject(attrs); c.setIssuer(attrs);
  c.setExtensions([
    { name: 'basicConstraints', cA: true, critical: true },
    { name: 'keyUsage', keyCertSign: true, cRLSign: true, critical: true },
    { id: '2.5.29.30', critical: true, value: nameConstraintsDer() },
    { name: 'subjectKeyIdentifier' },
  ]);
  c.sign(kp.privateKey, forge.md.sha256.create());
  fs.mkdirSync(CERT_DIR, { recursive: true });
  fs.writeFileSync(keyF, pki.privateKeyToPem(kp.privateKey), { mode: 0o600 });
  fs.writeFileSync(crtF, pki.certificateToPem(c));
  return { key: kp.privateKey, crt: c };
}

function ensureServerCert(ca, ips) {
  const keyF = path.join(CERT_DIR, 'server.key.pem'), crtF = path.join(CERT_DIR, 'server.crt.pem');
  const want = ['127.0.0.1', ...ips].sort().join(',');
  const stamp = path.join(CERT_DIR, 'server.ips.txt');
  if (fs.existsSync(keyF) && fs.existsSync(crtF) && fs.existsSync(stamp) && fs.readFileSync(stamp, 'utf8') === want) {
    const crt = pki.certificateFromPem(fs.readFileSync(crtF, 'utf8'));
    if (crt.validity.notAfter.getTime() > Date.now() + 14 * 864e5) return { key: fs.readFileSync(keyF), cert: fs.readFileSync(crtF) + pki.certificateToPem(ca.crt) };
  }
  console.log('・このPCのアドレス用の証明書をつくっています…', ips.join(', '));
  const kp = rsaPair(), c = pki.createCertificate();
  c.publicKey = kp.publicKey; c.serialNumber = randSerial();
  c.validity.notBefore = new Date(Date.now() - 864e5);
  c.validity.notAfter = new Date(Date.now() + 365 * 864e5);   // iOSは長すぎる証明書をきらうので1年
  c.setSubject([{ name: 'commonName', value: 'sword-shake server' }]);
  c.setIssuer(ca.crt.subject.attributes);
  const altNames = [{ type: 2, value: 'localhost' }, { type: 7, ip: '127.0.0.1' }, ...ips.map((ip) => ({ type: 7, ip }))];
  c.setExtensions([
    { name: 'basicConstraints', cA: false },
    { name: 'keyUsage', digitalSignature: true, keyEncipherment: true, critical: true },
    { name: 'extKeyUsage', serverAuth: true },
    { name: 'subjectAltName', altNames },
    { name: 'authorityKeyIdentifier', keyIdentifier: ca.crt.generateSubjectKeyIdentifier().getBytes() },
  ]);
  c.sign(ca.key, forge.md.sha256.create());
  const keyPem = pki.privateKeyToPem(kp.privateKey), crtPem = pki.certificateToPem(c);
  fs.writeFileSync(keyF, keyPem, { mode: 0o600 }); fs.writeFileSync(crtF, crtPem); fs.writeFileSync(stamp, want);
  return { key: keyPem, cert: crtPem + pki.certificateToPem(ca.crt) };
}

// ---------- 画面やページを配る（sword-shake フォルダの中だけ） ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png' };
function serveStatic(req, res, caPem) {
  const u = new URL(req.url, 'http://x');
  let p = decodeURIComponent(u.pathname);
  if (p === '/') { res.writeHead(302, { Location: '/own/start.html' }); return res.end(); }
  if (p === '/info') {   // 入口ページ(start.html)が、PCのIPアドレスを知るための情報
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ ips: lanIPs(), httpPort: HTTP_PORT, httpsPort: HTTPS_PORT }));
  }
  if (p === '/ca.crt') {   // iPhoneに入れる「認証局」の証明書
    res.writeHead(200, { 'Content-Type': 'application/x-x509-ca-cert', 'Content-Disposition': 'attachment; filename="sword-shake-ca.crt"' });
    return res.end(caPem);
  }
  const file = path.resolve(ROOT, '.' + p);
  const rel = path.relative(ROOT, file).split(path.sep);
  const blocked = !file.startsWith(ROOT + path.sep) || rel.some((s) => s === 'certs' || s === 'node_modules' || s.startsWith('.')) || rel.join('/') === 'own/server.js';
  if (blocked || !TYPES[path.extname(file)]) { res.writeHead(404); return res.end('not found'); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)], 'Cache-Control': 'no-store' });
    res.end(buf);
  });
}

// ---------- 起動 ----------
const ips = lanIPs();
const ca = ensureCA();
const tls = ensureServerCert(ca, ips);
const caPem = pki.certificateToPem(ca.crt);
const handler = (req, res) => serveStatic(req, res, caPem);
const httpServer = http.createServer(handler);
const httpsServer = https.createServer(tls, handler);

const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
const onUpgrade = (req, socket, head) => {
  if (new URL(req.url, 'http://x').pathname !== '/ws') return socket.destroy();
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws));
};
httpServer.on('upgrade', onUpgrade); httpsServer.on('upgrade', onUpgrade);
wss.on('connection', (ws) => {
  ws.on('message', (data, isBinary) => {
    for (const c of wss.clients) if (c !== ws && c.readyState === 1) c.send(data, { binary: isBinary });
  });
  console.log('  つながった (いま ' + wss.clients.size + ' 台)');
  ws.on('close', () => console.log('  きれた (いま ' + wss.clients.size + ' 台)'));
});

httpServer.listen(HTTP_PORT, '0.0.0.0', () => {
  httpsServer.listen(HTTPS_PORT, '0.0.0.0', () => {
    const ip = ips[0] || '(IPが見つかりません。Wi-Fiにつながっていますか？)';
    console.log('\n===== 版1: 自前サーバー 起動しました =====');
    console.log('★ まとめページ（ここから全部開ける）: http://localhost:' + HTTP_PORT + '/\n');
    console.log('① PCのブラウザで開く（画面）:   http://localhost:' + HTTP_PORT + '/own/viewer.html');
    console.log('② iPhoneのSafariで1回だけ開く（証明書）: http://' + ip + ':' + HTTP_PORT + '/ca.crt');
    console.log('③ iPhoneのSafariで開く（コントローラ）:  https://' + ip + ':' + HTTPS_PORT + '/own/phone.html');
    console.log('（外のネットからは見えません。止めるときは Ctrl+C）\n');
  });
});

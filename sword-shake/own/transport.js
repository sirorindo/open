// 版1: 自分のPCのサーバーに WebSocket でつなぐ（同じ家のWi-Fiの中だけ）
export const minInterval = 8;   // 最大およそ120回/秒まで

export function connect({ role, onMessage, onStatus }) {
  return new Promise((resolve) => {
    let ws, queue = [];
    const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
    const link = { send(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); } };
    function open() {
      onStatus('つないでいます…');
      ws = new WebSocket(url);
      ws.onopen = () => { onStatus('つながった（自前サーバー）'); resolve(link); };
      ws.onmessage = (e) => { try { onMessage(JSON.parse(e.data)); } catch (_) {} };
      ws.onclose = () => { onStatus('きれた。つなぎ直し中…'); setTimeout(open, 1000); };
      ws.onerror = () => { try { ws.close(); } catch (_) {} };
    }
    open();
  });
}

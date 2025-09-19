const path = require('path');
const fs = require('fs');
const express = require('express');
const http = require('http');
const WebSocket = require('ws');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const KEYS = ['baseball', 'basketball', 'hockey', 'rugby', 'soccer'];
let votes = { baseball: 0, basketball: 0, hockey: 0, rugby: 0, soccer: 0 };

// 투표 결과 저장 파일
const SAVE_FILE = path.join(__dirname, 'votes.json');
if (fs.existsSync(SAVE_FILE)) {
  votes = { ...votes, ...JSON.parse(fs.readFileSync(SAVE_FILE)) };
}
function persist() {
  fs.writeFileSync(SAVE_FILE, JSON.stringify(votes));
}

// 모든 클라이언트에 전송
function broadcast(type, payload) {
  const msg = JSON.stringify({ type, ...payload });
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) client.send(msg);
  });
}

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'snapshot', votes }));

  ws.on('message', (raw) => {
    let data;
    try { data = JSON.parse(raw); } catch { return; }

    if (data.type === 'vote' && KEYS.includes(data.key)) {
      votes[data.key] += 1;
      persist();
      broadcast('snapshot', { votes });
    }

    if (data.type === 'reset') {
      votes = { baseball: 0, basketball: 0, hockey: 0, rugby: 0, soccer: 0 };
      persist();
      broadcast('snapshot', { votes });
    }
  });
});

app.use(express.static(path.join(__dirname, 'public')));
// --- 새로고침마다 초기화: HTTP POST /reset ---
app.use(express.json());
app.post('/reset', (req, res) => {
  votes = { baseball: 0, basketball: 0, hockey: 0, rugby: 0, soccer: 0 };
  persist();
  broadcast('snapshot', { votes });
  console.log('✅ RESET by HTTP /reset');
  res.json({ ok: true });
});


const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});

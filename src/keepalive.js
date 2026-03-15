const express = require('express');
const app = express();

app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
      <head><title>Aztech Bot</title></head>
      <body style="background:#1a1a2e;color:#e0e0e0;font-family:Arial,sans-serif;text-align:center;padding:50px">
        <h1 style="color:#7289da">⚔️ Aztech Güvenlik Botu</h1>
        <p>Bot aktif ve çalışıyor.</p>
        <p style="color:#43b581">● Çevrimiçi</p>
      </body>
    </html>
  `);
});

app.get('/ping', (req, res) => res.json({ status: 'ok', bot: 'Aztech', timestamp: Date.now() }));

function keepAlive() {
  app.listen(5000, () => {
    console.log('[Aztech] Web sunucusu port 5000 üzerinde çalışıyor (katabump için)');
  });
}

module.exports = { keepAlive };

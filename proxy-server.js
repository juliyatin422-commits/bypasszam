// Server proxy untuk bypass. API key disimpan di environment, bukan di website.
const http = require('http');

const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.BYPASS_API_KEY || '';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-api-key',
};

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { ...CORS, 'Content-Type': type });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS);
    res.end();
    return;
  }
  if (req.url === '/' || req.url === '/healthz') {
    send(res, 200, 'ok', 'text/plain');
    return;
  }

  const u = new URL(req.url, 'http://localhost');
  const slug = u.searchParams.get('slug');
  const targetUrl = u.searchParams.get('url');
  if (!slug || !targetUrl) {
    send(res, 400, JSON.stringify({ error: 'Parameter slug dan url wajib diisi.' }));
    return;
  }

  const params = new URLSearchParams({ url: targetUrl });
  const confirmUnlock = u.searchParams.get('confirmUnlock');
  if (confirmUnlock !== null) params.set('confirmUnlock', confirmUnlock);

  const upstream = `https://api.zapi.ink/v1/bypass-tools:${encodeURIComponent(slug)}/resolve?${params.toString()}`;
  try {
    const r = await fetch(upstream, { headers: { 'x-api-key': API_KEY } });
    const body = await r.text();
    send(res, r.status, body, r.headers.get('content-type') || 'application/json');
  } catch (e) {
    send(res, 502, JSON.stringify({ error: 'Gagal menghubungi server upstream.' }));
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Proxy jalan di port ${PORT}`);
});

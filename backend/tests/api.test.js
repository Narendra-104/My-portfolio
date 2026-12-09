import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../app.js';

function startTestServer(options = {}) {
  const app = createApp(options);
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

test('GET / and /health return ok with security headers', async () => {
  const { baseUrl, close } = await startTestServer({ nodeEnv: 'production', frontendOrigin: 'https://portfolio.example.com' });
  try {
    const rootRes = await fetch(`${baseUrl}/`);
    assert.equal(rootRes.status, 200);
    assert.match(await rootRes.text(), /Backend Running/);

    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('x-powered-by'), null);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRes.headers.get('x-frame-options'), 'DENY');
    assert.ok(healthRes.headers.get('strict-transport-security'));

    const body = await healthRes.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.environment, 'production');
    assert.equal(body.corsAllowedOriginsCount, 1);
  } finally {
    await close();
  }
});

test('Production CORS restricts unauthorized origins and allows configured origin', async () => {
  const { baseUrl, close } = await startTestServer({
    nodeEnv: 'production',
    frontendOrigin: 'https://my-portfolio-jet-three-17.vercel.app',
  });
  try {
    const okRes = await fetch(`${baseUrl}/health`, {
      headers: { Origin: 'https://my-portfolio-jet-three-17.vercel.app' },
    });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.headers.get('access-control-allow-origin'), 'https://my-portfolio-jet-three-17.vercel.app');

    const badRes = await fetch(`${baseUrl}/health`, {
      headers: { Origin: 'https://attacker.example.com' },
    });
    assert.equal(badRes.status, 403);
    const errBody = await badRes.json();
    assert.match(errBody.error, /CORS/i);
  } finally {
    await close();
  }
});

test('POST /api/contact validates fields, rejects spam honeypot, and sanitizes HTML', async () => {
  const { baseUrl, close } = await startTestServer();
  try {
    const validRes = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '  <b>Recruiter</b> One  ',
        email: 'recruiter@example.com',
        inquiryType: 'General Opportunity',
        message: 'Hello Narendra, we would like to schedule an interview for 2026.',
        website: '',
      }),
    });
    assert.equal(validRes.status, 200);
    const validData = await validRes.json();
    assert.equal(validData.ok, true);
    assert.equal(validData.sanitized.name, 'bRecruiter/b One');

    const badEmailRes = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Recruiter',
        email: 'not-an-email',
        message: 'This message is long enough to pass length check.',
      }),
    });
    assert.equal(badEmailRes.status, 400);

    const spamRes = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bot',
        email: 'bot@example.com',
        message: 'Spam message content here.',
        website: 'http://spam.example.com',
      }),
    });
    assert.equal(spamRes.status, 400);
  } finally {
    await close();
  }
});

test('POST /api/tts rejects empty text and unsupported language', async () => {
  const { baseUrl, close } = await startTestServer();
  try {
    const r1 = await fetch(`${baseUrl}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: '   ', lang: 'mr' }),
    });
    assert.equal(r1.status, 400);

    const r2 = await fetch(`${baseUrl}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'नमस्कार', lang: 'fr' }),
    });
    assert.equal(r2.status, 400);
  } finally {
    await close();
  }
});

test('Express rejects malformed JSON and >64kb oversized payloads', async () => {
  const { baseUrl, close } = await startTestServer();
  try {
    const badJson = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad',
    });
    assert.equal(badJson.status, 400);

    const hugePayload = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test', email: 'a@b.com', message: 'x'.repeat(70_000) }),
    });
    assert.equal(hugePayload.status, 413);
  } finally {
    await close();
  }
});

test('Rate limiter blocks excessive /api/contact requests with 429', async () => {
  const { baseUrl, close } = await startTestServer();
  try {
    let lastStatus = 200;
    let retryAfter = null;
    for (let i = 0; i < 12; i++) {
      const r = await fetch(`${baseUrl}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'A', email: 'bad', message: 'short' }),
      });
      lastStatus = r.status;
      retryAfter = r.headers.get('retry-after');
    }
    assert.equal(lastStatus, 429);
    assert.ok(Number(retryAfter) >= 1);
  } finally {
    await close();
  }
});

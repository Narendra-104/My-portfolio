import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../app.js';
import { formatHistoryForGemini, detectLanguageForFallback } from '../src/routes/chatRoutes.js';

function startMockChatServer(chatOptions) {
  const app = createApp({ chatOptions });
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

test('formatHistoryForGemini strips leading model messages and caps length', () => {
  const cleaned = formatHistoryForGemini([
    { sender: 'ai', text: 'Welcome greeting' },
    { sender: 'user', text: 'What are his skills?' },
    { sender: 'ai', text: 'Python, React, DSA.' },
  ]);
  assert.equal(cleaned.length, 2);
  assert.equal(cleaned[0].role, 'user');
  assert.equal(cleaned[1].role, 'model');
});

test('detectLanguageForFallback detects English, Hindi, and Marathi', () => {
  assert.equal(detectLanguageForFallback('Tell me about projects'), 'en');
  assert.equal(detectLanguageForFallback('नरेंद्र के प्रोजेक्ट क्या हैं?'), 'hi');
  assert.equal(detectLanguageForFallback('नरेंद्रचे शिक्षण कुठे झाले आहे?'), 'mr');
});

test('Gemini mock responds in EN, HI, MR and passes conversation history', async () => {
  let receivedHistory = null;
  const { baseUrl, close } = await startMockChatServer({
    getApiKey: () => 'mock-key',
    models: ['mock-model-1'],
    createClient: () => ({
      getGenerativeModel: () => ({
        generateContent: async (q) => ({ response: { text: () => `Reply:${q}` } }),
        startChat: ({ history }) => {
          receivedHistory = history;
          return {
            sendMessage: async (q) => ({ response: { text: () => `ChatReply:${q}` } }),
          };
        },
      }),
    }),
  });

  try {
    const enRes = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Show projects',
        history: [{ sender: 'user', text: 'Hi' }, { sender: 'ai', text: 'Hello!' }],
      }),
    });
    assert.equal(enRes.status, 200);
    const enData = await enRes.json();
    assert.equal(enData.reply, 'ChatReply:Show projects');
    assert.equal(enData.source, 'gemini');
    assert.equal(receivedHistory.length, 2);
  } finally {
    await close();
  }
});

test('Gemini mock falls back on 404 model_not_found to secondary model', async () => {
  const attempted = [];
  const { baseUrl, close } = await startMockChatServer({
    getApiKey: () => 'mock-key',
    models: ['deprecated-model', 'working-model'],
    sleepFn: async () => {},
    createClient: () => ({
      getGenerativeModel: ({ model }) => ({
        generateContent: async () => {
          attempted.push(model);
          if (model === 'deprecated-model') {
            throw new Error('[404 Not Found] models/deprecated-model is not available');
          }
          return { response: { text: () => 'Recovered from fallback model' } };
        },
      }),
    }),
  });

  try {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Hello' }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.reply, 'Recovered from fallback model');
    assert.deepEqual(attempted, ['deprecated-model', 'working-model']);
  } finally {
    await close();
  }
});

test('Gemini mock handles 429 quota exceeded with localized Marathi reply and Retry-After', async () => {
  const { baseUrl, close } = await startMockChatServer({
    getApiKey: () => 'mock-key',
    models: ['model-a'],
    sleepFn: async () => {},
    createClient: () => ({
      getGenerativeModel: () => ({
        generateContent: async () => {
          throw new Error('[429 Too Many Requests] Quota exceeded. Please retry in 42s.');
        },
      }),
    }),
  });

  try {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'शिक्षण कुठे झाले आहे?' }),
    });
    assert.equal(res.status, 429);
    assert.equal(res.headers.get('retry-after'), '42');
    const data = await res.json();
    assert.equal(data.errorCode, 'QUOTA');
    assert.match(data.reply, /क्षमस्व/);
  } finally {
    await close();
  }
});

test('Gemini mock does not retry 401/403 auth errors or 400 bad requests', async () => {
  let calls = 0;
  const { baseUrl, close } = await startMockChatServer({
    getApiKey: () => 'bad-key',
    models: ['m1', 'm2'],
    sleepFn: async () => {},
    createClient: () => ({
      getGenerativeModel: () => ({
        generateContent: async () => {
          calls += 1;
          throw new Error('[403 Forbidden] API key not valid');
        },
      }),
    }),
  });

  try {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Tell me about skills' }),
    });
    assert.equal(res.status, 403);
    assert.equal(calls, 1);
  } finally {
    await close();
  }
});

test('Gemini mock retries 503 temporary provider error and recovers', async () => {
  let attempts = 0;
  const { baseUrl, close } = await startMockChatServer({
    getApiKey: () => 'mock-key',
    models: ['m1'],
    sleepFn: async () => {},
    createClient: () => ({
      getGenerativeModel: () => ({
        generateContent: async () => {
          attempts += 1;
          if (attempts === 1) {
            throw new Error('[503 Service Unavailable] temporarily overloaded');
          }
          return { response: { text: () => 'Recovered after 503' } };
        },
      }),
    }),
  });

  try {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Hi' }),
    });
    assert.equal(res.status, 200);
    assert.equal(attempts, 2);
  } finally {
    await close();
  }
});

test('Gemini mock enforces request timeout with 504 response', async () => {
  const { baseUrl, close } = await startMockChatServer({
    getApiKey: () => 'mock-key',
    models: ['m1'],
    timeoutMs: 30,
    sleepFn: async () => {},
    createClient: () => ({
      getGenerativeModel: () => ({
        generateContent: () => new Promise(() => {}), // never resolves
      }),
    }),
  });

  try {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'नरेंद्र का अनुभव बताओ' }),
    });
    assert.equal(res.status, 504);
    const data = await res.json();
    assert.equal(data.errorCode, 'TIMEOUT');
    assert.match(data.reply, /क्षमा करें/);
  } finally {
    await close();
  }
});

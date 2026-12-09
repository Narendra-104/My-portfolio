import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import chatRoutes from './src/routes/chatRoutes.js';
import ttsRoutes from './src/routes/ttsRoutes.js';

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const IS_PROD = process.env.NODE_ENV === 'production';

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Security headers for backend API responses
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  if (IS_PROD) {
    res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  }
  next();
});

// Explicit CORS origin allowlist
const configuredOrigins = (process.env.FRONTEND_ORIGIN || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const devOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173'];
const allowedOrigins = new Set(IS_PROD ? configuredOrigins : [...configuredOrigins, ...devOrigins]);

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests without Origin header (curl, Render health checks, server-to-server)
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.has(normalized)) {
        return callback(null, true);
      }
      const corsErr = new Error('Origin not allowed by CORS policy');
      corsErr.statusCode = 403;
      return callback(corsErr);
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept'],
    maxAge: 600,
  })
);

// Request body size limit
app.use(express.json({ limit: '64kb' }));

// Lightweight per-IP sliding-window rate limiter
function createRateLimiter({ windowMs, maxRequests, keyPrefix }) {
  const hits = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const entry = hits.get(key);

    if (!entry || now > entry.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      // Prevent unbounded memory growth
      if (hits.size > 5000) {
        for (const [k, v] of hits.entries()) {
          if (now > v.resetAt) hits.delete(k);
        }
      }
      return next();
    }

    if (entry.count >= maxRequests) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      return res.status(429).json({
        error: 'Too many requests. Please slow down and try again shortly.',
        retryAfterSeconds: retryAfter,
      });
    }

    entry.count += 1;
    return next();
  };
}

app.use('/api/chat', createRateLimiter({ windowMs: 60_000, maxRequests: 25, keyPrefix: 'chat' }));
app.use('/api/tts', createRateLimiter({ windowMs: 60_000, maxRequests: 40, keyPrefix: 'tts' }));

app.use('/api', chatRoutes);
app.use('/api', ttsRoutes);

app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'narendra-portfolio-backend',
    environment: process.env.NODE_ENV || 'development',
    uptimeSeconds: Math.round(process.uptime()),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    ttsConfigured: {
      googleCloudTts: Boolean(process.env.GOOGLE_TTS_API_KEY),
      translateProxy: true,
    },
    corsAllowedOriginsCount: allowedOrigins.size,
    timestamp: new Date().toISOString(),
  });
});

app.get('/', (req, res) => {
  res.send('Narendra Gond Portfolio Backend Running');
});

// Malformed JSON and CORS/error handler without exposing internal stack traces
app.use((err, req, res, _next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request payload exceeds size limit.' });
  }
  const status = err?.statusCode || 500;
  return res.status(status).json({
    error: status === 403 ? err.message : 'Internal server error.',
  });
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT} (${process.env.NODE_ENV || 'development'})`);
});

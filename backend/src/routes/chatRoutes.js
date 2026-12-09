import express from 'express';
import { GoogleGenerativeAI } from '@google/generative-ai';

const DEFAULT_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3-flash-preview'];
const GEMINI_TIMEOUT_MS = 20000;
const MAX_RETRIES_PER_MODEL = 1;

export function getConfiguredModels() {
  const raw = process.env.GEMINI_MODELS;
  if (!raw || typeof raw !== 'string') return DEFAULT_MODELS;
  const parsed = raw
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : DEFAULT_MODELS;
}

export function detectLanguageForFallback(text) {
  if (!text) return 'en';
  const lower = text.toLowerCase();
  if (lower.includes('marathi') || lower.includes('मराठी')) return 'mr';
  if (lower.includes('hindi') || lower.includes('हिंदी')) return 'hi';
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  if (hasDevanagari) {
    const marathiKeywords = ['आहे', 'काय', 'सांगा', 'कसे', 'माहिती', 'शिक्षण', 'बद्दल', 'झाले', 'नमस्कार', 'गुण'];
    return marathiKeywords.some((w) => lower.includes(w)) ? 'mr' : 'hi';
  }
  return 'en';
}

export function getLocalizedErrorReply(lang, category) {
  const messages = {
    quota: {
      mr: 'क्षमस्व, सध्या AI सेवा मर्यादा पूर्ण झाली आहे. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.',
      hi: 'क्षमा करें, वर्तमान में AI सेवा कोटा सीमा समाप्त हो गई है। कृपया थोड़ी देर बाद पुनः प्रयास करें।',
      en: 'AI quota limit is temporarily reached. Please retry shortly.',
    },
    auth: {
      mr: 'क्षमस्व, AI सेवा प्रमाणीकरण उपलब्ध नाही. मी स्थानिक माहितीवरून उत्तर देत आहे.',
      hi: 'क्षमा करें, AI सेवा प्रमाणीकरण उपलब्ध नहीं है। मैं स्थानीय जानकारी से उत्तर दे रहा हूँ।',
      en: 'AI service authentication is currently unavailable.',
    },
    timeout: {
      mr: 'क्षमस्व, AI प्रतिसाद देण्यास जास्त वेळ लागत आहे. कृपया पुन्हा प्रयत्न करा.',
      hi: 'क्षमा करें, AI से उत्तर मिलने में समय लग रहा है। कृपया पुनः प्रयास करें।',
      en: 'AI request timed out. Please try again.',
    },
    generic: {
      mr: 'क्षमस्व, सध्या AI सेवा उपलब्ध नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.',
      hi: 'क्षमा करें, वर्तमान में AI सेवा उपलब्ध नहीं है। कृपया थोड़ी देर बाद पुनः प्रयास करें।',
      en: 'AI service is temporarily unavailable. Please try again shortly.',
    },
  };
  const bucket = messages[category] || messages.generic;
  return bucket[lang] || bucket.en;
}

function extractRetryDelaySeconds(err) {
  const msg = err?.message || '';
  const retryHeader = err?.response?.headers?.get?.('retry-after');
  if (retryHeader) {
    const parsed = Number(retryHeader);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const match = msg.match(/retry(?:\s+in|Delay["']?\s*[:=]\s*["']?)\s*(\d+(?:\.\d+)?)s/i);
  if (match) {
    return Math.ceil(Number(match[1]));
  }
  return null;
}

export function classifyGeminiError(err) {
  const msg = String(err?.message || '');
  const lower = msg.toLowerCase();
  const status = err?.status || err?.statusCode || null;

  if (err?.name === 'TimeoutError' || lower.includes('timed out') || lower.includes('timeout')) {
    return { category: 'timeout', httpStatus: 504, retryable: true, tryNextModel: true, retryAfterSeconds: 2 };
  }

  if (status === 429 || lower.includes('429') || lower.includes('quota exceeded') || lower.includes('resource_exhausted')) {
    const retryAfterSeconds = extractRetryDelaySeconds(err);
    return {
      category: 'quota',
      httpStatus: 429,
      retryable: retryAfterSeconds !== null && retryAfterSeconds <= 4,
      tryNextModel: false,
      retryAfterSeconds,
    };
  }

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('401') ||
    lower.includes('403') ||
    lower.includes('api key') ||
    lower.includes('permission_denied')
  ) {
    return { category: 'auth', httpStatus: 403, retryable: false, tryNextModel: false, retryAfterSeconds: null };
  }

  if (status === 404 || lower.includes('404') || lower.includes('not found') || lower.includes('not supported for generatecontent')) {
    return { category: 'model_not_found', httpStatus: 502, retryable: false, tryNextModel: true, retryAfterSeconds: null };
  }

  if (status === 400 || lower.includes('400') || lower.includes('invalid_argument')) {
    return { category: 'bad_request', httpStatus: 400, retryable: false, tryNextModel: false, retryAfterSeconds: null };
  }

  if (
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    lower.includes('503') ||
    lower.includes('500') ||
    lower.includes('unavailable') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed')
  ) {
    return { category: 'provider_unavailable', httpStatus: 503, retryable: true, tryNextModel: true, retryAfterSeconds: 2 };
  }

  return { category: 'generic', httpStatus: 502, retryable: false, tryNextModel: false, retryAfterSeconds: null };
}

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout(promise, ms) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      const timeoutErr = new Error('Gemini request timed out');
      timeoutErr.name = 'TimeoutError';
      reject(timeoutErr);
    }, ms);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timerId));
}

const SYSTEM_INSTRUCTION = `
You are the official AI Assistant for Narendra Gond's personal portfolio website.

=========================================
CRITICAL OUTPUT & LANGUAGE RULES
=========================================
1. DIRECT RESPONSE ONLY: Output ONLY the final response to the user. NEVER output internal reasoning, checklists, language tags, or metadata (such as "Is it in Marathi?", "Translation:", "Role:").
2. STRICT LANGUAGE MATCHING:
   - Automatically detect the user's input language.
   - If the user writes/speaks in Marathi (e.g., "माहिती सांगा", "प्रोजेक्ट्स दाखवा", "कौशल्ये काय आहेत"), respond 100% in natural Marathi.
   - If the user writes/speaks in Hindi (e.g., "नरेंद्र के बारे में बताओ", "प्रोजेक्ट्स बताओ", "स्किल क्या हैं"), respond 100% in natural Hindi.
   - If the user writes in English, respond 100% in English.

=========================================
NARENDRA GOND'S PORTFOLIO DATA (BASELINE)
=========================================

1. ABOUT NARENDRA GOND:
- Name: Narendra Gond
- Location: Pune Division, Maharashtra, India
- Role: Aspiring Software Developer & Computer Science Student
- Bio: Attended JSPM University Pune (Wagholi). Focused on web application design, system architecture, AI integration, problem solving, and cost optimization.

2. EDUCATION:
- Degree: B-Tech in Computer Science Engineering (CSE)
- University: JSPM University, Pune (Wagholi)
- CGPA: 8.60 / 10 (Average CGPA)
  * 1st Year CGPA: 8.65 / 10
  * 2nd Year CGPA: 8.55 / 10
- Details: Deep focus on Data Structures & Algorithms (DSA), C Language syntax, Web Technologies, Software Engineering, and Machine Learning.

3. WORK EXPERIENCE:
a) Project Director at Genxcode (2026):
   - Leading core team projects, system scaling, and feature delivery.
b) GenAI, ML & NLP Intern at EduSkills (2026):
   - Natural language processing pipelines and ML workflows.
c) AIML & AWS Cloud Intern at EduSkills (2025):
   - Worked on AWS AI/ML services, cloud architecture deployment, and automated pipelines.

4. TECHNICAL SKILLS:
- Core Skills: Python Programming & OOP, Data Structures & Algorithms (DSA), Core C Language, Problem Solving & Logic.
- Tech & Web Development: Full-Stack Web Development (React, Node.js, Express), Gemini API & AI Integration, Cloud Storage & AWS Services, Database Management (Supabase, MongoDB).

5. PROJECTS:
a) VisionTrack:
   - Tech: React, Vite, Tailwind CSS, Firebase
   - Description: AI-powered attendance and face recognition management system featuring real-time detection, automated logging, and an analytics dashboard.
b) Local Skill Exchange Platform:
   - Tech: React, Node.js, AI Matching, Credit-Based Escrow System
   - Description: A peer-to-peer learning platform utilizing AI matching algorithms and a credit-based escrow economy for skill sharing.
c) Placement Portal System:
   - Tech: React, Node.js, Supabase, Web Scraper API
   - Description: An enterprise platform automating resume scraping, AI candidate matching, and transparent cost/resource structure estimation.

6. CONTACT & AVAILABILITY:
- Email: narendragond014@gmail.com
- Status: Open to Full-Stack Engineering, AI Integration, and Software Development roles.
`;

export function formatHistoryForGemini(rawHistory) {
  if (!Array.isArray(rawHistory) || rawHistory.length === 0) return [];

  const cleaned = rawHistory
    .slice(-12)
    .map((item) => {
      const role =
        item.role === 'model' || item.role === 'assistant' || item.sender === 'ai' || item.sender === 'bot'
          ? 'model'
          : 'user';

      const text = item.text || item.message || item.content || (item.parts && item.parts[0]?.text) || '';
      if (!text || typeof text !== 'string') return null;

      return { role, parts: [{ text: text.slice(0, 2000) }] };
    })
    .filter(Boolean);

  // Gemini startChat requires history to begin with a 'user' message
  while (cleaned.length > 0 && cleaned[0].role !== 'user') {
    cleaned.shift();
  }
  return cleaned;
}

export async function generateWithFallback(
  genAI,
  userQuery,
  rawHistory,
  liveContext,
  { models = getConfiguredModels(), timeoutMs = GEMINI_TIMEOUT_MS, sleepFn = defaultSleep } = {}
) {
  const cleanHistory = formatHistoryForGemini(rawHistory);
  let lastError = null;
  let lastClassified = null;

  const safeContext = typeof liveContext === 'string' ? liveContext.slice(0, 24000) : '';
  const dynamicInstruction = safeContext
    ? `${SYSTEM_INSTRUCTION}\n\n=========================================\nUPDATED LIVE PORTFOLIO DATA (OVERRIDE ANY PREVIOUS DATA WITH THIS):\n${safeContext}`
    : SYSTEM_INSTRUCTION;

  for (const modelName of models) {
    for (let attempt = 0; attempt <= MAX_RETRIES_PER_MODEL; attempt++) {
      try {
        const model = genAI.getGenerativeModel({
          model: modelName,
          systemInstruction: dynamicInstruction,
        });

        const requestPromise =
          cleanHistory.length > 0
            ? model.startChat({ history: cleanHistory }).sendMessage(userQuery)
            : model.generateContent(userQuery);

        const result = await withTimeout(requestPromise, timeoutMs);
        const text = result?.response?.text?.();
        if (!text) {
          throw new Error('Empty response from Gemini');
        }
        return text;
      } catch (err) {
        const classified = classifyGeminiError(err);
        lastError = err;
        lastClassified = classified;

        console.warn(
          `[Gemini] model="${modelName}" attempt=${attempt + 1} category=${classified.category} status=${classified.httpStatus}`
        );

        if (!classified.retryable && !classified.tryNextModel) {
          err.classified = classified;
          throw err;
        }

        if (!classified.retryable && classified.tryNextModel) {
          break;
        }

        if (classified.category === 'quota' && !classified.retryable) {
          break;
        }

        if (attempt < MAX_RETRIES_PER_MODEL) {
          const baseDelay = classified.retryAfterSeconds
            ? Math.min(classified.retryAfterSeconds * 1000, 4000)
            : 400 * Math.pow(2, attempt);
          const jitter = Math.floor(Math.random() * 150);
          await sleepFn(baseDelay + jitter);
        }
      }
    }
  }

  const finalErr = lastError || new Error('All Gemini models failed to process the request.');
  if (lastClassified) finalErr.classified = lastClassified;
  throw finalErr;
}

export default function createChatRouter({
  createClient = (apiKey) => new GoogleGenerativeAI(apiKey),
  getApiKey = () => process.env.GEMINI_API_KEY,
  models,
  timeoutMs = GEMINI_TIMEOUT_MS,
  sleepFn = defaultSleep,
} = {}) {
  const router = express.Router();

  router.post('/chat', async (req, res) => {
    const { message, prompt, text, input, history, chatHistory, context } = req.body || {};
    const rawQuery = message ?? prompt ?? text ?? input;
    const userQuery = typeof rawQuery === 'string' ? rawQuery.trim() : '';

    if (!userQuery) {
      return res.status(400).json({ error: 'A non-empty message string is required.' });
    }
    if (userQuery.length > 2000) {
      return res.status(400).json({ error: 'Message exceeds maximum allowed length (2000 characters).' });
    }

    const lang = detectLanguageForFallback(userQuery);
    const apiKey = getApiKey();

    if (!apiKey) {
      const replyMsg = getLocalizedErrorReply(lang, 'auth');
      return res.status(503).json({
        error: 'AI provider is not configured on the server.',
        errorCode: 'GEMINI_NOT_CONFIGURED',
        reply: replyMsg,
        response: replyMsg,
        message: replyMsg,
      });
    }

    try {
      const genAI = createClient(apiKey);
      const replyText = await generateWithFallback(genAI, userQuery, history || chatHistory, context, {
        models: models || getConfiguredModels(),
        timeoutMs,
        sleepFn,
      });

      return res.json({
        reply: replyText,
        response: replyText,
        message: replyText,
        source: 'gemini',
      });
    } catch (error) {
      const classified = error?.classified || classifyGeminiError(error);
      const replyMsg = getLocalizedErrorReply(lang, classified.category);

      if (classified.retryAfterSeconds) {
        res.setHeader('Retry-After', String(classified.retryAfterSeconds));
      }

      return res.status(classified.httpStatus).json({
        error:
          classified.category === 'quota'
            ? 'API rate limit reached.'
            : classified.category === 'auth'
              ? 'AI provider authorization failed.'
              : classified.category === 'timeout'
                ? 'AI provider timed out.'
                : 'Failed to process AI request.',
        errorCode: classified.category.toUpperCase(),
        retryAfterSeconds: classified.retryAfterSeconds,
        reply: replyMsg,
        response: replyMsg,
        message: replyMsg,
      });
    }
  });

  return router;
}

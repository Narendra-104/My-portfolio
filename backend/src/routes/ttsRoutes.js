import express from 'express';

const router = express.Router();

const SUPPORTED_LANGS = new Set(['mr', 'hi', 'en']);

const CLOUD_TTS_VOICES = {
  mr: { languageCode: 'mr-IN', name: 'mr-IN-Standard-A' },
  hi: { languageCode: 'hi-IN', name: 'hi-IN-Standard-A' },
  en: { languageCode: 'en-US', name: 'en-US-Standard-C' },
};

function normalizeLang(lang) {
  if (!lang || typeof lang !== 'string') return 'en';
  const lower = lang.toLowerCase().trim();
  if (lower.startsWith('mr')) return 'mr';
  if (lower.startsWith('hi')) return 'hi';
  if (lower.startsWith('en')) return 'en';
  return SUPPORTED_LANGS.has(lower) ? lower : null;
}

function sanitizeTtsText(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';
  return rawText
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_#`•📌💻💼🎓👋📫🚀🏆☁️🧮👁️🔄✅ℹ️⚠️🤔😊🐍🎨⚙️💡🎯🌱📊📬📧🔗🏢📍🛠️📂🔑📝]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 600);
}

function splitIntoChunks(text, maxLen = 180) {
  if (text.length <= maxLen) return [text];
  const chunks = [];
  let remaining = text;

  while (remaining.length > 0) {
    if (remaining.length <= maxLen) {
      chunks.push(remaining);
      break;
    }

    let cut = remaining.lastIndexOf('।', maxLen);
    if (cut < 40) cut = remaining.lastIndexOf('.', maxLen);
    if (cut < 40) cut = remaining.lastIndexOf(',', maxLen);
    if (cut < 40) cut = remaining.lastIndexOf(' ', maxLen);
    if (cut <= 0) cut = maxLen;

    chunks.push(remaining.slice(0, cut + 1).trim());
    remaining = remaining.slice(cut + 1).trim();
  }

  return chunks.filter(Boolean);
}

async function synthesizeWithGoogleCloud(text, lang, apiKey) {
  const voice = CLOUD_TTS_VOICES[lang] || CLOUD_TTS_VOICES.en;
  const response = await fetch(
    `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: { text },
        voice,
        audioConfig: {
          audioEncoding: 'MP3',
          speakingRate: 0.95,
        },
      }),
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!response.ok) {
    throw new Error(`Cloud TTS HTTP ${response.status}`);
  }

  const data = await response.json();
  if (!data?.audioContent) {
    throw new Error('Cloud TTS returned empty audio');
  }

  return Buffer.from(data.audioContent, 'base64');
}

async function synthesizeWithTranslateProxy(text, lang) {
  const chunks = splitIntoChunks(text, 180);
  const buffers = [];

  for (const chunk of chunks) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(chunk)}&tl=${encodeURIComponent(lang)}&client=tw-ob`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'audio/mpeg, audio/*;q=0.9',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      throw new Error(`Translate TTS HTTP ${response.status}`);
    }

    const arrayBuf = await response.arrayBuffer();
    if (arrayBuf.byteLength === 0) {
      throw new Error('Translate TTS returned empty audio');
    }
    buffers.push(Buffer.from(arrayBuf));
  }

  return Buffer.concat(buffers);
}

router.post('/tts', async (req, res) => {
  try {
    const { text, lang } = req.body || {};
    const cleanText = sanitizeTtsText(text);
    const normalizedLang = normalizeLang(lang);

    if (!cleanText) {
      return res.status(400).json({ error: 'Valid non-empty text is required for TTS.' });
    }
    if (!normalizedLang) {
      return res.status(400).json({ error: 'Unsupported TTS language. Use mr, hi, or en.' });
    }

    let audioBuffer = null;
    const cloudApiKey = process.env.GOOGLE_TTS_API_KEY;

    if (cloudApiKey) {
      try {
        audioBuffer = await synthesizeWithGoogleCloud(cleanText, normalizedLang, cloudApiKey);
      } catch (cloudErr) {
        console.warn(`Google Cloud TTS unavailable (${cloudErr.message}); falling back to Translate TTS proxy.`);
      }
    }

    if (!audioBuffer) {
      audioBuffer = await synthesizeWithTranslateProxy(cleanText, normalizedLang);
    }

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', audioBuffer.length);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(audioBuffer);
  } catch (err) {
    const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    console.error('TTS Route Error:', err?.message || 'Unknown error');
    return res.status(isTimeout ? 504 : 502).json({
      error: isTimeout ? 'TTS provider timed out.' : 'Unable to synthesize speech audio right now.',
    });
  }
});

export default router;

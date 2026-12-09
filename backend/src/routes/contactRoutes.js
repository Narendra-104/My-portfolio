import express from 'express';

const router = express.Router();

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const ALLOWED_INQUIRY_TYPES = new Set([
  'General Opportunity',
  'Project Partnership',
  'Consulting Request',
  'Speaking Engagement',
]);

function sanitizeInput(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

router.post('/contact', (req, res) => {
  const body = req.body || {};

  // Honeypot spam trap: real visitors never populate the hidden "website" field
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    return res.status(400).json({
      ok: false,
      error: 'Submission rejected by spam filter.',
    });
  }

  const name = sanitizeInput(body.name, 100);
  const email = sanitizeInput(body.email, 254).toLowerCase();
  const rawType = sanitizeInput(body.inquiryType, 100);
  const inquiryType = ALLOWED_INQUIRY_TYPES.has(rawType) ? rawType : 'General Opportunity';
  const message = sanitizeInput(body.message, 3000);

  if (name.length < 2) {
    return res.status(400).json({
      ok: false,
      error: 'Please provide your full name (at least 2 characters).',
    });
  }

  if (!EMAIL_REGEX.test(email)) {
    return res.status(400).json({
      ok: false,
      error: 'Please provide a valid email address.',
    });
  }

  if (message.length < 10) {
    return res.status(400).json({
      ok: false,
      error: 'Please enter a message of at least 10 characters.',
    });
  }

  return res.status(200).json({
    ok: true,
    validatedAt: new Date().toISOString(),
    sanitized: {
      name,
      email,
      inquiryType,
      message,
    },
  });
});

export default router;

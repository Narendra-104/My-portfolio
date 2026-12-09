# Deployment Guide — Narendra Gond Portfolio

The application uses a split **Frontend (Vercel)** + **Backend (Render / Node.js)** architecture.

---

## 1. Backend Deployment (Render)

A `render.yaml` Blueprint is included at the repository root.

1. Create a new **Web Service** on [Render](https://render.com/) connected to your GitHub repository (or use **New → Blueprint** with `render.yaml`).
2. Configure the service settings:
   - **Root Directory**: `backend`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/health`
3. Set the following **Environment Variables** in Render:
   - `NODE_ENV` = `production`
   - `GEMINI_API_KEY` = `<your Gemini API key>` *(secret, backend only)*
   - `FRONTEND_ORIGIN` = `https://my-portfolio-jet-three-17.vercel.app` *(comma-separated list of allowed production frontend URLs)*
   - `GOOGLE_TTS_API_KEY` = *(optional)* Google Cloud Text-to-Speech API key for Marathi/Hindi/English `/api/tts` synthesis. If omitted, `/api/tts` uses the server-side Translate TTS audio proxy fallback.
4. After deployment, verify the backend health check:
   ```bash
   curl https://<your-render-service>.onrender.com/health
   ```

---

## 2. Frontend Deployment (Vercel)

`vercel.json` at the repository root builds `frontend/dist` and enforces security headers.

1. Import the repository in [Vercel](https://vercel.com/) (framework preset can remain `Other`, as `vercel.json` sets `buildCommand` and `outputDirectory`).
2. Add these **Environment Variables** in Vercel (**Project Settings → Environment Variables**):
   - `VITE_SUPABASE_URL` = `<your Supabase URL>`
   - `VITE_SUPABASE_ANON_KEY` = `<your Supabase anon key>`
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com` *(no trailing slash)*
3. **Never** add `GEMINI_API_KEY` or `GOOGLE_TTS_API_KEY` to Vercel `VITE_*` variables.
4. Trigger a redeploy in Vercel after setting `VITE_API_BASE_URL`, then verify `/api/chat` and `/api/tts` connectivity from the live site.

---

## 3. Local Development

- **Backend**:
  ```bash
  cd backend
  npm install
  npm start
  ```
- **Frontend**:
  ```bash
  cd frontend
  npm install
  npm run dev
  ```
  In local dev, `frontend/vite.config.ts` proxies `/api/*` requests directly to `http://localhost:5000`.

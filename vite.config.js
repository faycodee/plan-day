import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from 'tailwindcss'
import autoprefixer from 'autoprefixer'
import tailwindConfig from './tailwind.config.js'
import days from './api/days.js'
import push from './api/push.js'
import remind from './api/remind.js'

// npm run dev / npm run preview answer /api/* with the same files Vercel runs (api/*.js),
// so nothing else has to run. Without Redis keys in .env.local the data goes to .data/redis.json.
const routes = { '/api/days': days, '/api/push': push, '/api/remind': remind }
const vercelApi = () => {
  const mount = server => { for (const [path, fn] of Object.entries(routes)) server.middlewares.use(path, (req, res) => fn(req, res)) }
  return { name: 'vercel-api', configureServer: mount, configurePreviewServer: mount }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '') // .env.local from "npx vercel env pull .env.local"
  for (const k of ['KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'])
    if (env[k] && !process.env[k]) process.env[k] = env[k]
  return {
    plugins: [react(), vercelApi()],
    // Tailwind gets its config from here (not from postcss.config.js): when tailwind.config.js changes,
    // Vite restarts with the new colours. A running server would otherwise keep the old ones.
    css: { postcss: { plugins: [tailwindcss(tailwindConfig), autoprefixer()] } },
  }
})

import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const BACKEND = env.VITE_API_URL || 'http://127.0.0.1:8000'

  const proxyOptions = {
    target: BACKEND,
    changeOrigin: true,
    secure: false,
    // Rewrite domain on Set-Cookie headers so the browser stores them
    // against localhost:5173 rather than 127.0.0.1:8000.
    cookieDomainRewrite: { '*': 'localhost' },
    cookiePathRewrite:   { '*': '/' },
    // Match the backend LLM_TIMEOUT (120 s). Vite's underlying http-proxy
    // defaults to the Node.js socket timeout (~30 s), which is far shorter
    // than a slow LLM response. Without this, /suggest (and any other
    // long-running route) silently times out in dev while working fine in
    // build, where the browser talks directly to FastAPI with no proxy.
    proxyTimeout: 150_000,
    timeout:      150_000,
  }

  return {
    plugins: [react()],
    server: {
      host: '127.0.0.1',
      port: 8001,

      proxy: {
        // /review — proxy everything EXCEPT bare GET /review/<id> (React page URLs)
        '/review': {
          ...proxyOptions,
          bypass(req) {
            if (req.method === 'GET' && /^\/review\/\d+(\/?(\?.*)?)?$/.test(req.url)) {
              return req.url
            }
          },
        },

        // Pure API prefixes — all methods forwarded
        '/execute': proxyOptions,
        '/suggest': proxyOptions,
        '/user':    proxyOptions,
        '/api':     proxyOptions,

        // /auth — GET login/register pages stay in React, everything else proxied
        '/auth': {
          ...proxyOptions,
          bypass(req) {
            const pages = [
              '/auth/login',
              '/auth/register',
              '/auth/forgot-password',
              '/auth/reset-password',
            ]
            if (req.method === 'GET' && pages.some(p => req.url === p || req.url.startsWith(p + '?'))) {
              return req.url
            }
          },
        },

        // /admin — only exact GET /admin is the React page; sub-paths are API
        '/admin': {
          ...proxyOptions,
          bypass(req) {
            if (req.method === 'GET' && (req.url === '/admin' || req.url === '/admin/')) {
              return req.url
            }
          },
        },
      }
    }
  }
})
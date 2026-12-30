import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { resilientEngine } from './build/resilientEngine.ts'

// Keep the largest independent 3D dependencies in separately cacheable,
// parallel downloads rather than one oversized lazy entry chunk.
export default defineConfig({
  server: {
    proxy:
      process.env.NOORA_STUDIO_PROXY === '1'
        ? Object.fromEntries(
            ['/api/v1/', '/static/', '/admin/', '/lab-mail/', '/media/'].map((route) => [
              route,
              'http://127.0.0.1:8193',
            ]),
          )
        : undefined,
  },
  plugins: [
    react(),
    resilientEngine(),
    {
      name: 'noora-api-preconnect',
      transformIndexHtml() {
        const base = process.env.VITE_GALLERY_API_BASE_URL
        if (process.env.VITE_GALLERY_DATA_SOURCE !== 'api' || !base?.startsWith('https://')) return
        return [
          {
            tag: 'link',
            attrs: { rel: 'preconnect', href: new URL(base).origin, crossorigin: 'anonymous' },
            injectTo: 'head-prepend',
          },
        ]
      },
    },
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'physics-engine',
              test: /node_modules[\\/]@dimforge[\\/]rapier3d-compat[\\/]/,
              priority: 2,
            },
            {
              name: 'three-core',
              test: /node_modules[\\/]three[\\/]/,
              priority: 1,
            },
          ],
        },
      },
    },
  },
})

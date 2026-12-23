import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { resilientEngine } from './build/resilientEngine.ts'

// Keep the largest independent 3D dependencies in separately cacheable,
// parallel downloads rather than one oversized lazy entry chunk.
export default defineConfig({
  plugins: [react(), resilientEngine()],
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

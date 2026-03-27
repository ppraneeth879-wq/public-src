import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  worker: {
    format: 'es',
  },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/src/components/BlochSphere.jsx') || id.includes('\\src\\components\\BlochSphere.jsx')) {
            return 'viz-bloch'
          }

          if (id.includes('/src/components/QSphere.jsx') || id.includes('\\src\\components\\QSphere.jsx')) {
            return 'viz-qsphere'
          }

          if (id.includes('/src/components/ProbabilityHistogram.jsx') || id.includes('\\src\\components\\ProbabilityHistogram.jsx')) {
            return 'viz-probability'
          }

          if (!id.includes('node_modules')) return undefined

          if (
            id.includes('node_modules/three') ||
            id.includes('node_modules\\three')
          ) {
            return 'three-core'
          }

          if (id.includes('@react-three/fiber')) return 'three-fiber'
          if (id.includes('@react-three/drei')) return 'three-drei'
          if (id.includes('three-stdlib') || id.includes('troika')) {
            return 'three-extras'
          }

          if (id.includes('recharts')) return 'viz-recharts'
          if (id.includes('zustand')) return 'state'
          return undefined
        },
      },
    },
  },
  server: {
    port: 5173,
    open: true,
  },
})

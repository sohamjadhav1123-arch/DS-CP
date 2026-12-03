import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router'],
          'three-core': ['three'],
          'three-drei': ['@react-three/fiber', '@react-three/drei', '@react-three/postprocessing', 'postprocessing'],
          'gsap-lenis': ['gsap', 'lenis'],
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true, // Listen on all local addresses (localhost & 127.0.0.1)
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true,
      },
    },
  },
});

import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { remoteControlPlugin } from './vite-remote-plugin.js';
import { aiTrackPlugin } from './vite-ai-track-plugin.js';
import { aiCanvasPlugin } from './vite-ai-canvas-plugin.js';

export default defineConfig({
  plugins: [
    basicSsl(),
    remoteControlPlugin(),
    aiTrackPlugin(),
    aiCanvasPlugin()
  ],
  server: {
    port: 3050,
    open: process.env.VITE_NO_OPEN === '1' ? false : true,
    host: true,
    https: true
  },
  build: {
    target: 'esnext',
    outDir: 'dist'
  }
});

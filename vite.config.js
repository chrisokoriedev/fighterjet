import { defineConfig } from 'vite';
import { attachRooms } from './server/rooms.js';
export default defineConfig({
  plugins:[{name:'deadlight-shared-rooms',configureServer(server){const rooms=attachRooms(server.httpServer);server.httpServer.once('close',()=>rooms.close());},configurePreviewServer(server){const rooms=attachRooms(server.httpServer);server.httpServer.once('close',()=>rooms.close());}}],
  server: { host: '0.0.0.0', allowedHosts: true },
  preview: { host: '0.0.0.0', allowedHosts: true },
  // Keep the renderer separately cached; its expected size is about 504 kB (128 kB gzip).
  build: { target: 'es2022', chunkSizeWarningLimit: 600, rollupOptions: { output: { manualChunks: { three: ['three'] } } } }
});

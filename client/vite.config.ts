import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig(({ mode }) => {
  // 从项目根目录（上级）读取 .env
  const env = loadEnv(mode, path.resolve(__dirname, '..'), '');

  const clientPort = Number(env.CLIENT_PORT) || 5173;
  const serverPort = Number(env.SERVER_PORT) || 3001;

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@shared': path.resolve(__dirname, '../shared'),
      },
    },
    server: {
      port: clientPort,
      strictPort: true,
      proxy: {
        '/api': {
          target: `http://localhost:${serverPort}`,
          changeOrigin: true,
        },
      },
    },
  };
});

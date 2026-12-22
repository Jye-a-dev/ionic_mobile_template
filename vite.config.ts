import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), '');
  const rawPort = process.env.PORT || fileEnv.PORT || '8000';
  const port = Number(rawPort);
  const resolvedPort = Number.isInteger(port) && port > 0 ? port : 8000;
  const appUrl = process.env.APP_URL || fileEnv.APP_URL || `http://localhost:${resolvedPort}`;
  const apiBaseUrl =
    process.env.API_BASE_URL || fileEnv.API_BASE_URL || 'http://localhost:3000/api';

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, 'src'),
      },
    },
    server: {
      host: true,
      port: resolvedPort,
      strictPort: true,
    },
    preview: {
      host: true,
      port: resolvedPort,
    },
    define: {
      'import.meta.env.APP_URL': JSON.stringify(appUrl),
      'import.meta.env.API_BASE_URL': JSON.stringify(apiBaseUrl),
      'import.meta.env.PORT': JSON.stringify(String(resolvedPort)),
    },
  };
});

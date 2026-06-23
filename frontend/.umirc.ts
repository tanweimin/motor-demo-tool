import { defineConfig } from 'umi';

export default defineConfig({
  npmClient: 'npm',
  routes: [{ path: '/', component: 'index' }],
  proxy: {
    '/api': {
      target: 'http://localhost:8000',
      changeOrigin: true,
    },
  },
});

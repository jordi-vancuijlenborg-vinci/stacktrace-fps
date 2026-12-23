import { defineConfig } from '@playwright/test';

const url = 'http://127.0.0.1:5174';

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: url, viewport: { width: 1280, height: 720 } },
  webServer: { command: 'npx vite --mode e2e --port 5174', url },
});

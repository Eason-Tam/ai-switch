import { defineConfig } from 'vite';

// One plain script file (dist/ai-switch.js) that a page loads with <script src="ai-switch.js">, before its own code.
export default defineConfig({
  build: {
    lib: { entry: 'src/main.ts', name: 'aiSwitch', formats: ['iife'], fileName: () => 'ai-switch.js' },
    target: 'es2020',
  },
  test: { environment: 'jsdom' },
});

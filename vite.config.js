import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// This repository is published at:
// https://mrrammadhav.github.io/familyfin/
export default defineConfig({
  plugins: [react()],
  base: '/familyfin/',
});

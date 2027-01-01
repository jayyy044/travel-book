import { defineConfig } from 'vite';

// relative paths, so the built folder works from any address
export default defineConfig({ base: './', build: { target: 'es2023' } });

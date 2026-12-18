import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [svelte()],
  // Relative paths, so the built game runs from any folder: GitHub Pages serves it under /flower_game/.
  base: './',
})

import { mount } from 'svelte'
import '@fontsource/pixelify-sans/400.css'
import '@fontsource/pixelify-sans/700.css'
import './app.css'
import App from './App.svelte'
import SpriteSheet from './lib/SpriteSheet.svelte'
import { installTiles } from './lib/icons'
import { drawFlower } from './lib/flowerSprite'
import { toDataUri } from './lib/pixel'

installTiles(document.documentElement)

// Pixel flower favicon.
const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
if (icon) icon.href = toDataUri(drawFlower({ color: 'red', petals: 'five', size: 'large', pattern: 'plain' }).slice(0, 17))

const showSprites = import.meta.env.DEV && new URLSearchParams(location.search).has('sprites')

const app = mount(showSprites ? SpriteSheet : App, {
  target: document.getElementById('app')!,
})

export default app

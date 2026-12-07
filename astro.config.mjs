import { defineConfig } from 'astro/config'
import { unified } from '@astrojs/markdown-remark'
import rehypeDeviceFrames from './src/utils/rehype-device-frames.js'
import rehypeMermaid from './src/utils/rehype-mermaid.js'

import vite from './astro.vite.config'
import integrations from './astro.config.integrations'

const productionBuild = import.meta.env.PROD

export default defineConfig({
  site: 'https://www.robsonjunior.dev/',
  trailingSlash: 'always',
  compressHTML: productionBuild ? true : false,
  build: {
    inlineStylesheets: 'always'
  },
  markdown: {
    syntaxHighlight: { type: 'shiki', excludeLangs: ['math', 'mermaid'] },
    processor: unified({ rehypePlugins: [rehypeMermaid, rehypeDeviceFrames] })
  },
  integrations: integrations,
  vite: vite
})

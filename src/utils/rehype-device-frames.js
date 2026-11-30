import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const publicDir = fileURLToPath(new URL('../../public/', import.meta.url))

const SCREENS = {
  mac: 900 / 1440,
  phone: 844 / 390
}

function webpSize(buf) {
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return null
  const chunk = buf.toString('ascii', 12, 16)
  if (chunk === 'VP8 ') return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff }
  if (chunk === 'VP8L') {
    const bits = buf.readUInt32LE(21)
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
  }
  if (chunk === 'VP8X') return { width: buf.readUIntLE(24, 3) + 1, height: buf.readUIntLE(27, 3) + 1 }
  return null
}

function imageSize(src) {
  if (!src.startsWith('/') || !src.endsWith('.webp')) return null
  try {
    return webpSize(readFileSync(publicDir + src.slice(1)))
  } catch {
    return null
  }
}

const el = (tagName, className, children = [], extra = {}) => ({
  type: 'element',
  tagName,
  properties: { className: [className].flat().filter(Boolean), ...extra },
  children
})

function frame(img, kind) {
  const src = String(img.properties.src)
  const size = imageSize(src)
  const ratio = size ? size.height / size.width : SCREENS[kind]
  const scrolls = ratio / SCREENS[kind] > 1.02

  delete img.properties.title
  img.properties.loading = 'lazy'
  img.properties.decoding = 'async'
  if (size) Object.assign(img.properties, { width: size.width, height: size.height })

  const screen = el('div', 'device-screen', [img], { tabIndex: scrolls ? 0 : undefined })

  if (kind === 'phone') {
    return el('figure', ['device', 'device--phone', scrolls && 'is-scrolling'], [
      el('div', 'device-body', [el('span', 'device-island'), screen])
    ])
  }

  const dots = el('span', 'device-dots', [el('i', ''), el('i', ''), el('i', '')])
  const url = el('span', 'device-url', [{ type: 'text', value: 'robsonjunior.dev' }])
  return el('figure', ['device', 'device--mac', scrolls && 'is-scrolling'], [
    el('div', 'device-body', [el('div', 'device-window', [el('div', 'device-bar', [dots, url]), screen])]),
    el('span', 'device-neck'),
    el('span', 'device-foot')
  ])
}

const onlyImage = (node) => {
  const kids = node.children.filter((c) => !(c.type === 'text' && !c.value.trim()))
  return kids.length === 1 && kids[0].type === 'element' && kids[0].tagName === 'img' ? kids[0] : null
}

export default function rehypeDeviceFrames() {
  return (tree) => {
    const walk = (node) => {
      if (!node.children) return
      node.children = node.children.map((child) => {
        if (child.type === 'element' && child.tagName === 'p') {
          const img = onlyImage(child)
          const kind = img && String(img.properties.title ?? '')
          if (img && Object.hasOwn(SCREENS, kind)) return frame(img, kind)
        }
        walk(child)
        return child
      })
    }
    walk(tree)
  }
}

// Turns ```mermaid fenced blocks into <pre class="mermaid"> holding the raw source.
// src/utils/mermaid-diagrams.js loads Mermaid on demand and renders them in the browser;
// without JS the reader still sees the diagram source.
const isMermaidCode = (node) =>
  node.type === 'element' &&
  node.tagName === 'code' &&
  [node.properties?.className ?? []].flat().includes('language-mermaid')

const textOf = (node) =>
  node.type === 'text' ? node.value : (node.children ?? []).map(textOf).join('')

export default function rehypeMermaid() {
  return (tree) => {
    const walk = (node) => {
      if (!node.children) return
      node.children = node.children.map((child) => {
        if (child.type === 'element' && child.tagName === 'pre') {
          const code = child.children.find(isMermaidCode)
          if (code) {
            return {
              type: 'element',
              tagName: 'pre',
              properties: { className: ['mermaid'] },
              children: [{ type: 'text', value: textOf(code).trim() }]
            }
          }
        }
        walk(child)
        return child
      })
    }
    walk(tree)
  }
}

// Renders every <pre class="mermaid"> on the page. Mermaid is a dynamic import,
// so only pages that actually contain a diagram download it.
const blocks = [...document.querySelectorAll('pre.mermaid')]

if (blocks.length) {
  const { default: mermaid } = await import('mermaid')

  const css = getComputedStyle(blocks[0])
  const token = (name, fallback) => css.getPropertyValue(name).trim() || fallback
  const ink = token('--ink', '#0a0b09')
  const paper = token('--paper', '#e4e6da')
  const accent = token('--accent', '#c8f031')
  const accentDim = token('--accent-dim', '#6e8520')
  const line = token('--line', '#23281b')
  const mute = token('--mute', '#8b9180')
  // Mermaid's color parser does not understand color-mix(), so blend in JS.
  const rgb = (hex) =>
    hex
      .replace('#', '')
      .match(/../g)
      .map((c) => parseInt(c, 16))
  const mix = (a, b, t) =>
    '#' +
    rgb(a)
      .map((c, i) =>
        Math.round(c * t + rgb(b)[i] * (1 - t))
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  const panel = mix(paper, ink, 0.07)

  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'base',
    fontFamily: token('--sans', 'system-ui, sans-serif'),
    gantt: {
      useWidth: 720,
      leftPadding: 130,
      topPadding: 50,
      barHeight: 24,
      barGap: 6,
      fontSize: 13,
      sectionFontSize: 13
    },
    themeVariables: {
      darkMode: true,
      background: ink,
      textColor: paper,
      primaryColor: panel,
      primaryTextColor: paper,
      primaryBorderColor: accent,
      secondaryColor: panel,
      tertiaryColor: ink,
      lineColor: mute,
      mainBkg: panel,
      nodeBorder: accent,
      clusterBkg: ink,
      edgeLabelBackground: ink,
      titleColor: paper,
      gridColor: line,
      sectionBkgColor: panel,
      altSectionBkgColor: ink,
      sectionBkgColor2: panel,
      taskBkgColor: accentDim,
      taskBorderColor: accent,
      taskTextColor: paper,
      taskTextLightColor: paper,
      taskTextDarkColor: paper,
      taskTextOutsideColor: paper,
      activeTaskBkgColor: accentDim,
      critBkgColor: '#8f2a2a',
      critBorderColor: '#ff6b6b'
    }
  })

  await Promise.all(
    blocks.map(async (pre, i) => {
      const source = pre.textContent
      try {
        const { svg } = await mermaid.render(`mermaid-${i}`, source)
        const figure = document.createElement('figure')
        figure.className = 'mermaid-diagram'
        figure.innerHTML = svg
        pre.replaceWith(figure)
      } catch (error) {
        console.error('Mermaid: could not render diagram', error)
      }
    })
  )
}

// Erzeugt PNG-Icons aus public/icon.svg (iOS braucht PNG). Aufruf: npm run icons
const { chromium } = require('playwright')
const fs = require('node:fs')
;(async () => {
  const svg = fs.readFileSync('public/icon.svg', 'utf8')
  const b = await chromium.launch()
  for (const s of [180, 192, 512]) {
    const p = await b.newPage({ viewport: { width: s, height: s } })
    await p.setContent(`<style>*{margin:0}</style>${svg.replace('<svg ', `<svg width="${s}" height="${s}" `)}`)
    await p.screenshot({ path: `public/icon-${s}.png`, omitBackground: true })
  }
  await b.close()
})()

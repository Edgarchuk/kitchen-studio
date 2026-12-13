import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import fs from 'node:fs'
const base = process.env.BB_THREAD_STORAGE || '/tmp'
const server = await createServer({ server: { host: '127.0.0.1', port: 5197 } })
await server.listen()
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 980, height: 780 } })
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') console.log(msg.text().slice(0, 2000))
  })
  page.on('pageerror', console.log)
  const url = server.resolvedUrls.local[0]
  await page.route('**/preview.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><style>*{margin:0}body,html,div,canvas{width:100%;height:100%;display:block}</style><div><canvas></canvas></div>',
    }),
  )
  await page.goto(url + 'preview.html')
  await page.evaluate(async (url) => {
    const { viewport } = await import(url + 'src/view.js')
    const { project, applyStyle } = await import(url + 'src/design/project.js')
    window.p = project()
    window.v = await viewport(document.querySelector('canvas'), console.log)
    window.render = (i) => {
      applyStyle(p, i)
      v.rebuild(p)
      return v.shot('image/webp', 0.91).split(',')[1]
    }
  }, url)
  const output = async (i, file) =>
    fs.writeFileSync(file, Buffer.from(await page.evaluate((i) => window.render(i), i), 'base64'))
  await output(0, base + '/scene.webp')
  console.log('scene')
  if (process.argv.includes('--cards')) {
    fs.mkdirSync('public/air', { recursive: true })
    for (const key of ['hood', 'vent']) {
      const height = key === 'hood' ? 240 : 148
      await page.setViewportSize({ width: 360, height })
      await page.waitForTimeout(140)
      const count = await page.evaluate(
        async ({ url, key }) => {
          const { options, project } = await import(url + 'src/design/project.js')
          window.p = project()
          v.inspect(key)
          v.magnify(key === 'hood' ? 1.41 : 1.98)
          return options[key].length
        },
        { url, key },
      )
      for (let i = 0; i < count; i++) {
        const data = await page.evaluate(
          ({ key, i }) => {
            p[key] = i
            v.rebuild(p)
            return v.shot('image/webp', 0.91).split(',')[1]
          },
          { key, i },
        )
        fs.writeFileSync('public/air/' + key + i + '.webp', Buffer.from(data, 'base64'))
      }
    }
    await page.evaluate(async (url) => {
      window.p = (await import(url + 'src/design/project.js')).project()
      v.reset()
    }, url)
    fs.mkdirSync('public/styles', { recursive: true })
    await page.setViewportSize({ width: 420, height: 288 })
    await page.waitForTimeout(140)
    for (let i = 0; i < 16; i++) await output(i, `public/styles/${i}.webp`)
  }
} finally {
  await browser.close()
  await server.close()
}

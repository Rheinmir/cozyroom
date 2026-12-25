#!/usr/bin/env node
// DIR/style-*.svg -> DIR/style-*.png, 2400x1350, for scenes.py.   node styles-shot.mjs DIR
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const { chromium } = createRequire(path.join(process.env.PW_DIR || '/home/olive/pw973', 'x.js'))('playwright'), dir = path.resolve(process.argv[2])
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/home/olive/.local/bin/chromium' })
await Promise.all(fs.readdirSync(dir).filter(f => /^style-.*\.svg$/.test(f)).map(async f => {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1.25 })
  await p.setContent(`<style>body{margin:0}svg{display:block;width:1920px;height:1080px}</style>${fs.readFileSync(path.join(dir, f), 'utf8')}`); await p.screenshot({ path: path.join(dir, f.replace('.svg', '.png')) }); await p.close()
}))
await b.close()

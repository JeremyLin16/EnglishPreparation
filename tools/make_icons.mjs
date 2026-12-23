/* App icons: the letter E drawn as a line with three stops, the middle one is where you are now.
   Usage: NODE_PATH=$(npm root -g) node tools/make_icons.mjs   (needs Playwright; writes icons/) */
import { createRequire } from 'node:module'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const out = process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'icons');
const FIELD = '#a3c1ad', LINE = '#1b4d3e', NOW = '#ffc72c';
/* 1024 grid, optically centred: the open side of the E weighs less */
const E = `<path d="M716 278H440a104 104 0 0 0-104 104v260a104 104 0 0 0 104 104h276M336 512h322" fill="none" stroke-width="128" stroke-linecap="round" stroke-linejoin="round"/>`;
const mark = (line, hole, now) => `<g stroke="${line}">${E}</g><circle cx="716" cy="278" r="29" fill="${hole}"/><circle cx="716" cy="746" r="29" fill="${hole}"/><circle cx="650" cy="512" r="104" fill="${line}"/><circle cx="650" cy="512" r="66" fill="${now}"/>`;
const svg = (body, { bg, r = 0, scale = 1 } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="100%" height="100%">${bg ? `<rect width="1024" height="1024" rx="${r}" fill="${bg}"/>` : ''}<g transform="translate(512 512) scale(${scale}) translate(-524 -512)">${body}</g></svg>`;
const color = mark(LINE, FIELD, NOW);
/* the badge is a mask: Android keeps only its transparency */
const badge = `<defs><mask id="m"><rect width="1024" height="1024" fill="#000"/><g stroke="#fff">${E}</g><circle cx="650" cy="512" r="112" fill="#fff"/><circle cx="650" cy="512" r="52" fill="#000"/></mask></defs><rect width="1024" height="1024" fill="#fff" mask="url(#m)"/>`;
const files = { 'icon-96.png': [96, svg(color, { bg: FIELD, r: 230, scale: 1.12 })], 'icon-192.png': [192, svg(color, { bg: FIELD, r: 230, scale: 1.12 })], 'icon-512.png': [512, svg(color, { bg: FIELD, r: 230, scale: 1.12 })], 'maskable-192.png': [192, svg(color, { bg: FIELD, scale: .96 })], 'maskable-512.png': [512, svg(color, { bg: FIELD, scale: .96 })], 'apple-touch-icon.png': [180, svg(color, { bg: FIELD, scale: 1.12 })], 'badge-96.png': [96, svg(badge, { scale: 1.45 })] };
/* the Android companion: an adaptive icon shows the middle two thirds of its layers, so the mark is smaller there */
const A = '../android-widget/res/', mono = `<defs><mask id="n"><rect width="1024" height="1024" fill="#000"/><g stroke="#fff">${E}</g><circle cx="650" cy="512" r="112" fill="#fff"/><circle cx="650" cy="512" r="60" fill="#000"/></mask></defs><rect width="1024" height="1024" fill="#fff" mask="url(#n)"/>`;
if (!process.argv[2]) Object.assign(files, { [A + 'mipmap-xxxhdpi/ic_launcher.png']: [192, svg(color, { bg: FIELD, r: 230, scale: 1.12 })], [A + 'mipmap-xxxhdpi/ic_launcher_fg.png']: [432, svg(color, { scale: .68 })], [A + 'mipmap-xxxhdpi/ic_launcher_mono.png']: [432, svg(mono, { scale: .68 })], [A + 'drawable-xxhdpi/ic_stat.png']: [72, svg(badge, { scale: 1.45 })], [A + 'drawable-xxxhdpi/ic_stat.png']: [96, svg(badge, { scale: 1.45 })] });
const b = await chromium.launch(), p = await b.newPage();
for (const [f, [n, s]] of Object.entries(files)) { await p.setViewportSize({ width: n, height: n }); await p.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style>${s}`); await p.screenshot({ path: path.join(out, f), omitBackground: true }); console.log(f, n); }
await b.close();

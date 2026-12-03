import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
await p.goto('file://' + new URL('./icon.html', import.meta.url).pathname);
await p.screenshot({ path: new URL('../assets/icon.png', import.meta.url).pathname });
await b.close();

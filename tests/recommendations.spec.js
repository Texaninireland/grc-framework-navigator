// Browser test of the free AI check's result categories (run: node tests/recommendations.spec.js).
const { chromium } = require('playwright');
const path = require('path');
const url = 'file://' + path.resolve(__dirname, '../AI-Assessment/index.html');
const all = (v) => Object.fromEntries(['q1','q2','q3','q4','q5','q6','q7','q8'].map((q) => [q, v]));
const cases = [
  ['foundations: all no', all('no'), 'foundations', '/ai-governance-gap-assessment', '€495'],
  ['foundations: policy and roles missing', { ...all('yes'), q2: 'no', q3: 'no' }, 'foundations', '/ai-governance-gap-assessment', '€495'],
  ['visibility: inventory unsure, one gap', { ...all('yes'), q1: 'unsure', q5: 'no' }, 'visibility', '/plans/discover', '€79'],
  ['visibility: inventory missing', { ...all('yes'), q1: 'no' }, 'visibility', '/plans/discover', '€79'],
  ['structure: inventory known, gaps elsewhere', { ...all('yes'), q4: 'no', q7: 'no' }, 'structure', '/plans/manage', '€149'],
  ['structure: three unsure', { ...all('yes'), q6: 'unsure', q7: 'unsure', q8: 'unsure' }, 'structure', '/plans/manage', '€149'],
  ['established: all yes', all('yes'), 'established', '/plans/govern', '€249'],
  ['established: two unsure', { ...all('yes'), q7: 'unsure', q8: 'unsure' }, 'established', '/plans/govern', '€249'],
];
// Plan display name is Govern (owner, 23 Dec 2026); "Compliance plan" is retired.
const banned = /Compliance plan|Compliance —|\$\s?\d|USD|consultation|discovery-call|coming soon|Command Centre|Governance Edition|book a|compliant|certified/i;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  let failed = 0;
  for (const [name, answers, cat, href, price] of cases) {
    await page.goto(url);
    for (const [q, v] of Object.entries(answers)) await page.evaluate(([q, v]) => setAnswer(q, v), [q, v]);
    await page.evaluate(() => showSection('next'));
    const r = await page.evaluate((a) => recommendFor(a), answers);
    const text = await page.locator('#recommendationText').innerText();
    const btn = page.locator('#primaryRecommendation a');
    const got = await btn.getAttribute('href');
    const ok = r.category === cat && got === 'https://grcahead.com' + href + '?from=free-check' && text.includes(price) && (cat !== 'established' || /Govern plan/.test(text + await btn.innerText())) && !banned.test(text) && !banned.test(await btn.innerText());
    console.log((ok ? 'PASS ' : 'FAIL ') + name + ' -> ' + r.category + ' ' + got);
    if (!ok) failed++;
  }
  const body = await page.locator('body').innerText();
  const links = await page.$$eval('a[href]', (as) => as.map((a) => a.href));
  const staticOk = !banned.test(body) && links.every((h) => /^https:\/\/grcahead\.com(\/|$)/.test(h) || h.startsWith('file:') || h.startsWith('#'));
  console.log((staticOk ? 'PASS ' : 'FAIL ') + 'page text has no retired offers or USD prices; every link goes to grcahead.com');
  console.log(links.filter((h) => !h.startsWith('file:')).join('\n'));
  if (!staticOk) failed++;
  if (errors.length) { console.log('FAIL page errors: ' + errors.join('; ')); failed++; }
  await browser.close();
  process.exit(failed ? 1 : 0);
})();

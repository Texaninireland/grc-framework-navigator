const { chromium, devices } = require("playwright");
// Mobile layout check (run: node tests/mobile-layout.spec.js [url]). No page-level sideways scrolling; result in view after tapping.
const url = process.argv[2] || "file://" + require("path").resolve(__dirname, "../AI-Assessment/index.html");
(async () => {
  const b = await chromium.launch(); let fail = 0;
  for (const [name, opt] of [["iPhone 13", devices["iPhone 13"]], ["Pixel 7", devices["Pixel 7"]], ["iPhone SE", devices["iPhone SE"]], ["iPad Mini", devices["iPad Mini"]], ["desktop", { viewport: { width: 1440, height: 900 } }]]) {
    const c = await b.newContext(opt); const p = await c.newPage(); await p.goto(url);
    const yes = p.getByRole("button", { name: "Yes", exact: true }), no = p.getByRole("button", { name: "No", exact: true });
    const n = await yes.count(); await no.nth(0).click(); for (let i = 1; i < n; i++) await yes.nth(i).click();
    const out = [];
    for (const s of ["results", "overlap", "next"]) { await p.evaluate((s) => showSection(s), s); await p.waitForTimeout(200);
      const m = await p.evaluate(() => [document.documentElement.clientWidth, document.documentElement.scrollWidth]); out.push(`${s} ${m[1]}/${m[0]}`); if (m[1] > m[0]) fail++; }
    await p.evaluate(() => showSection("assessment")); await p.waitForTimeout(300);
    await p.locator("button:visible", { hasText: "See My Readiness Result" }).first().click(); await p.waitForTimeout(1200);
    const vis = await p.evaluate(() => { const r = document.getElementById("results").getBoundingClientRect(); return r.top < innerHeight * 0.5 && r.bottom > 0; });
    out.push("result in view after tap: " + vis); if (!vis && opt.viewport?.width !== 1440) fail++;
    const tw = await p.evaluate(() => { const t = document.querySelector(".tablewrap"); return t.scrollWidth > t.clientWidth ? "table scrolls inside its box" : "table fits"; });
    console.log(name.padEnd(10), out.join("  "), "|", tw); await c.close();
  }
  console.log(fail ? `FAIL ${fail}` : "PASS no page-level horizontal overflow"); await b.close(); process.exit(fail ? 1 : 0);
})();

import test from "node:test";import assert from "node:assert/strict";import fs from "node:fs";
const html=fs.readFileSync(new URL("../index.html",import.meta.url),"utf8");
test("homepage uses only the two actual industry demos; retired demo studio is not loaded",()=>{
 assert.ok(html.includes('href="/demos/malerwerk/"'));
 assert.ok(html.includes('href="/demos/immobilienmakler/"'));
 assert.ok(html.includes('id="live-demo" class="anchor-target"'));
 assert.ok(!html.includes('id="ld-concept"'));
 assert.ok(!html.includes('src="/assets/live-demo-v3.js"'));
 assert.ok(!html.includes('src="/assets/live-demo-concept-v2.js"'));
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHANGELOG } from "../scripts/changelog.mjs";
import { PRESETS } from "../scripts/state/presets.mjs";
import { PANE_PRESETS } from "../scripts/ui/sky-pane.mjs";

const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

test("the station's keys are built-in presets", () => {
  for (const id of PANE_PRESETS) assert.ok(PRESETS[id], id);
});

test("what's new starts with the module's version, in both languages", () => {
  assert.equal(CHANGELOG[0].version, json("../module.json").version);
  assert.ok(CHANGELOG[0].en.length && CHANGELOG[0].pl.length);
});

test("every text of the welcome window exists in both languages", () => {
  const template = readFileSync(new URL("../templates/welcome.hbs", import.meta.url), "utf8");
  const keys = [...template.matchAll(/localize "([^"]+)"/g)].map(m => m[1]);
  assert.ok(keys.length > 10);
  for (const lang of ["en", "pl"]) {
    const dict = json(`../lang/${lang}.json`);
    for (const key of keys) assert.equal(typeof key.split(".").reduce((o, k) => o?.[k], dict), "string", `${lang}: ${key}`);
  }
});

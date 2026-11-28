#!/usr/bin/env node
'use strict';

/**
 * The planner accent (`--palette-accent` in css/styles.css) is the source of truth, but a few
 * places can't read CSS variables and hold a literal copy: each page's <meta name="theme-color">,
 * manifest.json, and the favicon / icon source SVG. Fail if any copy drifts from the token.
 * (Raster icons in assets/ and icons/ are exported from design/icons/washoku-bowl.svg.)
 */

const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(projectRoot, rel), 'utf8');

function readPlannerAccent() {
  const css = read('css/styles.css');
  const block = css.match(/:root\[data-platform='planner'\]\s*\{([\s\S]*?)\}/);
  if (!block) throw new Error("Could not find :root[data-platform='planner'] block in css/styles.css.");
  const token = block[1].match(/--palette-accent:\s*(#[0-9a-fA-F]{6})\s*;/);
  if (!token) {
    throw new Error('Planner --palette-accent must be a 6-digit hex literal (the copies below compare against it).');
  }
  return token[1].toLowerCase();
}

function run() {
  const accent = readPlannerAccent();
  const failures = [];
  const expect = (where, actual) => {
    if (!actual) failures.push(`${where}: color not found`);
    else if (actual.toLowerCase() !== accent) failures.push(`${where}: ${actual} (expected ${accent})`);
  };

  const pages = fs.readdirSync(projectRoot).filter((name) => name.endsWith('.html'));
  let pagesWithMeta = 0;
  for (const page of pages) {
    const m = read(page).match(/<meta\s+name="theme-color"\s+content="([^"]+)"/);
    if (!m) continue;
    pagesWithMeta += 1;
    expect(`${page} theme-color`, m[1]);
  }
  if (pagesWithMeta === 0) failures.push('No HTML page has a theme-color meta tag (selector out of date?)');

  const manifest = JSON.parse(read('manifest.json'));
  expect('manifest.json theme_color', manifest.theme_color);
  expect('manifest.json background_color', manifest.background_color);

  for (const svg of ['assets/favicon.svg', 'design/icons/washoku-bowl.svg']) {
    const source = read(svg);
    const bgClass = (source.match(/<rect\s+id="bg"\s+class="([^"]+)"/) || [])[1];
    const fill = bgClass && (source.match(new RegExp(`\\.${bgClass}\\s*\\{\\s*fill:\\s*(#[0-9a-fA-F]{6})`)) || [])[1];
    expect(`${svg} background`, fill);
  }

  if (failures.length) {
    throw new Error(`Theme color copies out of sync with --palette-accent ${accent}:\n  ${failures.join('\n  ')}`);
  }
  console.log(`Theme color sync: ${pagesWithMeta} pages, manifest, 2 SVGs match ${accent}.`);
}

run();

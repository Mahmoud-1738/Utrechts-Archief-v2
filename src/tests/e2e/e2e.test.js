'use strict';

/*
  Optioneel: tests in een echte browser (Chromium via Playwright) + WCAG 2.1 AA-controle met axe-core.
  Nodig: PHP, MySQL (XAMPP) én Node.js. Eenmalig installeren (in deze map, src/tests/e2e):
      npm install
      npx playwright install chromium
  Draaien:
      npm test
  De test maakt zelf een tijdelijke testdatabase en start een PHP-server. Schermafbeeldingen komen in src/tests/output/.
*/

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const crypto = require('crypto');

let chromium;
let AXE;
try {
  ({ chromium } = require('playwright'));
  AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
} catch (err) {
  test('end-to-end tests', { skip: 'installeer eerst playwright en axe-core (npm install, npx playwright install chromium)' }, () => {});
  return;
}

const SRC = path.join(__dirname, '..', '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'oudegracht-e2e-'));
fs.mkdirSync(path.join(tmp, 'uploads'));
const PHP = process.env.PHP || 'php';
// Tijdelijke testdatabase en uploadmap: je echte database en uploads blijven onaangeroerd.
const ENV = { ...process.env, DB_NAME: `oudegracht_e2e_${crypto.randomBytes(4).toString('hex')}`, DATA_DIR: tmp, UPLOAD_DIR: path.join(tmp, 'uploads') };
const runPhp = (args) => spawnSync(PHP, args, { cwd: SRC, env: ENV, encoding: 'utf8' });

const OUT = path.join(__dirname, '..', 'output');
fs.mkdirSync(OUT, { recursive: true });
const IMAGE = path.join(SRC, 'public', 'media', 'uploads', 'hua-30973-onder-de-kalisbrug-1925.jpg');

let php;
let base;
let browser;
const readData = async () => (await fetch(`${base}/api.php?action=content`)).json();

const freePort = () => new Promise((resolve) => {
  const srv = net.createServer().listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
});
const waitForPort = async (port) => {
  for (let i = 0; i < 50; i++) {
    const ok = await new Promise((resolve) => {
      const socket = net.connect(port, '127.0.0.1', () => { socket.end(); resolve(true); });
      socket.on('error', () => resolve(false));
    });
    if (ok) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('De PHP-server start niet. Staat PHP in het PATH? (of zet PHP=C:\\xampp\\php\\php.exe)');
};

async function newPage(viewport) {
  const page = await browser.newPage({ viewport });
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  // Kaarttegels niet van internet halen: tests moeten ook offline werken.
  await page.route(/tile\.openstreetmap\.org|arcgisonline|basemaps/, (route) => route.abort());
  return page;
}

// Wachten tot opslaan echt klaar is (tijdens het opslaan staat er 'Bezig met opslaan…')
const savedOk = (page) => page.waitForFunction(() => document.querySelector('#saveButton').textContent === 'Alles opgeslagen');

async function axe(page, screen) {
  await page.addScriptTag({ content: AXE });
  const r = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }));
  const list = r.violations.map((v) => `${screen}: ${v.id} – ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`);
  assert.deepEqual(list, [], list.join('\n'));
}

before(async () => {
  const port = await freePort();
  const install = runPhp(['database/install.php', '--force']);
  if (install.status !== 0) throw new Error(`De testdatabase kon niet worden gemaakt. Staat MySQL aan?\n${install.stdout}${install.stderr}`);
  php = spawn(PHP, ['-S', `127.0.0.1:${port}`, '-t', 'public', 'router.php'], { cwd: SRC, env: ENV, stdio: 'ignore' });
  await waitForPort(port);
  base = `http://127.0.0.1:${port}`;
  browser = await chromium.launch();
});
after(async () => {
  if (browser) await browser.close();
  if (php) php.kill();
  runPhp(['database/install.php', '--drop']);
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('bezoekers-app op het digibord (1920×1080)', async () => {
  const page = await newPage({ width: 1920, height: 1080 });
  await page.goto(base + '/');
  await page.waitForTimeout(1200);
  assert.equal(await page.locator('#stage.mode-attract').count(), 1, 'start op het wachtscherm');
  await axe(page, 'wachtscherm');
  await page.screenshot({ path: path.join(OUT, 'app-1-wachtscherm.png') });

  await page.click('#attractCta');
  await page.waitForSelector('#dlgStart:not([hidden])');
  await axe(page, 'uitleg');
  await page.click('#startGo');

  // Tik op nummer 2 in de tijdlijn: de boot vaart erheen
  await page.click('.tstop[data-index="4"]');
  await page.waitForFunction(() => !window.oudegracht.state.sail, null, { timeout: 8000 });
  await page.waitForTimeout(300);
  assert.equal(await page.textContent('#infoTitle'), 'Maartensbrug');
  assert.equal(await page.evaluate(() => document.querySelector('#video').paused), true, 'film staat stil bij de plek');
  assert.equal(await page.locator('.pin.is-active').textContent(), '2', 'actieve plek op de kaart');
  await axe(page, 'hoofdscherm');
  await page.screenshot({ path: path.join(OUT, 'app-2-hoofdscherm.png') });

  // Tik op de balk tussen de nummers (schuiven door de film)
  const box = await page.locator('#track').boundingBox();
  await page.mouse.click(box.x + box.width * 0.9, box.y + box.height / 2 + 20);
  await page.waitForTimeout(400);
  assert.ok(Math.abs(await page.evaluate(() => document.querySelector('#video').currentTime) - 135) < 2);

  // Tik op een plek op de kaart
  await page.locator('.leaflet-marker-icon', { hasText: '2a' }).click();
  await page.waitForFunction(() => !window.oudegracht.state.sail, null, { timeout: 8000 });
  assert.equal(await page.textContent('#infoTitle'), 'Vismarkt');

  // Foto groot bekijken, sluiten met Escape
  await page.click('#infoThumbs .thumb');
  await page.waitForSelector('#dlgPhoto:not([hidden])');
  await axe(page, 'foto');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#dlgPhoto', { state: 'hidden' });

  // Engels
  await page.click('#btnLang');
  assert.equal(await page.getAttribute('html', 'lang'), 'en');
  await axe(page, 'hoofdscherm EN');
  await page.click('#btnLang');

  // Over / colofon
  await page.click('#btnAbout');
  await page.waitForSelector('#dlgAbout:not([hidden])');
  await axe(page, 'over');
  await page.keyboard.press('Escape');

  // Film tot het eind: het eindscherm
  await page.evaluate(() => { const v = document.querySelector('#video'); v.currentTime = v.duration - 1; v.play(); });
  await page.waitForSelector('#dlgEnd:not([hidden])', { timeout: 10000 });
  await axe(page, 'einde');
  await page.click('#endAgain');
  await page.waitForSelector('#dlgEnd', { state: 'hidden' });

  // Niemand meer aan het scherm: "Ben je er nog?" en terug naar het wachtscherm
  await page.evaluate(() => window.oudegracht.showIdleNow());
  await page.waitForSelector('#dlgIdle:not([hidden])');
  await axe(page, 'ben je er nog');
  await page.click('#idleRestart');
  await page.waitForSelector('#stage.mode-attract');

  assert.deepEqual(page.errors, []);
  await page.close();
});

test('bezoekers-app op een telefoon (390×844) heeft geen horizontale scroll', async () => {
  const page = await newPage({ width: 390, height: 844 });
  await page.goto(base + '/');
  await page.waitForTimeout(800);
  await page.click('#attractCta');
  await page.click('#startGo');
  await page.evaluate(() => window.oudegracht.sailToStop(4));
  await page.waitForTimeout(2500);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
  await page.screenshot({ path: path.join(OUT, 'app-3-telefoon.png'), fullPage: true });
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('beheeromgeving: inloggen, bewerken, uploaden, opslaan en terugzetten', async () => {
  const page = await newPage({ width: 1440, height: 900 });
  await page.goto(base + '/cms/');
  await page.waitForSelector('#login:not([hidden])');
  await axe(page, 'cms inloggen');

  await page.fill('#username', 'beheer');
  await page.fill('#password', 'fout');
  await page.click('#loginButton');
  await page.waitForFunction(() => document.querySelector('#loginError').textContent !== '');
  await page.fill('#password', 'oudegracht');
  await page.click('#loginButton');
  await page.waitForSelector('#cms:not([hidden])');
  await axe(page, 'cms algemeen');
  assert.equal(await page.isDisabled('#saveButton'), true, 'niets te bewaren');

  await page.fill('[data-field="intro.title.nl"]', 'Vaar mee!');
  assert.equal(await page.isDisabled('#saveButton'), false);
  await page.click('#saveButton');
  await savedOk(page);
  assert.equal((await readData()).intro.title.nl, 'Vaar mee!');

  await page.click('#navList [data-select="kalisbrug"]');
  await page.waitForSelector('#cmsMap');
  await axe(page, 'cms plek');
  await page.fill('#timeField', '1:41');
  await page.setInputFiles('#imageFiles', IMAGE);
  await page.waitForFunction(() => document.querySelectorAll('#images .image-item').length === 3);

  // Zonder alt-tekst mag het niet opgeslagen worden
  await page.click('#saveButton');
  await page.waitForFunction(() => document.querySelector('#messages').textContent.includes('alt-tekst'));
  await page.screenshot({ path: path.join(OUT, 'cms-1-melding.png') });
  await page.locator('[data-field="alt.nl"]').nth(2).fill('Testbeeld');
  await page.click('#saveButton');
  await savedOk(page);
  const k = (await readData()).stops.find((s) => s.id === 'kalisbrug');
  assert.equal(k.time, 101);
  assert.equal(k.images.length, 3);
  assert.equal(k.images[2].alt.nl, 'Testbeeld');

  // Eerdere versie terugzetten (twee keer klikken)
  await page.click('#navList [data-select="general"]');
  const restore = page.locator('#backups [data-action="restore"]').first();
  await restore.click();
  await restore.click();
  await page.waitForFunction(() => /teruggezet/.test(document.querySelector('#toast').textContent));
  assert.equal((await readData()).stops.find((s) => s.id === 'kalisbrug').images.length, 2);
  await page.screenshot({ path: path.join(OUT, 'cms-2-algemeen.png') });

  await page.click('#logoutButton');
  await page.waitForSelector('#login:not([hidden])');
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('beheeromgeving: eigen wachtwoord wijzigen', async () => {
  const page = await newPage({ width: 1440, height: 900 });
  await page.goto(base + '/cms/');
  await page.waitForSelector('#login:not([hidden])');
  await page.fill('#username', 'beheer');
  await page.fill('#password', 'oudegracht');
  await page.click('#loginButton');
  await page.waitForSelector('#cms:not([hidden])');
  assert.equal(await page.isVisible('#notice'), true, 'waarschuwing over het standaardwachtwoord');
  assert.match(await page.textContent('#cmsUser'), /beheer/);

  // Via de waarschuwing naar het formulier; twee verschillende nieuwe wachtwoorden geven een melding
  await page.click('#noticeLink');
  await page.fill('#pwCurrent', 'oudegracht');
  await page.fill('#pwNew', 'grachtenvaart2027');
  await page.fill('#pwRepeat', 'iets-anders');
  await page.click('#pwSave');
  assert.match(await page.textContent('#pwError'), /niet hetzelfde/);
  await page.fill('#pwRepeat', 'grachtenvaart2027');
  await page.click('#pwSave');
  await page.waitForFunction(() => /gewijzigd/.test(document.querySelector('#toast').textContent));
  assert.equal(await page.isVisible('#notice'), false, 'waarschuwing verdwijnt');
  await axe(page, 'cms wachtwoord');

  // Opnieuw inloggen: het oude wachtwoord werkt niet meer, het nieuwe wel
  await page.click('#logoutButton');
  await page.waitForSelector('#login:not([hidden])');
  await page.fill('#username', 'beheer');
  await page.fill('#password', 'oudegracht');
  await page.click('#loginButton');
  await page.waitForFunction(() => document.querySelector('#loginError').textContent !== '');
  await page.fill('#password', 'grachtenvaart2027');
  await page.click('#loginButton');
  await page.waitForSelector('#cms:not([hidden])');
  assert.equal(await page.isVisible('#notice'), false);
  assert.deepEqual(page.errors, []);
  await page.close();
});

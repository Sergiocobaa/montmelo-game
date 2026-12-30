import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ATOM_URLS = [
  'https://www.catastro.hacienda.gob.es/INSPIRE/buildings/08/ES.SDGC.BU.atom_08.xml',
  'https://www.catastro.minhap.es/INSPIRE/buildings/08/ES.SDGC.BU.atom_08.xml',
];

async function findMontmeloZip() {
  for (const url of ATOM_URLS) {
    console.log(`Checking Catastro ATOM feed: ${url}`);
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'MontmeloGameBuilder/1.0' } });
      if (!res.ok) {
        console.warn(`HTTP ${res.status}`);
        continue;
      }
      const xml = await res.text();
      const matches = [...xml.matchAll(/https?:\/\/[^\s"'<>]*MONTMEL[^\s"'<>]*\.zip/gi)];
      if (matches.length > 0) {
        console.log('Found Montmeló ZIP URL:', matches[0][0]);
        return matches[0][0];
      }
      // Try finding by code 08135 (Montmeló INE/Catastro code) or 08134
      const lines = xml.split('\n').filter((l) => /montmel/i.test(l));
      console.log('Lines mentioning Montmeló:', lines.slice(0, 6));
    } catch (e) {
      console.warn('Error:', e.message);
    }
  }
  return null;
}

const zipUrl = await findMontmeloZip();
if (!zipUrl) {
  console.error('Could not find Montmeló Catastro ZIP URL.');
  process.exit(1);
}

const dataDir = path.resolve('data', 'catastro');
fs.mkdirSync(dataDir, { recursive: true });
const zipPath = path.join(dataDir, 'montmelo-catastro.zip');

console.log(`Downloading ${zipUrl}...`);
const res = await fetch(zipUrl, { headers: { 'User-Agent': 'MontmeloGameBuilder/1.0' } });
if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
const buf = Buffer.from(await res.arrayBuffer());
fs.writeFileSync(zipPath, buf);
console.log(`Downloaded ${(buf.length / 1024).toFixed(1)} KB to ${zipPath}`);

// Extract using PowerShell Expand-Archive
execSync(`powershell -NoProfile -Command "Expand-Archive -LiteralPath '${zipPath}' -DestinationPath '${dataDir}' -Force"`, {
  stdio: 'inherit',
});
console.log('Extracted files:', fs.readdirSync(dataDir));

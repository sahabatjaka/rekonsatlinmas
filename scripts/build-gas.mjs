import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const gasDir = path.join(rootDir, 'gas');

fs.mkdirSync(gasDir, { recursive: true });

// 1. Build gas/Code.gs by injecting masterSeed.json into scripts/Code.template.gs
const masterSeedRaw = fs.readFileSync(path.join(rootDir, 'src', 'data', 'masterSeed.json'), 'utf8');
const masterSeedParsed = JSON.parse(masterSeedRaw);
const codeTemplate = fs.readFileSync(path.join(rootDir, 'scripts', 'Code.template.gs'), 'utf8');
const codeOut = codeTemplate.replace('/*__MASTER_SEED_JSON__*/', JSON.stringify(masterSeedParsed));

new vm.Script(codeOut, { filename: 'Code.gs' });
fs.writeFileSync(path.join(gasDir, 'Code.gs'), codeOut, 'utf8');

// 2. Build single-file gas/Index.html from dist/
const distHtmlPath = path.join(distDir, 'index.html');
if (!fs.existsSync(distHtmlPath)) {
  throw new Error('dist/index.html tidak ditemukan. Jalankan npm run build terlebih dahulu.');
}

let html = fs.readFileSync(distHtmlPath, 'utf8');
const assetsDir = path.join(distDir, 'assets');
const assetFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];

const cssFile = assetFiles.find((f) => f.endsWith('.css'));
const jsFile = assetFiles.find((f) => f.endsWith('.js'));

if (!jsFile) {
  throw new Error('Bundle JS di dist/assets tidak ditemukan.');
}

if (cssFile) {
  const cssContent = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8').replace(/<\/style>/gi, '');
  html = html.replace(
    /<link[^>]+rel=["']stylesheet["'][^>]*>/gi,
    () => `<style>\n${cssContent}\n</style>`
  );
}

const rawJs = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');

// Transpile to ES5 so there are ZERO template-literal backticks (`) or single-line // comments.
// Google Apps Script HtmlService preprocessor treats // inside ES6 backticks as JS line comments and strips the line!
const transpiled = ts.transpileModule(rawJs, {
  compilerOptions: {
    target: ts.ScriptTarget.ES5,
    allowJs: true,
    removeComments: true,
    noEmitHelpers: false,
  },
});

let es5Js = transpiled.outputText.replace(/<\/script>/gi, '<\\/script>');
// Ensure every string literal or statement never leaves literal backticks
const backtickCount = (es5Js.match(/`/g) || []).length;
if (backtickCount > 0) {
  throw new Error(`ES5 bundle still contains ${backtickCount} backticks!`);
}

new vm.Script(es5Js, { filename: 'Index.bundle.js' });

html = html.replace(/<script[^>]+src=["'][^"']+["'][^>]*><\/script>/gi, '');
html = html.replace(
  '</body>',
  () => `<script>\n${es5Js}\n</script>\n</body>`
);

fs.writeFileSync(path.join(gasDir, 'Index.html'), html, 'utf8');

const codeStats = fs.statSync(path.join(gasDir, 'Code.gs'));
const indexStats = fs.statSync(path.join(gasDir, 'Index.html'));
console.log(`Built gas/Code.gs (${(codeStats.size / 1024).toFixed(1)} KB)`);
console.log(`Built gas/Index.html (${(indexStats.size / 1024).toFixed(1)} KB, ES5 zero-backtick)`);

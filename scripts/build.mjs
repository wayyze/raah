import { readFile, mkdir, writeFile, copyFile, cp } from 'node:fs/promises';

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');

const assetEntries = await Promise.all(
  [
    ['/', 'index.html', 'text/html'],
    ['/style.css', 'style.css', 'text/css'],
    ...['app', 'matching', 'globe', 'locations', 'tracker'].map((n) => [
      '/' + n + '.js',
      n + '.js',
      'text/javascript',
    ]),
  ].map(async ([url, name, type]) => [url, [type, await read('src/' + name)]])
);

const assets = Object.fromEntries(assetEntries);
const stripModuleSyntax = (code) =>
  code.replace(/^import [^\n]+\n/gm, '').replace(/^export /gm, '');

const feedCode = stripModuleSyntax(
  [
    await read('src/tracker.js'),
    await read('src/matching.js'),
    await read('src/register.js'),
    await read('src/locations.js'),
    await read('src/feeds.js'),
  ].join('\n')
);

const tracker = (await read('src/tracker.js')).replace(/^export /gm, '');
const output = [
  'const assets=' + JSON.stringify(assets) + ';',
  feedCode,
  await read('src/application-api.js'),
  await read('src/worker.js'),
].join('\n');

await cp('drizzle', 'dist/drizzle', { recursive: true });
await mkdir('dist/server', { recursive: true });
await mkdir('dist/.openai', { recursive: true });
await writeFile('dist/server/index.js', output);
await copyFile('.openai/hosting.json', 'dist/.openai/hosting.json');

const model = stripModuleSyntax(await read('src/matching.js'));
const app = (await read('src/app.js')).replace(/^import [^\n]+\n/gm, '');
const globe = await read('src/globe.js');
const isolated = (s) => '(function(){\n' + s + '\n})();';

const lookups = `window.atlasLocalLookup=async path=>{const u=new URL(path,'https://career.invalid');if(u.pathname==='/api/employer'){const r=await registeredJobs([{company:u.searchParams.get('name')}]);return {registerStatus:r.registerStatus,register:r.eligible[0]?.register||null};}return u.pathname==='/api/search'?searchJobs(u.searchParams.get('q')||'',u.searchParams.get('location')||'',fetch,u.searchParams.get('mode')):getListing(u.searchParams.get('url')||'');};`;

const script = [
  isolated(feedCode + '\n' + lookups),
  isolated(globe),
  isolated(
    (await read('src/locations.js')).replace(/^export /gm, '') +
      '\n' +
      model +
      '\n' +
      tracker +
      '\n' +
      app
  ),
].join('');

const html = assets['/'][1]
  .replace('href="/account"', 'href="#plan"')
  .replace(/<link\s+rel="stylesheet"\s+href="\/style\.css"\s*>/i, () => '<style>' + assets['/style.css'][1] + '</style>')
  .replace(/<script\s+type="module"\s+src="\/app\.js"\s*><\/script>/i, () => '<script>' + script.replace(/<\/script/gi, '<\\/script') + '</script>');

await writeFile('Career-Atlas.html', html);
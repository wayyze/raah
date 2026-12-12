export const registerPage =
  'https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers';
const metadataURL = registerPage.replace('gov.uk/', 'gov.uk/api/content/');
const cacheByTransport = new WeakMap();

function employerKey(name) {
  return String(name || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[.,’']/g, '')
    .replace(/\blimited\b/g, 'ltd')
    .replace(/\s+/g, ' ')
    .trim();
}

function* csvRows(csv) {
  let row = [],
    field = '',
    quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (c === '"') {
      if (quoted && csv[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && c === ',') {
      row.push(field);
      field = '';
    } else if (!quoted && (c === '\n' || c === '\r')) {
      if (c === '\r' && csv[i + 1] === '\n') i++;
      row.push(field);
      yield row;
      row = [];
      field = '';
    } else {
      field += c;
    }
  }
  if (quoted) throw Error('Incomplete register');
  if (field || row.length) {
    row.push(field);
    yield row;
  }
}

export function registerMatches(csv, names, source) {
  const wanted = new Set(names.map(employerKey).filter(Boolean));
  const found = new Map();
  const rows = csvRows(csv.replace(/^\uFEFF/, ''));
  const head = rows.next().value || [];
  const [nameCol, townCol, ratingCol, routeCol] = [
    'organisation name',
    'town/city',
    'type & rating',
    'route',
  ].map((h) => head.findIndex((c) => c.trim().toLowerCase() === h));

  if (Math.min(nameCol, townCol, ratingCol, routeCol) < 0) {
    throw Error('Unknown register format');
  }

  for (const row of rows) {
    const legal = row[nameCol]?.trim();
    const routeText = row[routeCol]?.trim();
    if (!legal || !routeText) continue;

    const town = (row[townCol] || '').trim();
    const rating = (row[ratingCol] || '').trim();
    const aliases = legal.split(/\s+(?:t\/a|trading as)\s+/i);

    for (const k of new Set([legal, ...aliases].map(employerKey))) {
      if (!wanted.has(k)) continue;
      if (!found.has(k)) found.set(k, new Map());
      const employers = found.get(k);
      const entry = employers.get(legal) || {
        name: legal,
        town,
        routes: [],
        ...source,
      };
      const routeEntry = rating ? `${routeText} · ${rating}` : routeText;
      if (!entry.routes.includes(routeEntry)) entry.routes.push(routeEntry);
      employers.set(legal, entry);
    }
  }

  return new Map(
    [...found]
      .filter(([, group]) => group.size === 1)
      .map(([key, group]) => [key, group.values().next().value])
  );
}

async function officialFile(fetcher) {
  const opts = { redirect: 'error', signal: AbortSignal.timeout(20000) };
  const metadata = await fetcher(metadataURL, opts);
  if (!metadata.ok) throw Error('Register metadata unavailable');
  const json = await metadata.json();
  const attachment = json.details?.attachments?.find(
    (a) =>
      a.url?.startsWith('https://assets.publishing.service.gov.uk/') &&
      /\.csv$/i.test(a.url)
  );
  if (!attachment) throw Error('Official CSV unavailable');
  const res = await fetcher(attachment.url, opts);
  if (!res.ok) throw Error('Official CSV unavailable');
  const csv = await res.text();
  if (!csv.trim()) throw Error('Empty register');

  return {
    csv,
    source: {
      url: attachment.url,
      published:
        attachment.url.match(/\d{4}-\d{2}-\d{2}/)?.[0] ||
        json.public_updated_at?.slice(0, 10) ||
        '',
      checkedAt: new Date().toISOString(),
    },
  };
}

export async function checkEmployers(names, fetcher = fetch) {
  if (!names.length) return { status: 'checked', matches: new Map() };
  try {
    let cache = cacheByTransport.get(fetcher);
    if (!cache || Date.now() - cache.time > 3600000) {
      cache = { time: Date.now(), file: officialFile(fetcher) };
      cacheByTransport.set(fetcher, cache);
    }
    const { csv, source } = await cache.file;
    return { status: 'checked', matches: registerMatches(csv, names, source), source };
  } catch {
    cacheByTransport.delete(fetcher);
    return { status: 'unavailable', matches: new Map() };
  }
}

export async function registeredJobs(jobs, fetcher = fetch) {
  const { status, matches, source } = await checkEmployers(
    jobs.map((j) => j.company),
    fetcher
  );
  const eligible = [];
  for (const job of jobs) {
    const evidence = matches.get(employerKey(job.company));
    if (evidence) eligible.push({ ...job, register: evidence });
  }
  return {
    eligible,
    registerStatus: status,
    registerSource: source,
    withheld: jobs.length - eligible.length,
  };
}
async function applicationApi(req, env) {
  const user = req.headers.get('oai-authenticated-user-id');
  if (!user) return json({ error: 'Sign in to use your applications.' }, 401);

  const select =
    'SELECT job_id AS id,url,title,company,location,contact,applied,status,followup,version FROM applications WHERE user_id=?';

  if (req.method === 'GET') {
    const { results } = await env.DB.prepare(
      select + ' ORDER BY applied DESC, title, job_id'
    )
      .bind(user)
      .all();
    return json({ applications: results });
  }

  if (req.method !== 'POST' && req.method !== 'PUT') {
    return json({ error: 'Unsupported method.' }, 405);
  }

  if (req.headers.get('origin') !== new URL(req.url).origin) {
    return json({ error: 'Invalid origin.' }, 403);
  }

  const data = await req.json().catch(() => null);
  if (!validApplication(data)) {
    return json({ error: 'Check the application details.' }, 400);
  }

  const { id, title, company, location, contact, applied, status, followup, version } = data;
  const safeUrl = typeof data.url === 'string' && /^https:\/\//i.test(data.url) ? data.url : '';

  if (req.method === 'POST') {
    await env.DB.prepare(
      'INSERT INTO applications(user_id,job_id,url,title,company,location,contact,applied,status,followup) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id,job_id) DO NOTHING'
    )
      .bind(user, id, safeUrl, title, company, location, contact, applied, status, followup)
      .run();
  } else {
    if (!Number.isSafeInteger(version)) {
      return json({ error: 'Refresh the dashboard.' }, 400);
    }
    const result = await env.DB.prepare(
      'UPDATE applications SET contact=?,applied=?,status=?,followup=?,version=version+1 WHERE user_id=? AND job_id=? AND version=?'
    )
      .bind(contact, applied, status, followup, user, id, version)
      .run();
    if (!result.meta.changes) {
      return json({ error: 'This row has changed. Reload and try again.' }, 409);
    }
  }

  const application = await env.DB.prepare(select + ' AND job_id=?')
    .bind(user, id)
    .first();
  return json({ application });
}
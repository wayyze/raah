function json(obj, status = 200) {
  return Response.json(obj, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    const userId = req.headers.get('oai-authenticated-user-id');

    if (!userId && u.pathname !== '/style.css') {
      return json({ error: 'Sign in required' }, 401);
    }

    if (u.pathname === '/account') {
      return Response.redirect(u.origin + '/', 302);
    }
    if (u.pathname.startsWith('/account/')) {
      return json({ error: 'Payments are disabled.' }, 403);
    }

    if (u.pathname === '/api/applications') {
      try {
        return await applicationApi(req, env);
      } catch {
        return json({ error: 'Applications are temporarily unavailable.' }, 503);
      }
    }

    if (req.method !== 'GET') {
      return json({ error: 'Method not supported' }, 405);
    }

    if (u.pathname === '/api/search') {
      const q = (u.searchParams.get('q') || '').trim();
      const location = (u.searchParams.get('location') || '').trim();
      if (q.length < 2 || q.length > 110 || location.length > 100) {
        return json({ error: 'Enter a job title of 2–110 characters.' }, 400);
      }
      return json(await searchJobs(q, location, fetch, u.searchParams.get('mode')));
    }

    if (u.pathname === '/api/employer') {
      const name = (u.searchParams.get('name') || '').trim().slice(0, 250);
      const result = await registeredJobs(name ? [{ company: name }] : []);
      return json({
        registerStatus: result.registerStatus,
        register: result.eligible[0]?.register || null,
      });
    }

    if (u.pathname === '/api/access') {
      return json({ access: true });
    }

    if (u.pathname === '/api/check') {
      const value = u.searchParams.get('url') || '';
      if (value.length > 2500) {
        return json({ error: 'Link is too long.' }, 400);
      }
      return json(await getListing(value));
    }

    const asset = assets[u.pathname];
    if (!Array.isArray(asset)) {
      return new Response('Page not found', { status: 404 });
    }

    let body = asset[1];
    if (u.pathname === '/') {
      const digest = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(userId)
      );
      const tag = Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, '0')
      ).join('');
      body = body.replace('</head>', `<meta name="atlas-account" content="${tag}"></head>`);
    }

    return new Response(body, {
      headers: {
        'Content-Type': asset[0] + '; charset=utf-8',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
      },
    });
  },
};
const WEEK_SECONDS = 7 * 24 * 60 * 60;
const PLAN_COPY =
  'Seven days free, then £10 per month if you choose to subscribe. No card is needed for the trial.';

const escHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));

async function stripeCall(env, path, fields = null, key = '') {
  const headers = { Authorization: 'Bearer ' + env.STRIPE_SECRET_KEY };
  if (key) headers['Idempotency-Key'] = key;

  const res = await fetch('https://api.stripe.com/v1/' + path, {
    method: fields ? 'POST' : 'GET',
    headers,
    body: fields ? new URLSearchParams(fields) : undefined,
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) throw Error('Billing provider unavailable');
  return res.json();
}

export async function membership(env, user, now) {
  const account = await env.DB.prepare(
    'SELECT trial_end,customer FROM memberships WHERE user_id=?'
  )
    .bind(user)
    .first();

  if (!account) return { status: 'new' };
  if (account.trial_end > now) return { status: 'trial', end: account.trial_end };
  if (!account.customer) return { status: 'expired' };

  const subs = await stripeCall(
    env,
    'subscriptions?' +
      new URLSearchParams({
        customer: account.customer,
        price: env.STRIPE_PRICE_ID,
        status: 'active',
        limit: '1',
      })
  );

  return {
    status: subs.data.length ? 'paid' : 'expired',
    customer: account.customer,
  };
}

function accountPage(status, end, ready) {
  const formattedEnd = end ? new Date(end * 1000).toUTCString() : '';
  const messages = {
    anonymous: 'Sign in to start your free week.',
    new: 'Start your seven-day trial when you’re ready.',
    trial: `Your free week ends ${formattedEnd}.`,
    paid: 'Your monthly subscription is active.',
    expired: 'Your free week has ended.',
    unavailable: 'Account services are temporarily unavailable. Please try again later.',
  };

  const action = (route, label) =>
    `<form method="POST" action="/account/${escHtml(route)}"><button class="btn">${escHtml(label)}</button></form>`;

  let controls = '';
  if (status === 'anonymous') {
    controls =
      '<a class="btn" href="/signin-with-chatgpt?return_to=%2Faccount" target="_top">Sign in</a>';
  } else if (status === 'new') {
    controls = action('start', 'Start free week');
  } else if (status === 'trial' || status === 'paid') {
    controls = '<a class="btn" href="/">Open workspace</a>';
  }
  if (status === 'paid') {
    controls += action('portal', 'Manage or cancel subscription');
  }
  if (status === 'expired') {
    controls = ready
      ? action('checkout', 'Subscribe for £10 per month')
      : '<p>Paid subscriptions are not yet available.</p>';
  }

  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Your plan · raah</title><link rel="stylesheet" href="/style.css"><main class="shell"><section class="banner"><div class="banner-copy"><span class="eyebrow">02 / MEMBERSHIP</span><h1>raah <bdi class="urdu-name" lang="ur" dir="rtl">راہ</bdi></h1><p>The path, made simple</p></div></section><section class="panel panel-pad"><h2>£10 per month</h2><p>${escHtml(PLAN_COPY)}</p><p>${escHtml(messages[status] || '')}</p><div class="actions">${controls}</div></section></main></html>`;

  return new Response(html, {
    status: status === 'unavailable' ? 503 : 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store',
    },
  });
}

export async function billingGate(req, env = {}, now = Math.floor(Date.now() / 1000)) {
  const url = new URL(req.url);
  const path = url.pathname;
  if (path === '/style.css') return null;

  const user = req.headers.get('oai-authenticated-user-id');
  const ready = Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_PRICE_ID);
  const accountPath = path === '/account' || path.startsWith('/account/');
  const isPage = path === '/' || accountPath;

  const blocked = (status, http) =>
    isPage
      ? accountPage(status, null, ready)
      : Response.json({ error: status }, { status: http, headers: { 'Cache-Control': 'no-store' } });

  if (!user) return blocked('anonymous', 401);
  if (!env.DB) return blocked('unavailable', 503);

  try {
    const write = req.method === 'POST' && accountPath;
    if (write && req.headers.get('Origin') !== url.origin) {
      return new Response('Invalid request origin', { status: 403 });
    }

    if (path === '/account/start' && write) {
      await env.DB.prepare(
        'INSERT INTO memberships(user_id,trial_end) VALUES(?,?) ON CONFLICT(user_id) DO NOTHING'
      )
        .bind(user, now + WEEK_SECONDS)
        .run();
      return Response.redirect(url.origin + '/', 303);
    }

    const member = await membership(env, user, now);

    if (path === '/account/checkout' && write && member.status === 'expired' && ready) {
      const price = await stripeCall(env, 'prices/' + encodeURIComponent(env.STRIPE_PRICE_ID));
      if (
        !price.active ||
        price.currency !== 'gbp' ||
        price.unit_amount !== 1000 ||
        price.recurring?.interval !== 'month' ||
        price.recurring.interval_count !== 1 ||
        price.recurring.usage_type !== 'licensed'
      ) {
        throw Error('Unexpected price');
      }

      let customer = member.customer;
      if (!customer) {
        const record = await stripeCall(
          env,
          'customers',
          { 'metadata[atlas_user]': user },
          'atlas-customer-' + user
        );
        await env.DB.prepare(
          'UPDATE memberships SET customer=? WHERE user_id=? AND customer IS NULL'
        )
          .bind(record.id, user)
          .run();
        const updated = await env.DB.prepare(
          'SELECT customer FROM memberships WHERE user_id=?'
        )
          .bind(user)
          .first();
        customer = updated?.customer;
      }

      const previous = await stripeCall(
        env,
        'checkout/sessions?' + new URLSearchParams({ customer, limit: '1' })
      );
      const latest = previous.data[0];

      if (latest?.status === 'open' && latest.mode === 'subscription') {
        return Response.redirect(latest.url, 303);
      }
      if (latest?.status === 'complete' && latest.subscription) {
        const sub = await stripeCall(
          env,
          'subscriptions/' + encodeURIComponent(latest.subscription)
        );
        if (!['canceled', 'incomplete_expired'].includes(sub.status)) {
          return Response.redirect(url.origin + '/account', 303);
        }
      }

      const session = await stripeCall(
        env,
        'checkout/sessions',
        {
          mode: 'subscription',
          customer,
          'line_items[0][price]': price.id,
          'line_items[0][quantity]': '1',
          'payment_method_types[0]': 'card',
          success_url: url.origin + '/account',
          cancel_url: url.origin + '/account',
        },
        'atlas-checkout-' + customer + '-' + (latest?.id || 'first')
      );
      return Response.redirect(session.url, 303);
    }

    if (path === '/account/portal' && write && member.customer && ready) {
      const portal = await stripeCall(env, 'billing_portal/sessions', {
        customer: member.customer,
        return_url: url.origin + '/account',
      });
      return Response.redirect(portal.url, 303);
    }

    if (accountPath) return accountPage(member.status, member.end, ready);
    if (!['trial', 'paid'].includes(member.status)) return blocked(member.status, 402);
    return null;
  } catch {
    return blocked('unavailable', 503);
  }
}
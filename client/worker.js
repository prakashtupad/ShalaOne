/**
 * ShalaOne (ಶಾಲಾ ಒನ್) — Cloudflare Workers Static Assets + API Proxy
 *
 * - Static SPA files (/, /school/:slug/*, /assets/*, /images/*) are served directly
 *   by Cloudflare Workers Static Assets (unlimited free bandwidth).
 * - /api/* requests run through this Worker (via run_worker_first) and are proxied
 *   transparently to env.API_ORIGIN (e.g., https://shalaone-api.onrender.com),
 *   keeping the frontend 100% same-origin with zero CORS friction.
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Redirect www.shalaone.in -> https://shalaone.in
    if (url.hostname === 'www.shalaone.in') {
      url.hostname = 'shalaone.in';
      return Response.redirect(url.toString(), 301);
    }

    // Proxy /api/* to the standalone Node.js backend (Render / Koyeb)
    if (url.pathname.startsWith('/api/')) {
      const rawOrigin = (env.API_ORIGIN || '').trim().replace(/\/+$/, '');
      if (!rawOrigin) {
        return new Response(
          JSON.stringify({
            success: false,
            message: 'Backend API_ORIGIN is not configured on Cloudflare Worker.',
          }),
          { status: 503, headers: { 'Content-Type': 'application/json' } }
        );
      }

      const targetUrl = `${rawOrigin}${url.pathname}${url.search}`;
      const proxyHeaders = new Headers(request.headers);
      proxyHeaders.delete('host');
      proxyHeaders.set('x-forwarded-host', url.hostname);
      proxyHeaders.set('x-forwarded-proto', url.protocol.replace(':', ''));

      const init = {
        method: request.method,
        headers: proxyHeaders,
        redirect: 'manual',
      };

      if (request.method !== 'GET' && request.method !== 'HEAD') {
        init.body = request.body;
      }

      try {
        const upstream = await fetch(targetUrl, init);
        const respHeaders = new Headers(upstream.headers);
        return new Response(upstream.body, {
          status: upstream.status,
          statusText: upstream.statusText,
          headers: respHeaders,
        });
      } catch (err) {
        return new Response(
          JSON.stringify({
            success: false,
            message: 'Upstream API temporarily unavailable. Please retry in a few seconds.',
          }),
          { status: 502, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }

    // Fallback to Cloudflare Workers Static Assets (SPA)
    return env.ASSETS.fetch(request);
  },
};

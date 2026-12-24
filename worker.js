export default {
  async fetch(request, env) {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, x-api-key',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const reqUrl = new URL(request.url);
    const slug = reqUrl.searchParams.get('slug');
    const targetUrl = reqUrl.searchParams.get('url');

    if (!slug || !targetUrl) {
      return new Response(
        JSON.stringify({ error: 'Parameter slug dan url wajib diisi.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const upstreamParams = new URLSearchParams({ url: targetUrl });
    const confirmUnlock = reqUrl.searchParams.get('confirmUnlock');
    if (confirmUnlock !== null) {
      upstreamParams.set('confirmUnlock', confirmUnlock);
    }

    const upstreamUrl = `https://api.zapi.ink/v1/bypass-tools:${encodeURIComponent(slug)}/resolve?${upstreamParams.toString()}`;
    const apiKey = env.BYPASS_API_KEY || '';

    try {
      const res = await fetch(upstreamUrl, {
        method: 'GET',
        headers: { 'x-api-key': apiKey },
      });
      const body = await res.text();
      return new Response(body, {
        status: res.status,
        headers: {
          ...corsHeaders,
          'Content-Type': res.headers.get('Content-Type') || 'application/json',
        },
      });
    } catch (err) {
      return new Response(
        JSON.stringify({ error: 'Gagal menghubungi server upstream.' }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
  },
};

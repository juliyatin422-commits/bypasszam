// Supabase Edge Function: proxy bypass.
// API key zapi disimpan sebagai secret server (BYPASS_API_KEY), tidak pernah dikirim ke browser.
// Deploy: Supabase Dashboard -> Edge Functions -> Deploy a new function -> nama "bypass" -> tempel file ini.
// Lalu isi secret BYPASS_API_KEY di Edge Functions -> Manage secrets.
// Set proxy URL di bot: /setproxy https://vwbbhxuyleesjtpezxet.supabase.co/functions/v1/bypass

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  const reqUrl = new URL(req.url);
  const slug = reqUrl.searchParams.get('slug');
  const targetUrl = reqUrl.searchParams.get('url');

  if (!slug || !targetUrl) {
    return new Response(
      JSON.stringify({ error: 'Parameter slug dan url wajib diisi.' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }

  const upstreamParams = new URLSearchParams({ url: targetUrl });
  const confirmUnlock = reqUrl.searchParams.get('confirmUnlock');
  if (confirmUnlock !== null) upstreamParams.set('confirmUnlock', confirmUnlock);

  const upstreamUrl = `https://api.zapi.ink/v1/bypass-tools:${encodeURIComponent(slug)}/resolve?${upstreamParams.toString()}`;
  const apiKey = Deno.env.get('BYPASS_API_KEY') || '';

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
  } catch (_err) {
    return new Response(
      JSON.stringify({ error: 'Gagal menghubungi server upstream.' }),
      { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});

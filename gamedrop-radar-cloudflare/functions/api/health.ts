export const onRequestGet: PagesFunction = async () => new Response(JSON.stringify({ status: "ok", platform: "cloudflare-pages" }), { headers: { "Content-Type": "application/json" } });

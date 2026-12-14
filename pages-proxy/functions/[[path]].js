// Optional Cloudflare Pages proxy. Configure ORIGIN in the Pages environment.
export async function onRequest({request, env}) {
  if (!env.ORIGIN) return new Response("Set ORIGIN to the dashboard URL", {status: 503});
  const url = new URL(request.url);
  const target = new URL(env.ORIGIN);
  if (target.protocol !== "https:") return new Response("HTTPS origin required", {status: 503});
  if (request.method !== "GET") return new Response("Method not allowed", {status: 405});
  target.pathname = url.pathname;
  target.search = url.search;
  const response = await fetch(target, {redirect: "manual"});
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  return new Response(response.body, {status: response.status, headers});
}

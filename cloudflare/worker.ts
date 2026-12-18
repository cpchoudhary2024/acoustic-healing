// Entry point for Cloudflare Workers. Next.js is served by the OpenNext handler;
// media files are answered here so byte-range requests get a proper 206, which
// Safari requires before it will play or seek audio and video.
// @ts-expect-error generated at build time by `opennextjs-cloudflare build`
import handler from "../.open-next/worker.js";
// @ts-expect-error generated at build time
export * from "../.open-next/worker.js";
import { parseRange } from "./range";

type Env = { ASSETS: { fetch(req: Request): Promise<Response> } };

const MEDIA = /^\/(audio|visuals)\/.+\.(m4a|webm|mp4|mp3|ogg|wav|flac)$/i;


async function serveMedia(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const asset = await env.ASSETS.fetch(new Request(url.toString(), { method: "GET" }));
  if (!asset.ok) return asset;
  const headers = new Headers(asset.headers);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  const range = req.headers.get("Range");
  if (!range) return new Response(req.method === "HEAD" ? null : asset.body, { status: 200, headers });
  const body = await asset.arrayBuffer();
  const span = parseRange(range, body.byteLength);
  if (!span) {
    headers.set("Content-Range", `bytes */${body.byteLength}`);
    return new Response(null, { status: 416, headers });
  }
  const [start, end] = span;
  headers.set("Content-Range", `bytes ${start}-${end}/${body.byteLength}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(req.method === "HEAD" ? null : body.slice(start, end + 1), { status: 206, headers });
}

const worker = {
  async fetch(req: Request, env: Env, ctx: unknown): Promise<Response> {
    const { pathname } = new URL(req.url);
    if ((req.method === "GET" || req.method === "HEAD") && MEDIA.test(pathname)) return serveMedia(req, env);
    return handler.fetch(req, env, ctx);
  },
};

export default worker;

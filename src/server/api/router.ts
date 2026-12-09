import { NextRequest } from "next/server";
import { json } from "../http";

type Handler = (req: NextRequest, ctx: { params: Promise<any> }) => Promise<Response>;
export type Route = [method: string, pattern: string, handler: Handler];

export function createRouter(routes: Route[]) {
  // Literal segments win over ":param" segments.
  const table = routes
    .map(([method, pattern, handler]) => ({ method, parts: pattern.split("/"), handler }))
    .sort((a, b) => a.parts.filter((p) => p.startsWith(":")).length - b.parts.filter((p) => p.startsWith(":")).length);

  return async (req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) => {
    const { path } = await ctx.params;
    for (const r of table) {
      if (r.method !== req.method || r.parts.length !== path.length) continue;
      const params: Record<string, string> = {};
      if (r.parts.every((p, i) => (p.startsWith(":") ? ((params[p.slice(1)] = path[i]), true) : p === path[i])))
        return r.handler(req, { params: Promise.resolve(params) });
    }
    return json({ error: "Not found." }, 404);
  };
}

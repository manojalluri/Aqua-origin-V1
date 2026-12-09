import { NextRequest } from "next/server";
import { getUser, type Realm } from "./auth";
import { HttpError, json, sameOrigin } from "./http";
import { can, type Permission, type SessionUser } from "@/lib/shared";

type Ctx = { user: SessionUser; params: Record<string, string> };
type Handler<C> = (req: NextRequest, ctx: C) => Promise<unknown>;

function wrap<C>(build: (params: Record<string, string>) => Promise<C>, handler: Handler<C>) {
  return async (req: NextRequest, route: { params: Promise<any> }) => {
    try {
      if (!sameOrigin(req)) throw new HttpError(403, "Request blocked.");
      const out = await handler(req, await build(await route.params));
      return out instanceof Response ? out : json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message, fields: e.fields }, e.status);
      console.error(e);
      return json({ error: "Something went wrong. Please try again." }, 500);
    }
  };
}

export const open = (handler: Handler<{ params: Record<string, string> }>) => wrap(async (params) => ({ params }), handler);

function secured(realm: Realm, allow: (u: SessionUser) => boolean, handler: Handler<Ctx>) {
  return wrap(async (params) => {
    const user = await getUser(realm);
    if (!user) throw new HttpError(401, "Please sign in to continue.");
    if (!allow(user)) throw new HttpError(403, "You do not have permission to do this.");
    return { user, params };
  }, handler);
}

export const farmer = (h: Handler<Ctx>) => secured("farmer", () => true, h);
export const admin = (h: Handler<Ctx>) => secured("admin", () => true, h);
export const adminCan = (p: Permission, h: Handler<Ctx>) => secured("admin", (u) => can(u, p), h);
export const superAdmin = (h: Handler<Ctx>) => secured("admin", (u) => u.role === "super_admin", h);

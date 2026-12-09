import { createRouter } from "@/server/api/router";
import { authRoutes } from "@/server/api/auth";
import { farmerRoutes } from "@/server/api/farmer";
import { priceRoutes } from "@/server/api/prices";
import { requestRoutes } from "@/server/api/requests";
import { notificationRoutes } from "@/server/api/notifications";
import { adminRoutes } from "@/server/api/admin";
import { farmRoutes } from "@/server/api/farm";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const handle = createRouter([...authRoutes, ...farmerRoutes, ...priceRoutes, ...requestRoutes, ...notificationRoutes, ...adminRoutes, ...farmRoutes]);
export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };

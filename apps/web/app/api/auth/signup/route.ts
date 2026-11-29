import type { NextRequest } from "next/server";
import { authRoute } from "@/lib/auth-route";

export const POST = (req: NextRequest) => authRoute(req, "/auth/signup");

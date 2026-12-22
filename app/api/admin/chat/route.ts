/**
 * This is where the admin chat API route will live.
 *
 * During the workshop you'll wire this up to the workflow in
 * `lib/workflows/admin-chat-flow.ts` using `start()` from `workflow/api` and
 * `createUIMessageStreamResponse` from `ai`. The chat panel in
 * `components/admin-agent-chat.tsx` posts here once you wire it up with `useChat`.
 *
 * Workshop docs: https://ship-sf-agent-foundations-docs.vercel.app/docs/admin-setup
 */

import type { NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { startChat } from "@/lib/chat-server";
import { adminChat } from "@/lib/workflows/admin-chat-flow";

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  return startChat(request, "admin-chat", adminChat);
}

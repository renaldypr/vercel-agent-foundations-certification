import type { NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { resumeChat } from "@/lib/chat-server";
import { adminChat } from "@/lib/workflows/admin-chat-flow";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isAdminRequest(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  return resumeChat(request, id, adminChat);
}

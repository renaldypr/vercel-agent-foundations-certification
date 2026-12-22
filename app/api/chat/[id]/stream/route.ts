/**
 * This is where we'll add a route for resuming a stream for an agent chat.
 *
 * During the workshop you will wire this up in the Workflows chapter.
 *
 * Workshop docs: https://ship-sf-agent-foundations-docs.vercel.app/docs/workflow
 */

import { resumeChat } from "@/lib/chat-server";
import { shoppingChat } from "@/lib/workflows/chat-flow";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return resumeChat(request, id, shoppingChat);
}

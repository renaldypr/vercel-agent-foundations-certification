/**
 * This is where the chat API route will live.
 *
 * During the workshop you'll wire this up to the agent in `lib/agent.ts`
 * using `createAgentUIStreamResponse` from the AI SDK. The chat panel in
 * `components/agent-chat.tsx` posts here once you swap its placeholder
 * `useState` for `useChat`.
 *
 * Workshop docs: https://ship-sf-agent-foundations-docs.vercel.app/docs/chat-agent
 */

import { startChat } from "@/lib/chat-server";
import { shoppingChat } from "@/lib/workflows/chat-flow";

export async function POST(request: Request) {
  return startChat(request, "shopping-chat", shoppingChat);
}

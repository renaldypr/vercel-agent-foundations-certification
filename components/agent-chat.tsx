"use client";

/**
 * Welcome! This is the chat panel you will edit for the workshop!
 *
 * During the workshop you'll connect it to a real agent: swap the
 * local `useState` for `useChat` from the AI SDK, point the form
 * at `sendMessage`, and render each message's `parts` inside
 * `<ConversationContent>`.
 *
 * Workshop docs: https://ship-sf-agent-foundations-docs.vercel.app/docs/chat-agent
 */
import { ChatPanel } from "@/components/chat/chat-panel";
import { ShoppingToolPart } from "@/components/shopping/tool-part";
import { useDurableChat } from "@/hooks/use-durable-chat";
import type { ShoppingUIMessage } from "@/lib/tools";

const SUGGESTIONS = [
  "Show me everything you sell",
  "Find a gift under $25",
  "I want to return an order",
];

export function AgentChat() {
  const chat = useDurableChat<ShoppingUIMessage>({
    api: "/api/chat",
    storageKey: "shopping-chat",
  });

  return (
    <ChatPanel
      chat={chat}
      label="Shopping chat"
      intro="I can find products and start a return for you."
      suggestions={SUGGESTIONS}
      placeholder="Ask about products or returns"
      renderToolPart={(part) => (
        <ShoppingToolPart part={part} onSend={chat.send} />
      )}
    />
  );
}

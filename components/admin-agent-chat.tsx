"use client";

/**
 * Welcome! This is the chat panel you will edit for the workshop!
 *
 * During the workshop you'll connect it to a real agent: swap the
 * local `useState` for `useChat` from the AI SDK, point the form
 * at `sendMessage`, and render each message's `parts` inside
 * `<ConversationContent>`.
 *
 * Workshop docs: https://ship-sf-agent-foundations-docs.vercel.app/docs/admin-setup
 */
import Link from "next/link";
import { AdminToolPart } from "@/components/admin/tool-part";
import { ChatPanel } from "@/components/chat/chat-panel";
import { Notice } from "@/components/chat/chat-status";
import { isSignedOutError, useDurableChat } from "@/hooks/use-durable-chat";
import type { AdminUIMessage } from "@/lib/admin-tools";

export const ADMIN_CHAT_STORAGE_KEY = "admin-chat";

const SUGGESTIONS = [
  "Which top sellers are low on stock?",
  "Which products have the highest return rates?",
  "What were yesterday's top sellers?",
  "Summarize this week's revenue",
  "Which open tickets are most urgent?",
];

export function AdminAgentChat() {
  const chat = useDurableChat<AdminUIMessage>({
    api: "/api/admin/chat",
    storageKey: ADMIN_CHAT_STORAGE_KEY,
  });

  return (
    <ChatPanel
      chat={chat}
      label="Store admin chat"
      intro="Ask about sales, stock, returns, and support tickets. I can also remember how you like things done."
      suggestions={SUGGESTIONS}
      placeholder="Ask about your store"
      renderToolPart={(part) => <AdminToolPart part={part} />}
      problem={
        isSignedOutError(chat.error) ? (
          <div role="alert">
            <Notice tone="error">
              You&apos;re signed out.{" "}
              <Link href="/admin/login" className="underline">
                Sign in again
              </Link>{" "}
              to continue this conversation.
            </Notice>
          </div>
        ) : undefined
      }
    />
  );
}

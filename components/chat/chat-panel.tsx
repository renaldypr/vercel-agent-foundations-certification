"use client";

import { Fragment, type ReactNode } from "react";
import { Bot } from "lucide-react";
import type { UIMessage } from "ai";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import { Suggestion } from "@/components/ai-elements/suggestion";
import { ChatComposer } from "@/components/chat/chat-composer";
import { ProgressLine, RetryNotice } from "@/components/chat/chat-status";
import type { DurableChat } from "@/hooks/use-durable-chat";

interface ChatPanelProps<M extends UIMessage> {
  chat: DurableChat<M>;
  label: string;
  intro: string;
  suggestions: string[];
  placeholder: string;
  renderToolPart: (part: M["parts"][number]) => ReactNode;
  problem?: ReactNode;
}

/** The conversation and input shared by both chats. */
export function ChatPanel<M extends UIMessage>({
  chat,
  label,
  intro,
  suggestions,
  placeholder,
  renderToolPart,
  problem,
}: ChatPanelProps<M>) {
  const { messages, isBusy, isReady, isThinking, needsRetry } = chat;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Conversation className="min-h-0 flex-1" aria-label={label}>
        <ConversationContent className="gap-6">
          {isReady && messages.length === 0 && (
            <ConversationEmptyState className="py-10">
              <Bot
                className="size-6 text-muted-foreground"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h2 className="text-sm font-medium">How can I help?</h2>
                <p className="text-sm text-muted-foreground">{intro}</p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {suggestions.map((suggestion) => (
                  <Suggestion
                    key={suggestion}
                    suggestion={suggestion}
                    onClick={chat.send}
                  />
                ))}
              </div>
            </ConversationEmptyState>
          )}

          {messages.map((message) => (
            <Message key={message.id} from={message.role}>
              <MessageContent
                className={message.role === "assistant" ? "w-full gap-4" : ""}
              >
                {message.parts.map((part, index) => {
                  if (part.type !== "text") {
                    return (
                      <Fragment key={index}>{renderToolPart(part)}</Fragment>
                    );
                  }
                  return message.role === "user" ? (
                    <p
                      key={index}
                      className="whitespace-pre-wrap wrap-break-word"
                    >
                      {part.text}
                    </p>
                  ) : (
                    <MessageResponse key={index}>{part.text}</MessageResponse>
                  );
                })}
              </MessageContent>
            </Message>
          ))}

          {isThinking && <ProgressLine>Thinking…</ProgressLine>}
          {needsRetry && (problem ?? <RetryNotice onRetry={chat.retry} />)}
        </ConversationContent>
        <ConversationScrollButton aria-label="Scroll to latest message" />
      </Conversation>

      <div className="border-t p-3">
        <ChatComposer
          label={placeholder}
          isBusy={isBusy}
          hasMessages={messages.length > 0}
          onSend={chat.send}
          onReset={chat.reset}
        />
      </div>
    </div>
  );
}

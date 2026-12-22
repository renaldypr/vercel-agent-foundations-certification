"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { WorkflowChatTransport } from "@ai-sdk/workflow/client";
import { isToolUIPart, type UIMessage } from "ai";
import { RUN_FAILED_MESSAGE } from "@/lib/chat-errors";

interface PendingTurn {
  requestId: string;
  runId?: string;
}

interface StoredChat<M> {
  messages: M[];
  pending: PendingTurn | null;
}

const RECONNECT_DELAYS_MS = [500, 1000, 2000, 4000, 8000];

async function fetchWithRetry(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fetch(input, init);
    } catch (error) {
      const delay = RECONNECT_DELAYS_MS[attempt];
      if (delay === undefined || init?.signal?.aborted) throw error;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

function upToLastUserMessage<M extends UIMessage>(messages: M[]): M[] {
  return messages.slice(
    0,
    messages.findLastIndex((m) => m.role === "user") + 1,
  );
}

function readStoredChat<M>(key: string): StoredChat<M> | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function isTurnOver(error: Error) {
  return (
    error.message === RUN_FAILED_MESSAGE ||
    /^Failed to fetch chat: 4\d\d/.test(error.message)
  );
}

export function isSignedOutError(error: Error | undefined) {
  return error?.message.startsWith("Failed to fetch chat: 401") ?? false;
}

function isWaitingForModel(messages: UIMessage[]) {
  const last = messages.at(-1);
  if (last?.role !== "assistant") return true;
  const part = last.parts.at(-1);
  if (!part) return true;
  if (isToolUIPart(part)) return part.state.startsWith("output-");
  return part.type !== "text";
}
// `useChat` on top of durable workflow runs.
export function useDurableChat<M extends UIMessage>({
  api,
  storageKey,
}: {
  api: string;
  storageKey: string;
}) {
  const pending = useRef<PendingTurn | null>(null);
  const [isReady, setIsReady] = useState(false);

  const save = useCallback(
    (chat: StoredChat<M>) => {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(chat));
      } catch {}
    },
    [storageKey],
  );

  const [transport] = useState(() =>
    Object.assign(
      new WorkflowChatTransport<M>({
        api,
        fetch: fetchWithRetry,
        prepareSendMessagesRequest: ({ messages }) => ({
          body: { messages, requestId: pending.current?.requestId },
        }),
        onChatSendMessage: (response, { messages }) => {
          const runId = response.headers.get("x-workflow-run-id");
          if (!pending.current || !runId) return;
          pending.current = { ...pending.current, runId };
          save({ messages, pending: pending.current });
        },
        prepareReconnectToStreamRequest: ({ api: defaultApi }) => ({
          api: pending.current?.runId
            ? `${api}/${encodeURIComponent(pending.current.runId)}/stream`
            : defaultApi,
        }),
      }),
      { resumeStreamIsReplay: true as const },
    ),
  );

  const {
    messages,
    setMessages,
    sendMessage,
    regenerate,
    resumeStream,
    stop,
    status,
    error,
  } = useChat<M>({
    transport,
    experimental_throttle: 50,
    onError: (err) => {
      if (isTurnOver(err)) pending.current = null;
    },
  });

  const isBusy = status === "submitted" || status === "streaming";

  const continueTurn = useCallback(
    (history: M[]) => {
      setMessages(upToLastUserMessage(history));
      if (pending.current?.runId) return resumeStream();
      pending.current ??= { requestId: crypto.randomUUID() };
      return regenerate();
    },
    [setMessages, resumeStream, regenerate],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      const stored = readStoredChat<M>(storageKey);
      if (stored?.messages.length) {
        pending.current = stored.pending;
        if (stored.pending) void continueTurn(stored.messages);
        else setMessages(stored.messages);
      }
      setIsReady(true);
    });
    return () => clearTimeout(timer);
  }, [storageKey, continueTurn, setMessages]);

  useEffect(() => {
    if (!isReady || status === "streaming") return;
    if (status === "ready" && messages.at(-1)?.role === "assistant") {
      pending.current = null;
    }
    if (messages.length > 0) save({ messages, pending: pending.current });
  }, [isReady, messages, status, save]);

  const send = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isBusy) return;
      pending.current = { requestId: crypto.randomUUID() };
      void sendMessage({ text: trimmed } as Parameters<typeof sendMessage>[0]);
    },
    [isBusy, sendMessage],
  );

  const retry = useCallback(
    () => void continueTurn(messages),
    [continueTurn, messages],
  );

  const reset = useCallback(async () => {
    await stop();
    pending.current = null;
    setMessages([]);
    sessionStorage.removeItem(storageKey);
  }, [stop, setMessages, storageKey]);

  return {
    messages,
    isBusy,
    isReady,
    isThinking: isBusy && isWaitingForModel(messages),
    needsRetry:
      !isBusy && (error !== undefined || messages.at(-1)?.role === "user"),
    error,
    send,
    retry,
    reset,
  };
}

export type DurableChat<M extends UIMessage> = ReturnType<
  typeof useDurableChat<M>
>;

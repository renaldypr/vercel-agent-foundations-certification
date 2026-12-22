"use client";

import { useState } from "react";
import { SquarePen } from "lucide-react";
import {
  PromptInput,
  PromptInputBody,
  PromptInputButton,
  PromptInputFooter,
  type PromptInputMessage,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";

interface ChatComposerProps {
  label: string;
  isBusy: boolean;
  hasMessages: boolean;
  onSend: (text: string) => void;
  onReset: () => void;
}

export function ChatComposer({
  label,
  isBusy,
  hasMessages,
  onSend,
  onReset,
}: ChatComposerProps) {
  const [input, setInput] = useState("");

  const handleSubmit = ({ text }: PromptInputMessage) => {
    if (isBusy || !text.trim()) return;
    onSend(text);
    setInput("");
  };

  return (
    <PromptInput onSubmit={handleSubmit}>
      <PromptInputBody>
        <PromptInputTextarea
          value={input}
          onChange={(e) => setInput(e.currentTarget.value)}
          placeholder={label}
          aria-label={label}
          maxLength={4000}
          className="text-base md:text-sm"
        />
      </PromptInputBody>
      <PromptInputFooter>
        <PromptInputTools>
          {hasMessages && (
            <PromptInputButton onClick={onReset} size="sm">
              <SquarePen className="size-4" aria-hidden="true" />
              New chat
            </PromptInputButton>
          )}
        </PromptInputTools>
        <PromptInputSubmit
          status={isBusy ? "submitted" : "ready"}
          aria-label={isBusy ? "Working on a reply" : "Send message"}
          disabled={isBusy || !input.trim()}
        />
      </PromptInputFooter>
    </PromptInput>
  );
}

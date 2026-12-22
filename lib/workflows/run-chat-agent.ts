import type { ModelCallStreamPart, WorkflowAgent } from "@ai-sdk/workflow";
import {
  convertToModelMessages,
  isStepCount,
  type ToolSet,
  type UIMessage,
} from "ai";
import { getWritable } from "workflow";
import { RUN_FAILED_MESSAGE } from "@/lib/chat-errors";

const MAX_AGENT_STEPS = 20;

export async function runChatAgent<TTools extends ToolSet>(
  agent: WorkflowAgent<TTools>,
  messages: UIMessage[],
): Promise<void> {
  try {
    const { error } = await agent.stream({
      messages: await convertToModelMessages(messages, {
        ignoreIncompleteToolCalls: true,
      }),
      writable: getWritable<ModelCallStreamPart>(),
      maxRetries: 3,
      stopWhen: isStepCount(MAX_AGENT_STEPS),
      includeMessagesInToolExecution: false,
      preventClose: true,
    });
    if (error) throw error;
  } catch (error) {
    await closeStream({ failed: true });
    throw error;
  }
  await closeStream({ failed: false });
}

async function closeStream({ failed }: { failed: boolean }): Promise<void> {
  "use step";
  const writable = getWritable<ModelCallStreamPart>();
  if (failed) {
    const writer = writable.getWriter();
    try {
      await writer.write({ type: "error", error: RUN_FAILED_MESSAGE });
    } finally {
      writer.releaseLock();
    }
  }
  await writable.close();
}

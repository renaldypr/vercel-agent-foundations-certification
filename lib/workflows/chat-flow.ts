// Place your chat workflow and WorkflowAgent here!
import { WorkflowAgent } from "@ai-sdk/workflow";
import type { UIMessage } from "ai";
import {
  SHOPPING_FALLBACK_MODEL,
  SHOPPING_INSTRUCTIONS,
  SHOPPING_MODEL,
} from "@/lib/agent";
import { shoppingTools } from "@/lib/tools";
import { runChatAgent } from "./run-chat-agents";

export async function shoppingChat(messages: UIMessage[]): Promise<void> {
  "use workflow";

  const agent = new WorkflowAgent({
    model: SHOPPING_MODEL,
    providerOptions: { gateway: { models: [SHOPPING_FALLBACK_MODEL] } },
    instructions: SHOPPING_INSTRUCTIONS,
    tools: shoppingTools,
  });

  await runChatAgent(agent, messages);
}

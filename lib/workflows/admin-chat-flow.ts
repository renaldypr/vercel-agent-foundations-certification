// Place your admin chat workflow and WorkflowAgent here!
import { WorkflowAgent } from "@ai-sdk/workflow";
import type { UIMessage } from "ai";
import {
  ADMIN_FALLBACK_MODEL,
  ADMIN_MODEL,
  getAdminInstructions,
} from "@/lib/admin-agent";
import { loadAdminMemory } from "@/lib/admin-sandbox";
import { adminTools } from "@/lib/admin-tools";
import { runChatAgent } from "./run-chat-agent";

/** One run per admin turn, starting from what the agent has remembered. */
export async function adminChat(messages: UIMessage[]): Promise<void> {
  "use workflow";

  const memory = await loadAdminMemory();
  const agent = new WorkflowAgent({
    model: ADMIN_MODEL,
    providerOptions: { gateway: { models: [ADMIN_FALLBACK_MODEL] } },
    instructions: getAdminInstructions(memory, new Date()),
    tools: adminTools,
  });

  await runChatAgent(agent, messages);
}

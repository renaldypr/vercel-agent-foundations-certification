import { createModelCallToUIChunkTransform } from "@ai-sdk/workflow";
import {
  createUIMessageStreamResponse,
  safeValidateUIMessages,
  type UIMessage,
} from "ai";
import { getRun, start } from "workflow/api";
import { HookConflictError } from "workflow/errors";
import { z } from "zod";
import { RUN_FAILED_MESSAGE } from "./chat-errors";

type ChatWorkflow = (messages: UIMessage[]) => Promise<void>;

const MAX_MESSAGES = 200;
const MAX_USER_TEXT_LENGTH = 4000;

const bodySchema = z.object({
  requestId: z.uuid(),
  messages: z.array(z.unknown()).min(1).max(MAX_MESSAGES),
});

function errorResponse(status: number, error: string) {
  return Response.json({ error }, { status });
}

function streamRun(runId: string, startIndex = 0) {
  return createUIMessageStreamResponse({
    stream: getRun(runId)
      .getReadable({ startIndex: 0 })
      .pipeThrough(
        createModelCallToUIChunkTransform({
          uiStartIndex: startIndex,
          onError: () => RUN_FAILED_MESSAGE,
          // Tool steps already throw messages that are safe to show.
          redactToolErrors: false,
        }),
      ),
    headers: { "x-workflow-run-id": runId },
  });
}

async function parseMessages(request: Request) {
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return null;

  const result = await safeValidateUIMessages({ messages: body.data.messages });
  if (!result.success) return null;

  const messages = result.data;
  const last = messages[messages.length - 1];
  const text = last.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("");

  const isValid =
    messages.every((m) => m.role === "user" || m.role === "assistant") &&
    last.role === "user" &&
    text.trim().length > 0 &&
    text.length <= MAX_USER_TEXT_LENGTH;

  return isValid ? { requestId: body.data.requestId, messages } : null;
}

export async function startChat(
  request: Request,
  scope: string,
  workflow: ChatWorkflow,
): Promise<Response> {
  const input = await parseMessages(request);
  if (!input) return errorResponse(400, "Invalid chat request.");

  try {
    const run = await start(workflow, [input.messages], {
      hook: {
        token: `${scope}:${input.requestId}`,
        minRetention: "1 day",
      },
    });
    return streamRun(run.runId);
  } catch (error) {
    if (HookConflictError.is(error) && error.conflictingRunId) {
      return streamRun(error.conflictingRunId);
    }
    console.error(`[${scope}] could not start chat run:`, error);
    return errorResponse(503, "The assistant is unavailable right now.");
  }
}

export async function resumeChat(
  request: Request,
  runId: string,
  workflow: ChatWorkflow,
): Promise<Response> {
  const startIndex = Number(
    new URL(request.url).searchParams.get("startIndex") ?? "0",
  );
  if (!Number.isSafeInteger(startIndex) || startIndex < 0) {
    return errorResponse(400, "startIndex must be a non-negative integer.");
  }

  // Check the workflow too, so one chat's route can't read the other's runs.
  const run = getRun(runId);
  const { workflowId } = workflow as ChatWorkflow & { workflowId?: string };
  if (!(await run.exists) || (await run.workflowName) !== workflowId) {
    return errorResponse(404, "Conversation run not found.");
  }

  return streamRun(runId, startIndex);
}

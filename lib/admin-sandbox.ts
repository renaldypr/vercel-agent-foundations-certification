import { Sandbox } from "@vercel/sandbox";
import { RetryableError, getStepMetadata } from "workflow";

const SANDBOX_NAME = `ship-it-shop-admin-${process.env.VERCEL_ENV ?? "development"}`;
const SESSION_TIMEOUT_MS = 10 * 60 * 1000;
const COMMAND_TIMEOUT_MS = 60 * 1000;
const MAX_MEMORY_BYTES = 16_000;
const MAX_OUTPUT_CHARS = 16_000;

export const WORKSPACE_DIR = "/vercel/store-admin";
export const MEMORY_FILE = "memory.md";
const DATA_DIR = "data";

export type AdminMemory =
  | { status: "ok"; notes: string }
  | { status: "unavailable" };

export interface CommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

function openSandbox() {
  const open = () =>
    Sandbox.getOrCreate({
      name: SANDBOX_NAME,
      timeout: SESSION_TIMEOUT_MS,
      networkPolicy: "deny-all",
      snapshotExpiration: 0,
      keepLastSnapshots: { count: 1 },
    });
  return open().catch(open);
}

function throwSandboxError(error: unknown): never {
  console.error("[admin-sandbox]", error);
  throw new RetryableError("The analysis sandbox is temporarily unavailable.", {
    retryAfter: getStepMetadata().attempt * 1000,
  });
}

async function run(
  script: string,
  args: string[] = [],
): Promise<CommandResult> {
  const sandbox = await openSandbox();
  const result = await sandbox.runCommand({
    cmd: "bash",
    args: [
      "-c",
      `mkdir -p ${WORKSPACE_DIR}/${DATA_DIR} && cd ${WORKSPACE_DIR} || exit 1\n${script}`,
      "bash",
      ...args,
    ],
    env: { NO_COLOR: "1", TERM: "dumb" },
    timeoutMs: COMMAND_TIMEOUT_MS,
  });
  const [stdout, stderr] = await Promise.all([
    result.stdout(),
    result.stderr(),
  ]);
  const note =
    result.exitCode === 137
      ? `Stopped: it ran longer than ${COMMAND_TIMEOUT_MS / 1000} seconds or used too much memory.`
      : "";
  return { exitCode: result.exitCode, stdout, stderr: stderr + note };
}

export async function loadAdminMemory(): Promise<AdminMemory> {
  "use step";
  try {
    const { exitCode, stdout } = await run(
      `find ${DATA_DIR} -type f -mmin +1440 -delete
       if [ -f ${MEMORY_FILE} ]; then tail -c ${MAX_MEMORY_BYTES} ${MEMORY_FILE}; fi`,
    );
    if (exitCode !== 0) return { status: "unavailable" };
    return { status: "ok", notes: stdout.trim() };
  } catch (error) {
    console.error("[admin-sandbox] could not read memory:", error);
    return { status: "unavailable" };
  }
}

export async function appendAdminMemory(note: string): Promise<void> {
  const date = new Date().toISOString().slice(0, 10);
  const line = `- ${date}: ${note.replace(/\s+/g, " ").trim()}`;
  try {
    const { exitCode, stderr } = await run(
      `touch ${MEMORY_FILE} && { grep -qxF -- "$1" ${MEMORY_FILE} || printf '%s\\n' "$1" >> ${MEMORY_FILE}; }`,
      [line],
    );
    if (exitCode !== 0) throw new Error(stderr);
  } catch (error) {
    throwSandboxError(error);
  }
}

export async function saveAdminData(
  name: string,
  data: unknown,
): Promise<string> {
  const id = getStepMetadata().stepId.slice(-8).toLowerCase();
  const path = `${DATA_DIR}/${name}-${id}.json`;
  try {
    const sandbox = await openSandbox();
    await sandbox.writeFiles([
      { path: `${WORKSPACE_DIR}/${path}`, content: JSON.stringify(data) },
    ]);
  } catch (error) {
    throwSandboxError(error);
  }
  return path;
}

function truncate(text: string) {
  return text.length > MAX_OUTPUT_CHARS
    ? `${text.slice(0, MAX_OUTPUT_CHARS)}\n… output truncated`
    : text;
}

export async function runAdminCommand(command: string): Promise<CommandResult> {
  try {
    const { exitCode, stdout, stderr } = await run(command);
    return { exitCode, stdout: truncate(stdout), stderr: truncate(stderr) };
  } catch (error) {
    throwSandboxError(error);
  }
}

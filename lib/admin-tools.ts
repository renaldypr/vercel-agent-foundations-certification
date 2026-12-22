import { tool, type InferUITools, type UIMessage } from "ai";
import { z } from "zod";
import {
  appendAdminMemory,
  runAdminCommand,
  saveAdminData,
  type CommandResult,
} from "./admin-sandbox";
import {
  getBackOfficeReturns,
  getBackOfficeSales,
  getBackOfficeStock,
  getBackOfficeSupportTickets,
} from "./api";
import { toToolFailure, type ToolFailure } from "./tool-errors";
import { getAllCategories, searchProducts } from "./tools";
import type {
  BackOfficeReturnDecision,
  BackOfficeReturnStatus,
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketStatus,
} from "./types";

const PREVIEW_ROWS = 25;
const MAX_ROWS = 500;
const MAX_STOCK_PAGE_SIZE = 200;

export type DataResult<Row, Meta> =
  | {
      status: "ok";
      meta: Meta;
      rowCount: number;
      preview: Row[];
      file: string;
    }
  | ToolFailure;

async function toDataResult<Row, Meta>(
  name: string,
  rows: Row[],
  meta: Meta,
): Promise<DataResult<Row, Meta>> {
  return {
    status: "ok",
    meta,
    rowCount: rows.length,
    preview: rows.slice(0, PREVIEW_ROWS),
    file: await saveAdminData(name, { meta, rows }),
  };
}

const dateRange = {
  from: z.iso
    .date()
    .optional()
    .describe("First day, YYYY-MM-DD (UTC). Defaults to 30 days before `to`."),
  to: z.iso
    .date()
    .optional()
    .describe("Last day, included, YYYY-MM-DD (UTC). Defaults to now."),
};

function isOrdered({ from, to }: { from?: string; to?: string }) {
  return !from || !to || from <= to;
}
const RANGE_ERROR = { message: "`from` must not be after `to`." };

const limit = z
  .number()
  .int()
  .min(1)
  .max(MAX_ROWS)
  .default(MAX_ROWS)
  .describe("Most rows to fetch, newest first. Keep the default for totals.");

export interface RangeMeta {
  from: string;
  to: string;
  limitReached: boolean;
}

// ---------------------------------------------------------------------------
// Support tickets
// ---------------------------------------------------------------------------

const supportTicketsInput = z
  .object({
    ...dateRange,
    status: z.enum(["open", "pending", "resolved", "closed"]).optional(),
    priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
    category: z
      .enum([
        "shipping",
        "returns",
        "product_quality",
        "sizing",
        "billing",
        "payment",
        "account",
        "other",
      ])
      .optional(),
    assignee: z
      .string()
      .trim()
      .min(1)
      .max(50)
      .optional()
      .describe("Staff username, e.g. `alex`."),
    limit,
  })
  .refine(isOrdered, RANGE_ERROR);

export interface TicketRow {
  id: string;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  priority: SupportTicketPriority;
  category: SupportTicketCategory;
  assignee: string | null;
  customerEmail: string;
  orderId: string | null;
  returnId: string | null;
  createdAt: string;
  lastMessageAt: string;
}

async function getSupportTicketsStep(
  input: z.infer<typeof supportTicketsInput>,
): Promise<DataResult<TicketRow, RangeMeta>> {
  "use step";
  const response =
    await getBackOfficeSupportTickets(input).catch(toToolFailure);
  if ("status" in response) return response;

  const { data, meta } = response;
  return toDataResult(
    "tickets",
    data.map((ticket) => ({
      id: ticket.id,
      subject: ticket.subject,
      message: ticket.messagePreview,
      status: ticket.status,
      priority: ticket.priority,
      category: ticket.category,
      assignee: ticket.assignee,
      customerEmail: ticket.customerEmail,
      orderId: ticket.relatedOrderId,
      returnId: ticket.relatedReturnId,
      createdAt: ticket.createdAt,
      lastMessageAt: ticket.lastMessageAt,
    })),
    {
      from: meta.from,
      to: meta.to,
      limitReached: data.length >= input.limit,
    },
  );
}

// ---------------------------------------------------------------------------
// Returns
// ---------------------------------------------------------------------------

const returnsHistoryInput = z
  .object({
    ...dateRange,
    status: z
      .enum(["pending", "processing", "completed"])
      .optional()
      .describe("Where the return is in processing."),
    decision: z
      .enum(["approved", "rejected", "needs_info"])
      .optional()
      .describe("The outcome. Returns still being processed have none."),
    limit,
  })
  .refine(isOrdered, RANGE_ERROR);

export interface ReturnRow {
  id: string;
  orderId: string;
  /** Null when the store no longer has the order's record. */
  order: { status: string; totalCents: number } | null;
  items: { productId: string; quantity: number }[];
  reason: string;
  status: BackOfficeReturnStatus;
  decision: BackOfficeReturnDecision | null;
  refundCents: number | null;
  notes: string | null;
  createdAt: string;
  processedAt: string | null;
}

async function getReturnsHistoryStep(
  input: z.infer<typeof returnsHistoryInput>,
): Promise<DataResult<ReturnRow, RangeMeta>> {
  "use step";
  const response = await getBackOfficeReturns(input).catch(toToolFailure);
  if ("status" in response) return response;

  const { data, meta } = response;
  return toDataResult(
    "returns",
    data.map((entry) => ({
      id: entry.id,
      orderId: entry.orderId,
      order: entry.order
        ? { status: entry.order.status, totalCents: entry.order.total }
        : null,
      items: entry.items,
      reason: entry.reason,
      status: entry.status,
      decision: entry.decision,
      refundCents: entry.refundAmount,
      notes: entry.notes,
      createdAt: entry.createdAt,
      processedAt: entry.processedAt,
    })),
    {
      from: meta.from,
      to: meta.to,
      limitReached: data.length >= input.limit,
    },
  );
}

// ---------------------------------------------------------------------------
// Inventory
// ---------------------------------------------------------------------------

const inventoryStockInput = z.object({
  productIds: z
    .array(z.string().trim().min(1).max(100))
    .max(100)
    .optional()
    .describe("Only these product ids. Omit for every product."),
  lowStock: z
    .boolean()
    .optional()
    .describe("true: only products with 1–5 units left. Excludes sold out."),
  inStock: z
    .boolean()
    .optional()
    .describe("true: at least one unit left. false: only sold out."),
  page: z.number().int().min(1).default(1),
  limit: z
    .number()
    .int()
    .min(1)
    .max(MAX_STOCK_PAGE_SIZE)
    .default(MAX_STOCK_PAGE_SIZE)
    .describe("Products per page."),
});

export interface StockRow {
  productId: string;
  name: string;
  category: string;
  stock: number;
  inStock: boolean;
  lowStock: boolean;
  updatedAt: string;
}

export interface StockMeta {
  page: number;
  totalPages: number;
  totalProducts: number;
  hasNextPage: boolean;
}

async function getInventoryStockStep(
  input: z.infer<typeof inventoryStockInput>,
): Promise<DataResult<StockRow, StockMeta>> {
  "use step";
  const response = await getBackOfficeStock(input).catch(toToolFailure);
  if ("status" in response) return response;

  const { pagination } = response.meta;
  return toDataResult(
    "stock",
    response.data.map((entry) => ({
      productId: entry.productId,
      name: entry.product.name,
      category: entry.product.category,
      stock: entry.stock,
      inStock: entry.inStock,
      lowStock: entry.lowStock,
      updatedAt: entry.updatedAt,
    })),
    {
      page: pagination.page,
      totalPages: pagination.totalPages,
      totalProducts: pagination.total,
      hasNextPage: pagination.hasNextPage,
    },
  );
}

// ---------------------------------------------------------------------------
// Sales
// ---------------------------------------------------------------------------

const salesAnalyticsInput = z
  .object({
    ...dateRange,
    productId: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .optional()
      .describe("Only this product id, from searchProducts."),
  })
  .refine(isOrdered, RANGE_ERROR);

export interface SalesRow {
  productId: string;
  name: string;
  category: string;
  priceCents: number;
  unitsSold: number;
  ordersCount: number;
  revenueCents: number;
}

export interface SalesMeta {
  from: string;
  to: string;
  days: number;
  currency: string;
  totals: { unitsSold: number; ordersCount: number; revenueCents: number };
}

async function getSalesAnalyticsStep(
  input: z.infer<typeof salesAnalyticsInput>,
): Promise<DataResult<SalesRow, SalesMeta>> {
  "use step";
  const response = await getBackOfficeSales(input).catch(toToolFailure);
  if ("status" in response) return response;

  const { data, meta } = response;
  return toDataResult(
    "sales",
    data.map((row) => ({
      productId: row.productId,
      name: row.product.name,
      category: row.product.category,
      priceCents: row.product.price,
      unitsSold: row.unitsSold,
      ordersCount: row.ordersCount,
      revenueCents: row.revenue,
    })),
    {
      from: meta.from,
      to: meta.to,
      days: meta.days,
      currency: meta.currency,
      totals: {
        unitsSold: meta.totals.unitsSold,
        ordersCount: meta.totals.ordersCount,
        revenueCents: meta.totals.revenue,
      },
    },
  );
}

// ---------------------------------------------------------------------------
// Sandbox
// ---------------------------------------------------------------------------

const bashInput = z.object({
  description: z
    .string()
    .trim()
    .min(1)
    .max(300)
    .describe(
      "What this works out, in a few plain words, e.g. `Rank return rates`.",
    ),
  command: z.string().min(1).max(10_000).describe("The bash command to run."),
});

async function bashStep({
  command,
}: z.infer<typeof bashInput>): Promise<CommandResult> {
  "use step";
  return runAdminCommand(command);
}

const saveMemoryInput = z.object({
  note: z
    .string()
    .trim()
    .min(3)
    .max(500)
    .describe("One self-contained fact, preference, or correction."),
});

async function saveMemoryStep({
  note,
}: z.infer<typeof saveMemoryInput>): Promise<{ status: "saved" }> {
  "use step";
  await appendAdminMemory(note);
  return { status: "saved" };
}

export const adminTools = {
  searchProducts,
  getAllCategories,
  getSupportTickets: tool({
    description:
      "Get customer support tickets, newest first. Filter by date, status, priority, category, and assignee.",
    inputSchema: supportTicketsInput,
    execute: getSupportTicketsStep,
  }),
  getReturnsHistory: tool({
    description:
      "Get returns, newest first, with their order, items, decision, and refund. Filter by date, status, and decision.",
    inputSchema: returnsHistoryInput,
    execute: getReturnsHistoryStep,
  }),
  getInventoryStock: tool({
    description:
      "Get current stock per product. Filter by product, low stock, and availability.",
    inputSchema: inventoryStockInput,
    execute: getInventoryStockStep,
  }),
  getSalesAnalytics: tool({
    description:
      "Get units sold, orders, and revenue per product for a date range, best sellers by units first, with store-wide totals.",
    inputSchema: salesAnalyticsInput,
    execute: getSalesAnalyticsStep,
  }),
  bash: tool({
    description:
      "Run a bash command in your private sandbox, to calculate over the files the data tools saved. Has python3, jq, and node. No network access.",
    inputSchema: bashInput,
    execute: bashStep,
  }),
  saveMemory: tool({
    description:
      "Add a note to your memory, which you get at the start of every future conversation.",
    inputSchema: saveMemoryInput,
    execute: saveMemoryStep,
  }),
};

export type AdminUIMessage = UIMessage<
  unknown,
  never,
  InferUITools<typeof adminTools>
>;

"use client";

import type { ReactNode } from "react";
import {
  Boxes,
  ChartColumn,
  LifeBuoy,
  NotebookPen,
  PackageSearch,
  SquareTerminal,
  Tags,
  Undo2,
} from "lucide-react";
import { Activity } from "@/components/admin/activity";
import { DataTable, type Column } from "@/components/admin/data-table";
import {
  isInputError,
  Notice,
  ProgressLine,
} from "@/components/chat/chat-status";
import type {
  AdminUIMessage,
  ReturnRow,
  SalesRow,
  StockRow,
  TicketRow,
} from "@/lib/admin-tools";
import { formatPrice } from "@/lib/format";
import type { ProductSummary } from "@/lib/tools";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";

type AdminPart = AdminUIMessage["parts"][number];
type BashPart = Extract<AdminPart, { type: "tool-bash" }>;

const LABELS = {
  "tool-searchProducts": ["Searching the catalog…", "the catalog"],
  "tool-getAllCategories": ["Checking categories…", "the categories"],
  "tool-getSupportTickets": ["Getting support tickets…", "the support tickets"],
  "tool-getReturnsHistory": ["Getting returns…", "the returns"],
  "tool-getInventoryStock": ["Checking stock…", "the stock levels"],
  "tool-getSalesAnalytics": ["Getting sales…", "the sales figures"],
  "tool-saveMemory": ["Saving a note…", "that note"],
} as const;

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const day = (iso: string) => dateFormat.format(new Date(iso));
const range = ({ from, to }: { from: string; to: string }) =>
  `${day(from)} – ${day(to)}`;
const count = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
const words = (value: string) => value.replaceAll("_", " ");

const PRODUCT_COLUMNS: Column<ProductSummary>[] = [
  { header: "Product", cell: (row) => row.name },
  { header: "Category", cell: (row) => row.category },
  { header: "Price", cell: (row) => row.price, isNumber: true },
];

const CATEGORY_COLUMNS: Column<Category>[] = [
  { header: "Category", cell: (row) => row.name },
  {
    header: "Products",
    cell: (row) => String(row.productCount),
    isNumber: true,
  },
];

const TICKET_COLUMNS: Column<TicketRow>[] = [
  { header: "Subject", cell: (row) => row.subject },
  { header: "Status", cell: (row) => row.status },
  { header: "Priority", cell: (row) => row.priority },
  { header: "Category", cell: (row) => words(row.category) },
  { header: "Assignee", cell: (row) => row.assignee ?? "Unassigned" },
  { header: "Opened", cell: (row) => day(row.createdAt) },
];

const RETURN_COLUMNS: Column<ReturnRow>[] = [
  { header: "Order", cell: (row) => row.orderId },
  { header: "Reason", cell: (row) => row.reason },
  { header: "Status", cell: (row) => row.status },
  { header: "Decision", cell: (row) => words(row.decision ?? "none yet") },
  {
    header: "Refund",
    cell: (row) =>
      row.refundCents === null ? "–" : formatPrice(row.refundCents, "USD"),
    isNumber: true,
  },
  { header: "Filed", cell: (row) => day(row.createdAt) },
];

const STOCK_COLUMNS: Column<StockRow>[] = [
  { header: "Product", cell: (row) => row.name },
  { header: "Category", cell: (row) => row.category },
  { header: "In stock", cell: (row) => String(row.stock), isNumber: true },
  {
    header: "Level",
    cell: (row) => (!row.inStock ? "Sold out" : row.lowStock ? "Low" : "OK"),
  },
];

const salesColumns = (currency: string): Column<SalesRow>[] => [
  { header: "Product", cell: (row) => row.name },
  { header: "Units", cell: (row) => String(row.unitsSold), isNumber: true },
  { header: "Orders", cell: (row) => String(row.ordersCount), isNumber: true },
  {
    header: "Revenue",
    cell: (row) => formatPrice(row.revenueCents, currency),
    isNumber: true,
  },
];

function Console({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <pre
      tabIndex={0}
      role="region"
      aria-label={label}
      className={cn(
        "overflow-auto whitespace-pre-wrap wrap-break-word bg-foreground p-3 font-mono text-xs leading-relaxed text-background outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        className,
      )}
    >
      {children}
    </pre>
  );
}

function CommandActivity({ part }: { part: BashPart }) {
  const { input } = part;
  if (!input?.command)
    return <ProgressLine>Preparing a calculation…</ProgressLine>;

  const result = part.state === "output-available" ? part.output : undefined;
  const failed =
    part.state === "output-error" || (result ? result.exitCode !== 0 : false);
  const output = result
    ? [result.stdout, result.stderr].filter(Boolean).join("\n").trimEnd()
    : "";

  return (
    <Activity
      icon={<SquareTerminal />}
      title={input.description || "Calculation"}
      state={failed ? "failed" : result ? "done" : "running"}
      detail={
        failed
          ? result
            ? `failed with exit code ${result.exitCode}`
            : "couldn’t run"
          : result
            ? "done"
            : "running…"
      }
    >
      <Console label="Command" className="max-h-40 text-background/70">
        {`$ ${input.command}`}
      </Console>
      <Console
        label="Output"
        className="max-h-60 border-t border-background/20"
      >
        {part.state === "output-error"
          ? part.errorText
          : result
            ? output || "(no output)"
            : "Running…"}
      </Console>
    </Activity>
  );
}

/** Renders one tool call in the admin conversation. */
export function AdminToolPart({ part }: { part: AdminPart }) {
  switch (part.type) {
    case "tool-bash":
      return part.state === "output-error" &&
        isInputError(part.errorText) ? null : (
        <CommandActivity part={part} />
      );
    case "tool-searchProducts":
    case "tool-getAllCategories":
    case "tool-getSupportTickets":
    case "tool-getReturnsHistory":
    case "tool-getInventoryStock":
    case "tool-getSalesAnalytics":
    case "tool-saveMemory":
      break;
    default:
      return null;
  }

  const [progress, subject] = LABELS[part.type];
  if (part.state === "input-streaming" || part.state === "input-available") {
    return <ProgressLine>{progress}</ProgressLine>;
  }
  if (part.state === "output-error") {
    if (isInputError(part.errorText)) return null;
    return (
      <Notice tone="error">
        Couldn&apos;t {part.type === "tool-saveMemory" ? "save" : "get"}{" "}
        {subject} right now. Please try again in a moment.
      </Notice>
    );
  }
  if (part.state !== "output-available") return null;

  const rejected = (message: string) => (
    <Notice>
      Couldn&apos;t get {subject}. {message}
    </Notice>
  );

  switch (part.type) {
    case "tool-saveMemory":
      return (
        <Activity icon={<NotebookPen />} title="Saved to memory">
          <p className="wrap-break-word px-3 py-2">{part.input.note}</p>
        </Activity>
      );

    case "tool-searchProducts": {
      const { output } = part;
      if (output.status !== "ok") return rejected(output.message);
      return (
        <Activity
          icon={<PackageSearch />}
          title="Catalog"
          detail={count(output.total, "product")}
        >
          <DataTable
            columns={PRODUCT_COLUMNS}
            rows={output.products}
            total={output.total}
          />
        </Activity>
      );
    }

    case "tool-getAllCategories": {
      const { output } = part;
      if (output.status !== "ok") return rejected(output.message);
      return (
        <Activity
          icon={<Tags />}
          title="Categories"
          detail={String(output.categories.length)}
        >
          <DataTable
            columns={CATEGORY_COLUMNS}
            rows={output.categories}
            total={output.categories.length}
          />
        </Activity>
      );
    }

    case "tool-getSupportTickets": {
      const { output } = part;
      if (output.status !== "ok") return rejected(output.message);
      return (
        <Activity
          icon={<LifeBuoy />}
          title="Support tickets"
          detail={`${count(output.rowCount, "ticket")}, ${range(output.meta)}`}
        >
          <DataTable
            columns={TICKET_COLUMNS}
            rows={output.preview}
            total={output.rowCount}
          />
        </Activity>
      );
    }

    case "tool-getReturnsHistory": {
      const { output } = part;
      if (output.status !== "ok") return rejected(output.message);
      return (
        <Activity
          icon={<Undo2 />}
          title="Returns"
          detail={`${count(output.rowCount, "return")}, ${range(output.meta)}`}
        >
          <DataTable
            columns={RETURN_COLUMNS}
            rows={output.preview}
            total={output.rowCount}
          />
        </Activity>
      );
    }

    case "tool-getInventoryStock": {
      const { output } = part;
      if (output.status !== "ok") return rejected(output.message);
      const filter =
        part.input.lowStock === true
          ? " low on stock"
          : part.input.inStock === false
            ? " sold out"
            : "";
      return (
        <Activity
          icon={<Boxes />}
          title="Stock"
          detail={count(output.meta.totalProducts, "product") + filter}
        >
          <DataTable
            columns={STOCK_COLUMNS}
            rows={output.preview}
            total={output.meta.totalProducts}
          />
        </Activity>
      );
    }

    case "tool-getSalesAnalytics": {
      const { output } = part;
      if (output.status !== "ok") return rejected(output.message);
      return (
        <Activity
          icon={<ChartColumn />}
          title="Sales"
          detail={`${count(output.rowCount, "product")}, ${range(output.meta)}`}
        >
          <DataTable
            columns={salesColumns(output.meta.currency)}
            rows={output.preview}
            total={output.rowCount}
          />
        </Activity>
      );
    }
  }
}

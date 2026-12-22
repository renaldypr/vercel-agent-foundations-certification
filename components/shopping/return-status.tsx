import { CircleCheck } from "lucide-react";
import { Notice } from "@/components/chat/chat-status";
import type { ReturnOrderOutput } from "@/lib/tools";

export function ReturnStatus({ result }: { result: ReturnOrderOutput }) {
  if (result.status === "not_found") {
    return (
      <Notice>
        We couldn&apos;t find that order. Check the number and try again.
      </Notice>
    );
  }
  if (result.status !== "filed") return <Notice>{result.message}</Notice>;

  return (
    <article className="rounded-lg border border-border bg-card p-4 text-sm">
      <h3 className="flex items-center gap-2 font-medium">
        <CircleCheck className="size-4" aria-hidden="true" />
        {result.alreadyInProgress
          ? "Return already in progress"
          : "Return filed"}
      </h3>
      <p className="mt-1 text-muted-foreground">
        Order {result.orderId} · {result.total}
      </p>
      <ul className="mt-3 border-t border-border pt-3">
        {result.items.map((item) => (
          <li key={item.name} className="flex justify-between gap-3">
            <span>{item.name}</span>
            <span className="text-muted-foreground">× {item.quantity}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

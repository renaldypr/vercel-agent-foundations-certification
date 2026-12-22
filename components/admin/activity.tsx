import type { ReactNode } from "react";
import { ChevronRight, CircleAlert } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";

interface ActivityProps {
  icon: ReactNode;
  title: string;
  detail?: string;
  state?: "running" | "done" | "failed";
  children: ReactNode;
}

export function Activity({
  icon,
  title,
  detail,
  state = "done",
  children,
}: ActivityProps) {
  return (
    <details className="group w-full overflow-hidden rounded-lg border border-border bg-card text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <span
          aria-hidden="true"
          className="shrink-0 text-muted-foreground [&>svg]:size-4"
        >
          {state === "running" ? (
            <Spinner role="presentation" />
          ) : state === "failed" ? (
            <CircleAlert className="text-destructive" />
          ) : (
            icon
          )}
        </span>
        <span className="min-w-0 flex-1 wrap-break-word">
          {title}
          {detail && <span className="text-muted-foreground"> · {detail}</span>}
        </span>
        <ChevronRight
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
        />
      </summary>
      <div className="border-t border-border">{children}</div>
    </details>
  );
}

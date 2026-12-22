"use client";

import { Suggestion } from "@/components/ai-elements/suggestion";
import {
  isInputError,
  Notice,
  ProgressLine,
} from "@/components/chat/chat-status";
import { ProductDetails } from "@/components/shopping/product-details";
import { ProductResults } from "@/components/shopping/product-results";
import type { ShoppingUIMessage } from "@/lib/tools";
import { ReturnStatus } from "./return-status";

interface ShoppingToolPartProps {
  part: ShoppingUIMessage["parts"][number];
  onSend: (text: string) => void;
}

const PROGRESS_LABELS = {
  "tool-searchProducts": "Searching products…",
  "tool-getAllCategories": "Checking categories…",
  "tool-getProductDetails": "Looking up the details…",
  "tool-returnOrder": "Filing your return…",
} as const;

export function ShoppingToolPart({ part, onSend }: ShoppingToolPartProps) {
  switch (part.type) {
    case "tool-searchProducts":
    case "tool-getAllCategories":
    case "tool-getProductDetails":
    case "tool-returnOrder":
      break;
    default:
      return null;
  }

  if (part.state === "input-streaming" || part.state === "input-available") {
    return <ProgressLine>{PROGRESS_LABELS[part.type]}</ProgressLine>;
  }
  if (part.state === "output-error") {
    if (isInputError(part.errorText)) return null;
    return (
      <Notice tone="error">
        {part.type === "tool-returnOrder"
          ? "We couldn’t file your return right now. Please try again in a moment."
          : "The store isn’t responding right now. Please try again in a moment."}
      </Notice>
    );
  }
  if (part.state !== "output-available") return null;

  switch (part.type) {
    case "tool-searchProducts":
      if (part.output.status !== "ok") {
        return <Notice>That search didn&apos;t work.</Notice>;
      }
      if (part.output.products.length === 0) {
        return (
          <Notice>
            No products matched
            {part.input.query ? ` “${part.input.query}”` : ""}.
          </Notice>
        );
      }
      return (
        <ProductResults
          products={part.output.products}
          total={part.output.total}
        />
      );

    case "tool-getProductDetails":
      return part.output.status === "ok" ? (
        <ProductDetails {...part.output} />
      ) : (
        <Notice>We couldn&apos;t find that product.</Notice>
      );

    case "tool-getAllCategories":
      if (part.output.status !== "ok") return null;
      return (
        <div className="flex flex-wrap gap-2">
          {part.output.categories.map((category) => (
            <Suggestion
              key={category.slug}
              suggestion={`Show me ${category.name.toLowerCase()}`}
              onClick={onSend}
            >
              {category.name}
            </Suggestion>
          ))}
        </div>
      );

    case "tool-returnOrder":
      return <ReturnStatus result={part.output} />;
  }
}

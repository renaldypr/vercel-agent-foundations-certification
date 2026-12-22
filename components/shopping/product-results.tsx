"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import type { ProductSummary } from "@/lib/tools";

const INITIAL_COUNT = 6;

export function useCloseOnNavigate() {
  const { isMobile, setOpenMobile } = useSidebar();
  return () => {
    if (isMobile) setOpenMobile(false);
  };
}

export function ProductResults({
  products,
  total,
}: {
  products: ProductSummary[];
  total: number;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const closeOnNavigate = useCloseOnNavigate();
  const visible = isExpanded ? products : products.slice(0, INITIAL_COUNT);

  return (
    <section
      aria-label={`${total} matching ${total === 1 ? "product" : "products"}`}
      className="flex flex-col gap-3"
    >
      <ul className="grid grid-cols-2 gap-3">
        {visible.map((product) => (
          <li key={product.id}>
            <Link
              href={product.url}
              onClick={closeOnNavigate}
              className="group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-foreground/20"
            >
              <div className="relative aspect-square overflow-hidden bg-secondary">
                {product.image && (
                  <Image
                    src={product.image}
                    alt=""
                    fill
                    sizes="(min-width: 768px) 12rem, 50vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                )}
              </div>
              <div className="p-3">
                <h3 className="line-clamp-2 text-sm font-medium">
                  {product.name}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {product.price}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {!isExpanded && products.length > INITIAL_COUNT && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setIsExpanded(true)}
        >
          Show {products.length - INITIAL_COUNT} more
        </Button>
      )}
      {products.length < total &&
        (isExpanded || products.length <= INITIAL_COUNT) && (
          <p className="text-xs text-muted-foreground">
            Showing {products.length} of {total}. Ask for more to keep browsing.
          </p>
        )}
    </section>
  );
}

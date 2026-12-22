"use client";

import Image from "next/image";
import Link from "next/link";
import { useCloseOnNavigate } from "@/components/shopping/product-results";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { GetProductDetailsOutput } from "@/lib/tools";

type Details = Extract<GetProductDetailsOutput, { status: "ok" }>;

function stockLabel({ quantity, inStock, lowStock }: Details["stock"]) {
  if (!inStock) return "Out of stock";
  return lowStock ? `Only ${quantity} left` : `${quantity} in stock`;
}

export function ProductDetails({ product, stock }: Details) {
  const closeOnNavigate = useCloseOnNavigate();

  return (
    <article className="overflow-hidden rounded-lg border border-border bg-card">
      {product.images.length > 0 && (
        <div className="flex snap-x snap-mandatory overflow-x-auto bg-secondary">
          {product.images.map((image, index) => (
            <div
              key={image}
              className="relative aspect-4/3 w-full shrink-0 snap-center"
            >
              <Image
                src={image}
                alt={
                  index === 0
                    ? product.name
                    : `${product.name}, view ${index + 1}`
                }
                fill
                sizes="(min-width: 768px) 26rem, 100vw"
                className="object-contain"
              />
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-medium">{product.name}</h3>
          <p className="font-medium">{product.price}</p>
        </div>
        <p className="text-sm text-muted-foreground">{product.description}</p>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant={stock.inStock ? "default" : "destructive"}>
            {stockLabel(stock)}
          </Badge>
          {product.tags.map((tag) => (
            <Badge key={tag} variant="secondary">
              {tag}
            </Badge>
          ))}
        </div>
        <Button asChild size="sm">
          <Link href={product.url} onClick={closeOnNavigate}>
            {stock.inStock ? "Choose quantity and buy" : "View product"}
          </Link>
        </Button>
      </div>
    </article>
  );
}

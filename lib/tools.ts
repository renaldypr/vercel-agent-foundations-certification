/**
 * This is where the tools for your agent will live.
 *
 * During the workshop you'll define tools in this file that your agents
 * will choose to run depending on the question or request that is made
 * to them.
 *
 * Workshop docs: https://ship-sf-agent-foundations-docs.vercel.app/docs/tools
 */
import { tool, type InferUITools, type UIMessage } from "ai";
import { z } from "zod";
import {
  getCategories,
  getProductById,
  getProductStock,
  getProductsPage,
} from "./api";
import { formatPrice } from "./format";
import { toToolFailure, type ToolFailure } from "./tool-errors";
import type { Category, Product } from "./types";

const MAX_PAGE_SIZE = 100;

export interface ProductSummary {
  id: string;
  name: string;
  description: string;
  category: string;
  price: string;
  image: string | null;
  url: string;
}

function toProductSummary(product: Product): ProductSummary {
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    category: product.category,
    price: formatPrice(product.price, product.currency),
    image: product.images[0] ?? null,
    url: `/products/${product.id}`,
  };
}

const searchProductsInput = z.object({
  query: z
    .string()
    .trim()
    .max(100)
    .optional()
    .describe(
      "One keyword matched against name, description, and tags, e.g. `mug`. " +
        "Phrases are matched literally, so prefer a single word. Omit to browse.",
    ),
  category: z
    .string()
    .trim()
    .max(50)
    .optional()
    .describe("Category slug from getAllCategories."),
  maxPrice: z
    .number()
    .positive()
    .optional()
    .describe("Highest price to include, in dollars."),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(MAX_PAGE_SIZE).default(24),
});

export type SearchProductsOutput =
  | {
      status: "ok";
      products: ProductSummary[];
      total: number;
      page: number;
      hasNextPage: boolean;
    }
  | ToolFailure;

async function searchProductsStep({
  query,
  category,
  maxPrice,
  page,
  limit,
}: z.infer<typeof searchProductsInput>): Promise<SearchProductsOutput> {
  "use step";
  try {
    const filters = {
      search: query || undefined,
      category: category || undefined,
    };

    // The API has no price filter, so apply it here over the full match set.
    if (maxPrice !== undefined) {
      const matches: Product[] = [];
      for (let next = 1, more = true; more; next++) {
        const { data, meta } = await getProductsPage({
          ...filters,
          page: next,
          limit: MAX_PAGE_SIZE,
        });
        matches.push(...data.filter((p) => p.price <= maxPrice * 100));
        more = meta.pagination.hasNextPage;
      }
      const start = (page - 1) * limit;
      return {
        status: "ok",
        products: matches.slice(start, start + limit).map(toProductSummary),
        total: matches.length,
        page,
        hasNextPage: start + limit < matches.length,
      };
    }

    const { data, meta } = await getProductsPage({ ...filters, page, limit });
    return {
      status: "ok",
      products: data.map(toProductSummary),
      total: meta.pagination.total,
      page,
      hasNextPage: meta.pagination.hasNextPage,
    };
  } catch (error) {
    return toToolFailure(error);
  }
}

export type GetAllCategoriesOutput =
  | { status: "ok"; categories: Category[] }
  | ToolFailure;

async function getAllCategoriesStep(): Promise<GetAllCategoriesOutput> {
  "use step";
  try {
    return { status: "ok", categories: await getCategories() };
  } catch (error) {
    return toToolFailure(error);
  }
}

const getProductDetailsInput = z.object({
  product: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .describe("Product id or slug, e.g. `hoodie_001`."),
});

export type GetProductDetailsOutput =
  | {
      status: "ok";
      product: ProductSummary & { images: string[]; tags: string[] };
      stock: { quantity: number; inStock: boolean; lowStock: boolean };
    }
  | ToolFailure;

async function getProductDetailsStep({
  product: idOrSlug,
}: z.infer<typeof getProductDetailsInput>): Promise<GetProductDetailsOutput> {
  "use step";
  try {
    const [product, stock] = await Promise.all([
      getProductById(idOrSlug),
      getProductStock(idOrSlug),
    ]);
    return {
      status: "ok",
      product: {
        ...toProductSummary(product),
        images: product.images,
        tags: product.tags,
      },
      stock: {
        quantity: stock.stock,
        inStock: stock.inStock,
        lowStock: stock.lowStock,
      },
    };
  } catch (error) {
    return toToolFailure(error);
  }
}

export const searchProducts = tool({
  description:
    "Search or browse the product catalog. Filter by keyword, category, and maximum price.",
  inputSchema: searchProductsInput,
  execute: searchProductsStep,
});

export const getAllCategories = tool({
  description:
    "List the store's current categories with their slugs and product counts.",
  inputSchema: z.object({}),
  execute: getAllCategoriesStep,
});

const getProductDetails = tool({
  description:
    "Get one product's full details, including description, price, images, and live stock.",
  inputSchema: getProductDetailsInput,
  execute: getProductDetailsStep,
});

export const shoppingTools = {
  searchProducts,
  getAllCategories,
  getProductDetails,
};

export type ShoppingUIMessage = UIMessage<
  unknown,
  never,
  InferUITools<typeof shoppingTools>
>;

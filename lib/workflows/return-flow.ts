// Place your return workflow here!
import { createWebhook, sleep } from "workflow";
import {
  createReturn,
  getOrder,
  getReturn,
  notifyReturnInProcess,
  preauthorizeRefund,
} from "@/lib/api";
import { throwStoreError } from "@/lib/tool-errors";
import type { Order, Return } from "@/lib/types";

const MAX_STATUS_CHECKS = 10;

interface ProcessReturnInput {
  orderId: string;
  reason: string;
}

export async function processReturn({
  orderId,
  reason,
}: ProcessReturnInput): Promise<Return> {
  "use workflow";

  const order = await lookUpOrder(orderId);
  await notifyCustomer(order.id);
  await preauthorize(order.id);

  using decided = createWebhook();
  await decided.getConflict(); // Registers the URL before we hand it out.
  let filed = await fileReturn(order, reason, decided.url);

  await Promise.race([decided, sleep("75s")]);
  for (let i = 0; i < MAX_STATUS_CHECKS; i++) {
    filed = await checkReturn(filed.id);
    if (filed.status === "completed") break;
    await sleep("30s");
  }

  return filed;
}

async function lookUpOrder(orderId: string): Promise<Order> {
  "use step";
  return getOrder(orderId).catch(throwStoreError);
}

async function notifyCustomer(orderId: string): Promise<void> {
  "use step";
  await notifyReturnInProcess(orderId).catch(throwStoreError);
}

async function preauthorize(orderId: string): Promise<void> {
  "use step";
  await preauthorizeRefund(orderId).catch(throwStoreError);
}

async function fileReturn(
  order: Order,
  reason: string,
  callback: string,
): Promise<Return> {
  "use step";
  return createReturn({
    orderId: order.id,
    items: order.items.map(({ productId, quantity }) => ({
      productId,
      quantity,
    })),
    reason,
    callback,
  }).catch(throwStoreError);
}

async function checkReturn(id: string): Promise<Return> {
  "use step";
  return getReturn(id).catch(throwStoreError);
}

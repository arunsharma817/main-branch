"use server";

import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { PushSubscription } from "@/models/PushSubscription";

const subSchema = z.object({
  endpoint: z.string().url().startsWith("https://"),
  keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }),
});

export async function savePushSubscription(sub) {
  const session = await requireSession(["PARENT"]);
  const parsed = subSchema.safeParse(sub);
  if (!parsed.success) return { error: "This device sent an invalid subscription." };

  await connectDB();
  await PushSubscription.findOneAndUpdate(
    { endpoint: parsed.data.endpoint },
    { user: session.userId, keys: parsed.data.keys },
    { upsert: true }
  );
  return {};
}

export async function removePushSubscription(endpoint) {
  const session = await requireSession(["PARENT"]);
  await connectDB();
  await PushSubscription.deleteOne({ endpoint: String(endpoint), user: session.userId });
  return {};
}

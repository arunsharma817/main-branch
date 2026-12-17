import mongoose from "mongoose";

const g = globalThis;
const cache = (g._mongoose ??= { conn: null, promise: null });

/** Reuses one connection across hot reloads and server action calls. */
export async function connectDB() {
  if (cache.conn) return cache.conn;
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  cache.promise ??= mongoose.connect(uri, { bufferCommands: false });
  cache.conn = await cache.promise;
  return cache.conn;
}

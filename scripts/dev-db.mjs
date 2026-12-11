// Starts a local MongoDB for development without installing MongoDB or using Atlas.
// Data persists in ./.data/mongo between runs. Usage: npm run db:dev
import { mkdirSync } from "node:fs";
import { MongoMemoryServer } from "mongodb-memory-server";

const port = Number(process.env.DEV_DB_PORT || 27017);
const dbPath = new URL("../.data/mongo", import.meta.url);
mkdirSync(dbPath, { recursive: true });

const server = await MongoMemoryServer.create({
  instance: { port, dbPath: decodeURIComponent(dbPath.pathname.replace(/^\/([A-Za-z]:)/, "$1")), storageEngine: "wiredTiger" },
});
console.log(`[dev-db] MongoDB running at ${server.getUri()}`);
console.log(`[dev-db] Set MONGODB_URI=mongodb://127.0.0.1:${port}/whereami in .env.local`);

const stop = async () => {
  await server.stop({ doCleanup: false });
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

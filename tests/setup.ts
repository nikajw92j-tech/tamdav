import { vi } from "vitest";

process.env.AUTH_SECRET ??= "test-secret-test-secret-test-secret-0123456789";

// Route handlers read cookies through next/headers; tests use a simple in-memory jar.
export const cookieJar = new Map<string, string>();
(globalThis as unknown as { __cookieJar: Map<string, string> }).__cookieJar = cookieJar;

vi.mock("next/headers", () => {
  const jar = (globalThis as unknown as { __cookieJar: Map<string, string> }).__cookieJar;
  return {
    cookies: async () => ({
      get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
      has: (name: string) => jar.has(name),
      set: (name: string, value: string) => void jar.set(name, value),
      delete: (name: string) => void jar.delete(name),
    }),
  };
});

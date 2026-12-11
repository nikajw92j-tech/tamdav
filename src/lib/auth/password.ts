import bcrypt from "bcryptjs";

const ROUNDS = 12;

export const hashPassword = (password: string) => bcrypt.hash(password, ROUNDS);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

let dummy: Promise<string> | null = null;
/**
 * Compares against a throwaway hash so that a login for an unknown account takes
 * as long as one for a real account (prevents user enumeration by timing).
 */
export async function burnPasswordCheck(password: string) {
  dummy ??= bcrypt.hash("timing-equaliser-not-a-real-password", ROUNDS);
  await bcrypt.compare(password, await dummy);
}

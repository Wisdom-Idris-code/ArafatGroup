import bcrypt from 'bcryptjs';

export const PASSWORD_HASH_ROUNDS = 12;

// A valid bcrypt hash used only to equalise timing when an account is missing.
const DUMMY_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEe.5Yq6m8G6rYl1YqLQ2YhU2YhU2YhU2Yh';

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, PASSWORD_HASH_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(password, hash);
  } catch {
    return false;
  }
}

/** Runs one bcrypt compare even when no account matched, to reduce timing leaks. */
export async function verifyPasswordDummy(password: string): Promise<void> {
  try {
    await bcrypt.compare(password, DUMMY_HASH);
  } catch {
    // Ignore malformed dummy hash.
  }
}

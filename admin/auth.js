import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const COST = { N: 2 ** 16, r: 8, p: 1, maxmem: 2 ** 27 };
const ATTEMPTS = 5;
const PAUSE = 15 * 60_000;

export const SESSION_DAYS = 30;
export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export const hashPassword = async (password) => {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password, salt, 32, COST)).toString('hex')}`;
};

const decoy = hashPassword(newToken());

export const checkPassword = async (password, stored) => {
  const [salt, hash] = (stored ?? await decoy).split(':').map((part) => Buffer.from(part, 'hex'));
  return timingSafeEqual(await derive(password, salt, 32, COST), hash) && Boolean(stored);
};

export const createLimiter = () => {
  const failures = new Map();
  return {
    take: (address) => {
      const now = Date.now();
      failures.forEach(({ until }, key) => until < now && failures.delete(key));
      const entry = failures.get(address) ?? { count: 0, until: 0 };
      if (entry.count >= ATTEMPTS) return false;
      failures.set(address, { count: entry.count + 1, until: now + PAUSE });
      return true;
    },
    reset: (address) => failures.delete(address),
  };
};

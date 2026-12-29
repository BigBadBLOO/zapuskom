import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const LEAD_TEXT = ['id', 'name', 'contact', 'source', 'createdAt', 'need', 'stage', 'lostReason', 'nextAction', 'nextDate'];
const LEAD_NUMBER = ['reached', 'price', 'monthly', 'hours'];
const LEAD = [...LEAD_TEXT, ...LEAD_NUMBER];
const BACKUPS = 30;

const pick = (item, texts, numbers) => [...texts.map((key) => String(item[key] ?? '')), ...numbers.map((key) => Number(item[key]) || 0)];

export const openStore = (dataDir) => {
  const backupDir = join(dataDir, 'backup');
  mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  const file = join(dataDir, 'crm.sqlite');
  const db = new DatabaseSync(file);
  chmodSync(file, 0o600);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS meta (id INTEGER PRIMARY KEY CHECK (id = 1), version INTEGER NOT NULL) STRICT;
    INSERT OR IGNORE INTO meta VALUES (1, 0);
    CREATE TABLE IF NOT EXISTS leads (
      position INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL, contact TEXT NOT NULL, source TEXT NOT NULL, createdAt TEXT NOT NULL, need TEXT NOT NULL,
      stage TEXT NOT NULL CHECK (stage IN ('new', 'work', 'client', 'lost')),
      lostReason TEXT NOT NULL, nextAction TEXT NOT NULL, nextDate TEXT NOT NULL,
      reached INTEGER NOT NULL, price REAL NOT NULL, monthly REAL NOT NULL, hours REAL NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS payments (
      position INTEGER PRIMARY KEY, leadId TEXT NOT NULL REFERENCES leads (id) ON DELETE CASCADE,
      date TEXT NOT NULL, amount REAL NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('project', 'support'))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS spend (
      position INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, source TEXT NOT NULL, date TEXT NOT NULL, amount REAL NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS users (login TEXT PRIMARY KEY, password TEXT NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, login TEXT NOT NULL REFERENCES users (login) ON DELETE CASCADE, expires INTEGER NOT NULL) STRICT;
  `);

  const transaction = (work) => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  };

  const version = () => db.prepare('SELECT version FROM meta').get().version;

  const load = () => {
    const payments = db.prepare('SELECT leadId, date, amount, kind FROM payments ORDER BY position').all();
    return {
      version: version(),
      leads: db.prepare(`SELECT ${LEAD.join(', ')} FROM leads ORDER BY position`).all().map((lead) => ({
        ...lead,
        payments: payments.filter(({ leadId }) => leadId === lead.id).map(({ date, amount, kind }) => ({ date, amount, kind })),
      })),
      spend: db.prepare('SELECT id, source, date, amount FROM spend ORDER BY position').all().map((item) => ({ ...item })),
    };
  };

  const backup = () => {
    const target = join(backupDir, `${new Date().toLocaleDateString('sv')}.sqlite`);
    if (existsSync(target)) return;
    db.prepare('VACUUM INTO ?').run(target);
    chmodSync(target, 0o600);
    readdirSync(backupDir).filter((name) => /^\d{4}-\d\d-\d\d\.sqlite$/.test(name)).sort().slice(0, -BACKUPS)
      .forEach((name) => rmSync(join(backupDir, name)));
  };

  const write = ({ leads, spend }) => {
    db.exec('DELETE FROM payments; DELETE FROM leads; DELETE FROM spend;');
    const addLead = db.prepare(`INSERT INTO leads (${LEAD.join(', ')}) VALUES (${LEAD.map(() => '?').join(', ')})`);
    const addPayment = db.prepare('INSERT INTO payments (leadId, date, amount, kind) VALUES (?, ?, ?, ?)');
    const addSpend = db.prepare('INSERT INTO spend (id, source, date, amount) VALUES (?, ?, ?, ?)');
    leads.forEach((lead) => {
      addLead.run(...pick(lead, LEAD_TEXT, LEAD_NUMBER));
      lead.payments.forEach((payment) => addPayment.run(lead.id, String(payment.date), Number(payment.amount), String(payment.kind)));
    });
    spend.forEach((item) => addSpend.run(...pick(item, ['id', 'source', 'date'], ['amount'])));
    db.exec('UPDATE meta SET version = version + 1');
  };

  const save = (next) => {
    if (next.version !== version()) return null;
    backup();
    return transaction(() => {
      if (next.version !== version()) return null;
      write(next);
      return load();
    });
  };

  const legacy = join(dataDir, 'crm.json');
  if (version() === 0 && existsSync(legacy)) {
    const old = JSON.parse(readFileSync(legacy, 'utf8'));
    if (old.leads.length || old.spend.length) transaction(() => write(old));
  }

  return {
    load,
    save,
    close: () => db.close(),
    findUser: (login) => db.prepare('SELECT login, password FROM users WHERE login = ?').get(login),
    hasUsers: () => db.prepare('SELECT count(*) AS total FROM users').get().total > 0,
    setUser: (login, password) => transaction(() => {
      db.exec('DELETE FROM users');
      db.prepare('INSERT INTO users VALUES (?, ?)').run(login, password);
    }),
    addSession: (token, login, expires) => {
      db.prepare('DELETE FROM sessions WHERE expires < ?').run(Date.now());
      db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(token, login, expires);
    },
    hasSession: (token) => Boolean(db.prepare('SELECT 1 FROM sessions WHERE token = ? AND expires > ?').get(token, Date.now())),
    dropSession: (token) => db.prepare('DELETE FROM sessions WHERE token = ?').run(token),
  };
};

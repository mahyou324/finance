import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const TEST_DB_PATH = path.join(__dirname, '../../data/test-forsa.db');

describe('Database', () => {
  let db: Database.Database;

  beforeAll(() => {
    if (fs.existsSync(TEST_DB_PATH)) fs.unlinkSync(TEST_DB_PATH);
    const dir = path.dirname(TEST_DB_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    db = new Database(TEST_DB_PATH);
    db.pragma('journal_mode = WAL');
  });

  afterAll(() => {
    db.close();
    if (fs.existsSync(TEST_DB_PATH)) fs.unlinkSync(TEST_DB_PATH);
  });

  it('should create tables', () => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT DEFAULT 'employee'
      );
      CREATE TABLE IF NOT EXISTS companies (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL
      );
    `);

    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as any[];
    const tableNames = tables.map((t: any) => t.name);
    expect(tableNames).toContain('users');
    expect(tableNames).toContain('companies');
  });

  it('should insert and retrieve a user', () => {
    db.prepare('INSERT INTO users (id, email, password_hash, role) VALUES (?, ?, ?, ?)')
      .run('test-id', 'test@test.com', 'hash123', 'admin');

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get('test-id') as any;
    expect(user).toBeTruthy();
    expect(user.email).toBe('test@test.com');
    expect(user.role).toBe('admin');
  });

  it('should enforce unique email constraint', () => {
    expect(() => {
      db.prepare('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)')
        .run('another-id', 'test@test.com', 'hash456');
    }).toThrow();
  });

  it('should update a user', () => {
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run('super_admin', 'test-id');
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get('test-id') as any;
    expect(user.role).toBe('super_admin');
  });

  it('should delete a user', () => {
    db.prepare('DELETE FROM users WHERE id = ?').run('test-id');
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get('test-id');
    expect(user).toBeUndefined();
  });

  it('should handle concurrent transactions', () => {
    const transaction = db.transaction(() => {
      db.prepare('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)').run('tx-id-1', 'tx1@test.com', 'hash');
      db.prepare('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)').run('tx-id-2', 'tx2@test.com', 'hash');
    });
    transaction();
    const count = (db.prepare('SELECT COUNT(*) as c FROM users').get() as any).c;
    expect(count).toBe(2);
  });

  it('should rollback on transaction failure', () => {
    try {
      db.transaction(() => {
        db.prepare('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)').run('tx-id-3', 'tx3@test.com', 'hash');
        throw new Error('rollback');
      })();
    } catch { /* expected */ }
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get('tx-id-3');
    expect(user).toBeUndefined();
  });
});

describe('Auth Middleware', () => {
  it('should sign and verify JWT tokens', () => {
    const jwt = require('jsonwebtoken');
    const secret = 'test-secret-key-for-testing-only';
    const payload = { userId: 'user-1', email: 'test@test.com', role: 'admin', companyId: 'comp-1' };

    const token = jwt.sign(payload, secret, { expiresIn: '1h' });
    expect(token).toBeTruthy();

    const decoded = jwt.verify(token, secret) as any;
    expect(decoded.userId).toBe('user-1');
    expect(decoded.email).toBe('test@test.com');
    expect(decoded.role).toBe('admin');
  });

  it('should reject expired tokens', () => {
    const jwt = require('jsonwebtoken');
    const secret = 'test-secret';
    const token = jwt.sign({ userId: '1' }, secret, { expiresIn: '0s' });

    expect(() => jwt.verify(token, secret)).toThrow();
  });

  it('should reject tokens with wrong secret', () => {
    const jwt = require('jsonwebtoken');
    const token = jwt.sign({ userId: '1' }, 'correct-secret', { expiresIn: '1h' });

    expect(() => jwt.verify(token, 'wrong-secret')).toThrow();
  });
});

describe('Password Hashing', () => {
  it('should hash and verify passwords with bcrypt', () => {
    const bcrypt = require('bcryptjs');
    const password = 'MySecureP@ss123';

    const salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync(password, salt);

    expect(hash).not.toBe(password);
    expect(bcrypt.compareSync(password, hash)).toBe(true);
    expect(bcrypt.compareSync('wrong-password', hash)).toBe(false);
  });
});

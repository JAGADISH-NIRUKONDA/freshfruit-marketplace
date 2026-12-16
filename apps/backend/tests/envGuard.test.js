import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getJwtSecret, validateEnv } from '../src/config/env.js';

describe('Production JWT_SECRET Startup Guard', () => {
  it('throws in production when JWT_SECRET is missing', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevSecret = process.env.JWT_SECRET;
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;
    try {
      assert.throws(() => validateEnv(), /JWT_SECRET/);
    } finally {
      process.env.NODE_ENV = prevEnv;
      if (prevSecret !== undefined) process.env.JWT_SECRET = prevSecret;
    }
  });

  it('throws in production when JWT_SECRET is empty/whitespace', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevSecret = process.env.JWT_SECRET;
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = '   ';
    try {
      assert.throws(() => validateEnv(), /JWT_SECRET/);
    } finally {
      process.env.NODE_ENV = prevEnv;
      if (prevSecret !== undefined) process.env.JWT_SECRET = prevSecret;
      else delete process.env.JWT_SECRET;
    }
  });

  it('returns configured JWT_SECRET in production', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevSecret = process.env.JWT_SECRET;
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'prod-secret-value';
    try {
      assert.equal(getJwtSecret(), 'prod-secret-value');
    } finally {
      process.env.NODE_ENV = prevEnv;
      if (prevSecret !== undefined) process.env.JWT_SECRET = prevSecret;
      else delete process.env.JWT_SECRET;
    }
  });

  it('allows development fallback when NODE_ENV is not production', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevSecret = process.env.JWT_SECRET;
    process.env.NODE_ENV = 'development';
    delete process.env.JWT_SECRET;
    try {
      assert.equal(getJwtSecret(), 'fallback-secret-for-dev');
    } finally {
      process.env.NODE_ENV = prevEnv;
      if (prevSecret !== undefined) process.env.JWT_SECRET = prevSecret;
    }
  });
});

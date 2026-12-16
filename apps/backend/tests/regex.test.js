import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { escapeRegex } from '../src/utils/regex.js';

describe('escapeRegex', () => {
  it('preserves normal search terms and trims whitespace', () => {
    assert.equal(escapeRegex('  organic mango  '), 'organic mango');
  });

  it('escapes regex metacharacters, brackets, and backslashes', () => {
    const input = 'a.b*c+?^${}()|[\\]';
    const escaped = escapeRegex(input);
    assert.equal(escaped, 'a\\.b\\*c\\+\\?\\^\\$\\{\\}\\(\\)\\|\\[\\\\\\]');
    const regex = new RegExp(escaped, 'i');
    assert.equal(regex.test(input), true);
  });

  it('handles malformed regex patterns safely as literal text', () => {
    const malformed = '((([unclosed';
    const escaped = escapeRegex(malformed);
    const regex = new RegExp(escaped, 'i');
    assert.equal(regex.test('prefix ((([unclosed suffix'), true);
  });

  it('returns empty string for non-string or whitespace-only input', () => {
    assert.equal(escapeRegex('   '), '');
    assert.equal(escapeRegex(null), '');
    assert.equal(escapeRegex(undefined), '');
  });
});

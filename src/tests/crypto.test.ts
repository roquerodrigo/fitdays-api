import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { hashLegacyPassword, hashPassword, md5Hex, newClientId } from '../utils/crypto.js';

describe('md5Hex', () => {
  it('hashes utf-8 strings to lowercase hex', () => {
    assert.equal(md5Hex(''), 'd41d8cd98f00b204e9800998ecf8427e');
    assert.equal(md5Hex('abc'), '900150983cd24fb0d6963f7d28e17f72');
  });
});

describe('hashPassword', () => {
  it('double-hashes the unsalted password with the uppercase inner hex', () => {
    assert.equal(hashPassword('abc'), md5Hex('900150983CD24FB0D6963F7D28E17F72').toUpperCase());
  });

  it('returns a 32-char uppercase hex string', () => {
    assert.match(hashPassword('whatever'), /^[0-9A-F]{32}$/);
  });
});

describe('hashLegacyPassword', () => {
  it('produces the expected salted hash for "abc"', () => {
    assert.equal(hashLegacyPassword('abc'), 'C3C92D8A2EE88EEA2FCADE3737066C00');
  });

  it('feeds the UPPERCASE inner hex into the outer MD5', () => {
    const wrong = md5Hex(md5Hex('abchx')).toUpperCase();
    assert.notEqual(hashLegacyPassword('abc'), wrong);
  });
});

describe('newClientId', () => {
  it('is a distinct 32-char uppercase hex string on every call', () => {
    assert.match(newClientId(), /^[0-9A-F]{32}$/);
    assert.notEqual(newClientId(), newClientId());
  });
});

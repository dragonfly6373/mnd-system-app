// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { IAM_ONLY_PLATFORM_PERMISSIONS, PLATFORM_PERMISSIONS } from './platform-permissions.js';

const IAM_SOURCE = '/mnd-iam-api/src/main/java/com/mnd/iam/domain/rbac/dto/PlatformPermission.java';

describe('PLATFORM_PERMISSIONS fixture', () => {
  it('holds 23 unique platform codes, including the two IAM-only ones', () => {
    expect(PLATFORM_PERMISSIONS).toHaveLength(23);
    expect(new Set(PLATFORM_PERMISSIONS).size).toBe(23);
    expect(PLATFORM_PERMISSIONS.every((code) => code.startsWith('platform.'))).toBe(true);
    for (const code of IAM_ONLY_PLATFORM_PERMISSIONS) expect(PLATFORM_PERMISSIONS).toContain(code);
  });

  it.skipIf(!existsSync(IAM_SOURCE))('matches the codes in the IAM source', () => {
    const codes = [...readFileSync(IAM_SOURCE, 'utf8').matchAll(/"(platform\.[a-z_.]+)"/g)].map((m) => m[1]);
    expect([...new Set(codes)].sort()).toEqual([...PLATFORM_PERMISSIONS].sort());
  });
});

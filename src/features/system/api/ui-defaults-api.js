// System default UI layouts and views (contract: specs/backend-contract-inventory.md, store `UiConfigurationController`).
//   GET    /system/ui/layouts/{zone}            the CALLER's effective layout: own row first, else the system default
//   PUT    /system/ui/layouts/{zone}/default    write the system default  (platform.ui.defaults.manage)
//   DELETE /system/ui/layouts/{zone}/default    remove it                  (idempotent)
//   same for /system/ui/views/{entity}[/default]?name=  (an empty name is the backend's "default" view)
//   GET    /system/ui/layouts/defaults          zones that have a system default   -> [{ zone, updatedAt }]   (SR-07)
//   GET    /system/ui/views/defaults            entities/names that have one       -> [{ entity, name, updatedAt }]
// The two list routes need platform.ui.defaults.manage, answer a plain array (no meta, at most 500) and never carry a body.
// `defaults` is a reserved zone/entity name (store ASSUMPTION, ADR-092 D1).
import { createQueryKeys } from '@common/query/query-keys.js';
import { TargetKind } from '../utils/ui-defaults.js';

export const uiDefaultsKeys = createQueryKeys('system-ui-defaults');

/** @param {{ kind: 'layout'|'view', key: string, name?: string }} target */
export const targetKey = (target) => [...uiDefaultsKeys.details(), target.kind, target.key, target.name ?? ''];

function route(target, { suffix = '' } = {}) {
  const base = target.kind === TargetKind.LAYOUT ? '/system/ui/layouts' : '/system/ui/views';
  const path = `${base}/${encodeURIComponent(target.key)}${suffix}`;
  const name = target.kind === TargetKind.VIEW && target.name ? target.name : null;
  return { path, query: name ? { name } : undefined };
}

/** @returns {Promise<{ key: string, name: string|null, source: 'user'|'system'|'none', configuration: object|null, updatedAt: string|null }>} */
export async function fetchEffectiveConfiguration(client, target, { signal } = {}) {
  const { path, query } = route(target);
  const { data } = await client.get(path, { query, signal });
  return data;
}

export async function saveSystemDefault(client, target, configuration) {
  const { path, query } = route(target, { suffix: '/default' });
  const { data } = await client.put(path, { configuration }, { query });
  return data;
}

export async function deleteSystemDefault(client, target) {
  const { path, query } = route(target, { suffix: '/default' });
  await client.delete(path, { query });
}

/**
 * The zones (layouts) or entities (views) that have a system default, normalised to { key, name, updatedAt }
 * (`name` is null for a layout).
 * @returns {Promise<Array<{ key: string, name: string|null, updatedAt: string }>>}
 */
export async function listSystemDefaults(client, kind, { signal } = {}) {
  if (kind === TargetKind.LAYOUT) {
    const { data } = await client.get('/system/ui/layouts/defaults', { signal });
    return data.map((row) => ({ key: row.zone, name: null, updatedAt: row.updatedAt }));
  }
  const { data } = await client.get('/system/ui/views/defaults', { signal });
  return data.map((row) => ({ key: row.entity, name: row.name, updatedAt: row.updatedAt }));
}

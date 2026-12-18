import test from 'node:test';
import assert from 'node:assert/strict';
import { NavTab } from '../domains/Identity';
import {
  CONSOLE_PREFS_STORAGE_KEY,
  DEFAULT_CONSOLE_PREFERENCES,
  loadConsolePreferences,
  resetConsolePreferences,
  sanitizeConsolePreferences,
  saveConsolePreferences,
} from './ConsolePreferences';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, val);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}

test('sanitizeConsolePreferences keeps valid tabs and rejects unknown values', () => {
  assert.deepEqual(
    sanitizeConsolePreferences({ defaultTab: NavTab.PKI, sidebarCollapsed: true }),
    { defaultTab: NavTab.PKI, sidebarCollapsed: true }
  );
  assert.deepEqual(
    sanitizeConsolePreferences({ defaultTab: 'invalid-tab', sidebarCollapsed: 0 }),
    DEFAULT_CONSOLE_PREFERENCES
  );
});

test('saveConsolePreferences and loadConsolePreferences round-trip safely', () => {
  const storage = createMemoryStorage();
  const saved = saveConsolePreferences(
    { defaultTab: NavTab.SYSTEMS, sidebarCollapsed: true },
    storage
  );
  assert.deepEqual(saved, { defaultTab: NavTab.SYSTEMS, sidebarCollapsed: true });
  assert.deepEqual(loadConsolePreferences(storage), {
    defaultTab: NavTab.SYSTEMS,
    sidebarCollapsed: true,
  });
});

test('loadConsolePreferences falls back gracefully on corrupt JSON', () => {
  const storage = createMemoryStorage();
  storage.setItem(CONSOLE_PREFS_STORAGE_KEY, '{not-json');
  assert.deepEqual(loadConsolePreferences(storage), DEFAULT_CONSOLE_PREFERENCES);
});

test('resetConsolePreferences clears stored value and returns defaults', () => {
  const storage = createMemoryStorage();
  saveConsolePreferences({ defaultTab: NavTab.AUDIT_LOGS, sidebarCollapsed: true }, storage);
  const reset = resetConsolePreferences(storage);
  assert.deepEqual(reset, DEFAULT_CONSOLE_PREFERENCES);
  assert.equal(storage.getItem(CONSOLE_PREFS_STORAGE_KEY), null);
});

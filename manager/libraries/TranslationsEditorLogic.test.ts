import test from 'node:test';
import assert from 'node:assert/strict';
import { AppLocale } from './I18n';
import {
  addLanguageRowToKey,
  changeLanguageRowLocale,
  computeTranslationDiff,
  removeLanguageRowFromKey,
  type LocaleDictionaries,
} from './TranslationsEditorLogic';

function emptyDicts(): LocaleDictionaries {
  return {
    [AppLocale.EN_US]: {},
    [AppLocale.PT_BR]: {},
    [AppLocale.FR_FR]: {},
    [AppLocale.IT_IT]: {},
    [AppLocale.ES_ES]: {},
    [AppLocale.DE_DE]: {},
  };
}

test('addLanguageRowToKey adds next unused locale and avoids duplicates', () => {
  const dicts = emptyDicts();
  dicts[AppLocale.EN_US]['sample.key'] = 'Hello';
  const step1 = addLanguageRowToKey([AppLocale.EN_US], 'sample.key', dicts);
  assert.equal(step1.addedLocale, AppLocale.PT_BR);
  assert.deepEqual(step1.nextRowLocales, [AppLocale.EN_US, AppLocale.PT_BR]);
  assert.equal(step1.nextDraftDicts[AppLocale.PT_BR]['sample.key'], '');

  const allLocales = [
    AppLocale.EN_US,
    AppLocale.PT_BR,
    AppLocale.FR_FR,
    AppLocale.IT_IT,
    AppLocale.ES_ES,
    AppLocale.DE_DE,
  ];
  const full = addLanguageRowToKey(allLocales, 'sample.key', step1.nextDraftDicts);
  assert.equal(full.addedLocale, null);
  assert.equal(full.nextRowLocales.length, 6);
});

test('changeLanguageRowLocale moves draft text and blocks changing primary or duplicate locale', () => {
  const dicts = emptyDicts();
  dicts[AppLocale.EN_US]['sample.key'] = 'Save';
  dicts[AppLocale.PT_BR]['sample.key'] = 'Guardar';

  const moved = changeLanguageRowLocale(
    [AppLocale.EN_US, AppLocale.PT_BR],
    'sample.key',
    AppLocale.PT_BR,
    AppLocale.ES_ES,
    dicts
  );
  assert.deepEqual(moved.nextRowLocales, [AppLocale.EN_US, AppLocale.ES_ES]);
  assert.equal(moved.nextDraftDicts[AppLocale.ES_ES]['sample.key'], 'Guardar');
  assert.equal(moved.nextDraftDicts[AppLocale.PT_BR]['sample.key'], undefined);

  const blockedPrimary = changeLanguageRowLocale(
    [AppLocale.EN_US, AppLocale.ES_ES],
    'sample.key',
    AppLocale.EN_US,
    AppLocale.FR_FR,
    moved.nextDraftDicts
  );
  assert.deepEqual(blockedPrimary.nextRowLocales, [AppLocale.EN_US, AppLocale.ES_ES]);
});

test('removeLanguageRowFromKey removes non-primary rows and protects primary en-US', () => {
  const dicts = emptyDicts();
  dicts[AppLocale.EN_US]['k'] = 'One';
  dicts[AppLocale.FR_FR]['k'] = 'Un';

  const afterRemove = removeLanguageRowFromKey([AppLocale.EN_US, AppLocale.FR_FR], 'k', AppLocale.FR_FR, dicts);
  assert.deepEqual(afterRemove.nextRowLocales, [AppLocale.EN_US]);
  assert.equal(afterRemove.nextDraftDicts[AppLocale.FR_FR]['k'], undefined);

  const protectPrimary = removeLanguageRowFromKey([AppLocale.EN_US], 'k', AppLocale.EN_US, afterRemove.nextDraftDicts);
  assert.deepEqual(protectPrimary.nextRowLocales, [AppLocale.EN_US]);
});

test('computeTranslationDiff tracks both updates and removals', () => {
  const saved = emptyDicts();
  saved[AppLocale.EN_US]['k'] = 'Hi';
  saved[AppLocale.PT_BR]['k'] = 'Oi';
  saved[AppLocale.FR_FR]['k'] = 'Salut';

  const draft = emptyDicts();
  draft[AppLocale.EN_US]['k'] = 'Hi';
  draft[AppLocale.PT_BR]['k'] = 'Olá';
  draft[AppLocale.DE_DE]['k'] = 'Hallo';

  const diff = computeTranslationDiff({
    allKeys: ['k'],
    savedKeyLocales: { k: [AppLocale.EN_US, AppLocale.PT_BR, AppLocale.FR_FR] },
    draftKeyLocales: { k: [AppLocale.EN_US, AppLocale.PT_BR, AppLocale.DE_DE] },
    savedDicts: saved,
    draftDicts: draft,
  });

  assert.deepEqual(diff.updates, [
    { key: 'k', locale: AppLocale.PT_BR, value: 'Olá' },
    { key: 'k', locale: AppLocale.DE_DE, value: 'Hallo' },
  ]);
  assert.deepEqual(diff.removals, [{ key: 'k', locale: AppLocale.FR_FR }]);
});

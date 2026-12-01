/**
 * File: I18n.ts
 * Kind: TypeScript
 * Container: /manager/libraries
 * Summary: Carregamento de dicionários JSON da pasta /locales (pt-BR, en-US, fr-FR, it-IT, es-ES, de-DE) e utilitários de formatação.
 * Version: 2.0.0
 * Created: 2026-11-28
 * Modified: 2026-12-01
 * Developer: Osvandir Júnior
 */

import ptBR from '../../locales/pt-BR.json';
import enUS from '../../locales/en-US.json';
import frFR from '../../locales/fr-FR.json';
import itIT from '../../locales/it-IT.json';
import esES from '../../locales/es-ES.json';
import deDE from '../../locales/de-DE.json';
import {
  ExecutionEnvironment,
  parseExecutionEnvironment,
} from '../domains/Identity';

export enum AppLocale {
  PT_BR = 'pt-BR',
  EN_US = 'en-US',
  FR_FR = 'fr-FR',
  IT_IT = 'it-IT',
  ES_ES = 'es-ES',
  DE_DE = 'de-DE',
}

export const SUPPORTED_LOCALES: readonly AppLocale[] = [
  AppLocale.PT_BR,
  AppLocale.EN_US,
  AppLocale.FR_FR,
  AppLocale.IT_IT,
  AppLocale.ES_ES,
  AppLocale.DE_DE,
];

export function isValidLocale(value: unknown): value is AppLocale {
  return (
    value === AppLocale.PT_BR ||
    value === AppLocale.EN_US ||
    value === AppLocale.FR_FR ||
    value === AppLocale.IT_IT ||
    value === AppLocale.ES_ES ||
    value === AppLocale.DE_DE
  );
}

export type I18nKey = keyof typeof ptBR;

export const I18N_DICTIONARIES: Record<AppLocale, Record<I18nKey, string>> = {
  [AppLocale.PT_BR]: ptBR,
  [AppLocale.EN_US]: enUS,
  [AppLocale.FR_FR]: frFR,
  [AppLocale.IT_IT]: itIT,
  [AppLocale.ES_ES]: esES,
  [AppLocale.DE_DE]: deDE,
};

export function translate(
  locale: AppLocale,
  key: I18nKey,
  params?: Record<string, string | number>
): string {
  const dict = I18N_DICTIONARIES[locale] ?? ptBR;
  let template = dict[key] ?? ptBR[key] ?? key;
  if (params) {
    for (const [paramKey, paramValue] of Object.entries(params)) {
      template = template.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), String(paramValue));
    }
  }
  return template;
}

const ENVIRONMENT_LOCALE_LABELS: Record<AppLocale, Record<ExecutionEnvironment, string>> = {
  [AppLocale.PT_BR]: {
    [ExecutionEnvironment.DEVELOPMENT]: 'Desenvolvimento',
    [ExecutionEnvironment.STAGING]: 'Homologação',
    [ExecutionEnvironment.PRODUCTION]: 'Produção',
  },
  [AppLocale.EN_US]: {
    [ExecutionEnvironment.DEVELOPMENT]: 'Development',
    [ExecutionEnvironment.STAGING]: 'Staging',
    [ExecutionEnvironment.PRODUCTION]: 'Production',
  },
  [AppLocale.FR_FR]: {
    [ExecutionEnvironment.DEVELOPMENT]: 'Développement',
    [ExecutionEnvironment.STAGING]: 'Préproduction',
    [ExecutionEnvironment.PRODUCTION]: 'Production',
  },
  [AppLocale.IT_IT]: {
    [ExecutionEnvironment.DEVELOPMENT]: 'Sviluppo',
    [ExecutionEnvironment.STAGING]: 'Collaudo',
    [ExecutionEnvironment.PRODUCTION]: 'Produzione',
  },
  [AppLocale.ES_ES]: {
    [ExecutionEnvironment.DEVELOPMENT]: 'Desarrollo',
    [ExecutionEnvironment.STAGING]: 'Homologación',
    [ExecutionEnvironment.PRODUCTION]: 'Producción',
  },
  [AppLocale.DE_DE]: {
    [ExecutionEnvironment.DEVELOPMENT]: 'Entwicklung',
    [ExecutionEnvironment.STAGING]: 'Staging',
    [ExecutionEnvironment.PRODUCTION]: 'Produktion',
  },
};

export function translateEnvironment(
  env: ExecutionEnvironment | number | string | null | undefined,
  locale: AppLocale
): string {
  if (env === null || env === undefined || env === '') return '';
  const parsed = parseExecutionEnvironment(env);
  const labels = ENVIRONMENT_LOCALE_LABELS[locale] ?? ENVIRONMENT_LOCALE_LABELS[AppLocale.PT_BR];
  return labels[parsed] ?? String(env);
}

const DISABLED_DURATION_LABELS: Record<AppLocale, string> = {
  [AppLocale.PT_BR]: '0s · Desativado',
  [AppLocale.EN_US]: '0s · Disabled',
  [AppLocale.FR_FR]: '0s · Désactivé',
  [AppLocale.IT_IT]: '0s · Disattivato',
  [AppLocale.ES_ES]: '0s · Desactivado',
  [AppLocale.DE_DE]: '0s · Deaktiviert',
};

export function formatDurationHuman(seconds: number, locale: AppLocale): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return DISABLED_DURATION_LABELS[locale] ?? DISABLED_DURATION_LABELS[AppLocale.PT_BR];
  }
  if (seconds < 60) {
    return `${seconds}s`;
  }
  if (seconds < 3600) {
    const mins = Math.floor(seconds / 60);
    const rem = seconds % 60;
    const human = rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
    return `${human} · ${seconds}s`;
  }
  if (seconds < 86400) {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const human = mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
    return `${human} · ${seconds}s`;
  }
  const days = Math.floor(seconds / 86400);
  const hrs = Math.floor((seconds % 86400) / 3600);
  const human = hrs > 0 ? `${days}d ${hrs}h` : `${days}d`;
  return `${human} · ${seconds}s`;
}

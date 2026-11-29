import { getBuildMainStatSlots, statName } from './build-stats';
import { loadJSON, toTitleCase } from './content';
import { t } from './i18n';
import { TranslationHelper } from './translator';
import type { BuildUsage } from './build-usage';

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Renders the shared hover card for a character's build usage.
 */
export function renderUsagePopoverHtml(locale: any, lang: string, usage: BuildUsage) {
  const translator = new TranslationHelper(locale, {}, lang);
  const mainStats = loadJSON(usage.buildPath, 'artifacts-mainstats.json')?.main_stats;
  const substats = loadJSON(usage.buildPath, 'artifacts-substats.json')?.substats_priority;

  if (!mainStats && !substats) return '';

  const buildNotes = loadJSON(usage.buildPath, 'build-notes.json');
  const buildName = translator.translateNoteText(
    buildNotes?.name?.[lang] ?? buildNotes?.name?.en ?? toTitleCase(usage.buildName),
  );

  const slotRows = getBuildMainStatSlots(locale, translator, usage.buildPath)
    .filter((slot) => slot.value)
    .map((slot) => `<div class="usage-popover-row"><span class="usage-popover-slot">${escapeHtml(slot.label)}</span><span class="usage-popover-value">${escapeHtml(slot.value)}</span></div>`)
    .join('');

  const substatChips = (substats ?? [])
    .map((entry: any, index: number) => {
      const items = Array.isArray(entry?.items) ? entry.items : [entry];
      const names = items
        .map((item: any) => statName(locale, translator, item))
        .filter(Boolean);

      return names.length
        ? `<span class="usage-popover-sub"><strong>${index + 1}</strong>${escapeHtml(
            names.join(' \u2248 '),
          )}</span>`
        : '';
    })
    .join('');

  return [
    `<span class="usage-popover-header"><span class="usage-popover-name">${escapeHtml(
      usage.characterName,
    )}</span><span class="usage-popover-build">${escapeHtml(buildName)}</span></span>`,
    slotRows
      ? `<span class="usage-popover-section"><span class="usage-popover-title">${escapeHtml(
          t(locale, 'ui', 'Main Stats', undefined, false),
        )}</span>${slotRows}</span>`
      : '',
    substatChips
      ? `<span class="usage-popover-section"><span class="usage-popover-title">${escapeHtml(
          t(locale, 'ui', 'Substats', undefined, false),
        )}</span><span class="usage-popover-subs">${substatChips}</span></span>`
      : '',
  ].join('');
}

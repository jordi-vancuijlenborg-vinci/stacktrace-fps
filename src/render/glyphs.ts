const ascii = Array.from({ length: 95 }, (_, index) => String.fromCharCode(32 + index)).join('');
/** Réservés aux textes français : le décor n'utilise que l'ASCII. */
const accents = 'àâäçéèêëîïôöùûüÀÂÇÉÈÊËÎÏÔÙÛÜœŒ«»’…°';

export const glyphs = ascii + accents;

const indexByCharacter = new Map([...glyphs].map((character, index) => [character, index]));

export function glyphIndex(character: string): number {
  return indexByCharacter.get(character) ?? indexByCharacter.get('?') ?? 0;
}

/** Du plus vide au plus dense. */
const densityRamp = Uint8Array.from([...' .:-=+*#%@'].map(glyphIndex));

export function glyphForLuminance(luminance: number): number {
  const index = Math.floor(luminance * densityRamp.length);
  return densityRamp[Math.max(0, Math.min(densityRamp.length - 1, index))] ?? 0;
}

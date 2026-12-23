/** Petite police de 5 pixels de haut, pour les panneaux et les titres. Lignes séparées par « / ». */
const letters: Readonly<Record<string, string>> = {
  A: '010/101/111/101/101',
  B: '110/101/110/101/110',
  C: '011/100/100/100/011',
  D: '110/101/101/101/110',
  E: '111/100/110/100/111',
  F: '111/100/110/100/100',
  G: '011/100/101/101/011',
  H: '101/101/111/101/101',
  I: '1/1/1/1/1',
  J: '001/001/001/101/010',
  K: '101/101/110/101/101',
  L: '100/100/100/100/111',
  M: '10001/11011/10101/10001/10001',
  N: '1001/1101/1011/1001/1001',
  O: '010/101/101/101/010',
  P: '110/101/110/100/100',
  Q: '010/101/101/110/011',
  R: '110/101/110/101/101',
  S: '011/100/010/001/110',
  T: '111/010/010/010/010',
  U: '101/101/101/101/111',
  V: '101/101/101/101/010',
  W: '10001/10001/10101/11011/10001',
  X: '101/101/010/101/101',
  Y: '101/101/010/010/010',
  Z: '111/001/010/100/111',
  0: '111/101/101/101/111',
  1: '01/11/01/01/01',
  2: '110/001/010/100/111',
  3: '110/001/010/001/110',
  4: '101/101/111/001/001',
  5: '111/100/110/001/110',
  6: '011/100/111/101/111',
  7: '111/001/010/010/010',
  8: '111/101/111/101/111',
  9: '111/101/111/001/110',
  ' ': '00/00/00/00/00',
  '-': '00/00/11/00/00',
  '.': '0/0/0/0/1',
  ':': '0/1/0/1/0',
  '!': '1/1/1/0/1',
  '/': '001/001/010/100/100',
};

export const pixelFontHeight = 5;

/** Une chaîne de « 0 » et de « 1 » par ligne de pixels, lettres espacées d'un pixel. */
export function rasterizeText(content: string): string[] {
  const lines = Array.from({ length: pixelFontHeight }, () => '');
  [...content].forEach((character, position) => {
    const letter = letters[character];
    if (letter === undefined) throw new Error(`Lettre absente de la police : « ${character} »`);
    letter.split('/').forEach((pixels, row) => {
      lines[row] += (position === 0 ? '' : '0') + pixels;
    });
  });
  return lines;
}

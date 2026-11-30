/**
 * Conversion d'un score IELTS en équivalent TOEIC, via le CECRL.
 * Points d'ancrage : seuils CECRL publiés par ETS (TOEIC Listening & Reading :
 * B1 = 550, B2 = 785, C1 = 945) et par l'IELTS (B1 = 4.0, B2 = 5.5, C1 = 7.0, C2 = 8.5).
 * Entre deux points, interpolation linéaire. Conversion approximative, documentée comme telle.
 */
const IELTS_TO_TOEIC: Array<[number, number]> = [
  [0, 0],
  [4.0, 550],
  [5.5, 785],
  [7.0, 945],
  [8.5, 990],
  [9.0, 990],
];

/** Interpolation linéaire sur une table de points triés */
export function interpolate(table: Array<[number, number]>, x: number): number {
  for (let index = 1; index < table.length; index += 1) {
    const [x1, y1] = table[index] as [number, number];
    const [x0, y0] = table[index - 1] as [number, number];
    if (x <= x1) {
      return y0 + ((x - x0) * (y1 - y0)) / (x1 - x0);
    }
  }
  return table[table.length - 1]?.[1] ?? 0;
}

/** Score d'anglais ramené sur l'échelle TOEIC (0 à 990) */
export function toToeicEquivalent(test: 'TOEIC' | 'IELTS', score: number): number {
  return test === 'TOEIC' ? score : Math.round(interpolate(IELTS_TO_TOEIC, score));
}

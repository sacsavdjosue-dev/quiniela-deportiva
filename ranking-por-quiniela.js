/* QuiniFut V14: clasificacion por cada COMBINACION / QUINIELA, no por folio.
 * Utilizado por resultados, simulacion y ranking en vivo.
 * No escribe en la base de datos ni altera combinaciones registradas.
 */
const PICK = new Set(['L', 'E', 'V']);

export function scoreByQuiniela(outcomes, bets) {
  if (!Array.isArray(outcomes) || ![10,11].includes(outcomes.length) || !Array.isArray(bets)) {
    throw new Error('Datos invalidos para clasificar quinielas.');
  }
  const regular = outcomes.slice(0, -1);
  const suspended = regular.filter(code => code === 'S').length;
  const effective = [];
  regular.forEach((code, index) => { if (PICK.has(code)) effective.push([index, code]); });
  // El comodin sustituye un encuentro normal suspendido, no suma por si mismo.
  if (suspended > 0 && PICK.has(outcomes.at(-1))) {
    effective.push([outcomes.length - 1, outcomes.at(-1)]);
  }

  const rankings = [];
  for (const bet of bets) {
    const combinations = Array.isArray(bet.combinations) ? bet.combinations : [];
    combinations.forEach((combination, index) => {
      if (typeof combination !== 'string' || combination.length !== outcomes.length ||
          !/^[LEV]+$/.test(combination)) return;
      let points = 0;
      for (const [matchIndex, result] of effective) {
        if (combination[matchIndex] === result) points++;
      }
      rankings.push({
        folio: String(bet.folio),
        participant: String(bet.name),
        combinationIndex: index + 1,
        combination,
        bestCombination: combination, // compatibilidad con vistas antiguas
        bestCombinations: [combination],
        combinationsCount: 1,
        bestCombinationsCount: 1,
        bestScore: points,
        registeredAt: bet.created_at || ''
      });
    });
  }
  rankings.sort((a, b) =>
    b.bestScore - a.bestScore ||
    String(a.registeredAt).localeCompare(String(b.registeredAt)) ||
    a.folio.localeCompare(b.folio) ||
    a.combinationIndex - b.combinationIndex
  );
  let previous = null;
  let rank = 0;
  rankings.forEach((row, i) => {
    if (row.bestScore !== previous) rank = i + 1;
    row.rank = effective.length ? rank : null;
    previous = row.bestScore;
    delete row.registeredAt;
  });
  return {
    scoredMatches: effective.length,
    expectedMatches: regular.length,
    suspendedMatches: suspended,
    requiresManualReview: suspended > 1,
    totalRegistered: rankings.length, // cada combinacion cuenta como una quiniela
    totalFolios: bets.length,
    rankings,
    leaders: effective.length && rankings[0]?.bestScore > 0
      ? rankings.filter(row => row.rank === 1) : []
  };
}

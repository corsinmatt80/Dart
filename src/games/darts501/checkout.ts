import { OutMode } from './logic';

interface Dart {
  label: string;
  points: number;
  /** Je kleiner, desto lieber */
  cost: number;
}

const NUMBERS = Array.from({ length: 20 }, (_, i) => 20 - i);
const SINGLES: Dart[] = [
  ...NUMBERS.map((n) => ({ label: `${n}`, points: n, cost: 1 })),
  { label: '25', points: 25, cost: 3 },
];
const TRIPLES: Dart[] = NUMBERS.map((n) => ({ label: `T${n}`, points: 3 * n, cost: 3 + (20 - n) / 20 }));
// Doubles, bei denen nach einem Fehlwurf ins Single wieder ein Double übrig bleibt
const GOOD_DOUBLES = [20, 16, 8, 12, 18, 10, 4, 6, 14, 2];
const DOUBLES: Dart[] = [
  ...NUMBERS.map((n) => {
    const rank = GOOD_DOUBLES.indexOf(n);
    return { label: `D${n}`, points: 2 * n, cost: rank < 0 ? 3 : rank / 5 };
  }),
  { label: 'Bull', points: 50, cost: 4 },
];
// Zum Vorbereiten ist ein Double nur die Notlösung
const ANY = [...SINGLES, ...TRIPLES, ...DOUBLES.map((d) => ({ ...d, cost: d.cost + 4 }))];

const FINISHES: Record<OutMode, Dart[]> = {
  straight: ANY,
  double: DOUBLES,
  master: [...DOUBLES, ...TRIPLES],
};

/** Vorschlag, wie sich der Rest mit höchstens `darts` Darts ausmachen lässt; sonst null. */
export function checkout(score: number, darts: number, outMode: OutMode): string[] | null {
  for (let count = 1; count <= darts; count++) {
    let best: Dart[] | null = null;
    const cost = (way: Dart[]) => way.reduce((sum, d) => sum + d.cost, 0);
    const search = (rest: number, way: Dart[]) => {
      if (way.length === count - 1) {
        for (const last of FINISHES[outMode])
          if (last.points === rest && (!best || cost([...way, last]) < cost(best))) best = [...way, last];
        return;
      }
      for (const dart of ANY) if (dart.points < rest) search(rest - dart.points, [...way, dart]);
    };
    if (score <= count * 60) search(score, []);
    if (best) return (best as Dart[]).map((d) => d.label);
  }
  return null;
}

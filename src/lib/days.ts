const pad = (n: number) => String(n).padStart(2, '0');

const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const parse = (key: string): [number, number, number] => {
  const [y, m, d] = key.split('-').map(Number);
  return [y, m - 1, d];
};

/** Local "YYYY-MM-DD" for a timestamp. */
export function dayKey(ts: number): string {
  return keyOf(new Date(ts));
}

/** Calendar arithmetic (not ms), so DST can't skip or repeat a day. */
export function addDays(key: string, n: number): string {
  const [y, m, d] = parse(key);
  return keyOf(new Date(y, m, d + n));
}

/** Weeks Monday..Sunday covering the month, padded with neighbour-month keys. */
export function monthGrid(year: number, month0: number): string[][] {
  const first = new Date(year, month0, 1);
  const offset = (first.getDay() + 6) % 7; // Mon=0
  const daysInMonth = new Date(year, month0 + 1, 0).getDate();
  const weeks = Math.ceil((offset + daysInMonth) / 7);
  const grid: string[][] = [];
  for (let w = 0; w < weeks; w++) {
    const row: string[] = [];
    for (let i = 0; i < 7; i++) {
      row.push(keyOf(new Date(year, month0, 1 - offset + w * 7 + i)));
    }
    grid.push(row);
  }
  return grid;
}

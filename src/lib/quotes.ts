export interface Quote {
  text: string;
  author: string;
}

/** Rotate quotes every 25 minutes. */
export const QUOTE_INTERVAL_MS = 25 * 60 * 1000;

export const QUOTES: Quote[] = [
  { text: 'Focus on being productive instead of busy.', author: 'Tim Ferriss' },
  { text: 'Small steps every day add up to big results.', author: 'Satya Nani' },
  { text: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },
  { text: 'Do one thing at a time, and do it well.', author: 'Unknown' },
  { text: 'Simplicity is about subtracting the obvious and adding the meaningful.', author: 'John Maeda' },
  { text: 'It always seems impossible until it is done.', author: 'Nelson Mandela' },
  { text: 'What you do today can improve all your tomorrows.', author: 'Ralph Marston' },
  { text: 'Don’t watch the clock; do what it does. Keep going.', author: 'Sam Levenson' },
  { text: 'Discipline is choosing between what you want now and what you want most.', author: 'Abraham Lincoln' },
  { text: 'A quiet mind creates room for deep work.', author: 'Unknown' },
  { text: 'Start where you are. Use what you have. Do what you can.', author: 'Arthur Ashe' },
  { text: 'Energy flows where attention goes.', author: 'Tony Robbins' },
  { text: 'Progress, not perfection.', author: 'Unknown' },
  { text: 'You don’t have to see the whole staircase, just take the first step.', author: 'Martin Luther King Jr.' },
  { text: 'Success is the sum of small efforts, repeated day in and day out.', author: 'Robert Collier' },
  { text: 'Protect your focus like it’s your most valuable asset.', author: 'Unknown' },
  { text: 'Well done is better than well said.', author: 'Benjamin Franklin' },
  { text: 'Where there is calm, there is clarity.', author: 'Unknown' },
  { text: 'Little by little, a little becomes a lot.', author: 'Tanzanian proverb' },
  { text: 'Action is the foundational key to all success.', author: 'Pablo Picasso' },
  { text: 'Rest is part of the work.', author: 'Unknown' },
  { text: 'Quality is never an accident; it is always the result of intelligent effort.', author: 'John Ruskin' },
  { text: 'One focused hour beats a distracted afternoon.', author: 'Unknown' },
  { text: 'Show up, stay steady, trust the process.', author: 'Unknown' },
];

/** Returns the quote for the current 25-minute window. */
export function getQuote(now: number): Quote {
  const slot = Math.floor(now / QUOTE_INTERVAL_MS);
  const index = ((slot % QUOTES.length) + QUOTES.length) % QUOTES.length;
  return QUOTES[index];
}

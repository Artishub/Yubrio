// The ring of friends as a drawing, for the answer page and its preview in chats. The same shape as src/components/ring.tsx.

/** Someone in the ring. Without a name, only their head or a check mark shows. */
export type Seat = { figure?: string | null; name?: string | null; filled: boolean; empty?: boolean };
export type RingColors = { page: string; main: string; text: string };

export const ink = '#17120F';
/** As in src/design/tokens.ts and src/components/figure.tsx. */
export const activityColors: Record<string, string> = { drinks: '#FF6A3D', coffee: '#6FB6FF', food: '#B9A2FF', gaming: '#FFC933', gym: '#5FD6C0', walk: '#B7DD4F', custom: '#FF9CCB' };
export const backgrounds = ['#FFD23F', '#7BD8FF', '#B9F18C', '#FFB3DA', '#C9B6FF', '#FFAE8C', '#8FE3CF'];

const turn = 2 * Math.PI;
const most = 8;
const round = (value: number) => Math.round(value * 10) / 10;

export function escape(value: string) { return value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`); }
export function letter(value: string) { return [...value.trim()][0]?.toUpperCase() ?? ''; }

/** The first seat is at the bottom, that is whoever looks at the page. `picture` turns "heads/030" into an address. */
export function drawRing({ seats, size, colors, middle, picture }: { seats: Seat[]; size: number; colors: RingColors; middle: string; picture: (file: string) => string }) {
  const shown = seats.length > most ? seats.slice(0, most - 1) : seats;
  const hidden = seats.length - shown.length;
  const count = shown.length + (hidden ? 1 : 0);
  const step = turn / count;
  const face = Math.min(size * 0.24, count > 2 ? size * 0.56 * Math.sin(Math.PI / count) : size);
  const own = face * 1.2;
  const width = Math.max(6, size * 0.042);
  const cut = Math.max(3, size * 0.017);
  const center = size / 2;
  const line = center - own / 2 - cut;
  const at = (value: number) => `${round(center + line * Math.cos(turn / 4 + value * step))} ${round(center + line * Math.sin(turn / 4 + value * step))}`;
  const arc = (from: number, to: number, name: string) => `<path class="${name}" pathLength="1" d="M${at(from)}A${round(line)} ${round(line)} 0 ${(to - from) * step > Math.PI ? 1 : 0} 1 ${at(to)}" fill="none" stroke="${colors.main}" stroke-width="${round(width)}"/>`;
  // Everyone who is in sits side by side. Only your own part closes the ring.
  const others = shown.slice(1).filter((seat) => seat.filled).length + (hidden ? 1 : 0);

  const seat = (index: number, content: (x: number, y: number, diameter: number) => string) => {
    const diameter = index ? face : own;
    const x = center + line * Math.cos(turn / 4 + index * step);
    const y = center + line * Math.sin(turn / 4 + index * step);
    // The styles are for the movement in page.ts: whose turn it is, and the way away from the middle.
    return `<g class="seat" style="--turn:${index};--x:${round((x - center) * 0.12)}px;--y:${round((y - center) * 0.12)}px"><circle cx="${round(x)}" cy="${round(y)}" r="${round(diameter / 2 + cut)}" fill="${colors.page}"/>${content(x, y, diameter)}</g>`;
  };
  const disc = (x: number, y: number, diameter: number, color: string, more = '') => `<circle cx="${round(x)}" cy="${round(y)}" r="${round(diameter / 2)}" fill="${color}"${more}/>`;
  const word = (x: number, y: number, diameter: number, text: string, color = ink) => `<text x="${round(x)}" y="${round(y + diameter * 0.155)}" font-size="${round(diameter * (text.length > 1 ? 0.36 : 0.44))}" fill="${color}">${escape(text)}</text>`;
  const person = ({ figure, name, empty }: Seat, index: number) => seat(index, (x, y, diameter) => {
    if (empty) return disc(x, y, diameter, colors.main, ' fill-opacity="0.14"') + (name ? word(x, y, diameter, name, colors.text) : '');
    const look = figure && /^\d{4}$/.test(figure) ? figure : null;
    const color = backgrounds[look ? Number(look[3]) : index % backgrounds.length];
    if (!look) return disc(x, y, diameter, color) + (name ? word(x, y, diameter, letter(name)) : `<path d="M${round(x - diameter * 0.17)} ${round(y + diameter * 0.01)}l${round(diameter * 0.12)} ${round(diameter * 0.12)} ${round(diameter * 0.23)} ${round(diameter * -0.25)}" fill="none" stroke="${ink}" stroke-width="${round(diameter * 0.09)}" stroke-linecap="round" stroke-linejoin="round"/>`);
    const head = diameter * 0.88;
    const clip = `seat${index}`;
    return `<clipPath id="${clip}">${disc(x, y, diameter, ink)}</clipPath>${disc(x, y, diameter, color)}<image href="${picture(`heads/${look.slice(0, 3)}`)}" x="${round(x - head / 2)}" y="${round(y + diameter / 2 - head + diameter * 0.03)}" width="${round(head)}" height="${round(head)}" clip-path="url(#${clip})"/>`;
  });
  return `<circle cx="${center}" cy="${center}" r="${round(line)}" fill="none" stroke="${colors.main}" stroke-opacity="0.18" stroke-width="${round(width)}"/>`
    + (others ? arc(0.5, 0.5 + others, 'line') : '') + (seats[0].filled ? arc(-0.5, 0, 'line own') + arc(0, 0.5, 'line own') : '')
    + `<g text-anchor="middle">${middle}${shown.map(person).join('')}${hidden ? seat(most - 1, (x, y, diameter) => disc(x, y, diameter, colors.main, ' fill-opacity="0.14"') + word(x, y, diameter, `+${hidden}`, colors.text)) : ''}</g>`;
}

/** What stands inside the ring: the time as large as it fits, with a picture or a word above and a word below. */
export function drawTime({ size, time, above, below, activity, color, picture }: { size: number; time: string; above?: string; below?: string; activity?: string; color: string; picture: (file: string) => string }) {
  const font = Math.min(size * (activity ? 0.13 : 0.18), size * 0.42 / (time.length * 0.56));
  const icon = activity ? size * 0.2 : 0;
  const note = size * 0.07;
  const thing = activity && activity in activityColors ? activity : 'custom';
  const word = (value: string, y: number) => `<text class="note" x="${size / 2}" y="${round(y)}" font-size="${round(Math.max(size * 0.052, 13))}" fill="${color}">${escape(value)}</text>`;
  const top = size * 0.46 - (icon + (above ? note : 0) + font * 1.1 + (below ? note : 0)) / 2;
  const line = top + icon + (above ? note : 0);
  return (icon ? `<image href="${picture(`things/${thing}`)}" x="${round((size - icon) / 2)}" y="${round(top)}" width="${round(icon)}" height="${round(icon)}"/>` : '')
    + (above ? word(above, line - note * 0.15) : '')
    + `<text x="${size / 2}" y="${round(line + font * 0.9)}" font-size="${round(font)}" letter-spacing="${round(font * -0.02)}" fill="${color}">${escape(time)}</text>`
    + (below ? word(below, line + font * 1.1 + note * 0.85) : '');
}

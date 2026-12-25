// アイテムの絵（すべてこのゲームのために描いたもの）。64×64
const I = 'stroke="#1b2450" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"', S = b => `<svg viewBox="0 0 64 64" aria-hidden="true">${b}</svg>`;
const candy = (x, y, k, c) => `<g transform="translate(${x} ${y}) scale(${k}) rotate(-25)"><path d="M-14 0-26-10-24 0-26 10ZM14 0 26-10 24 0 26 10Z" fill="#ffd23f" ${I}/><circle r="15" fill="${c}" ${I}/><path d="M-5-9 5 0-5 9" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>`;
const star = (r, q, y = 32) => Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? q : r; return `${(32 + Math.cos(a) * d).toFixed(1)} ${(y + Math.sin(a) * d).toFixed(1)}`; }).join(' ');
export const ICONS = {
  turbo: S(candy(32, 32, 1.05, '#ff6b4a')),
  triple: S(candy(32, 15, .74, '#ff6b4a') + candy(17, 44, .74, '#3fc4ff') + candy(47, 44, .74, '#7fe07a')),
  bomb: S(`<circle cx="32" cy="34" r="20" fill="#3fc4ff" ${I}/><path d="M32 22 26 35h8l-3 11 11-15h-8l4-9Z" fill="#fff"/><path d="M12 20 6 14M52 20l6-6M32 10V4" fill="none" ${I}/>`),
  rocket: S(`<g transform="rotate(45 32 32)"><path d="M22 44 12 54V40l10-8ZM42 44l10 10V40l-10-8Z" fill="#ffd23f" ${I}/><path d="M32 4c9 8 11 18 11 28v14H21V32C21 22 23 12 32 4Z" fill="#ff5a4f" ${I}/><circle cx="32" cy="25" r="6" fill="#fff" ${I}/><path d="M27 50c0 6 5 11 5 11s5-5 5-11Z" fill="#ff9a2e" ${I}/></g>`),
  wave: S(`<circle cx="32" cy="32" r="26" fill="#d9c8ff" ${I}/><circle cx="32" cy="32" r="16" fill="#b56bff" ${I}/><circle cx="32" cy="32" r="6" fill="#fff" ${I}/>`),
  slime: S(`<path d="M5 48c0-6 7-6 9-12 3-12 9-20 18-20s15 8 18 20c2 6 9 6 9 12 0 7-12 8-27 8S5 55 5 48Z" fill="#ffe24a" ${I}/><circle cx="25" cy="36" r="4" fill="#1b2450"/><circle cx="39" cy="36" r="4" fill="#1b2450"/><path d="M27 45q5 4 10 0" fill="none" ${I}/>`),
  shield: S(`<path d="M32 5 54 13v17c0 14-9 23-22 29C19 53 10 44 10 30V13Z" fill="#7fe07a" ${I}/><path d="m21 31 8 9 15-17" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`),
  star: S(`<circle cx="32" cy="32" r="28" fill="#ff6b9a" ${I}/><circle cx="32" cy="32" r="22" fill="#ffd23f"/><circle cx="32" cy="32" r="16.5" fill="#3fc4ff"/><circle cx="32" cy="32" r="11" fill="#fff" ${I}/><path d="M32 25v14M25 32h14" stroke="#ffd23f" stroke-width="4" stroke-linecap="round"/>`),
  thunder: S(`<path d="M13 30a11 11 0 0 1 5-20 15 15 0 0 1 28 1 11 11 0 0 1 6 19Z" fill="#8a97c4" ${I}/><path d="M34 26 22 44h10l-4 16 17-22H34l6-12Z" fill="#ffd23f" ${I}/>`),
};

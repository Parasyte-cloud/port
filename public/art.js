// Aerial container-terminal illustration, drawn as inline SVG so the landing and sign-in pages need no
// image files (works under the strict CSP and inside the single-file showcase). Deterministic.
const PALETTE = ['#b5523b', '#2f6f9f', '#1f7a6d', '#c98a1c', '#6b7f8e', '#8a3f52', '#3d5a80', '#9aa7b1', '#d0743c', '#2c8c99'];

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function portArt({ seed = 7, className = 'port-art' } = {}) {
  const r = rng(seed);
  const W = 1600, H = 1000;
  const out = [];
  // Water with faint swell lines.
  out.push(`<rect width="${W}" height="${H}" fill="#0a2233"/>`);
  for (let i = 0; i < 26; i++) { const y = 20 + i * 15 + r() * 6; out.push(`<path d="M0 ${y} Q 200 ${y - 4} 400 ${y} T 800 ${y}" stroke="#123349" stroke-width="1.4" fill="none" opacity="${0.4 + r() * 0.4}"/>`); }
  // Land: apron and yard, slightly angled quay.
  out.push(`<path d="M0 430 L${W} 360 L${W} ${H} L0 ${H} Z" fill="#1b2a35"/>`);
  out.push(`<path d="M0 430 L${W} 360 L${W} 384 L0 454 Z" fill="#2a3c4a"/>`);
  // Ship alongside with stacked containers.
  const ship = (x, y, len) => {
    out.push(`<path d="M${x} ${y} h${len} l40 28 l-40 28 h-${len} z" fill="#22313d" stroke="#3a4f60" stroke-width="2" transform="rotate(-2.5 ${x} ${y})"/>`);
    for (let c = 0; c < len / 26 - 2; c++) for (let row = 0; row < 3; row++) {
      if (r() < 0.12) continue;
      out.push(`<rect x="${x + 30 + c * 26}" y="${y + 6 + row * 15}" width="24" height="13" rx="1" fill="${PALETTE[Math.floor(r() * PALETTE.length)]}" transform="rotate(-2.5 ${x} ${y})"/>`);
    }
    out.push(`<rect x="${x + len - 70}" y="${y + 8}" width="40" height="40" rx="3" fill="#e6edf2" transform="rotate(-2.5 ${x} ${y})"/>`);
  };
  ship(120, 360, 620);
  ship(900, 318, 520);
  // Ship-to-shore gantry cranes along the quay.
  for (let i = 0; i < 9; i++) {
    const x = 180 + i * 150, y = 418 - (x / W) * 70;
    out.push(`<g transform="rotate(-2.5 ${x} ${y})"><rect x="${x}" y="${y - 120}" width="10" height="150" fill="#d9a420" opacity=".92"/><rect x="${x + 46}" y="${y - 120}" width="10" height="150" fill="#d9a420" opacity=".92"/><rect x="${x - 6}" y="${y - 126}" width="72" height="12" fill="#e8b830"/><rect x="${x + 22}" y="${y - 170}" width="12" height="60" fill="#c8961b"/></g>`);
  }
  // Container yard: blocks of stacks seen from above.
  for (let b = 0; b < 6; b++) for (let blk = 0; blk < 4; blk++) {
    const bx = 60 + b * 255, by = 520 + blk * 118 - (bx / W) * 70;
    for (let c = 0; c < 8; c++) for (let rr = 0; rr < 4; rr++) {
      if (r() < 0.16) continue;
      const col = PALETTE[Math.floor(r() * PALETTE.length)];
      out.push(`<rect x="${bx + c * 28}" y="${by + rr * 20}" width="26" height="17" rx="1.5" fill="${col}" opacity="${0.78 + r() * 0.22}" transform="rotate(-2.5 ${bx} ${by})"/>`);
    }
    // Yard road markings.
    out.push(`<path d="M${bx - 10} ${by + 92} h240" stroke="#c9d2d9" stroke-width="1.5" stroke-dasharray="10 9" opacity=".35" transform="rotate(-2.5 ${bx} ${by})"/>`);
  }
  // A few trucks on the main road.
  for (let i = 0; i < 7; i++) { const x = 100 + i * 210 + r() * 40, y = 484 - (x / W) * 70; out.push(`<g transform="rotate(-2.5 ${x} ${y})"><rect x="${x}" y="${y}" width="34" height="11" rx="2" fill="${PALETTE[i % PALETTE.length]}"/><rect x="${x + 35}" y="${y + 1}" width="9" height="9" rx="1.5" fill="#e6edf2"/></g>`); }
  // Light glints.
  for (let i = 0; i < 40; i++) out.push(`<circle cx="${r() * W}" cy="${380 + r() * 600}" r="${1 + r() * 1.6}" fill="#ffd77a" opacity="${0.25 + r() * 0.5}"/>`);
  return `<svg class="${className}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${out.join('')}</svg>`;
}

// Hewan, baju, dan adegan kegiatan digambar dengan SVG (gaya bulat 3D, tanpa file gambar).
const COLORS = { cat: ['#fbbf77', '#d9893f', '#fde6c8'], dog: ['#d5a276', '#96633f', '#f6e2cd'], bunny: ['#f6efff', '#bfaee0', '#ffd0e0'], bear: ['#b58463', '#7c5238', '#ecd0b0'], dragon: ['#8ee9cd', '#3fae92', '#e0fff5'] };
const line = 'stroke="#3a2340" stroke-width="5" fill="none" stroke-linecap="round"';
const bottom = 'A68 66 0 0 1'; // lengkung bawah badan

const OUTFITS = {
  shirt: `<path d="M40 148Q100 172 160 148 ${bottom} 40 148Z" fill="url(#g-blue)"/><path d="M82 160l18 12 18-12" fill="none" stroke="#fff" stroke-width="6"/>`,
  hoodie: `<path d="M36 138Q100 182 164 138 ${bottom} 36 138Z" fill="url(#g-purple)"/><path d="M88 160v18M112 160v18" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
  dress: `<path d="M52 148Q100 166 148 148L178 184Q100 202 22 184Z" fill="url(#g-pink)"/><g fill="#fff"><circle cx="70" cy="174" r="4"/><circle cx="100" cy="182" r="4"/><circle cx="130" cy="174" r="4"/></g>`,
  suit: `<path d="M40 148Q100 168 160 148 ${bottom} 40 148Z" fill="url(#g-dark)"/><path d="M84 157l16 27 16-27Z" fill="#fff"/><path d="M100 164l-11-7v14Zm0 0l11-7v14Z" fill="#e11d48"/>`,
};
const HATS = {
  party: '<path d="M100 2 76 60h48Z" fill="url(#g-pink)"/><path d="M90 26l24 12M83 44l36 14" stroke="#fde68a" stroke-width="5"/><circle cx="100" cy="4" r="8" fill="#fde68a"/>',
  crown: '<path d="M68 62 62 22l22 18 16-28 16 28 22-18-6 40Z" fill="url(#g-gold)"/><g fill="#e11d48"><circle cx="84" cy="52" r="4"/><circle cx="100" cy="50" r="5"/><circle cx="116" cy="52" r="4"/></g>',
  cap: '<path d="M60 62Q64 24 100 24T140 62Z" fill="url(#g-blue)"/><path d="M118 56q40-4 52 10-30 6-54 0Z" fill="#1d4ed8"/>',
  beanie: '<path d="M58 62Q60 18 100 18T142 62Z" fill="url(#g-purple)"/><rect x="55" y="54" width="90" height="15" rx="7" fill="#f5d0fe"/><circle cx="100" cy="17" r="11" fill="#f5d0fe"/>',
  santa: '<path d="M62 62Q72 12 118 22Q150 30 156 70L130 56Z" fill="#dc2626"/><rect x="56" y="54" width="88" height="15" rx="7" fill="#fff"/><circle cx="156" cy="72" r="11" fill="#fff"/>',
};
const ACC = {
  bow: '<g transform="translate(146 70) rotate(20)" fill="url(#g-pink)"><path d="M0 0-22-13v26Zm0 0 22-13v26Z"/><circle r="7"/></g>',
  glasses: '<g fill="#bae6fd44" stroke="#1f2937" stroke-width="5"><circle cx="77" cy="104" r="17"/><circle cx="123" cy="104" r="17"/><path d="M94 102q6-6 12 0" fill="none"/></g>',
};
const grad = (id, light, dark) => `<radialGradient id="${id}" cx=".35" cy=".28" r=".85"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></radialGradient>`;
const bubbles = [[40, 144, 13], [62, 136, 9], [142, 138, 12], [162, 146, 9], [100, 148, 8], [24, 120, 6], [176, 112, 7], [52, 70, 6], [150, 62, 8]];

function scene(activity, food, toy) {
  if (activity === 'feed') return `<g class="crumbs" fill="#fde68a"><circle cx="78" cy="150" r="3"/><circle cx="124" cy="146" r="4"/><circle cx="112" cy="156" r="2"/></g><text class="bite" x="100" y="172" font-size="30" text-anchor="middle">${food || '🍣'}</text><path d="M58 172h84q-6 26-42 26t-42-26Z" fill="url(#g-pink)"/>`;
  if (activity === 'drink') return '<g class="sip"><path d="M146 140h30l-4 48h-22Z" fill="#e0f2fecc"/><path d="M149 156h24l-2 28h-19Z" fill="#fff"/><path d="M160 156 150 126 122 134" stroke="#f472b6" stroke-width="5" fill="none"/></g>';
  if (activity === 'bath') return `<path d="M14 146h172q-6 50-40 50H54q-34 0-40-50Z" fill="url(#g-blue)"/><rect x="8" y="140" width="184" height="11" rx="5" fill="#fff"/><g fill="#ffffffdd">${bubbles.map(([x, y, r], i) => `<circle class="bubble" style="animation-delay:${i / 4}s" cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;
  if (activity === 'sleep') return '<path d="M22 154q40-16 78 0t78 0v36q-78 18-156 0Z" fill="url(#g-purple)"/><g fill="#fff" font-weight="700"><text class="zzz" x="152" y="66" font-size="18">z</text><text class="zzz" style="animation-delay:.6s" x="166" y="44" font-size="24">Z</text><text class="zzz" style="animation-delay:1.2s" x="178" y="18" font-size="30">Z</text></g>';
  if (activity === 'play') return `<text class="ball" x="166" y="176" font-size="34" text-anchor="middle">${toy || '🎾'}</text>`;
  if (activity === 'gift') return '<text class="bite" x="162" y="182" font-size="42" text-anchor="middle">🎁</text>';
  if (activity === 'pet') return '<g class="hearts" font-size="24"><text x="30" y="80">💕</text><text x="150" y="60">💗</text></g><text class="hand" x="100" y="52" font-size="40" text-anchor="middle">🤚</text>';
  return '';
}

export function petSvg(species, mood, wear = {}, activity = '', food = '', toy = '') {
  const [c, d, c2] = COLORS[species] || COLORS.cat;
  const fur = 'url(#g-fur)';
  const ears = {
    cat: `<path d="M46 82 50 26 92 56Z M154 82 150 26 108 56Z" fill="${fur}" stroke="${fur}" stroke-width="6" stroke-linejoin="round"/><path d="M57 62 57 42 74 54Z M143 62 143 42 126 54Z" fill="${c2}"/>`,
    dog: `<g fill="${d}"><ellipse cx="46" cy="94" rx="20" ry="40" transform="rotate(22 46 94)"/><ellipse cx="154" cy="94" rx="20" ry="40" transform="rotate(-22 154 94)"/></g>`,
    bunny: `<g fill="${fur}"><ellipse cx="72" cy="36" rx="16" ry="44"/><ellipse cx="128" cy="36" rx="16" ry="44"/></g><g fill="${c2}"><ellipse cx="72" cy="38" rx="7" ry="30"/><ellipse cx="128" cy="38" rx="7" ry="30"/></g>`,
    bear: `<g fill="${fur}"><circle cx="54" cy="60" r="24"/><circle cx="146" cy="60" r="24"/></g><g fill="${c2}"><circle cx="54" cy="60" r="12"/><circle cx="146" cy="60" r="12"/></g>`,
    dragon: `<path d="M62 62 52 22 88 52Z M138 62 148 22 112 52Z" fill="url(#g-gold)"/><path d="M40 120 4 90 28 152Z M160 120 196 90 172 152Z" fill="${d}"/>`,
  }[species] || '';
  const tail = species === 'bunny' ? '<circle cx="168" cy="156" r="17" fill="#fff"/>' : species === 'bear' ? `<circle cx="164" cy="158" r="13" fill="${d}"/>` : `<path class="tail" d="M158 160q36 0 26-44" stroke="${d}" stroke-width="15" fill="none" stroke-linecap="round"/>`;
  const eyes = {
    sleep: `<path d="M68 104q9 8 18 0 M114 104q9 8 18 0" ${line}/>`,
    happy: `<path d="M68 108q9-12 18 0 M114 108q9-12 18 0" ${line}/>`,
    sick: `<path d="M69 98l14 12 M83 98l-14 12 M117 98l14 12 M131 98l-14 12" ${line}/>`,
  }[mood] || '<g class="eyes"><g fill="#3a2340"><ellipse cx="77" cy="104" rx="9" ry="11"/><ellipse cx="123" cy="104" rx="9" ry="11"/></g><g fill="#fff"><circle cx="80" cy="99" r="4"/><circle cx="126" cy="99" r="4"/><circle cx="74" cy="109" r="2"/><circle cx="120" cy="109" r="2"/></g></g>';
  const mouth = {
    sad: `<path d="M88 138q12-10 24 0" ${line}/><path d="M70 118q-6 10 0 13t0-13Z" fill="#7dd3fc"/>`,
    sick: `<path d="M86 134q7-7 14 0t14 0" ${line}/>`,
    eat: '<ellipse class="chew" cx="100" cy="132" rx="11" ry="10" fill="#3a2340"/>',
    happy: '<path d="M86 126q14 22 28 0Z" fill="#e8607a"/>',
    sleep: '<circle cx="100" cy="132" r="5" fill="#3a2340"/>',
  }[mood] || `<path d="M88 128q6 8 12 0q6 8 12 0" ${line}/>`;
  const outfit = activity === 'bath' || activity === 'sleep' ? '' : OUTFITS[wear.outfit] || '';
  return `<svg viewBox="0 -14 200 214" role="img" aria-label="Hewan peliharaan">
    <defs>${grad('g-fur', c2, mood === 'sick' ? '#8fae7a' : d).replace(`stop-color="${c2}"`, `stop-color="${c2}"/><stop offset=".35" stop-color="${mood === 'sick' ? '#c5dcb4' : c}"`)}${grad('g-blue', '#93c5fd', '#2563eb')}${grad('g-purple', '#d8b4fe', '#7e22ce')}${grad('g-pink', '#fbcfe8', '#db2777')}${grad('g-gold', '#fef9c3', '#d97706')}${grad('g-dark', '#64748b', '#0f172a')}</defs>
    <ellipse cx="100" cy="190" rx="62" ry="8" fill="#0005"/>
    <g class="body">${tail}${ears}<ellipse cx="100" cy="118" rx="68" ry="66" fill="${fur}"/>
    <ellipse cx="100" cy="150" rx="38" ry="30" fill="${c2}" opacity=".85"/>
    <ellipse cx="72" cy="76" rx="20" ry="11" fill="#fff" opacity=".35" transform="rotate(-32 72 76)"/>
    ${eyes}<circle cx="58" cy="124" r="10" fill="#ff8fab" opacity=".55"/><circle cx="142" cy="124" r="10" fill="#ff8fab" opacity=".55"/>${mouth}
    ${outfit}<g fill="${fur}"><ellipse cx="72" cy="181" rx="19" ry="11"/><ellipse cx="128" cy="181" rx="19" ry="11"/></g>
    ${ACC[wear.acc] || ''}${HATS[wear.hat] || ''}</g>${scene(activity, food, toy)}</svg>`;
}

// Karakter hewan digambar dengan SVG (ringan, tanpa file gambar).
const COLORS = { cat: ['#fbbf77', '#fde6c8'], dog: ['#c9956a', '#f3dcc4'], bunny: ['#f1e8ff', '#ffc9de'], bear: ['#a9785a', '#e8c9a8'], dragon: ['#7ee0c3', '#d6fff1'] };

export function petSvg(species, mood) {
  const [c, c2] = COLORS[species] || COLORS.cat;
  const ears = {
    cat: `<path d="M48 78 52 28 88 56Z M152 78 148 28 112 56Z" fill="${c}"/>`,
    dog: `<ellipse cx="50" cy="92" rx="20" ry="38" fill="#9a6b47" transform="rotate(20 50 92)"/><ellipse cx="150" cy="92" rx="20" ry="38" fill="#9a6b47" transform="rotate(-20 150 92)"/>`,
    bunny: `<g fill="${c}"><ellipse cx="74" cy="38" rx="15" ry="42"/><ellipse cx="126" cy="38" rx="15" ry="42"/></g><g fill="${c2}"><ellipse cx="74" cy="40" rx="7" ry="28"/><ellipse cx="126" cy="40" rx="7" ry="28"/></g>`,
    bear: `<g fill="${c}"><circle cx="58" cy="58" r="23"/><circle cx="142" cy="58" r="23"/></g><g fill="${c2}"><circle cx="58" cy="58" r="11"/><circle cx="142" cy="58" r="11"/></g>`,
    dragon: `<path d="M62 62 52 24 86 52Z M138 62 148 24 114 52Z" fill="#fde68a"/><path d="M40 120 6 92 30 150Z M160 120 194 92 170 150Z" fill="#5cc7ab"/>`,
  }[species] || '';
  const line = 'stroke="#3a2340" stroke-width="5" fill="none" stroke-linecap="round"';
  const eyes = {
    sleep: `<path d="M68 104q9 8 18 0 M114 104q9 8 18 0" ${line}/>`,
    happy: `<path d="M68 108q9-12 18 0 M114 108q9-12 18 0" ${line}/>`,
    sick: `<path d="M69 98l14 12 M83 98l-14 12 M117 98l14 12 M131 98l-14 12" ${line}/>`,
  }[mood] || `<g class="eyes" fill="#3a2340"><circle cx="77" cy="104" r="9"/><circle cx="123" cy="104" r="9"/></g><g fill="#fff"><circle cx="80" cy="100" r="3"/><circle cx="126" cy="100" r="3"/></g>`;
  const mouth = {
    sad: `<path d="M88 138q12-10 24 0" ${line}/><path class="tear" d="M70 116q-6 10 0 13t0-13Z" fill="#7dd3fc"/>`,
    sick: `<path d="M86 134q7-7 14 0t14 0" ${line}/>`,
    eat: `<ellipse class="chew" cx="100" cy="132" rx="11" ry="10" fill="#3a2340"/>`,
    happy: `<path d="M86 126q14 22 28 0Z" fill="#e8607a"/>`,
    sleep: `<circle cx="100" cy="132" r="5" fill="#3a2340"/>`,
  }[mood] || `<path d="M88 128q6 8 12 0q6 8 12 0" ${line}/>`;
  return `<svg viewBox="0 0 200 200" role="img" aria-label="Hewan peliharaan">
    <ellipse cx="100" cy="188" rx="58" ry="8" fill="#0004"/>
    <g class="body">${ears}<ellipse cx="100" cy="118" rx="68" ry="66" fill="${mood === 'sick' ? '#b9d3a6' : c}"/>
    <ellipse cx="100" cy="150" rx="36" ry="28" fill="${c2}"/>${eyes}
    <circle cx="60" cy="124" r="9" fill="#ff8fab" opacity=".55"/><circle cx="140" cy="124" r="9" fill="#ff8fab" opacity=".55"/>${mouth}</g></svg>`;
}

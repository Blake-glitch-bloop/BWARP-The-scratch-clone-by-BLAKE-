const paths={
 down:'M6 9l6 6 6-6', up:'M6 15l6-6 6 6',
 bulb:'M9 17Q9 15 7 13a7 7 0 1 1 10 0Q15 15 15 17ZM10 21h4',
 compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M17 7l-3 7-7 3 3-7Z',
 share:'M5 12V20H19V12M12 15V3M7 8l5-5 5 5',
 person:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0Z',
 pencil:'M4 15L16 3Q17 2 18 3L21 6Q22 7 21 8L9 20L3 21ZM14 5l5 5',
 code:'M7 6l-6 6 6 6M17 6l6 6-6 6M14 4l-4 16',
 brush:'M10 13L19 2Q23 0 22 5L12 16ZM11 15Q6 11 5 17Q5 20 2 21Q16 23 11 15Z',
 speaker:'M3 9H7L13 4V20L7 15H3ZM17 8Q20 12 17 16M20 5Q26 12 20 19',
 undo:'M9 5L3 11L9 17M3 11H14Q21 11 21 19',
 redo:'M15 5l6 6-6 6M21 11H10Q3 11 3 19',
 small:'M2 4H22V20H2ZM15 4v16M19 5v14', large:'M2 4H22V20H2ZM9 4v16M12 6h8v12h-8ZM16 8v8',
 full:'M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15',
 exit:'M4 9H9V4M15 4V9H20M20 15H15V20M9 20V15H4',
 zoomin:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 16l5 5M7 10h6M10 7v6',
 zoomout:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 16l5 5M7 10h6',
 center:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 2v5M12 17v5M2 12h5M17 12h5M12 12h.1',
 eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 hidden:'M3 3l18 18M6 7Q3 9 2 12Q8 21 16 18M10 5Q17 4 22 12L19 16M10 10q-3 5 4 4',
 cat:'M3 3l6 4Q12 6 15 7L21 3V12C24 24 0 24 3 12ZM8 12v1M16 12v1M11 16h2M4 16l-3 1M20 16l3 1',
 landscape:'M3 4H21V20H3ZM4 17l6-7 5 6 3-3 3 4M16 8h.1',
 trash:'M3 6h18M9 3h6M6 6l1 15h10l1-15M10 10v7M14 10v7',
 close:'M6 6l12 12M6 18L18 6', bag:'M5 21V10a7 7 0 0 1 14 0V21ZM9 20v-6h6v6M10 9h4M5 13H2v6h3M19 13h3v6h-3',
 right:'M4 16Q1 5 12 5Q20 5 20 14M14 11L20 17L23 10', left:'M20 16Q23 5 12 5Q4 5 4 14M10 11L4 17L1 10',
 loop:'M5 13h11q5 0 5-6M9 8l-5 5 5 5', x:'M2 12H22M6 8l-4 4 4 4M18 8l4 4-4 4', y:'M12 2V22M8 6l4-4 4 4M8 18l4 4 4-4',
 play:'M6 3L20 12L6 21Z', check:'M4 12l5 5L20 6'
}
export function icon(name) {
  const path = name==='flag'?'<path d="M4 22V3" stroke="#33825c"/><path fill="#41ce77" stroke="#29aa61" stroke-width="1.5" d="M4 4C10 -1 14 9 21 3V15C14 21 10 11 4 16Z"/>' :
    name==='stop'?'<path d="M8 2H16L22 8V16L16 22H8L2 16V8Z" stroke="#ed5359" fill="#ff656b" stroke-width="1.5"/>' :
    `<path d="${paths[name]}"/>`
  return `<svg class="icon ${name}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">${path}</svg>`
}
export const tool = (id, name, label) => `<button id="${id}" title="${label}" aria-label="${label}">${icon(name)}</button>`
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))

export const scenes = {
  Meadow: 'url("meadow.svg") center / cover',
  Sky: 'linear-gradient(#62bfff, #e4fbff)',
  Sunset: 'radial-gradient(circle at 67% 62%, #fff8b2 0 11%, transparent 11.5%),linear-gradient(#946de9,#ff9b99 53%,#ffdc80 74%,#d47db1 74%)',
  Space: 'radial-gradient(circle at 80% 22%,#e1e8ff 0 7%, transparent 7.25%),radial-gradient(#ffffffaa 1px,transparent 1.6px) 0 0/37px 37px, linear-gradient(#15193c,#563a99)',
  White:'#fff'
}

const fox = (c, step) => `
<g stroke="#422534" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round">
 <g transform="${step?'rotate(-16 66 103)':''}">
  <path fill="${c}" d="M75 93C49 95 53 67 6 66C11 76 7 94 23 109Q46 131 76 112Z"/>
  <path fill="#fffaf0" stroke="none" d="M9 68Q23 68 34 74L30 85L40 85L34 95L44 96L36 115C10 108 14 81 9 68"/>
 </g>
 <g fill="${c}">
  ${step?`<path d="M72 105L73 131C72 141 94 141 94 132Q93 126 86 126L88 107"/>
  <path d="M79 108L61 120Q50 117 48 126Q51 142 64 136L90 119"/>`:
  `<path d="M67 105Q60 115 51 115C48 107 36 108 37 118C39 130 47 135 56 131L80 118"/>
  <path d="M82 113L100 134C108 142 125 126 119 119Q116 114 109 118L97 104"/>`}
  <path d="M93 80Q104 92 114 84C123 71 137 84 125 97Q110 110 92 101"/>
  <path d="M74 78Q43 93 61 115Q77 128 98 113Q106 102 97 79Z"/>
  <path fill="#fffaf0" stroke="none" d="M76 114Q75 91 93 90Q112 116 81 118Z"/>
  <path d="M67 85Q56 96 45 93C29 89 29 106 40 109Q62 115 73 101" />
 </g>
 <g transform="${step?'translate(0 3)':''}">
  <path fill="${c}" d="M44 49Q37 26 45 8Q48 2 54 5Q67 10 78 22Q91 18 106 23Q124 6 132 8Q139 12 134 49Q143 60 136 73C128 93 85 94 61 86Q44 81 38 69L43 68Q34 63 34 57L42 58Z"/>
  <path fill="#ffad98" stroke="none" d="M51 36Q47 26 51 15Q59 18 66 27ZM115 27Q122 20 128 18L127 38Z"/>
  <path fill="#fffaf0" stroke="none" d="M44 63Q55 55 73 64Q85 70 97 63Q112 56 121 63Q129 68 136 59C142 91 81 95 54 80Q48 76 43 71L51 68Z"/>
  <g fill="#322133" stroke="none">
   <ellipse cx="77" cy="51" rx="5.6" ry="8.2"/>
   <ellipse cx="119" cy="50" rx="5.2" ry="7.7"/>
   <circle fill="white" cx="78" cy="48" r="2.1"/>
   <circle fill="white" cx="120" cy="47" r="2"/>
   <path d="M93 55Q93 51 103 53Q108 55 99 61Q93 59 93 55"/>
   <ellipse fill="#ff9685" cx="64" cy="61" rx="7.8" ry="3.7"/>
   <ellipse fill="#ff9685" cx="129" cy="59" rx="5" ry="3.2"/>
  </g>
  <path stroke-width="3" d="M87 64Q99 68 111 62Q108 78 99 78Q91 78 87 64Z" fill="#472438"/>
  <path stroke="none" d="M92 71Q101 68 106 72Q99 81 92 71" fill="#ff7786"/>
 </g>
</g>`

export const sprites = {
  Fox: ['#ff892e', fox],
  Star: ['#ffcb36', c => `<path d="M75 6L96 46L142 54L110 86L116 133L75 112L33 133L40 86L8 54L54 46Z" fill="${c}" stroke="#63383d" stroke-width="5" stroke-linejoin="round"/>`],
  Ball: ['#ff5f78', c => `<circle cx="75" cy="72" r="53" fill="${c}" stroke="#303255" stroke-width="4"/><path d="M35 68Q39 41 63 35" stroke="white" stroke-width="9" stroke-linecap="round" fill="none"/>`],
  Ghost: ['#b9a0fe', c => `<path d="M19 124V65a56 56 0 0 1 112 0V124Q128 137 111 121Q102 113 91 124Q76 139 60 124Q51 113 38 124Q23 137 19 124Z" fill="${c}" stroke="#383260" stroke-width="5"/>`],
  Leaf: ['#63da88', c => `<path d="M26 116Q-16 12 132 12Q146 156 26 116L9 134Z" fill="${c}" stroke="#24584c" stroke-width="5" stroke-linejoin="round"/>`]
}

export function art({kind, color, pose, costumes}) {
  const asset=costumes?.[pose]
  if(asset){
    const id='tone'+color.slice(1)
    const filter=color?`<filter id="${id}"><feFlood flood-color="${color}"/><feComposite in2="SourceGraphic" operator="in"/></filter>`:''
    return `<svg viewBox="0 0 ${asset.width} ${asset.height}" xmlns="http://www.w3.org/2000/svg">${filter}
      <image href="${asset.image}" width="100%" height="100%" ${color?'filter="url(#'+id+')"':''}/></svg>`
  }
  const [base, draw] = sprites[kind]
  return `<svg viewBox="0 0 150 144" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <g transform="${pose && kind!=='Fox'?'rotate(14 75 72)':''}">
    ${draw(color || base,pose)}
    ${kind==='Fox' ? '' : '<g fill="#362742"><ellipse cx="54" cy="71" rx="5" ry="8"/><ellipse cx="96" cy="71" rx="5" ry="8"/><path d="M65 79Q75 95 85 79Z"/></g>'}
    </g></svg>`
}

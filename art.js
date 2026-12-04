const ART_COL = {
  sweet_lassi: '#F6EED8', masala_chaas: '#E6E2C2', mango_juice: '#F2A93B', masala_chai: '#A26B3E', fresh_lime_soda: '#D5E89C', virgin_mojito: '#B9E0BC', kids_rose_milk: '#F4B3C2',
  coke_300: '#3B1F1A', thums_up_300: '#2B2B3A', water_1l: '#BFDDF0', paneer_tikka: '#E9894A', hara_bhara_kebab: '#6E9B3F', chicken_65: '#C8452D', chicken_lollipop: '#B8582E', fish_fry: '#C98A3A', french_fries: '#F1C24B',
  kids_plain_dosa: '#E9B970', kids_curd_rice: '#F4F1E6', jain_dal_tadka: '#E7B53C', dal_tadka: '#E2A932', paneer_butter_masala: '#E1782F', veg_kolhapuri: '#B5532A', butter_chicken: '#D9622B', chicken_chettinad: '#7A3E1D', mutton_chukka: '#5A2E1A',
  chicken_dum_biryani: '#E3B45A', veg_biryani: '#E8C46E', jeera_rice: '#F1E6C6', phulka: '#E9C78F', tandoori_roti: '#D6A867', butter_naan: '#EED29A', cheese_naan: '#F0D79E', chocolate_sundae: '#5B3420', kids_ice_cream_cup: '#FFF6E0', kulfi_no_sugar: '#F0E0B0', gulab_jamun: '#7B3A1C',
};
const PHOTOS = {};
function dishArt(m, cls) {
  if (PHOTOS[m.id]) return '<img class="' + (cls || 'art') + ' photo" src="' + PHOTOS[m.id] + '" alt="" loading="lazy">';
  const c = ART_COL[m.id] || '#E2A932'; let g = '';
  const bg = '<rect width="64" height="64" rx="12" fill="#F7F2EC"/>';
  switch (m.art) {
    case 'glass': g = '<path d="M22 12h20l-3 40H25z" fill="#fff" stroke="#8A7F74" stroke-width="1.5"/><path d="M23.6 24h16.8l-2.3 27H25.9z" fill="' + c + '"/>' + (m.id === 'virgin_mojito' || m.id === 'fresh_lime_soda' ? '<circle cx="36" cy="16" r="5" fill="#9CCB4E"/>' : ''); break;
    case 'bottle': g = '<path d="M28 8h8v8l4 6v32a3 3 0 0 1-3 3H27a3 3 0 0 1-3-3V22l4-6z" fill="' + c + '" stroke="#5E554D" stroke-width="1.2"/><rect x="24" y="32" width="16" height="10" fill="' + (m.id === 'water_1l' ? '#2F6FA0' : '#C8352A') + '"/>'; break;
    case 'plate': {
      g = '<ellipse cx="32" cy="36" rx="25" ry="17" fill="#fff" stroke="#B9AEA2" stroke-width="1.5"/>';
      if (m.id === 'french_fries') g += [0, 1, 2, 3, 4, 5].map(i => '<rect x="' + (20 + i * 4) + '" y="' + (24 + (i % 2) * 4) + '" width="3.2" height="18" rx="1" fill="' + c + '" transform="rotate(' + (i * 6 - 15) + ' 32 36)"/>').join('');
      else if (m.id === 'hara_bhara_kebab') g += [[24, 34], [34, 31], [40, 39], [28, 41]].map(p => '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="6" ry="4.5" fill="' + c + '"/>').join('');
      else if (m.id === 'fish_fry') g += '<path d="M16 36c8-9 22-9 28 0-6 9-20 9-28 0z" fill="' + c + '"/><path d="M44 36l7-5v10z" fill="' + c + '"/>';
      else g += [[24, 33], [33, 30], [41, 35], [29, 41], [38, 42]].map(p => '<rect x="' + (p[0] - 4) + '" y="' + (p[1] - 4) + '" width="8" height="8" rx="2" fill="' + c + '"/>').join('') + '<circle cx="47" cy="30" r="3" fill="#6E9B3F"/>';
      break;
    }
    case 'kid': g = '<ellipse cx="32" cy="38" rx="22" ry="14" fill="#fff" stroke="#B9AEA2" stroke-width="1.5"/>' + (m.id === 'kids_curd_rice' ? '<ellipse cx="32" cy="35" rx="12" ry="8" fill="' + c + '" stroke="#D8CFBE"/>' : m.id === 'kids_rose_milk' ? '<path d="M26 16h12l-2 26h-8z" fill="' + c + '"/>' : '<path d="M14 40l34-12 2 6z" fill="' + c + '"/><circle cx="46" cy="42" r="4" fill="#F4F1E6" stroke="#D8CFBE"/>') + '<path d="M50 14l2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1z" fill="#F4A300"/>'; break;
    case 'bowl': g = '<path d="M10 30h44a22 18 0 0 1-44 0z" fill="#fff" stroke="#8A7F74" stroke-width="1.5"/><ellipse cx="32" cy="30" rx="22" ry="6" fill="' + c + '"/>' + (/paneer/.test(m.id) ? '<rect x="24" y="27" width="5" height="4" fill="#FFF6E0"/><rect x="34" y="28" width="5" height="4" fill="#FFF6E0"/>' : '') + '<path d="M38 27c2-1 4 0 5 1" stroke="#6E9B3F" stroke-width="1.5"/>'; break;
    case 'handi': g = '<path d="M14 28h36v14a18 12 0 0 1-36 0z" fill="#8A4B2A"/><ellipse cx="32" cy="28" rx="18" ry="6" fill="' + c + '"/><path d="M24 26h.01M30 28h.01M37 26h.01M40 29h.01" stroke="#fff" stroke-width="2"/>'; break;
    case 'bread': g = '<ellipse cx="28" cy="38" rx="18" ry="12" fill="' + c + '" stroke="#B98A4E"/><ellipse cx="36" cy="30" rx="18" ry="12" fill="' + c + '" stroke="#B98A4E"/><circle cx="32" cy="28" r="1.6" fill="#8A5A2B"/><circle cx="40" cy="32" r="1.4" fill="#8A5A2B"/><circle cx="36" cy="25" r="1.2" fill="#8A5A2B"/>'; break;
    case 'dessert': g = m.id === 'gulab_jamun' ? '<path d="M12 34h40a20 14 0 0 1-40 0z" fill="#fff" stroke="#8A7F74" stroke-width="1.5"/><circle cx="26" cy="33" r="7" fill="' + c + '"/><circle cx="39" cy="33" r="7" fill="' + c + '"/>'
      : '<path d="M20 34h24l-4 20H24z" fill="#fff" stroke="#8A7F74" stroke-width="1.5"/><circle cx="32" cy="28" r="10" fill="' + c + '"/>' + (m.id === 'chocolate_sundae' ? '<circle cx="32" cy="17" r="3" fill="#C8352A"/>' : '') + (m.id === 'kulfi_no_sugar' ? '<path d="M27 25h.01M35 27h.01M31 31h.01" stroke="#6E9B3F" stroke-width="2"/>' : ''); break;
    default: g = '<circle cx="32" cy="32" r="18" fill="' + c + '"/>';
  }
  return '<svg class="' + (cls || 'art') + '" viewBox="0 0 64 64" aria-hidden="true" focusable="false">' + bg + g + '</svg>';
}

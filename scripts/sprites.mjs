// Hand-drawn sprites. Letters map to the palette in pixel.mjs (KEY); '.' is transparent.

// The Wanderer: a hooded nomad with a lantern staff, facing right. 18 x 24.
const BODY = [
  '......kkkkk.......',
  '.....krrrrrk......',
  '....krrrrrrrk.....',
  '...krrrrrrrrrk....',
  '...kprrkkkkkrk....',
  '..kprrkkkkkkkk....',
  '..kprrkkakkakk....',
  '..kprrkkkkkkkk....',
  '..kpprrkkkkkk.....',
  '.kkpprrrrrrrk.....',
  'ktttpprrrrrrrk....',
  'kttttpprryyrrk....',
  'ktttkpprrryyrrk...',
  '.kkkpprrrrrrrrk...',
  '..kpprrrrrrrrk....',
  '..kpprrrrrrrrk....',
  '..kppprrrrrrrk....',
  '..kppprrrrrrrrk...',
  '..kpppprrrrrrrk...',
  '...kkkkkkkkkkk....',
];
const LEGS_A = [
  '...knnk...knnk....',
  '..knnk.....knnk...',
  '.knnnk.....knnnk..',
  '.kkkk......kkkk...',
];
const LEGS_B = [
  '......knnnk.......',
  '......knnk........',
  '.....knnnk........',
  '.....kkkk.........',
];

function withStaff(rows, lift = 0) {
  const out = rows.map((r) => [...r]);
  const put = (x, y, c) => {
    y -= lift;
    if (y >= 0 && y < out.length) out[y][x] = c;
  };
  for (let y = 3; y < 24; y++) put(15, y, y % 5 === 0 ? 'm' : 's');
  put(15, 0, 'y');
  put(14, 1, 'y');
  put(15, 1, 'w');
  put(16, 1, 'y');
  put(15, 2, 'o');
  put(14, 12, 'o');
  put(15, 12, 'o');
  put(14, 13, 'o');
  return out.map((r) => r.join(''));
}

export const WANDERER_A = withStaff([...BODY, ...LEGS_A]);
export const WANDERER_B = withStaff([...BODY, ...LEGS_B]);

// 7x7 icons for the stats sheet.
export const ICONS = {
  sword: [
    '.....sw',
    '....sws',
    '...sws.',
    'o.sws..',
    '.oks...',
    '.yo....',
    'y..o...',
  ],
  scroll: [
    '.yyyyy.',
    'oywwwwy',
    '.ywssw.',
    '.ywwww.',
    '.ywssw.',
    '.ywwwwy',
    '.yyyyyo',
  ],
  bug: [
    '.k...k.',
    '..kkk..',
    '.krrrk.',
    'krwrwrk',
    '.krrrk.',
    'krrrrrk',
    '.kkkkk.',
  ],
  star: [
    '...y...',
    '..yyy..',
    'yyyyyyy',
    '.ywyyy.',
    '.yyyyy.',
    '.yy.yy.',
    'yo...oy',
  ],
  chest: [
    '.ppppp.',
    'pooooop',
    'pkkykkp',
    'pooyoop',
    'pooooop',
    'ppppppp',
    '.......',
  ],
  heart: [
    '.rr.rr.',
    'rwrrrrr',
    'rrrrrrr',
    'rrrrrrr',
    '.rrrrr.',
    '..rrr..',
    '...r...',
  ],
  flame: [
    '...o...',
    '..or...',
    '..oyo..',
    '.oyyo.o',
    'royyyor',
    'roywyor',
    '.rooor.',
  ],
  trophy: [
    'yyyyyyy',
    'ywyyyoy',
    '.ywyyo.',
    '..yyo..',
    '...o...',
    '..yyy..',
    '.ooooo.',
  ],
  coin: [
    '..yyy..',
    '.ywyyo.',
    'ywyyyyo',
    'yyyoyyo',
    'yyyyyyo',
    '.yyyoo.',
    '..ooo..',
  ],
};

// Potion bottle: L = liquid, D = liquid shade. 9 x 11.
export const POTION = [
  '...kkk...',
  '...kok...',
  '..kknkk..',
  '..knnnk..',
  '.knnnnnk.',
  'kLwLLLLLk',
  'kLwLLLLLk',
  'kLLLLLLDk',
  'kLLLLLLDk',
  '.kDDDDDk.',
  '..kkkkk..',
];

// 7x7 overworld tiles for the contribution map.
export const TILES = {
  forest: [
    'gggtggg',
    'ggtltgg',
    'gtltttg',
    'gtttttg',
    'ggtttgg',
    'gggpggg',
    'ggggggg',
  ],
  peak: [
    'gggwggg',
    'ggwwsgg',
    'gmwwssg',
    'gmmsssg',
    'mmmssss',
    'mmmmsss',
    'ggggggg',
  ],
};

// Campfire, two flicker frames. 9 x 9.
export const FIRE_A = [
  '....o....',
  '...or....',
  '...oyo.o.',
  '..oyyo.r.',
  '.roywyor.',
  '.royyyor.',
  '..ryyyr..',
  'pppkkkppp',
  '.kpppppk.',
];
export const FIRE_B = [
  '.....o...',
  '....ro...',
  '.o.oyo...',
  '.r.oyyo..',
  '.royywor.',
  '.royyyor.',
  '..ryyyr..',
  'pppkkkppp',
  '.kpppppk.',
];

// Little "you are here" arrow. 5 x 4.
export const ARROW = ['kkkkk', 'kyyyk', '.kyk.', '..k..'];

// Sailboat for the open sea on the contribution map. 9 x 9.
export const BOAT = [
  '....m....',
  '...wm....',
  '..wwmw...',
  '.wwwmww..',
  'wwwwmwww.',
  '....m....',
  'krrrrrrrk',
  '.kpppppk.',
  '..kkkkk..',
];

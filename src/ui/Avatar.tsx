import type { ReactNode } from 'react';
import type { Body, Photo } from '../lib/types';
import { place } from '../lib/cutout';
import type { BottomShape, Look, TopShape } from '../lib/fit';

export interface Worn {
  top?: { color: string; shape: TopShape; ease?: number; name?: string }; outer?: { color: string; ease?: number; long?: boolean; name?: string };
  bottom?: { color: string; shape: BottomShape; ease?: number; name?: string }; shoes?: { color: string; shape: string; name?: string }; extras?: Look['extras'];
}
const INK = '#1d1713', CREAM = '#e6dfd0', C = 60, MID = 68; // MID: middle of a leg on the drawing
const r1 = (n: number) => Math.round(n * 100) / 100, clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/*
 * The figure is one drawing on a fixed grid: x is the distance from the centre line, y runs from 29 (top of the head)
 * to 1230 (the floor). Only absolute M, L, C and Z are used, so every point can be moved to fit the real body.
 */
const HEAD = 'M-1 29L0 29C32 29 56 48 56 88C56 126 47 160 28 183C18 192 8 194 0 194L-1 194';
const EAR = 'M54 104C61 101 65 112 63 125C61 134 56 139 51 140Z';
const HEAD_SHADE = 'M34 38C55 54 58 92 54 125C50 156 36 180 18 191C38 166 46 132 46 96C46 72 43 54 34 38Z';
const NECK = 'M-1 168L36 172L36 204C40 216 48 222 56 228L56 252L-1 262';
const CHIN = 'M36 176C28 200 14 209 -1 210L-1 186C14 188 28 184 36 172Z';
const BODY = 'M-1 205L36 205C38 222 52 232 80 239C116 246 142 256 150 290C157 325 166 380 171 440C176 500 178 560 176 632L141 632C140 570 138 510 131 450C127 410 123 380 119 345C119 400 106 460 105 520C106 570 121 600 122 640C124 690 119 760 109 860C104 900 104 930 104 960C107 1010 100 1080 89 1182L47 1182C46 1100 40 1020 38 960C34 880 18 790 3 712L-1 710';
const FOOT = 'M89 1172C93 1196 112 1208 115 1220C116 1229 110 1231 100 1231L54 1231C44 1231 43 1220 45 1204L47 1172Z';
const HAND = 'M176 622C181 650 182 665 178 680C174 700 158 722 140 732C135 734 133 728 137 722C146 712 151 704 152 695C154 685 152 675 148 664C144 674 143 684 141 696C139 701 133 701 132 695C131 680 134 655 141 622Z';
const HAND_L = 'M172 690C165 706 155 716 147 722M168 678C163 692 158 700 154 705';

const TEE = 'M-1 242L0 242C20 242 39 232 47 214C60 228 85 237 112 245C130 251 141 262 146 276C136 300 128 326 124 348C126 400 122 470 122 520C123 560 126 580 126 600C85 606 40 605 -1 605';
const TANK = 'M-1 276L0 276C24 272 36 252 40 230L68 237C70 285 92 325 121 348C123 400 120 470 121 520C122 560 124 580 124 600C85 606 40 605 -1 605';
const RIB = 'M-1 251C22 251 43 240 53 222';
const SHORT = 'M112 245C140 252 152 268 158 298C165 330 171 360 175 392C160 402 142 404 130 400C128 385 126 365 124 348C128 326 136 300 146 276C140 262 130 251 112 245Z';
const LONG = 'M112 245C140 252 152 266 160 295C172 340 184 390 192 430C198 470 200 520 201 550C200 580 195 600 189 613L139 613C137 600 136 585 133 560C130 520 128 480 126 440C124 410 124 380 124 348C130 322 138 300 148 276C142 262 130 251 112 245Z';
const CUFF = 'M192 608C178 603 154 603 139 608L141 633C155 629 172 631 184 637C188 628 191 619 192 608Z';
const CUFF_L = 'M150 608L151 626M158 607L159 627M166 607L167 628M174 608L174 630M182 609L181 632';
const FOLDS = ['M174 437C166 448 150 454 136 480C152 471 168 462 174 437Z', 'M175 549C160 553 148 550 137 557C146 566 153 573 155 586C158 567 166 556 175 549Z', 'M149 330C147 370 140 402 127 436L125 402C134 388 142 360 149 330Z'];
const SLEEVE_SHADE = 'M193 460C178 480 160 483 145 482C141 500 146 526 135 560L140 605L188 605C198 572 201 510 193 460Z';
const SHINE = 'M112 246C140 253 152 268 160 296C172 340 184 390 191 432L183 432C176 390 164 342 152 300C144 274 132 258 112 246Z';

const JACKET = 'M50 232C70 240 95 240 112 245C132 252 142 262 148 276C139 300 130 326 125 346C124 400 126 460 129 500C134 535 135 552 132 562C128 574 123 580 119 585L118 606C95 613 65 620 36 620C31 520 26 420 26 330C28 300 38 268 50 232Z';
const COAT = 'M50 232C70 240 95 240 112 245C132 252 142 262 148 276C139 300 130 326 125 346C124 400 126 460 128 520C132 640 140 760 142 870C108 880 70 882 40 880C32 640 26 440 26 330C28 300 38 268 50 232Z';
const STRAIGHT = 'M50 232C70 240 95 240 112 245C132 252 142 262 148 276C139 300 130 326 125 346C124 400 126 460 128 520C129 560 131 600 132 634C100 642 66 645 37 644C31 540 26 430 26 330C28 300 38 268 50 232Z';
const LOWER = 'M125 372C95 388 60 408 27 424C28 500 32 560 35 591C65 592 95 590 119 584C128 575 135 562 132 545C127 490 126 440 125 372Z';
const STRIPE = 'M124 336C90 352 55 372 27 387L27 424C60 408 95 388 125 372Z';
const HEM = 'M119 584C95 590 65 592 34 591L36 620C65 620 95 613 118 606Z';
const HEM_L = 'M112 587L112 606M105 588L105 608M98 589L98 610M91 590L91 612M84 590L84 613M77 591L77 614';
const COLLAR = 'M37 180C50 179 57 188 63 200C72 216 84 226 92 236C82 242 70 249 62 257C52 246 46 234 46 216C40 211 37 205 37 198Z';
const ZIP = 'M62 257C46 275 35 298 31 328C31 420 35 520 41 618';
const WELT = 'M103 457L91 461L114 543L124 537Z';

const PANTS = 'M-1 540L111 540C116 580 119 610 120 640C122 690 121 740 118 800C115 840 118 880 115 930C112 980 117 1030 114 1060C110 1090 110 1110 107 1132C85 1122 50 1128 30 1140C26 1120 24 1100 22 1090C18 1060 22 1010 20 960C18 900 16 850 12 800C8 760 4 730 0 706L-1 706';
const SHORTS = 'M-1 540L111 540C116 580 119 610 120 640C124 700 125 780 125 868C95 880 50 883 15 877C12 820 7 760 0 706L-1 706';
const SKIRT = 'M-1 540L108 540C120 590 128 640 134 700C144 780 152 850 158 930C100 946 50 949 -1 949';
const PANTS_IN = 'M0 706C10 770 16 850 20 960C22 1010 18 1060 22 1090L30 1140L47 1131C40 1080 45 1010 38 960C34 890 26 800 0 706Z';
const PANTS_F = ['M2 703C14 711 30 722 43 727C30 712 14 702 2 703Z', 'M12 695C25 686 40 683 58 682C42 691 26 697 12 695Z', 'M108 878C104 900 98 915 91 927L98 928C104 912 110 900 108 878Z', 'M68 932C58 930 48 915 37 900L36 936Z', 'M110 1000C104 1020 98 1040 93 1048L100 1051C107 1036 112 1020 110 1000Z', 'M104 1073C85 1078 60 1093 45 1102C70 1102 88 1098 104 1094Z', 'M62 1062C52 1045 42 1020 34 1008L31 1082C44 1092 52 1093 62 1062Z'];
const KNEE = 'M119 703C100 708 75 710 51 710C49 735 40 757 18 777C22 820 30 880 34 920C36 945 36 965 36 979C60 989 90 988 116 972';
const KNEE_S = 'M118 709C100 714 78 716 57 716C54 740 45 762 25 780C29 822 36 880 40 920C42 945 42 960 42 973C62 982 90 981 114 966';

const BOOT = 'M106 1120C106 1156 128 1168 138 1188C143 1196 143 1206 141 1213L76 1215C66 1212 60 1200 55 1190C48 1184 38 1180 28 1180L28 1120C50 1112 85 1110 106 1120Z';
const LOW = 'M100 1160C106 1170 128 1174 138 1190C143 1197 143 1206 141 1213L76 1215C66 1212 60 1200 55 1190C48 1184 38 1180 30 1180L34 1158C55 1152 82 1152 100 1160Z';
const SOLE = 'M146 1207C142 1212 100 1215 78 1212C64 1210 60 1196 52 1190C44 1184 36 1178 28 1174L28 1192C34 1194 40 1196 48 1197C56 1212 62 1226 76 1228C100 1232 130 1230 144 1225C147 1222 148 1212 146 1207Z';
const MOC = 'M130 1174C127 1187 108 1193 84 1191C74 1189 68 1181 66 1174', TONGUE = 'M103 1132C101 1158 96 1170 84 1179C73 1172 66 1156 62 1132', LACES = 'M101 1138L66 1147M99 1148L69 1156M96 1158L74 1164M92 1167L79 1171', STAY = 'M62 1130C61 1160 53 1172 44 1166L41 1182';

/** Faceless figure shaped by real measurements. One unit is one centimetre. `measure` shows the plain mannequin with size arrows. */
export function Avatar({ body, worn = {}, photos = [], measure }: { body: Body; worn?: Worn; photos?: Photo[]; measure?: boolean }) {
  const H = body.height, girl = body.kind === 'girl', skin = measure ? '#ebcdb0' : '#d3cbbf';
  const soft = clamp((body.weight / (H / 100) ** 2 - 21.5) * 0.18, -1.2, 3.5);
  const sh = body.shoulder / 2, ch = body.chest * 0.178, wa = body.waist * 0.178, hi = body.hips * 0.183, base = H / 1201;
  const crotch = clamp(H - body.inseam - 7, H * 0.49, H * 0.6), yh = Math.min(H * 0.49, crotch - 5), yk = crotch + (H - 7 - crotch) * 0.5;
  // Drawing height -> body height, and centimetres per drawing unit at that height
  const YS: [number, number][] = [[0, -4], [29, 0], [193, H * 0.135], [250, H * 0.182], [365, H * 0.28], [520, H * 0.385], [640, yh], [706, crotch], [945, yk], [1182, H - 7], [1230, H]];
  const leg = (hi / 122) * 0.7 + base * 0.3, KS: [number, number][] = [[0, base], [200, base], [270, sh / 150], [370, ch / 119], [520, wa / 105], [640, hi / 122], [945, leg * (1 + soft * 0.02)], [1150, base * 0.5 + leg * 0.5], [1230, body.foot / 190 * 0.6 + base * 0.4]];
  const at = (t: [number, number][], y: number) => { let i = 1; while (i < t.length - 1 && y > t[i]![0]) i++; const [a, b] = [t[i - 1]!, t[i]!]; return a[1] + ((y - a[0]) / (b[0] - a[0])) * (b[1] - a[1]); };
  /** Moves every point of a drawing onto this body. `e` widens a garment for its ease. */
  const fit = (d: string, side: 1 | -1, e = 0) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a: string, b: string) => {
    const y = Number(b), low = clamp((y - 640) / 100, 0, 1); let x = Number(a);
    if (e && x > 0) x = Math.max(0, x * (1 + e * (1 - low)) + (x - MID) * e * low);
    if (x > 140 && y > 300 && y < 740) x += (x - 140) * soft * 0.05;
    return `${r1(C + side * x * at(KS, y))} ${r1(at(YS, y))}`;
  });
  type Style = { fill?: string; line?: number; soft?: number; dash?: boolean; op?: number };
  const one = (d: string, s: 1 | -1, { fill = 'none', line = 0, soft: so = 1, dash, op }: Style, e = 0, key?: string) => <path key={key ?? s} d={fit(d, s, e)} fill={fill} {...(op ? { opacity: op } : {})} {...(line ? { stroke: INK, strokeWidth: line, strokeOpacity: so, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const } : {})} {...(dash ? { strokeDasharray: '1 .7' } : {})} />;
  const both = (d: string, st: Style, e = 0, key?: string) => <g key={key}>{one(d, -1, st, e)}{one(d, 1, st, e)}</g>;
  const EDGE = 0.62, THIN = 0.36, dark = (op: number): Style => ({ fill: '#140d08', op });
  const seam: Style = { line: THIN, soft: 0.75 }, stitch: Style = { line: 0.28, soft: 0.6, dash: true };

  const { top, outer, bottom, shoes, extras = [] } = worn;
  const extra = (n: string) => extras.find((x) => x.shape === n);
  const ease = (v: number | undefined, normal: number) => clamp(((v ?? normal) - normal) * 0.0095, -0.12, 0.3);
  const sleeve = (color: string, e: number, rib: boolean) => <>{both(LONG, { fill: color, line: EDGE }, e)}{both(SLEEVE_SHADE, dark(0.14), e)}{both(SHINE, { fill: '#fff', op: 0.13 }, e)}{FOLDS.map((f, i) => both(f, dark(0.26), e, `f${i}`))}
    {both(CUFF, { fill: color, line: EDGE }, e)}{both(CUFF, dark(rib ? 0.2 : 0.08), e)}{rib ? both(CUFF_L, { line: THIN, soft: 0.6 }, e) : both('M190 616C176 611 154 611 140 616', stitch, e)}</>;

  const topE = ease(top?.ease, top?.shape === 'tank' ? 2 : top?.shape === 'sweat' ? 18 : 11), collar = top?.shape === 'shirt' || top?.shape === 'polo';
  const drawTop = top && <g>{both(top.shape === 'tank' ? TANK : TEE, { fill: top.color, line: EDGE }, topE)}
    {both('M124 400C122 470 121 520 126 600L104 603C110 540 112 470 124 400Z', dark(0.1), topE)}{one('M20 555C45 562 70 563 92 570M18 572C40 577 60 576 80 580M-6 530C10 515 22 500 30 485', -1, { line: THIN, soft: 0.4 }, topE)}
    {top.shape === 'sweat' ? sleeve(top.color, topE, true) : top.shape !== 'tank' && <>{both(SHORT, { fill: top.color, line: EDGE }, topE)}{both('M172 383C158 392 142 395 129 391', stitch, topE)}{both('M150 320C148 350 142 378 131 398L127 380C136 366 144 344 150 320Z', dark(0.18), topE)}</>}
    {top.shape === 'sweat' && <>{both('M124 578C85 585 40 584 -1 584L-1 605C40 605 85 606 126 600Z', dark(0.16), topE)}{both('M124 578C85 585 40 584 -1 584', seam, topE)}</>}
    {collar ? <>{both('M-1 205L34 205C28 226 14 244 0 256L-1 256', { fill: skin })}{both('M36 198L56 222L36 256L0 256C16 240 30 222 36 198Z', { fill: top.color, line: EDGE })}{one(top.shape === 'polo' ? 'M0 256L0 340M9 256L9 340L0 344' : 'M0 256L0 604M8 256L8 604', 1, seam)}{(top.shape === 'polo' ? [280, 310] : [290, 350, 410, 470, 530, 580]).map((y) => <circle key={y} cx={C + 0.6} cy={r1(at(YS, y))} r=".5" fill={CREAM} stroke={INK} strokeWidth=".2" />)}</> : top.shape !== 'tank' && both(RIB, seam)}</g>;

  const legE = ease(bottom?.ease, 4) + (bottom?.shape === 'wide' ? 0.12 : 0), work = /work|duck|carpenter|knee/i.test(bottom?.name ?? '');
  const drawBottom = bottom && (bottom.shape === 'skirt' ? <g>{both(SKIRT, { fill: bottom.color, line: EDGE })}{both('M108 540C120 590 128 640 134 700C144 780 152 850 158 930L126 938C124 820 118 680 108 540Z', dark(0.14))}{both('M78 590C88 700 98 820 102 942M42 590C48 700 54 820 56 946', { line: THIN, soft: 0.5 })}{both('M111 556C70 562 30 562 -1 562', seam)}</g>
    : <g>{both(bottom.shape === 'shorts' ? SHORTS : PANTS, { fill: bottom.color, line: EDGE }, legE)}{bottom.shape !== 'shorts' && both(PANTS_IN, dark(0.2), legE)}{(bottom.shape === 'shorts' ? PANTS_F.slice(0, 2) : PANTS_F).map((f, i) => both(f, dark(0.22), legE, `p${i}`))}
      {one('M0 540L0 706', 1, { line: 0.5 })}{one('M22 556L22 650C20 668 10 676 2 679', 1, stitch)}{both('M112 556C70 562 30 562 -1 562', seam, legE)}{both('M119 650C110 636 101 622 97 566', seam, legE)}{both('M116 652C107 638 98 624 93 566', stitch, legE)}
      {work && <>{both(KNEE, { line: 0.46, soft: 0.9 }, legE)}{both(KNEE_S, stitch, legE)}{both('M57 713C60 713 60 718 57 718C54 718 54 713 57 713ZM23 775C26 775 26 780 23 780C20 780 20 775 23 775Z', { fill: '#8a7a5e', line: 0.25 }, legE)}</>}
      {both(bottom.shape === 'shorts' ? 'M125 856C95 868 50 871 15 865' : 'M108 1118C85 1109 55 1114 28 1127', stitch, legE)}</g>);

  const kind = shoes?.shape, sandal = kind === 'sandal', boot = kind === 'boot', tan = boot || kind === 'loafer';
  const drawShoes = shoes && <g>{sandal ? both('M112 1182C122 1190 130 1196 134 1206L78 1210C74 1200 78 1190 88 1184ZM94 1160L90 1174L42 1178L44 1164Z', { fill: shoes.color, line: EDGE }) : <>{both(boot ? BOOT : LOW, { fill: shoes.color, line: EDGE })}{both('M28 1182C38 1181 48 1184 55 1190C60 1200 66 1212 76 1215L98 1214C80 1206 70 1186 60 1172C50 1166 36 1168 30 1164Z', dark(0.2))}{both('M132 1184C137 1190 139 1196 138 1202C134 1192 128 1186 120 1180Z', { fill: '#fff', op: 0.3 })}</>}
    {both(SOLE, { fill: kind === 'sneaker' ? '#f3f1ea' : tan ? '#dcc6a2' : '#c9a878', line: EDGE })}
    {boot && <>{both(MOC, { line: 0.4, soft: 0.8 })}{both(TONGUE, { fill: '#2a140a', line: THIN, op: 0.55 })}{both(STAY, seam)}{both(LACES, { line: 0.6, soft: 0.95 })}</>}
    {kind === 'sneaker' && <>{both('M96 1160C98 1172 92 1180 84 1184C76 1178 70 1168 68 1158', seam)}<g stroke="#f3f1ea" strokeWidth=".55" strokeLinecap="round">{([-1, 1] as const).map((s) => <path key={s} d={fit('M98 1163L70 1166M97 1170L74 1173M92 1177L79 1180', s)} />)}</g>{both('M136 1187C126 1190 116 1200 114 1213', seam)}</>}
    {kind === 'loafer' && <>{both('M128 1178C124 1190 106 1194 84 1190C76 1186 70 1176 68 1166', seam)}{both('M120 1172C112 1178 100 1182 80 1182L78 1174C94 1174 106 1172 114 1167Z', { fill: shoes.color, line: THIN })}</>}</g>;

  const oName = outer?.name ?? '', oE = ease(outer?.ease, 20), sport = /track|wind|shell|bomber/i.test(oName), puff = /puffer|down/i.test(oName), long = outer?.long || /wool coat|overcoat|trench/i.test(oName), ribbed = sport || puff;
  const drawOuter = outer && <g>{sleeve(outer.color, oE, ribbed)}{both(long ? COAT : ribbed ? JACKET : STRAIGHT, { fill: outer.color, line: EDGE + 0.06 }, oE)}
    {sport && <>{both(LOWER, dark(0.27), oE)}{both(STRIPE, { fill: CREAM, line: 0.46 }, oE)}</>}
    {both('M112 345C114 372 108 410 104 436C100 402 104 370 112 345ZM125 440C120 480 116 520 118 560L130 560C132 520 126 480 125 440Z', dark(0.16), oE)}{both('M104 583C100 572 95 566 90 568C88 576 86 584 84 589ZM72 590C70 574 66 566 62 572C60 580 60 586 58 591Z', dark(0.22), oE)}{both('M96 262C100 272 106 280 112 288', { line: THIN, soft: 0.45 }, oE)}
    {ribbed ? <>{both(HEM, { fill: outer.color, line: 0.46 }, oE)}{both(HEM, dark(0.24), oE)}{both(HEM_L, { line: THIN, soft: 0.6 }, oE)}</> : both(long ? 'M141 860C108 870 70 872 40 870' : 'M131 624C100 632 66 635 37 634', stitch, oE)}
    {puff && both('M126 300C95 312 60 322 28 326M125 350C95 362 60 372 27 376M126 402C95 414 60 424 28 428M127 454C95 466 62 476 30 480M130 508C98 520 64 528 32 532M131 552C98 562 66 568 34 572', { line: 0.46, soft: 0.7 }, oE)}
    {!ribbed && <>{both(long ? 'M112 560L62 566L63 578L113 572Z' : 'M112 500L60 506L61 566C78 574 98 572 114 562Z', { line: 0.4, soft: 0.75 }, oE)}{!long && both('M112 514L60 520', seam, oE)}{!long && one('M104 350L62 356L63 402C76 408 92 406 105 398Z', 1, { line: 0.4, soft: 0.75 }, oE)}{[350, 420, 490, 560].map((y) => <circle key={y} cx={r1(C + 35 * at(KS, y))} cy={r1(at(YS, y))} r=".8" fill="#3a2c1e" stroke={INK} strokeWidth=".25" />)}</>}
    {both(ZIP, { line: 0.42, soft: 0.8 }, oE)}{sport && both(WELT, { fill: outer.color, line: 0.42 }, oE)}{both('M62 257C48 274 36 296 28 326L40 330C44 300 54 278 70 262Z', dark(0.2))}{both(COLLAR, { fill: outer.color, line: EDGE })}{both(COLLAR, dark(0.2))}
    {ribbed && one('M39 611L34 611L33 632L41 632Z', -1, { fill: '#f1eee6', line: 0.35 }, oE)}</g>;

  const tote = extra('tote'), cross = tote && /bag|messenger|crossbody|sling/i.test(tote.name), cap = extra('cap'), beanie = extra('beanie'), scarf = extra('scarf'), belt = extra('belt');
  const drawExtras: ReactNode = <>
    {belt && <>{both('M122 596C85 602 40 602 -1 602L-1 616C40 616 85 616 122 610Z', { fill: belt.color, line: 0.42 })}<rect x={C - 1.9} y={r1(at(YS, 600))} width="3.8" height="2.6" rx=".4" fill="#d8b45a" stroke={INK} strokeWidth=".35" /></>}
    {scarf && <>{one('M8 246L44 240C48 300 50 360 50 420L14 424C12 360 10 300 8 246Z', 1, { fill: scarf.color, line: EDGE })}{one('M16 270L46 266M17 300L48 296M17 330L49 326M18 360L50 356M18 390L50 386', 1, { line: 0.5, soft: 0.35 })}{both('M-1 214C18 214 34 206 42 190C56 200 62 220 58 236C42 254 18 262 -1 262', { fill: scarf.color, line: EDGE })}{both('M-1 238C20 238 40 230 54 214', seam)}</>}
    {beanie && <>{both('M-1 10L0 10C44 10 64 44 61 90L-1 90', { fill: beanie.color, line: EDGE })}{both('M-1 68C28 67 48 69 64 73C65 84 64 94 62 101C46 97 22 95 -1 95', { fill: beanie.color, line: EDGE })}{both('M10 69L10 95M22 69L22 95M34 70L34 96M46 71L46 98M56 72L55 99', { line: THIN, soft: 0.5 })}{both('M0 12L0 66M20 14C26 30 28 50 28 66', { line: THIN, soft: 0.3 })}</>}
    {cap && <>{both('M-1 12L0 12C42 12 62 40 61 86C40 78 20 76 -1 76', { fill: cap.color, line: EDGE })}{both('M0 12L0 76M24 16C34 34 38 56 37 78', seam)}{both('M-1 74C24 74 46 78 63 86C62 98 34 108 -1 108', { fill: cap.color, line: EDGE })}{both('M-1 74C24 74 46 78 63 86C62 98 34 108 -1 108', dark(0.22))}{both('M-1 101C24 101 44 96 57 88', stitch)}</>}
    {tote && (cross ? <>{one('M-98 230L-72 243C-30 330 40 430 95 508L77 531C10 440 -62 330 -98 230Z', 1, { fill: tote.color, line: EDGE })}{one('M84 506L129 498C133 540 142 580 143 610C145 640 141 656 128 657C112 661 100 659 94 650C88 610 84 560 78 530Z', 1, { fill: tote.color, line: EDGE })}{one('M128 580C134 610 134 640 126 657C138 656 145 640 143 610L142 582Z', 1, dark(0.25))}{one('M92 508C112 510 116 540 122 565C126 576 134 581 142 580M104 520C116 570 118 620 130 650', 1, { line: 0.5 })}{one('M78 528L98 520L99 532L82 540Z', 1, { fill: '#5b4a35', line: 0.42 })}{one('M84 540L101 535L104 556L88 560Z', 1, { line: 0.42 })}</>
      : <>{one('M136 748C136 712 176 712 176 748', -1, { line: 1.3 })}{one('M136 748C136 712 176 712 176 748', -1, { line: 0.1 })}{one('M112 744L200 744L194 872C166 878 142 878 118 872Z', -1, { fill: tote.color, line: EDGE })}{one('M112 758L200 758M130 860C134 830 132 800 128 780', -1, { line: THIN, soft: 0.5 })}</>)}</>;

  // Trousers go under tops, tops under jackets, whatever order they were picked in.
  const layer = { footwear: 0, bottom: 1, top: 2, dress: 3, outer: 4, accessory: 5 };
  const put = [...photos].sort((a, b) => layer[a.cat] - layer[b.cat]).map((p) => ({ p, at: place(p, p.cat, body) }));
  const shown = (...cats: string[]) => put.filter(({ p }) => cats.includes(p.cat)).map(({ p, at: a }) => <image key={p.id} href={p.data} x={r1(a.x)} y={r1(a.y)} width={r1(a.w)} height={r1(a.h)} preserveAspectRatio="none"><title>{p.name}</title></image>);
  const reach = 202 * Math.max(at(KS, 440), at(KS, 550)) * (1 + Math.max(0, soft) * 0.02) + 1.5;
  const side = Math.max(measure ? 46 : 32, reach, ...put.map(({ at: a }) => Math.max(C - a.x, a.x + a.w - C) + 2)), foot = Math.max(H + 4, ...put.map(({ at: a }) => a.y + a.h + 2));
  const sy = at(YS, 285), sx = sh * 0.9, hx = C - side + 4;
  return (
    <svg className="avatar" viewBox={`${r1(C - side)} -6 ${r1(side * 2)} ${r1(foot + 6)}`} role="img" aria-label={`${girl ? 'Girl' : 'Boy'} avatar, ${H} cm tall`}>
      {!measure && <ellipse cx={C} cy={H - 0.6} rx={hi + 13} ry={2.6} fill="#000" opacity=".3" />}
      {both(HAND, { fill: skin, line: 0.5 })}{both(HAND_L, { line: THIN, soft: 0.6 })}{both(FOOT, { fill: skin, line: 0.5 })}{both(BODY, { fill: skin, line: 0.5 })}{both('M47 1182L89 1182L90 1174L47 1174Z', { fill: skin })}{both('M141 632L176 632L177 622L141 622Z', { fill: skin })}
      {both(EAR, { fill: skin, line: 0.42 })}{both(NECK, { fill: skin })}{both('M36 184L36 204C40 216 46 221 56 228', { line: 0.42 })}{both(CHIN, dark(0.18))}
      {drawShoes}{shown('footwear')}{drawBottom}{shown('bottom')}{drawTop}{shown('top', 'dress')}{outer && both(COLLAR, { fill: '#2a2622' })}
      {both(HEAD, { fill: skin, line: EDGE })}{one(HEAD_SHADE, 1, dark(0.16))}
      {drawOuter}{shown('outer')}{drawExtras}{shown('accessory')}
      {measure && <g fill="none" stroke="#8d919b" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round"><path strokeDasharray="4 3" opacity=".6" d={`M${r1(hx - 3)} -.6H${r1(C + side - 3)}M${r1(hx - 3)} ${H + 0.6}H${r1(C + side - 3)}`} /><path d={`M${r1(hx)} 2V${H - 2}M${r1(hx - 3)} 6L${r1(hx)} 2L${r1(hx + 3)} 6M${r1(hx - 3)} ${H - 6}L${r1(hx)} ${H - 2}L${r1(hx + 3)} ${H - 6}`} /><path stroke="#6f6a66" d={`M${r1(C - sx)} ${r1(sy)}H${r1(C + sx)}M${r1(C - sx + 3)} ${r1(sy - 2.5)}L${r1(C - sx)} ${r1(sy)}L${r1(C - sx + 3)} ${r1(sy + 2.5)}M${r1(C + sx - 3)} ${r1(sy - 2.5)}L${r1(C + sx)} ${r1(sy)}L${r1(C + sx - 3)} ${r1(sy + 2.5)}`} /></g>}
    </svg>
  );
}

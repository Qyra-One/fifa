import * as THREE from 'three';
// Original kit artwork, painted into the athlete kit atlas: torso (front u=.25, back u=.75), sleeves, shorts, socks.
export type Pattern = 'plain' | 'stripes' | 'pinstripe' | 'hoops' | 'sash' | 'halves' | 'chevron' | 'panels' | 'waves' | 'yoke' | 'diamond' | 'centre';
export interface KitDesign { base: string; second: string; accent: string; shorts: string; socks: string; sockTop: string; number: string; outline: string; pattern: Pattern }
const S = 1024;
const lum = (h: string) => { const c = new THREE.Color(h).convertLinearToSRGB(); return c.r * .3 + c.g * .59 + c.b * .11; };
export function paintKit(k: KitDesign, crest: string): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d')!; const Y = (v: number) => (1 - v) * S; // v up
  const top = 0, bot = Y(.27); x.fillStyle = k.base; x.fillRect(0, 0, S, S);
  x.save(); x.beginPath(); x.rect(0, top, S, bot); x.clip(); x.fillStyle = k.second;
  const H = bot;
  switch (k.pattern) {
    case 'stripes': for (let i = 0; i < 14; i++) if (i % 2) x.fillRect(S / 14 * i - S / 28, 0, S / 14, H); break;
    case 'pinstripe': x.globalAlpha = .55; for (let i = 0; i < 56; i++) x.fillRect(S / 56 * i, 0, 2.2, H); break;
    case 'hoops': for (let i = 0; i < 6; i++) if (i % 2) x.fillRect(0, H * .1 + H / 6 * i, S, H / 6); break;
    case 'sash': for (const o of [0, S / 2]) { x.beginPath(); x.moveTo(o + 80, 0); x.lineTo(o + 200, 0); x.lineTo(o + 450, H); x.lineTo(o + 330, H); x.fill(); } break;
    case 'halves': x.fillRect(S * .25, 0, S * .5, H); break;
    case 'chevron': for (let j = 0; j < 7; j++) { x.globalAlpha = .85 - j * .11; x.beginPath(); for (const o of [0, S / 2]) { const y = H * .30 + j * 44; x.moveTo(o, y); x.lineTo(o + S / 4, y + 100); x.lineTo(o + S / 2, y); x.lineTo(o + S / 2, y + 17); x.lineTo(o + S / 4, y + 117); x.lineTo(o, y + 17); } x.fill(); } break;
    case 'panels': x.globalAlpha = 1; for (const u of [0, .5, 1]) { const g = x.createLinearGradient(u * S - 90, 0, u * S + 90, 0); g.addColorStop(0, k.second + '00'); g.addColorStop(.25, k.second); g.addColorStop(.75, k.second); g.addColorStop(1, k.second + '00'); x.fillStyle = g; x.fillRect(u * S - 90, 0, 180, H); } break;
    case 'waves': x.globalAlpha = .5; x.strokeStyle = k.second; x.lineWidth = 7; for (let j = -2; j < 26; j++) { x.beginPath(); for (let i = 0; i <= S; i += 8) x.lineTo(i, j * 32 + Math.sin(i / S * Math.PI * 8) * 20 + Math.sin(i / S * Math.PI * 4 + j * .4) * 12); x.stroke(); } break;
    case 'yoke': x.fillRect(0, 0, S, H * .24); break;
    case 'diamond': x.globalAlpha = .42; for (let a = 0; a < 32; a++) for (let b = 0; b < 24; b++) { const q = S / 32, X = a * q + (b % 2) * q / 2, y = b * q * 1.05, r = q * .34 * (1 - b / 30); x.beginPath(); x.moveTo(X, y - r); x.lineTo(X + r, y); x.lineTo(X, y + r); x.lineTo(X - r, y); x.fill(); } break;
    case 'centre': x.fillRect(S * .25 - 62, 0, 124, H); x.fillRect(S * .75 - 62, 0, 124, H); break;
  }
  x.globalAlpha = 1; x.fillStyle = k.pattern === 'yoke' || k.pattern === 'halves' ? k.second : k.base; // shoulders blend into the sleeves
  for (const o of [0, S / 2, S]) { x.beginPath(); x.moveTo(o - 118, 0); x.quadraticCurveTo(o - 118, H * .34, o - 62, H * .5); x.lineTo(o + 62, H * .5); x.quadraticCurveTo(o + 118, H * .34, o + 118, 0); x.fill(); }
  x.restore();
  // back number panel stays legible
  if (['stripes', 'hoops', 'halves', 'sash', 'centre'].includes(k.pattern)) { x.fillStyle = k.base; x.fillRect(S * .75 - 84, Y(.90), 168, S * .32); }
  // side piping, collar, hem and cuffs
  x.fillStyle = k.accent; x.fillRect(0, 0, S, 26); x.globalAlpha = .9; x.fillRect(0, 60, 5, H); x.fillRect(S - 5, 60, 5, H); x.fillRect(S / 2 - 5, 60, 10, H); x.globalAlpha = 1; x.fillRect(0, bot - 16, S, 10);
  // crest + maker mark (original shapes)
  const cx = S * .287, cy = Y(.835); x.save(); x.translate(cx, cy); x.beginPath(); x.moveTo(-21, -22); x.lineTo(21, -22); x.lineTo(21, 6); x.quadraticCurveTo(18, 22, 0, 32); x.quadraticCurveTo(-18, 22, -21, 6); x.closePath(); x.fillStyle = k.accent; x.fill(); x.lineWidth = 4; x.strokeStyle = k.number; x.stroke(); x.fillStyle = lum(k.accent) > .4 ? '#0b0e12' : '#fff'; x.font = '800 20px "Barlow Condensed",Arial'; x.textAlign = 'center'; x.fillText(crest, 0, 6); x.restore();
  x.save(); x.translate(S * .213, Y(.875)); x.strokeStyle = k.number; x.lineWidth = 5; x.beginPath(); x.moveTo(-14, 6); x.lineTo(0, -8); x.lineTo(14, 6); x.moveTo(-14, 15); x.lineTo(0, 1); x.lineTo(14, 15); x.stroke(); x.restore();
  // sleeves, shorts, socks
  const slv = k.pattern === 'yoke' || k.pattern === 'halves' ? k.second : k.base; x.fillStyle = slv; x.fillRect(0, Y(.255), S * .5, S * .255); x.fillStyle = k.accent; x.fillRect(0, Y(.055), S * .5, S * .04);
  x.fillStyle = k.shorts; x.fillRect(S * .5, Y(.258), S * .5, S * .134); x.fillStyle = k.accent; for (const u of [.5, .75]) { x.fillRect(S * (u + .184) - 5, Y(.25), 12, S * .12); } x.fillRect(S * .5, Y(.133), S * .5, 5);
  x.fillStyle = k.socks; x.fillRect(S * .5, Y(.122), S * .5, S * .122); x.fillStyle = k.sockTop; x.fillRect(S * .5, Y(.105), S * .5, 15); x.fillRect(S * .5, Y(.083), S * .5, 6);
  // seams
  x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 2; for (const u of [.02, .48, .52, .98]) { x.beginPath(); x.moveTo(u * S, 40); x.lineTo(u * S, bot); x.stroke(); }
  return c;
}
export function kitTexture(k: KitDesign, crest: string) { const t = new THREE.CanvasTexture(paintKit(k, crest)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; return t; }

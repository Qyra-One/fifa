import type { Attr } from '../sim/types';
/* Hand-written scouting sheet for every squad member. Our own judgement, not copied from any other game.
   number  spoken-name  skin(0 fair..7 deep)  hair(style+colour)  beard(0-9)  face(two head shapes)  pace(1-9)  class(S A B C D)  traits  [face tweaks]
   hair styles : b bald  z buzz  s short  n neat  m swept  q quiff  f skin-fade  c curly top  a afro  t twists  r braids  l long  u tied back
   hair colours: 0 black 1 espresso 2 dark brown 3 brown 4 light brown 5 blond 6 auburn 7 bleached 8 silver
   traits      : d dribbler  f finisher  p passer  x crosser  h aerial  t tackler  s strong  e engine  w power shot  a agile  c composed on the ball
   face tweaks : j jaw width  n nose width  l nose length  o lips  h head length  c chin  b brow  k cheeks  e ears  (each -9..9)   B body build -9..9 */
const RAW: Record<string, string> = {
  ARG: `1 Moosso 1 n1 5 26 5 C -
2 Senessy 1 s2 4 62 5 C h
3 Taglia-feeco 1 n2 3 06 6 C te
4 Mon-tee-el 3 s0 2 30 7 C e
5 Paredess 1 n2 6 23 4 B pw j2
6 Lisandro_Marteeness 2 f1 5 32 6 B tc h-3B2
7 De_Powl 2 f1 6 23 6 B ept j2b2
8 Barko 1 n2 1 56 6 C px
9 Alvarez 1 n1 1 60 7 A fea h2j-2c-1
10 Messy 1 n3 8 26 6 S dfpxac j2h-2n2l2B-1
11 Lo_Selso 1 m1 5 65 5 B pd
12 Rooly 1 n2 5 26 5 C -
13 Romero 2 f1 5 32 6 A tsh j3b3
14 Palassios 2 s1 3 30 5 C ep
15 Gonzalez 1 n3 5 26 7 B hs
16 Almada 3 f1 3 37 7 B da
17 Simmy-oh-nay 1 m3 1 65 7 B e l2
18 Pazz 1 m3 0 65 6 B pdw h2
19 Otta-mendy 1 s2 7 23 4 B hst j3b3
20 Mac_Allister 0 n6 6 26 5 A pec h2
21 Lopez 2 s1 4 30 6 C fh
22 Lautarro_Marteeness 2 s1 5 23 7 A fhsw j4b2B3
23 Emiliano_Marteeness 1 s2 5 26 5 A - j3h2c2
24 Fernandez 2 n2 2 06 5 A pwt
25 Medeena 2 s1 5 32 6 C t
26 Moleena 1 n3 4 62 7 B xe`,
  BRA: `1 Allison 1 n2 8 26 5 A c j2h1
2 Ederson 2 f7 5 30 5 B c
3 Gabriel_Magal-yice 4 s0 3 41 6 A hts j2
4 Markeen-yose 3 s1 1 37 6 A tc h1
5 Cazzy-meero 4 s0 2 47 4 B ths j2B2
6 Alex_Sandro 6 z0 2 14 5 C x
7 Vinny_Junior 7 f0 1 14 9 S dafc h2o2B-1
8 Bruno_Gimma-raysh 3 f1 5 37 5 A pte
9 Coon-ya 3 f7 3 37 7 B dfwe
10 Neymar 3 f7 3 73 6 A dpfac j-1
11 Raffeen-ya 3 c1 2 75 8 A xfew
12 Weverton 3 s0 3 30 4 C -
13 Daneelo 3 s1 3 37 5 C tc
14 Bremmer 6 z0 2 14 6 B sth
15 Leo_Pereira 2 n1 4 32 5 C hp
16 Douglas_Santos 4 s0 2 47 6 C x
17 Fabeen-yo 4 z0 1 47 4 C tp h2
18 Daneelo_Santos 5 f0 1 47 6 C ep
19 Endrick 6 f0 1 14 8 B fws B3
20 Packa-tah 3 f1 3 37 6 B pd
21 Louise_Enreek 5 t0 1 41 8 B da
22 Martinelli 2 n1 0 65 8 B eaf
23 Ederson 5 f0 2 47 7 B et
24 Eebanyez 5 f0 4 47 7 C ts
25 Eegor_Chi-ahgo 6 f0 2 14 7 B fhs
26 Rayahn 5 f0 1 41 8 C fd`,
  POR: `1 Costa 2 s1 2 23 5 A c
2 Semmaydo 6 s0 3 14 8 C ea
3 Rooben_Deeash 1 n2 5 26 5 A thsc j3b2
4 Arow-joe 1 s1 1 62 7 C tc
5 Dallow 1 n1 2 26 7 B xe
6 Noonesh 4 f0 2 47 8 B ed
7 Ronaldo 2 q1 0 23 7 A fhwsa j4c3b2k2B2
8 Bruno_Fernandez 1 n1 5 62 5 S pwxe h2l2
9 Ramosh 1 n2 2 26 6 B fh
10 Bernardo_Silva 0 n2 6 56 5 A dpeac h-2l1B-3
11 Jo-ow_Felix 1 q3 1 65 6 B dfa h2
12 Jo-zay_Sah 1 s2 5 26 4 C -
13 Veyga 5 f0 1 47 6 B hs
14 Eenassio 1 n2 2 62 6 B pc
15 Jo-ow_Nevesh 1 n2 0 56 6 A etpc h-2B-2
16 Trinkow 1 c1 3 65 7 B da
17 Leow 6 t0 2 14 9 A dsw h2o1
18 Netto 1 n2 3 65 9 B xda
19 Gedesh 1 s2 4 26 7 B wf
20 Cansello 2 f1 4 37 7 B dpx
21 Rooben_Nevesh 2 n1 7 23 4 B pwc
22 Roo-ee_Silva 1 n2 4 26 4 C -
23 Vee-teen-ya 1 n2 1 56 6 S pcdea h-1B-3
24 Samoo_Costa 5 f0 3 47 6 C ts
25 Nuno_Mendesh 5 f0 1 41 9 S xeda
26 Francisco_Consay-sow 1 n1 1 65 8 B da B-3`,
  FRA: `1 Somba 7 z0 3 14 5 C -
2 Goosto 4 c0 1 47 8 B xe
3 Deen-yuh 1 q3 6 26 6 C x
4 Oopa-meccano 7 s0 2 14 8 A tsh
5 Koon-day 5 t0 1 41 7 A tce
6 Konay 7 f0 1 14 7 B ets
7 Dem-bellay 6 f0 1 14 8 S dfpxac h3k-3j-3B-3
8 Shoo-ah-maynee 7 f0 3 14 6 A ths
9 Tooram 7 f0 3 14 8 B sh h2B3
10 Em-bappay 5 z0 0 47 9 S dfwac h2j-1n2o2k1c1
11 Oleesay 4 c1 1 75 7 S pxdfc h2
12 Barcola 5 c0 1 47 9 A da
13 Kontay 7 b0 1 14 5 B te h-3B-2
14 Rabbio 1 l2 3 65 5 A epc h3l2
15 Konnatay 7 f0 3 14 8 A sht
16 Mayn-yon 6 f0 4 41 5 A c
17 Saleeba 6 f0 2 14 7 S tcs
18 Zaire_Emery 5 f0 1 41 7 B et
19 Tayo_Ernandez 1 f7 5 23 9 A xesw
20 Doo-ay 5 f0 0 47 8 A dapc
21 Luca_Ernandez 1 q3 4 26 6 B ts
22 Matetta 7 z0 3 14 7 B hsf
23 Reeser 1 n3 2 26 5 C -
24 Sherkee 2 n1 3 37 6 A dpc j2
25 Ak-lee-oosh 2 n1 1 75 6 B pd
26 Lacrwah 5 f0 2 41 8 B ts`,
  ENG: `1 Pickford 0 s5 1 26 5 A c j2
2 Konsa 6 f0 2 14 7 B tc
3 O'Reilly 2 c2 1 37 6 B hd h2
4 Rice 0 n4 2 62 6 S teswp h2j1
5 Stones 0 n4 3 26 5 B pc h1
6 Gwayhee 6 f0 1 14 6 A tcs
7 Sacka 6 f0 2 14 8 A dxfc h-1
8 Anderson 0 m4 2 62 6 A etp
9 Kane 0 s4 5 26 5 S fpwhc j3h2c2l1
10 Bellingham 4 f0 2 47 7 S dephsc h2
11 Rashford 5 f0 1 41 8 B fwd
12 Livramento 4 c1 1 47 8 B ea
13 Henderson 0 s3 4 26 4 C -
14 Henderson 0 n3 3 62 4 C pe
15 Burn 0 n4 5 26 3 C hs h3
16 Mainoo 6 f0 1 14 5 B cpd
17 Rodgers 5 f0 3 41 7 A dsw
18 Gordon 0 n5 0 65 9 B ew h1
19 Watkins 6 t0 2 14 7 B fe
20 Mad-oo-eckay 7 f0 1 14 8 B dw
21 Ezzay 7 t0 4 14 7 A dwf
22 Tony 6 f0 3 14 6 B fhs
23 Trafford 0 n4 1 26 5 C -
24 James 4 f0 3 47 7 A xsw B3
25 Spence 6 t0 1 14 8 C ea
26 Kwonsah 5 f0 1 41 6 C h`,
  ESP: `1 Rya 2 s0 4 23 5 A c
2 Poobeel 1 n2 2 26 7 C ts
3 Greemaldo 1 l3 5 65 6 A xpw
4 Garseea 1 n2 2 62 5 B cp
5 Yorentay 1 m5 2 26 7 B es
6 Mereeno 1 n2 4 26 4 A hpc
7 Torress 1 q2 2 62 7 B f
8 Fabian_Roo-eeth 1 n1 4 26 5 A pwc h2
9 Gavvy 1 n2 0 56 6 B te h-2
10 Olmo 1 n3 3 62 6 A pfdc
11 Peeno 4 c0 0 47 8 B da
12 Porro 1 n1 3 62 7 A xw
13 Garseea 1 n2 2 26 5 A c
14 Laporte 1 s1 5 26 4 B hp
15 Bayenna 1 m4 2 65 6 B pwx
16 Rodree 1 n1 3 26 4 S ptcsw h2l2
17 Nico_Williams 6 t7 1 14 9 A dxa
18 Zoobi-mendy 1 n2 2 62 5 A ptc
19 Yamahl 5 c0 0 47 8 S dpxac h2o2k-1B-4
20 Pedree 1 n1 2 56 5 S pcdea h1k-3B-3
21 Oyar-thabal 0 n2 2 62 6 A fpc
22 Koobar-see 1 n2 0 65 6 A pct
23 Simon 1 n1 4 26 5 A -
24 Kookoo-reya 1 L2 4 65 6 A tea h2
25 Moon-yoz 1 n2 1 65 8 C da
26 Iglesias 1 u2 7 23 4 C fh`,
  GER: `1 Noyer 0 n5 2 26 3 A c j2h2
2 Rudiger 7 z0 3 14 7 B tsh h2
3 Anton 0 n3 3 26 6 C t
4 Tah 6 f0 2 14 6 A sht
5 Pavlo-vitch 0 n3 1 62 5 A pc h2
6 Kimmick 0 q4 1 26 5 A pxtec j1h-1
7 Havverts 0 n2 3 65 6 A hfc h3k-3
8 Goretska 0 n2 3 26 6 B swh
9 Lay-veling 4 c0 2 47 8 B es
10 Moosiahla 4 f1 0 74 8 A dac k-3B-4
11 Voltamahda 0 n4 3 65 4 B hcf h3B-2
12 Bowman 0 s3 3 26 4 C -
13 Gross 0 n5 3 26 3 C px
14 Byer 0 n5 1 62 8 B f
15 Shlotterbeck 0 n4 2 26 6 A pth h2
16 Shtiller 0 n4 0 65 4 B pc
17 Veerts 0 n4 2 56 7 S dpfac B-3
18 Brown 4 c1 1 47 7 C xe
19 Zannay 5 c1 2 47 8 B dwf
20 Ameeree 2 s1 5 37 5 C pe
21 Noobel 0 n4 2 26 4 C -
22 Rowm 0 n4 2 62 7 B xe
23 Mecha 6 t0 2 14 6 B epd h2
24 Tee-ow 5 f0 1 41 7 B st
25 Wed-ra-ogo 6 f0 0 14 6 C ps
26 Oondahv 1 s1 6 23 5 B fs B3`,
  NED: `1 Ver-bruggen 0 n4 1 26 5 A c
2 Hair-trowda 7 t0 1 14 7 C tc
3 De_Roan 0 s3 5 26 4 C te
4 Van_Dyke 4 u0 6 47 6 S htscp j2h2B2
5 Ah-kay 5 r1 2 41 6 B tc
6 Van_Hecker 0 n4 2 62 5 B ph
7 Kluyvert 5 f0 2 47 8 B wf
8 Hraven-bairk 6 f0 2 14 7 A dcs h2
9 Veg-horst 0 n4 3 26 3 C hs h3
10 Memphis 5 f0 3 41 6 B wdps B3
11 Hackpo 4 s0 1 47 8 A wfd h1
12 Vieffer 0 n4 2 62 5 C tp
13 Rowfs 0 n4 1 26 5 C -
14 Rine-ders 3 n1 2 75 7 A pedf
15 Van_der_Fen 0 n5 1 62 9 A ts h2
16 Till 1 n3 3 26 5 C hf
17 Lahng 5 f0 3 41 7 C d
18 Mahlen 5 f0 2 47 9 B fd
19 Brobbee 7 f0 2 14 8 B s B6
20 Koop-miners 0 n4 3 26 4 B pw
21 De_Yong 0 q5 0 65 6 A pcda
22 Dumfreeze 6 s0 2 14 8 B hse
23 Flecken 0 n4 3 26 4 C -
24 Summer-veal 6 t0 2 14 8 B da B-3
25 Hahto 6 f0 0 14 7 B ct
26 Timber 6 t0 2 14 6 B ept` };
export interface Scout { say: string; skin: number; style: string; hair: number; beard: number; face: [number, number]; pace: number; cls: string; traits: string; tw: Record<string, number> }
export const SCOUT: Record<string, Scout> = {};
for (const t in RAW) for (const l of RAW[t].split('\n')) { const [n, say, skin, h, b, f, p, c, tr, tw = ''] = l.trim().split(' '); const T: Record<string, number> = {}; for (const m of tw.matchAll(/([a-zA-Z])(-?\d)/g)) T[m[1]] = +m[2]; SCOUT[`${t}-${n}`] = { say: say.replace(/_/g, ' '), skin: +skin, style: h[0], hair: +h[1], beard: +b, face: [+f[0], +f[1]], pace: +p, cls: c, traits: tr === '-' ? '' : tr, tw: T }; }
export const CLASS: Record<string, number> = { S: 91, A: 86.5, B: 82.5, C: 78.5, D: 75 };
export const PACE = [45, 50, 57, 63, 68, 74, 79, 85, 90, 95];
export const TRAIT: Record<string, { name: string; tip: string; add: Partial<Attr> }> = {
  d: { name: 'Dribbler', tip: 'Closer touches at full speed', add: { dri: 6, ctl: 3, agi: 3 } }, f: { name: 'Finisher', tip: 'Finds corners in the box', add: { fin: 7, psn: 5 } }, p: { name: 'Playmaker', tip: 'Sees and weights passes early', add: { pas: 6, ctl: 2, cro: 2 } }, x: { name: 'Crosser', tip: 'Whips it onto heads', add: { cro: 9 } }, h: { name: 'Aerial threat', tip: 'Wins the ball in the air', add: { str: 4, psn: 3, awr: 1 } }, t: { name: 'Ball winner', tip: 'Times the tackle', add: { tac: 6, awr: 4 } }, s: { name: 'Powerhouse', tip: 'Holds off challenges', add: { str: 8 } }, e: { name: 'Engine', tip: 'Still running late on', add: { sta: 8 } }, w: { name: 'Power shot', tip: 'Dangerous from range', add: { pow: 8, fin: 1 } }, a: { name: 'Quick feet', tip: 'Turns in a phone box', add: { agi: 7, acc: 2 } }, c: { name: 'Composed', tip: 'Calm under pressure', add: { ctl: 6, pas: 2 } } };
const SHORT: Record<string, string> = { 'BRA-7': 'Vini Jr.', 'BRA-3': 'Gabriel', 'BRA-6': 'Alex Sandro', 'BRA-8': 'Bruno G.', 'BRA-15': 'Léo Pereira', 'BRA-16': 'D. Santos', 'BRA-18': 'Danilo S.', 'BRA-20': 'L. Paquetá', 'BRA-21': 'Luiz Henrique', 'BRA-23': 'Éderson S.', 'BRA-25': 'Igor Thiago', 'POR-1': 'Diogo Costa', 'POR-3': 'Rúben Dias', 'POR-8': 'B. Fernandes', 'POR-10': 'Bernardo', 'POR-11': 'João Félix', 'POR-12': 'José Sá', 'POR-15': 'João Neves', 'POR-21': 'Rúben Neves', 'POR-22': 'Rui Silva', 'POR-24': 'Samú Costa', 'POR-25': 'Nuno Mendes', 'POR-26': 'F. Conceição', 'ESP-4': 'Eric García', 'ESP-13': 'Joan Garcia', 'ESP-8': 'Fabián', 'ESP-17': 'Nico W.', 'ESP-9': 'Gavi', 'ESP-19': 'Lamine Yamal', 'NED-10': 'Memphis', 'FRA-19': 'Theo', 'FRA-21': 'L. Hernandez', 'ARG-6': 'Li. Martínez', 'ARG-22': 'L. Martínez', 'ARG-23': 'E. Martínez', 'ARG-17': 'G. Simeone', 'ENG-13': 'D. Henderson', 'ENG-14': 'J. Henderson', 'ENG-24': 'R. James' };
/** what goes on the back of the shirt and in the match graphics */
export function shirtName(id: string, name: string) { if (SHORT[id]) return SHORT[id]; const w = name.split(' '); const i = w.findIndex((x, k) => k > 0 && /^(van|de|De|Mac|Lo|Ter)$/.test(x)); return i > 0 ? w.slice(i).join(' ') : w[w.length - 1]; }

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
7 Dem-bellay 6 f0 3 14 8 S dfpxac h3k-3j-3B-3
8 Shoo-ah-maynee 7 f0 3 14 6 A ths
9 Tooram 7 f0 3 14 8 B sh h2B3
10 Em-bappay 5 z0 0 47 9 S dfwac h2j-1n2o2k1c1
11 Oleesay 5 r0 4 75 7 S pxdfc h2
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
9 Kane 0 m4 7 26 5 S fpwhc j3h2c2l1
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
19 Yamahl 5 c0 0 47 8 S dpxac h2o2k-1B-4H7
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
/* Closer portraits for the best-known players. Extra letters: p nose tip, u nose bump, m mouth width, i eye spacing, z eye size, q eye slant,
   v heavy lids, g age lines, f fullness, t forehead height, w head width, s mouth corners, y neck, W brow type (0 bushy 1 natural 2 full 3 straight) */
const PORTRAIT: Record<string, string> = {
  'FRA-10': 'j-1n5o5k3w2f1e4s3z-2c1h-1u-2t2W1', 'FRA-7': 'h3j-4n2o4k4f-6m2e3c-1W1', 'FRA-11': 'h3j-2n3o3k2f-2t2W2', 'FRA-17': 'j2n4o4k2h2W1', 'FRA-13': 'j-2n4o3f-3h-2s4W1', 'FRA-19': 'j3l3k3u2W0', 'FRA-8': 'h2n4o4j1W2', 'FRA-9': 'j3n5o4b2W2', 'FRA-16': 'j3n4o3g3W1',
  'ARG-10': 'j2n2l3u3c2w2z-2g4t3o-2k1W1', 'ARG-9': 'h-1j-2l1u1z1k1W3', 'ARG-22': 'j5c3b3k2l1y3o-1W2', 'ARG-23': 'j4h3c3k3b3l2W2', 'ARG-7': 'j2b3k2n2l2W0', 'ARG-20': 'h2l2k1t2z-1W1', 'ARG-24': 'j1n3o2b1W0', 'ARG-19': 'j5b4g6n2W0', 'ARG-13': 'j4b4k3W0',
  'POR-7': 'j4c3k5f-5g5l1p1u-2h2b3s2m2W3', 'POR-8': 'h2l3u2k2f-3g3t2W1', 'POR-10': 'h-2l2u2j-2k2f-3o-1W1', 'POR-17': 'n5o5h2j1k2m3W2', 'POR-23': 'h-2j-3l2k2f-2W1', 'POR-25': 'n3o3j-1W1', 'POR-3': 'j4c2b2k2W2', 'POR-20': 'k4u2b2f-3W0', 'POR-11': 'h2k2l1f-3W2',
  'ENG-9': 'l3u4c4h3j2m1g3f1t3z-3o-1W3', 'ENG-10': 'h2k3f-3o3n2c1e2b2z-1W2', 'ENG-7': 'h-2o2n3f1j1s2e2W1', 'ENG-4': 'h3j1k1l1c2W1', 'ENG-1': 'j3k2b2o-2l2g3W3', 'ENG-5': 'h2k2o-1c1W1', 'ENG-15': 'j4h4l3b3g4c3W3', 'ENG-18': 'h2k3f-5l1o-1j-1W3', 'ENG-21': 'k4f-4n3o3h2W2', 'ENG-11': 'h2n3o2k2W1',
  'ESP-19': 'h2f-3k2o3n2j-3g-5y-4z2W1', 'ESP-16': 'l4u3h2z-2j2c2t1W0', 'ESP-20': 'h1k-2u2l2j-3f-3z1W1', 'ESP-17': 'n4o4j-1k2W1', 'ESP-24': 'l4u3k3b2f-3W0', 'ESP-9': 'h-2j2n2b2W0', 'ESP-10': 'j2k2l2W1', 'ESP-8': 'h3l3u2W1', 'ESP-22': 'g-5j-1W1', 'ESP-21': 'l3u2c2W3',
  'GER-10': 'h3f-5j-4o3n2g-4k2y-4W1', 'GER-17': 'j-3n1p3k1f-2g-3z1h1W3', 'GER-1': 'j3h3l2c3g6t2W3', 'GER-6': 'j1k3l1p2f-2W3', 'GER-7': 'h4k3l3f-6j-3W1', 'GER-2': 'k4f-3n4o3b2h3W1', 'GER-19': 'n3o4j-1W2', 'GER-11': 'h3k3f-4l2W1',
  'BRA-7': 'h3o6n5m4j-1f-3s3c2k2W1', 'BRA-10': 'j-2k4f-2l1c1n1g2W1', 'BRA-1': 'j3l2k2b2h2W0', 'BRA-5': 'j3n4b3g5k2W2', 'BRA-4': 'h2k3f-3n2W1', 'BRA-11': 'k3f-4l2u2W2', 'BRA-8': 'j1n2o1W0', 'BRA-19': 'j2n4o3f2g-4W1', 'BRA-22': 'j-1k2l1W1', 'BRA-9': 'j2n2W1',
  'NED-4': 'j3c2h2b3w2g2l2y3k2n2o2W2', 'NED-21': 'k3l1u1j-1h2f-3p2W3', 'NED-11': 'h3n2o2k3j1W1', 'NED-8': 'n4o3h2j-1W1', 'NED-10': 'j2n3o3y3f1W2', 'NED-15': 'h2k2j-1c1W3', 'NED-22': 'n4o4j2k2W2', 'NED-14': 'h2l3u2k2W0' };
/** the same letters for the rest of the squads */
const SHAPES = 'FRA-1:j2n3o2k1W1 FRA-2:j-1n3o3f1W1 FRA-3:j2l1b2k1W2 FRA-4:j4n4o4w2W1 FRA-5:h1j-1n3o3k2W2 FRA-6:h1n4o4j1W1 FRA-12:h3j-2f-3k2n2o2W1 FRA-14:h4j-1k4f-4l3c1W2 FRA-15:h2j3n4o4W1 FRA-18:j1n3o3f1W1 FRA-20:j-1n3o3f2z1W1 FRA-21:j3k2l1c2W2 FRA-22:j3n5o3g2W1 FRA-23:h1j0l1W1 FRA-24:j2n2o1f3W2 FRA-25:h1j-1l2W1 FRA-26:h1j2n4o4W1 ENG-2:h1j1n4o3W1 ENG-3:h2j-1l1o1W2 ENG-6:j2n5o4h-1W1 ENG-8:h1j1l1k1W0 ENG-12:j-1n2o2W1 ENG-13:j3l2c2g2W2 ENG-14:h2l2k2g4f-3W1 ENG-16:h-1j-2n4o3f2W1 ENG-17:j3n4o3f1W1 ENG-19:h2n4o3k2W1 ENG-20:h2j-1n4o3W1 ENG-22:j2n4o4g2W1 ENG-23:h1j1f1W1 ENG-24:j4n3o3w2W2 ENG-25:h2j-1n4o3W1 ENG-26:h2n3o3W1 ESP-1:h2l2k1W2 ESP-2:h2l1W1 ESP-3:j2l1b1W1 ESP-4:j1l2W2 ESP-5:j2k3l1f-2W1 ESP-6:h2l3j1k1W2 ESP-7:h1k3f-2l1W1 ESP-11:j-1n3o3W1 ESP-12:j2l1b2W2 ESP-13:h2l1W2 ESP-14:j4h2c2g2W1 ESP-15:h1j-1l1W1 ESP-18:j1l2b1W2 ESP-23:h2j2l2W2 ESP-25:j-1W1 ESP-26:j4b3g3w2W0 GER-3:j3h1c1W1 GER-4:h2j3n3o3W1 GER-5:h3j-1l2f-1W1 GER-8:j4k3c2l1W3 GER-9:n3o3W1 GER-12:h2g3l2W1 GER-13:h2g4l2f-2W1 GER-14:j1f1W1 GER-15:j3h2c2l1W3 GER-16:h2j-1l2W3 GER-18:j-1n2o2W1 GER-20:j2b2k1W0 GER-21:h2j2W3 GER-22:k2l1j1W2 GER-23:h2n4o3j1W1 GER-24:h2n3o3j2W1 GER-25:j-1n4o4f2W1 GER-26:j4f3n2b2w2W0 NED-1:h2j1l1W3 NED-2:n4o4W1 NED-3:j3l2g4b2W2 NED-5:n3o3j1W1 NED-6:h2j2l1W3 NED-7:n3o3j1W1 NED-9:h4j3l3c3g3W3 NED-12:h2j1W3 NED-13:h2W3 NED-16:h2j2l1W1 NED-17:j2n3o3W2 NED-18:n4o3j1W1 NED-19:j4n4o4w3W1 NED-20:j2k1l1W3 NED-23:h2j2g2W3 NED-24:n4o4j-2W1 NED-25:h1n4o4f2W1 NED-26:n4o4h1W1 ARG-1:h2j2l2W0 ARG-2:h2l2j1W1 ARG-3:j1l2g3W2 ARG-4:n2o2j1W1 ARG-5:j3b2k1W2 ARG-6:j3b3k2W0 ARG-8:j-1f1W1 ARG-11:h1l3k2f-2W0 ARG-12:h2j2l2W0 ARG-14:j1n1W1 ARG-15:h2l3b2W0 ARG-16:n2o2j1f1W1 ARG-17:l3j-1h1W2 ARG-18:h2j-1f1W1 ARG-21:h2j2l2W1 ARG-25:j3b3W0 ARG-26:j1n2W1 BRA-2:j3k2b2g1W2 BRA-3:j3n4o3h2W1 BRA-6:n4o3g3W1 BRA-12:j2n2g3W1 BRA-13:j2n2g2W1 BRA-14:h2n4o4j2W1 BRA-15:h2j2W1 BRA-16:n3o3g2W1 BRA-17:h3n3o3k2g2f-2W1 BRA-18:n3o3W1 BRA-20:h1k2n1j1W1 BRA-21:h2n3o3j-1W1 BRA-23:n4o3W1 BRA-24:j2n3o3W1 BRA-25:h1n4o4j2W1 BRA-26:j-1n3o3f1W1 POR-1:h2l2j1W2 POR-2:n3o3j1W1 POR-4:h1l1W2 POR-5:h1j2l1k1W1 POR-6:n3o3h1j1W1 POR-9:h1l2k1W2 POR-12:j3l2b2W0 POR-13:h2n3o3W1 POR-14:h1j1l1W2 POR-15:h-2j-1f1W2 POR-16:h1l2k2W1 POR-18:j1l2k1W1 POR-19:j2l2W2 POR-21:j3b2l1W0 POR-22:h2l2W1 POR-24:n3o3j2W1 POR-26:h-2j-1l1W1';
/** facial hair by area, 0-9: M moustache, G goatee, C corners and soul patch, J under the chin, F cheeks and jaw; R receding temples */
const BEARDS = 'FRA-1:F6M5 FRA-2:M3J3 FRA-3:F8M7 FRA-4:M4G6J6F3 FRA-5:M3J4 FRA-6:M2J2 FRA-8:M5G6J7F4 FRA-9:M5G6J8F6 FRA-12:M2J1 FRA-13:F1M1 FRA-14:F5M6G6R1 FRA-15:M4J7F5 FRA-16:F8M7G8 FRA-17:M4G5J6F3 FRA-18:M2J3 FRA-19:F6M6 FRA-20:M1 FRA-21:F6M6 FRA-22:M5J6F5 FRA-23:F2 FRA-24:M4J3F3 FRA-25:M2J2 FRA-26:M3J5F2 ENG-1:F1R2 ENG-2:M4J5F4 ENG-3:M2 ENG-4:M3J4F3 ENG-5:F4M3R1 ENG-6:M3J3 ENG-7:M4G6J6F3 ENG-8:F3M2 ENG-10:M4J5F2C2 ENG-11:M3G3J4F1 ENG-12:M3J2 ENG-13:F5M4 ENG-14:F4M4 ENG-15:F7M6R5 ENG-16:M2J3 ENG-17:M4J6F5 ENG-18:M1 ENG-19:M4G4J6F4 ENG-20:M3J3 ENG-21:M4G7J7F5 ENG-22:M5J7F6 ENG-23:F1 ENG-24:M5G5J7F5 ENG-25:M3J3 ENG-26:M3J2 ESP-1:F5M5R2 ESP-2:F3M2 ESP-3:F6M6R2 ESP-4:F3M2 ESP-5:F3M3 ESP-6:F6M5 ESP-7:F3M3 ESP-8:F5M5 ESP-9:M0 ESP-10:F4M4 ESP-11:M1 ESP-12:F4M5 ESP-13:F2M2 ESP-14:F6M5R3 ESP-15:F3M3 ESP-16:F4M3R2 ESP-17:M3J3 ESP-18:F3M3 ESP-20:F3M3 ESP-21:F3M2 ESP-22:M0 ESP-23:F5M4 ESP-24:F5M5 ESP-25:F1M1 ESP-26:F9M8R5 GER-1:F2R4 GER-2:M5G6J7F5 GER-3:F4M3 GER-4:M4J5F3 GER-5:M1 GER-6:F2M1J2 GER-7:M4J3F3 GER-8:F4M3R2 GER-9:M3J4 GER-10:M0 GER-11:F3M3 GER-12:F4R4 GER-13:F3R4 GER-14:F1 GER-15:F3M2 GER-16:M0 GER-18:M2 GER-19:M3J3F2 GER-20:F6M6 GER-21:F3 GER-22:F3M3 GER-23:M3J4 GER-24:M3J3 GER-25:M0 GER-26:F8M8R4 NED-1:F1 NED-2:M2J2 NED-3:F6M5R4 NED-4:F8M7G8 NED-5:M4J5F2 NED-6:F3M2 NED-7:M3J4F2 NED-8:M4J5F2 NED-9:F4M3R3 NED-10:M5G5J6F4 NED-11:M2J3 NED-12:F3 NED-13:F1 NED-14:M2J2 NED-15:F1 NED-16:F4M3 NED-17:M4J6F4 NED-18:M4J4 NED-19:M3J4 NED-20:F4M3 NED-21:M0 NED-22:M3J4F2 NED-23:F4M3R2 NED-24:M3J3 NED-25:M0 NED-26:M3J3 ARG-1:F7M6 ARG-2:F5M4 ARG-3:F4M3R4 ARG-4:M3J3F2 ARG-5:F8M7 ARG-6:F7M7 ARG-7:F8M8R1 ARG-8:F1M1 ARG-9:F1M1 ARG-11:F7M6 ARG-12:F7M6 ARG-13:F7M6 ARG-14:F4M4 ARG-15:F7M6 ARG-16:M4G4F2 ARG-17:F1M1 ARG-18:M0 ARG-19:F9M8R4 ARG-20:F7M7 ARG-21:F6M5 ARG-22:F7M6 ARG-23:F6M5R2 ARG-24:M3F3J3 ARG-25:F7M6 ARG-26:F5M5 BRA-1:F9M8 BRA-2:F7M6 BRA-3:M5G5J6F4 BRA-4:M1J2 BRA-5:M3F2R2 BRA-6:M3J4 BRA-8:F6M6 BRA-9:M5F4G4 BRA-10:M5G4J5F3 BRA-11:M3G4F2 BRA-12:F4M3 BRA-13:F4M4 BRA-14:M3J3 BRA-15:F5M5 BRA-16:M3J3F2 BRA-17:M2 BRA-18:M2 BRA-19:M2J1 BRA-20:M4G4F3 BRA-21:M2 BRA-22:M0 BRA-23:M3J3 BRA-24:M5G5J6F5 BRA-25:M3J3 BRA-26:M2 POR-1:F3M2 POR-2:M4G4J5F3 POR-3:F6M5 POR-4:F2M2 POR-5:F3M3 POR-6:M3J4F2 POR-7:M0R1 POR-9:F3M2 POR-10:F7M7 POR-11:F1M2 POR-12:F6M5 POR-13:M2J2 POR-14:F2M2 POR-15:M0 POR-16:F4M4 POR-17:M3G3J4 POR-18:F4M3 POR-19:F5M4 POR-20:F5M6 POR-21:F9M9 POR-22:F5M4 POR-24:M4J5F2 POR-25:M2J2 POR-26:F1M1';
for (const x of SHAPES.split(' ')) { const [k, v] = x.split(':'); PORTRAIT[k] ??= v; }
export const BEARD: Record<string, Record<string, number>> = Object.fromEntries(BEARDS.split(' ').map(x => { const [k, v] = x.split(':'); return [k, Object.fromEntries([...v.matchAll(/([A-Z])(\d)/g)].map(m => [m[1], +m[2]]))]; }));
export interface Scout { say: string; skin: number; style: string; hair: number; beard: number; face: [number, number]; pace: number; cls: string; traits: string; tw: Record<string, number> }
export const SCOUT: Record<string, Scout> = {};
for (const t in RAW) for (const l of RAW[t].split('\n')) { const [n, say, skin, h, b, f, p, c, tr, tw = ''] = l.trim().split(' '); const T: Record<string, number> = {}; for (const m of (tw + (PORTRAIT[`${t}-${n}`] ?? '')).matchAll(/([a-zA-Z])(-?\d)/g)) T[m[1]] = +m[2]; SCOUT[`${t}-${n}`] = { say: say.replace(/_/g, ' '), skin: +skin, style: h[0], hair: +h[1], beard: +b, face: [+f[0], +f[1]], pace: +p, cls: c, traits: tr === '-' ? '' : tr, tw: T }; }
export const CLASS: Record<string, number> = { S: 91, A: 86.5, B: 82.5, C: 78.5, D: 75 };
export const PACE = [45, 50, 57, 63, 68, 74, 79, 85, 90, 95];
export const TRAIT: Record<string, { name: string; tip: string; add: Partial<Attr> }> = {
  d: { name: 'Dribbler', tip: 'Closer touches at full speed', add: { dri: 6, ctl: 3, agi: 3 } }, f: { name: 'Finisher', tip: 'Finds corners in the box', add: { fin: 7, psn: 5 } }, p: { name: 'Playmaker', tip: 'Sees and weights passes early', add: { pas: 6, ctl: 2, cro: 2 } }, x: { name: 'Crosser', tip: 'Whips it onto heads', add: { cro: 9 } }, h: { name: 'Aerial threat', tip: 'Wins the ball in the air', add: { str: 4, psn: 3, awr: 1 } }, t: { name: 'Ball winner', tip: 'Times the tackle', add: { tac: 6, awr: 4 } }, s: { name: 'Powerhouse', tip: 'Holds off challenges', add: { str: 8 } }, e: { name: 'Engine', tip: 'Still running late on', add: { sta: 8 } }, w: { name: 'Power shot', tip: 'Dangerous from range', add: { pow: 8, fin: 1 } }, a: { name: 'Quick feet', tip: 'Turns in a phone box', add: { agi: 7, acc: 2 } }, c: { name: 'Composed', tip: 'Calm under pressure', add: { ctl: 6, pas: 2 } } };
const SHORT: Record<string, string> = { 'BRA-7': 'Vini Jr.', 'BRA-3': 'Gabriel', 'BRA-6': 'Alex Sandro', 'BRA-8': 'Bruno G.', 'BRA-15': 'Léo Pereira', 'BRA-16': 'D. Santos', 'BRA-18': 'Danilo S.', 'BRA-20': 'L. Paquetá', 'BRA-21': 'Luiz Henrique', 'BRA-23': 'Éderson S.', 'BRA-25': 'Igor Thiago', 'POR-1': 'Diogo Costa', 'POR-3': 'Rúben Dias', 'POR-8': 'B. Fernandes', 'POR-10': 'Bernardo', 'POR-11': 'João Félix', 'POR-12': 'José Sá', 'POR-15': 'João Neves', 'POR-21': 'Rúben Neves', 'POR-22': 'Rui Silva', 'POR-24': 'Samú Costa', 'POR-25': 'Nuno Mendes', 'POR-26': 'F. Conceição', 'ESP-4': 'Eric García', 'ESP-13': 'Joan Garcia', 'ESP-8': 'Fabián', 'ESP-17': 'Nico W.', 'ESP-9': 'Gavi', 'ESP-19': 'Lamine Yamal', 'NED-10': 'Memphis', 'FRA-19': 'Theo', 'FRA-21': 'L. Hernandez', 'ARG-6': 'Li. Martínez', 'ARG-22': 'L. Martínez', 'ARG-23': 'E. Martínez', 'ARG-17': 'G. Simeone', 'ENG-13': 'D. Henderson', 'ENG-14': 'J. Henderson', 'ENG-24': 'R. James' };
/** what goes on the back of the shirt and in the match graphics */
export function shirtName(id: string, name: string) { if (SHORT[id]) return SHORT[id]; const w = name.split(' '); const i = w.findIndex((x, k) => k > 0 && /^(van|de|De|Mac|Lo|Ter)$/.test(x)); return i > 0 ? w.slice(i).join(' ') : w[w.length - 1]; }

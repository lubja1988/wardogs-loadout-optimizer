export const SEASON_3_MECHANICS = [
  {
    id: 'multiplicative',
    number: '01',
    title: 'Multiplikative Modifikatoren vs. Ingame-Texte',
    summary:
      'Rückstoß-, Streuungs- und Sway-Werte wirken multiplikativ. Verbale Ingame-Beschreibungen („moderate reduction“) sind teils irreführend – zwei Aufsätze mit identischem Text können in den Spieldaten spürbar andere Prozentwerte und ADS-Strafen haben.',
    keyTakeaway:
      'Immer auf die ausgelesenen Prozentwerte & den Waffen-Fit achten statt auf pauschale Beschreibungstexte.',
  },
  {
    id: 'ads-vs-recoil',
    number: '02',
    title: 'ADS vs. Rückstoß, Shift-Stabilisierung & Screen Shake',
    summary:
      'Das Halten der Umschalttaste (Shift) stabilisiert die ersten 4–5 Schüsse. Wer sicher zielt, spart sich auf gutmütigen Gewehren schwere Griffe oder nutzt Angled Grips (AFG/Mini) für schnelleres ADS. Auf Automatikwaffen ab 3x Zoom sorgt starkes visuelles Wackeln („Screen Shake“) für Probleme – 1.2x bis 2.5x sind Standard.',
    keyTakeaway:
      'RVG ist AR-Allrounder (ADS-Bonus), TDG glänzt auf schnellen SMGs, Zoom ≥ 3x nur für Einzelfeuer/DMR.',
  },
  {
    id: 'muzzles-economy',
    number: '03',
    title: 'Schalldämpfer, Tracer-Falle & Verlustrisiko',
    summary:
      'Da gekaufte Aufsätze in WARDOGS beim Tod verloren gehen, optimiert die Community auf Wirtschaftlichkeit und Gewicht. Wichtig: Alle regulären Munitionstypen außer Hollow Point (HP) fliegen als Leuchtspur (Tracer) und verraten trotz Schalldämpfer die Position – bei bis zu 0,72 kg Zusatzgewicht und 2 Rucksack-Slots.',
    keyTakeaway:
      'Schwere 60er/75er-Trommelmagazine auf ARs meiden (drücken Rückstoß & Tempo); Gewicht niedrig halten.',
  },
  {
    id: 'ammo-types',
    number: '04',
    title: 'Munitionswahl: FMJ, AP und HP',
    summary:
      'FMJ ist der verlässliche Allround-Standard. AP-Munition (Armor Piercing) verkürzt gegen gepanzerte Ziele die Trefferzahl (z. B. konsistente 3-Shot-Brustkills bei .308/7.62x54R DMRs). HP (Hollow Point) ist die einzige Munition ohne Tracer und liefert extremen Schaden auf ungeschützte Hals-, Becken- und Beinzonen.',
    keyTakeaway:
      'FMJ als Standard, AP gegen gepanzerte Squads, HP für Flanken (ohne Tracer) & Bein-/Becken-Treffer.',
  },
];

export const SLOT_META_GUIDE_ROWS = [
  {
    slot: 'Optik (Nahbereich)',
    favorites: 'Compact T-2, Compact P-1, Holographic Sight, Kobra Reflex',
    effectAndUse:
      '1.2x Zoom; verbessertes ADS-Handling; Holo mildert subjektiv visuelles Wackeln im Dauerfeuer.',
    tradeOff: 'Feste Nullung; begrenzte Zielerkennung auf große Distanz.',
  },
  {
    slot: 'Optik (Allround)',
    favorites: 'Tricon 1.5x Compact Prism, CQ-2x Prism, 2.5x Combat Optic',
    effectAndUse:
      'Beste Balance aus Übersicht und Reichweite bis ~200 m; Tricon 1.5x gilt auf Reddit als Top-Allzweckvisier.',
    tradeOff: 'Tricon & 2.5x bringen leichte bis moderate ADS-Strafe; belegen 2 Rucksack-Slots.',
  },
  {
    slot: 'Optik (DMR / Range)',
    favorites: '3x Tactical Prism, 4x Elcan Spectr, 4x Prism + Reflex, 1x–6x LPVO, 6x Precision',
    effectAndUse:
      'Saubere Zielidentifikation auf 100–400 m; Spectr 4x und 4x Prism + Reflex bieten Backup-Nahvisier.',
    tradeOff: 'Starkes Screen Shake bei schnellem Dauerfeuer; spürbare ADS-Strafe.',
  },
  {
    slot: 'Vordergriff (Vertical)',
    favorites: 'RVG Vertical Foregrip, TDG Vertical, Rubberized Foregrip',
    effectAndUse:
      'RVG wegen ADS-Bonus auf ARs geschätzt; TDG für maximale Dämpfung (SMGs/FAL); Rubberized schont ADS.',
    tradeOff: 'TDG bremst das ADS-Tempo auf schweren Gewehren spürbar ab.',
  },
  {
    slot: 'Vordergriff (Angled)',
    favorites: 'AFG Angled Foregrip, Angled Tactical Foregrip, Mini Angled Foregrip',
    effectAndUse: 'Verbessert horizontale Kontrolle und schont bzw. beschleunigt das ADS-Handling.',
    tradeOff: 'Geringere vertikale Rückstoßdämpfung als reine Vertical Grips.',
  },
  {
    slot: 'Mündung (Brake)',
    favorites: 'TopComp Brake, 3-Chamber Brake, Hexagon Brake, Constrictor Brake',
    effectAndUse:
      'TopComp & 3-Chamber dämpfen stark vertikal, Hexagon dämpft horizontal; Constrictor für .308 / 7.62-Präzision.',
    tradeOff: 'Höhere Lautstärke und Mündungsfeuer; leichte ADS-Strafe.',
  },
  {
    slot: 'Mündung (Suppressor)',
    favorites: 'RC-556 Suppressor, AR Multi-Caliber, AMP-9 9x19, BMR-308 Suppressor',
    effectAndUse:
      'Dämpft Geräusch und Mündungsblitz, reduziert Streuung sowie leichten Rückstoß.',
    tradeOff:
      'Hohes Gewicht (bis 0,72 kg), ADS-Malus, teuer bei Verlust; Tracer bleiben außer bei HP sichtbar.',
  },
];

export const WEAPON_META_GUIDES = {
  /* ---------------- ASSAULT RIFLES ---------------- */
  'id.item.wepn_033': {
    weaponIdLower: 'id.item.wepn_033',
    tierBadge: 'A-Tier (Gratis-Starter)',
    tierTone: 'a',
    roleLabel: 'Kostenlose Budget-AR · Beste Starter-Visierung',
    verdict:
      'Unter den drei kostenlosen 5.56-Startergewehren die klare Empfehlung zum Geldsparen dank sauberster Iron Sights.',
    highlights: [
      'Teilt sich exakte Basiswerte (28 DMG, 700 RPM, Semi/Burst) mit A-91 und KH-2002.',
      'Keine Optiken, Griffe oder Mündungen montierbar – Verlustrisiko bei Tod gleich Null.',
      'Lieber bei kompakten 20er/30er-STANAG-Magazinen bleiben statt schwerer 60er-Mags (1,01 kg + Recoil-Malus).',
    ],
    caution: 'Kein Vollautomatik-Modus und keine Aufsatz-Slots abseits von Magazinen.',
    ammo: { primary: 'FMJ', note: 'FMJ als günstiger Standard zum Farmen von Geld & Leveln.' },
    recommendedSummary: {
      sight: 'Offene Visierung (sauberste Starter-Iron-Sights)',
      muzzle: 'Nicht montierbar',
      underbarrel: 'Nicht montierbar',
      magazine: 'STANAG 20 / 30 RND (keine 60er-Mags)',
    },
    preferredMatchers: {},
    favoriteKeywords: [],
  },
  'id.item.a91': {
    weaponIdLower: 'id.item.a91',
    tierBadge: 'B-Tier (Gratis-Starter)',
    tierTone: 'b',
    roleLabel: 'Kostenlose Fraktions-Starter-AR',
    verdict:
      'Identische Werte wie Bushmaster M17S, aber ohne Aufsatz-Slots – im Budget-Vergleich hinter der M17S.',
    highlights: [
      '0 $ Risiko bei Verlust; solide 5.56x45mm-Basis für frühe Runden.',
      'Keine Optiken, Vordergriffe oder Mündungen montierbar.',
      'Mit 20er/30er-Magazinen spielbar; schwere 60er-Magazine verschlechtern Handling & Rückstoß.',
    ],
    caution:
      'Wird von der Community meist zugunsten der M17S (bessere Iron Sights) oder AK74 übersprungen.',
    ammo: { primary: 'FMJ', note: 'FMJ als günstiger Standard.' },
    recommendedSummary: {
      sight: 'Nicht montierbar',
      muzzle: 'Nicht montierbar',
      underbarrel: 'Nicht montierbar',
      magazine: 'Standard 30 RND',
    },
    preferredMatchers: {},
    favoriteKeywords: [],
  },
  'id.item.kh2002': {
    weaponIdLower: 'id.item.kh2002',
    tierBadge: 'C-Tier (Gratis-Starter)',
    tierTone: 'c',
    roleLabel: 'Kostenlose Fraktions-Starter-AR',
    verdict:
      'Zahlenmäßig identisch zu M17S & A-91, wird in Guides wegen stark sichtblockierender Iron Sights aber gemieden.',
    highlights: [
      'Gleiche 5.56-Plattformwerte (28 DMG, 700 RPM, Semi/Burst), aber unübersichtliche offene Visierung.',
      'Keine Optiken, Griffe oder Mündungen montierbar – so früh wie möglich auf AK74 oder M17S wechseln.',
    ],
    caution: 'Eingeschränktes Sichtfeld über Kimme & Korn bei Folgeschüssen.',
    ammo: { primary: 'FMJ', note: 'FMJ bis zum Wechsel auf AK74/T-21.' },
    recommendedSummary: {
      sight: 'Nicht montierbar',
      muzzle: 'Nicht montierbar',
      underbarrel: 'Nicht montierbar',
      magazine: 'Standard 30 RND',
    },
    preferredMatchers: {},
    favoriteKeywords: [],
  },
  'id.item.ak74m': {
    weaponIdLower: 'id.item.ak74m',
    tierBadge: 'A-Tier (Preis-Leistung)',
    tierTone: 'a',
    roleLabel: 'Budget-Allrounder · Früh verfügbar',
    verdict:
      'Auf Reddit der Preis-Leistungs-Standard für Start & Mid-Game: sehr kontrollierbar auf 100–200 m und Munition leicht plünderbar.',
    highlights: [
      'Schlägt die T-21 auf 100–200 m in der Kontrollierbarkeit und funktioniert sogar minimal gemoddet zuverlässig.',
      'Ein 5.45-Suppressor (PBS-4 / TGP-A) gilt auf Reddit als echter „Game Changer“ für die Plattform.',
      'Für mittlere bis weite Distanzen: 1.5x Tricon oder 2.5x Combat Optic + RVG / Angled Tactical Foregrip.',
    ],
    caution:
      '60er- und 75er-Trommelmagazine meiden – sie verschlechtern Rückstoß, ADS und Gewicht deutlich.',
    ammo: {
      primary: 'FMJ',
      note: '5.45mm FMJ reichlich bei Gegnern plünderbar; AP gegen gepanzerte Trupps.',
    },
    recommendedSummary: {
      sight: 'Tricon 1.5x / 2.5x Combat Optic (oder Iron Sights)',
      muzzle: 'PBS-4 / TGP-A Suppressor',
      underbarrel: 'RVG Vertical oder Angled Tactical Foregrip',
      magazine: 'AK74 30 RND (keine 60er/75er Drums)',
    },
    preferredMatchers: {
      sight: ['id.item.sght_026', 'id.item.opt_08', 'tricon 1.5x', '2.5x combat'],
      muzzle: ['id.item.mzl_09', 'id.item.mzl_10', 'pbs-4', 'tgp-a'],
      underbarrel: ['id.item.fgrp_006', 'id.item.fgrp_017', 'rvg', 'angled tactical'],
      magazine: ['ak74 30 rnd', '30 rnd'],
    },
    favoriteKeywords: ['tricon', '2.5x combat', 'pbs-4', 'tgp-a', 'rvg', 'angled tactical'],
  },
  'id.item.tar21': {
    weaponIdLower: 'id.item.tar21',
    tierBadge: 'A-Tier (Geheimtipp)',
    tierTone: 'a',
    roleLabel: 'Budget-High-DPS AR',
    verdict:
      'Eine der am stärksten unterschätzten ARs: DPS fast auf M4-Niveau bei deutlich geringerem Verlustrisiko.',
    highlights: [
      'Braucht im Gegensatz zur AK74 zwingend frühe Aufsätze (Vertical Grip + Mündung), um den spürbaren Basisrückstoß zu bändigen.',
      'Community-Kniff für aggressive Spieler: Vertical Grip + Suppressor/TopComp gepaart mit dem leichten 20-Schuss-Magazin für M4-Handling.',
      '1.5x bis 2.5x Optik hält das Zielbild im Dauerfeuer ruhig.',
    ],
    caution: 'Ohne Vordergriff und Mündungsbremse spürbar unruhiger als AK74 oder M4.',
    ammo: { primary: 'FMJ', note: 'FMJ als Standard; AP gegen schwere Panzerung.' },
    recommendedSummary: {
      sight: 'Tricon 1.5x / 2.5x Combat Optic',
      muzzle: 'TopComp Brake oder RC-556 Suppressor',
      underbarrel: 'RVG Vertical Foregrip',
      magazine: 'STANAG 20 RND (Handling-Kniff) oder 30 RND',
    },
    preferredMatchers: {
      sight: ['id.item.sght_026', 'id.item.opt_08', 'tricon 1.5x'],
      muzzle: ['id.item.muzl_014', 'id.item.muzl_032', 'topcomp', 'rc-556'],
      underbarrel: ['id.item.fgrp_006', 'id.item.fgp_02', 'rvg'],
      magazine: ['id.item.stanagmagazine20rd', 'id.item.stanagmagazine', '20 rnd'],
    },
    favoriteKeywords: ['tricon', '2.5x combat', 'topcomp', 'rc-556', 'rvg', '20 rnd'],
  },
  'id.item.wepn_029': {
    weaponIdLower: 'id.item.wepn_029',
    tierBadge: 'S-Tier (Laser-Favorit)',
    tierTone: 's',
    roleLabel: 'Kult-AR · Nahezu null Horiz. Rückstoß',
    verdict:
      'Genießt auf Reddit Kultstatus und wird von vielen Veteranen sogar der M4 vorgezogen – voll gemoddet ein echter Laser.',
    highlights: [
      'Nahezu kein horizontaler Rückstoß ab Werk → du kannst kompromisslos auf vertikale Dämpfung stapeln.',
      'Serienmäßig bereits mit 35-Schuss-Magazinen ausgestattet (50er meist unnötig schwer).',
      'Spieler mit starker Mauskontrolle spielen sie alternativ auf maximales ADS mit Angled Tactical Foregrip.',
    ],
    ammo: { primary: 'FMJ', note: '5.56mm FMJ Standard; AP gegen High-Tier-Rüstungen.' },
    recommendedSummary: {
      sight: 'Tricon 1.5x / 2.5x Combat Optic',
      muzzle: 'RC-556 Suppressor oder vertikale 5.56 Brake (TopComp/Orpheus)',
      underbarrel: 'RVG Vertical (oder Angled Tactical für ADS)',
      magazine: 'Galil 35 RND Standard',
    },
    preferredMatchers: {
      sight: ['id.item.sght_026', 'id.item.opt_08', 'tricon 1.5x'],
      muzzle: ['id.item.muzl_032', 'id.item.muzl_014', 'rc-556', 'topcomp'],
      underbarrel: ['id.item.fgrp_006', 'id.item.fgp_02', 'rvg'],
      magazine: ['35 rnd'],
    },
    favoriteKeywords: ['tricon', '2.5x combat', 'rc-556', 'topcomp', 'orpheus', 'rvg', 'angled tactical'],
  },
  'id.item.m4': {
    weaponIdLower: 'id.item.m4',
    tierBadge: 'S-Tier (Referenz-AR)',
    tierTone: 's',
    roleLabel: 'Komplettester Allrounder · Top-DPS',
    verdict:
      'Vereint hohe Feuerrate (800 RPM), sauberes Einzelfeuer und ruhiges Dauerfeuer – das ausgewogenste Allround-Paket.',
    highlights: [
      'Klassisches Reddit-Meta: RVG Vertical Foregrip + RC-556 Suppressor + Tricon 1.5x oder CQ-2x gegen Screen Shake.',
      'Solo-/Budget-Alternative (MMOexp): 2.5x Optik als Kern, Suppressor nur optional und Griff nur bei Bedarf, um Gewicht & Verlustkosten klein zu halten.',
      'Profi-Tipp: Feuermodus-Wechsel auf eine Maustaste legen und auf mittlere Distanz im Semi-Auto präzise Einzelschüsse setzen.',
    ],
    caution: 'Nicht mit unnötigem Gewicht (60er-Mag + schwerster Suppressor) überladen.',
    ammo: { primary: 'FMJ', note: 'FMJ im Alltag, AP gegen gepanzerte Squads.' },
    recommendedSummary: {
      sight: 'Tricon 1.5x / CQ-2x / 2.5x Combat Optic',
      muzzle: 'RC-556 Suppressor (oder TopComp Brake)',
      underbarrel: 'RVG Vertical (oder AFG / Angled Tactical)',
      magazine: 'STANAG 30 RND (keine 60er-Mags)',
    },
    preferredMatchers: {
      sight: ['id.item.sght_026', 'id.item.sght_028', 'id.item.opt_08', 'tricon 1.5x'],
      muzzle: ['id.item.muzl_032', 'id.item.muzl_014', 'rc-556'],
      underbarrel: ['id.item.fgrp_006', 'id.item.fgp_03', 'rvg', 'afg'],
      magazine: ['id.item.stanagmagazine', '30 rnd'],
    },
    favoriteKeywords: ['tricon', 'cq-2x', '2.5x combat', 'rc-556', 'rvg', 'afg', 'angled tactical'],
  },
  'id.item.wepn_037': {
    weaponIdLower: 'id.item.wepn_037',
    tierBadge: 'S-Tier (Season 3 Buff)',
    tierTone: 's',
    roleLabel: '7.62x39mm Allround-König · Bis ~100 m',
    verdict:
      'Nach dem Season-3-Rückstoßbuff und Liegend-Bugfix laut Games.gg der beste Allround-Kauf vor der doppelt so teuren FAL.',
    highlights: [
      'Enorme 7.62x39mm-Durchschlagskraft bei 800 RPM – spielt sich bis ~100 m wie eine überschwere CQC-Maschine.',
      'Reddit-Setup gegen seitliche Streuung: AFG Angled Foregrip + Tricon 1.5x Compact Prism + Mündungsbremse/SRD762TI-QD.',
      'Späte Mündungs-Unlocks (Assault Lvl 30+) einplanen; Munition im Feld nur mit SKS geteilt.',
    ],
    caution: 'Munition seltener bei Gegnern plünderbar als 5.56/5.45; späte Mündungs-Freischaltung.',
    ammo: {
      primary: 'FMJ',
      note: '7.62x39mm FMJ stark gegen mittlere Rüstung; genügend Reserve einpacken.',
    },
    recommendedSummary: {
      sight: 'Tricon 1.5x Compact Prism Scope',
      muzzle: 'Cross Rifle / Clutch Lok Brake oder SRD762TI-QD',
      underbarrel: 'AFG Angled Foregrip',
      magazine: 'Standard 28 RND',
    },
    preferredMatchers: {
      sight: ['id.item.sght_026', 'tricon 1.5x'],
      muzzle: ['id.item.muzl_067', 'id.item.muzl_069', 'id.item.muzl_068', 'constrictor'],
      underbarrel: ['id.item.fgp_03', 'afg'],
      magazine: ['28'],
    },
    favoriteKeywords: ['tricon', 'afg', 'cross rifle', 'clutch lok', 'srd762', 'constrictor'],
  },
  'id.item.wepn_030': {
    weaponIdLower: 'id.item.wepn_030',
    tierBadge: 'S-Tier · Umstritten',
    tierTone: 'contested',
    roleLabel: '.308 Battle Rifle · Influencer vs. Reddit',
    verdict:
      'Brutaler .308-Schaden (durchschlägt sogar Beton), auf Reddit aber wegen Preis ($6.000), Rückstoß und Recon-Mündungs-Locks stark umstritten.',
    highlights: [
      'Über 50 m konsequent im Einzelfeuer (Tap-Fire) schießen – Vollautomatik nur im direkten Nahkampf zünden.',
      'Maximale vertikale Dämpfung stapeln: TDG Vertical Foregrip + AR Multi-Caliber Suppressor (solange Recon-Brakes noch gesperrt sind).',
      'Optik: 1.5x–2.5x für Kontrolle (oder 3x/4x für reine Tap-Fire-Spieler).',
    ],
    caution:
      'Effektive .308-Mündungsbremsen erfordern hohe Recon-Level, das 30er-Magazin erst Assault Level 50.',
    ammo: {
      primary: 'AP / HP',
      note: '.308 FMJ/AP für Durchschlagskraft; Verlustrisiko bei $6.000 Basispreis hoch.',
    },
    recommendedSummary: {
      sight: '2.5x Combat Optic (oder 1.5x/2x bei Recoil-Problemen)',
      muzzle: 'AR Multi-Caliber Suppressor (oder .308 Brake)',
      underbarrel: 'TDG Vertical Foregrip',
      magazine: 'FAL 20 RND (30er erst auf Lvl 50)',
    },
    preferredMatchers: {
      sight: ['id.item.opt_08', 'id.item.sght_026', '2.5x combat', 'tricon'],
      muzzle: ['id.item.mzl_07', 'id.item.muzl_030', 'ar multi-caliber', 'three port'],
      underbarrel: ['id.item.fgp_02', 'tdg vertical'],
      magazine: ['20 rnd'],
    },
    favoriteKeywords: ['tdg', 'ar multi-caliber', 'three port', '2.5x combat', 'tricon', '3x tactical'],
  },

  /* ---------------- SMGs ---------------- */
  'id.item.wepn_031': {
    weaponIdLower: 'id.item.wepn_031',
    tierBadge: 'C-Tier (Übergang)',
    tierTone: 'c',
    roleLabel: 'Einsteiger-SMG · 53er Magazin',
    verdict:
      'Schwächste SMG der Klasse (nur 700 RPM – 33 % bis 71 % langsamer als die Spitze). Nur zum Überbrücken bis zur AMP-9.',
    highlights: [
      'Einziger Pluspunkt ist das serienmäßige 53-Schuss-Magazin, das Fehlschüsse verzeiht.',
      'Keine Griff- oder Mündungs-Slots – Geld sparen, maximal ein simples 1.2x-Visier nutzen und rasch zur AMP-9 wechseln.',
    ],
    caution: 'Verliert direkte Nahkampf-Duelle gegen AMP-9, Super-45 und ARs.',
    ammo: { primary: 'FMJ', note: 'Günstige 9mm FMJ zum Hochleveln nutzen.' },
    recommendedSummary: {
      sight: 'Schlichtes 1.2x Reflexvisier',
      muzzle: 'Nicht montierbar',
      underbarrel: 'Nicht montierbar',
      magazine: '53 RND Standard',
    },
    preferredMatchers: {
      sight: ['id.item.basicreddot', 'id.item.sght_009', 'compact t-2', 'kobra'],
    },
    favoriteKeywords: ['compact', 'kobra', 'holographic'],
  },
  'id.item.smg_03': {
    weaponIdLower: 'id.item.smg_03',
    tierBadge: 'B- / C-Tier',
    tierTone: 'b',
    roleLabel: '9mm Allround-SMG · 800 RPM',
    verdict:
      'Engere Grundstreuung als die AMP-9, aber im Nahkampf langsamer und auf mittlere Distanz gegen ARs unterlegen.',
    highlights: [
      'Bewährtes Reddit-Setup: Kobra Reflex + Vertical Foregrip gegen den spürbaren Rückstoß + PP-19-01 Vityaz 9x19 Suppressor.',
      'Möglichst früh vom kleinen 10er-Startmagazin auf 30er-Magazin oder 50er-Drum upgraden.',
      'AP-Munition hilft gegen gepanzerte Ziele im Nahbereich.',
    ],
    ammo: { primary: 'AP', note: 'Reddit-Empfehlung: 9mm AP gegen Rüstung im Nahkampf.' },
    recommendedSummary: {
      sight: 'Kobra Reflex',
      muzzle: 'PP-19-01 Vityaz 9x19 Suppressor',
      underbarrel: 'TDG / RVG Vertical Foregrip',
      magazine: 'PP-19 Vityaz 30 RND (oder 50er Drum)',
    },
    preferredMatchers: {
      sight: ['id.item.sght_009', 'kobra'],
      muzzle: ['id.item.muzl_053', 'vityaz 9x19 suppressor'],
      underbarrel: ['id.item.fgp_02', 'id.item.fgrp_006', 'tdg', 'rvg'],
      magazine: ['30 rnd', '50 rnd'],
    },
    favoriteKeywords: ['kobra', 'vityaz 9x19 suppressor', 'tdg', 'rvg', '30 rnd'],
  },
  'id.item.wepn_028': {
    weaponIdLower: 'id.item.wepn_028',
    tierBadge: 'B- / C-Tier (Nach Nerfs)',
    tierTone: 'b',
    roleLabel: '9mm SMG · Ruhige Flugbahn, aber schwer',
    verdict:
      'Jenseits von 50 m ruhiger als die AMP-9, aber nach Balance-Nerfs fast so schwer wie eine AR und durch den Lvl-25-Magazin-Lock gebremst.',
    highlights: [
      'Hohes Grundgewicht erschwert leichte T3-Rüstungs-Builds für Sanitäter.',
      'Bis zum 30-Schuss-Magazin (Medic Lvl 25) ersatzweise mehrere 20er-Magazine einpacken.',
      'Mit Vertical Foregrip, QD-5 Suppressor für Flanken und 1.2x/1.5x-Visier solide spielbar.',
    ],
    caution: 'Gewichtsnachteil gegenüber der 1,4 kg leichten AMP-9.',
    ammo: { primary: 'FMJ', note: '9mm FMJ oder AP für CQC-Flanken.' },
    recommendedSummary: {
      sight: '1.2x Reflex oder Tricon 1.5x',
      muzzle: 'QD-5 Suppressor',
      underbarrel: 'TDG / RVG Vertical Foregrip',
      magazine: 'MP5 30 RND (ab Medic Lvl 25)',
    },
    preferredMatchers: {
      sight: ['id.item.sght_026', 'id.item.basicreddot', 'tricon 1.5x', 'compact t-2'],
      muzzle: ['id.item.muzl_058', 'qd-5 suppressor'],
      underbarrel: ['id.item.fgp_02', 'id.item.fgrp_006', 'tdg', 'rvg'],
      magazine: ['30 rnd'],
    },
    favoriteKeywords: ['qd-5', 'tricon', 'compact', 'tdg', 'rvg', '30 rnd'],
  },
  'id.item.mp9': {
    weaponIdLower: 'id.item.mp9',
    tierBadge: 'S- / A-Tier (Preis-Leistung)',
    tierTone: 's',
    roleLabel: '1,4 kg Leichtgewicht-Meta · 900 RPM',
    verdict:
      'Klarer Community-Liebling vor dem Endgame: Mit 1,4 kg die einzige echte Leichtgewicht-SMG – voll gemoddet ein Laser bis ~55 m.',
    highlights: [
      'Dank blitzschnellem SMG-ADS verkraftet sie problemlos einen schweren Vertical Foregrip (TDG oder RVG), was ihren kletternden Rückstoß komplett zähmt.',
      'An der Mündung möglichst schnell vom Eclipse Flash Hider auf den AMP-9 9x19 Suppressor (-6 % Vert. Recoil) wechseln.',
      '30er-Magazin oder 50er-Drum sind ideal; HP-Flanker setzen alternativ auf mehrere leichte 20er-Magazine.',
    ],
    ammo: {
      primary: 'HP',
      note: 'HP für Flanken ohne Tracer (mit 20er Mags) oder FMJ/AP mit 30er/50er Mag.',
    },
    recommendedSummary: {
      sight: 'Compact P-1 Red Dot oder Tricon 1.5x',
      muzzle: 'AMP-9 9x19 Suppressor',
      underbarrel: 'TDG Vertical Foregrip (früh: AFG)',
      magazine: 'AMP-9 30 RND oder 50 RND Drum',
    },
    preferredMatchers: {
      sight: ['id.item.sght_038', 'id.item.sght_026', 'compact p-1', 'tricon 1.5x'],
      muzzle: ['id.item.muzl_051', 'amp-9 9x19 suppressor'],
      underbarrel: ['id.item.fgp_02', 'id.item.fgrp_006', 'tdg', 'afg'],
      magazine: ['30 rnd', '50 rnd'],
    },
    favoriteKeywords: ['compact p-1', 'tricon', 'amp-9 9x19', 'tdg', 'rvg', 'afg', '30 rnd', '50 rnd'],
  },
  'id.item.vector': {
    weaponIdLower: 'id.item.vector',
    tierBadge: 'S-Tier (CQC-König)',
    tierTone: 's',
    roleLabel: 'Endgame-SMG · 1.200 RPM · .45 ACP',
    verdict:
      'Unangefochtene Spitze der SMG-Meta: 1.200 RPM, starker .45-ACP-Rüstungsschaden und praktisch kein spürbarer Rückstoß.',
    highlights: [
      '36 % höherer Rüstungsschaden als 9mm FMJ bei 33 % höherer Feuerrate als die AMP-9.',
      'Bewährtes SMG-Muster: 1.2x Nahbereichsvisier + TDG/RVG Vertical Foregrip + Suppressor + 30er/40er Magazin.',
      'Konsequent für enge Häuser- und Objektkämpfe unter 50 m spielen.',
    ],
    caution:
      'Starker Schadensabfall ab 50–80 m (unter 70 % Restschaden jenseits von 100 m) und hohes Verlustrisiko.',
    ammo: {
      primary: 'FMJ',
      note: '.45 ACP FMJ/AP schreddert Rüstung im Nahkampf; HP für komplett tracerlose Flanken.',
    },
    recommendedSummary: {
      sight: '1.2x Reflex / Holographic Sight',
      muzzle: 'Suppressor (SG/GOL Multi-Caliber) oder Ghost LITE Brake',
      underbarrel: 'TDG / RVG Vertical Foregrip',
      magazine: 'Super-45 30 RND oder 40 RND Drum',
    },
    preferredMatchers: {
      sight: ['id.item.eotechholosight', 'id.item.basicreddot', 'id.item.sght_038', 'holographic'],
      muzzle: ['id.item.mzl_05', 'id.item.mzl_04', 'id.item.muzl_047', 'suppressor'],
      underbarrel: ['id.item.fgp_02', 'id.item.fgrp_006', 'tdg', 'rvg'],
      magazine: ['30 rnd', '40 rnd'],
    },
    favoriteKeywords: ['holographic', 'compact', 'tdg', 'rvg', 'suppressor', 'ghost lite', '30 rnd', '40 rnd'],
  },

  /* ---------------- DMRs ---------------- */
  'id.item.sks': {
    weaponIdLower: 'id.item.sks',
    tierBadge: 'B- / C-Tier (Budget-DMR)',
    tierTone: 'c',
    roleLabel: 'Frühe Recon-DMR · Bipod-Pflicht',
    verdict:
      'Trotz kleiner Season-3-Buffs Schlusslicht der DMRs wegen Einzelpatronen-Nachladen und geringerem Rüstungsschaden.',
    highlights: [
      'SKS Bipod ist absolute Pflicht – eliminiert laut Reddit liegend praktisch den gesamten Rückstoß.',
      'Ideal als günstige Support-DMR auf weite Distanz (bis 500 m) mit 6x Precision Rifle Scope.',
      'HP-Munition für schnelle Kills auf ungeschützte Hals-, Becken- und Beinzonen.',
    ],
    caution:
      'Einzelpatronen-Nachladen ohne Wechselmagazin macht sie in engen Gefechten verwundbar.',
    ammo: {
      primary: 'HP',
      note: 'HP für hohe Wirkung auf ungeschützte Trefferzonen (und ohne Tracer).',
    },
    recommendedSummary: {
      sight: '6x Precision Rifle Scope',
      muzzle: 'Hexagon 762 Suppressor / DTK-1 Brake',
      underbarrel: 'SKS Bipod (Pflicht)',
      magazine: 'SKS Extended Mag (20 RND)',
    },
    preferredMatchers: {
      sight: ['id.item.sght_031', '6x precision'],
      muzzle: ['id.item.mzl_08', 'id.item.muzl_028', 'hexagon 762', 'dtk-1'],
      underbarrel: ['id.item.fgrp_010', 'sks bipod'],
      magazine: ['id.item.sksextendedmag', '20'],
    },
    favoriteKeywords: ['6x precision', 'sks bipod', 'hexagon 762', 'dtk-1'],
  },
  'id.item.svdm': {
    weaponIdLower: 'id.item.svdm',
    tierBadge: 'S-Tier (Preis-Leistung)',
    tierTone: 's',
    roleLabel: 'Mobile Flanken-DMR · Season-3-Gewinner',
    verdict:
      'Bestes Preis-Leistungs-Verhältnis unter den starken DMRs in Season 3: 1-Shot ohne Helm, 2-Shot durch Lvl-3-Helme, 3-Shot-Brust mit AP.',
    highlights: [
      'Pflicht-Upgrade: Wechsel vom 5-Schuss- auf das 10-Schuss-Magazin (trotz 2 Rucksack-Slots).',
      'Hat keine Griffschiene (nur Bipod) und mehr Sway als die BMR-308 – aktiv positionieren, aber nicht starr liegend verharren (Sniper-Ziel!).',
      'Optiken: 3x Tactical Prism, 1x–6x LPVO oder 6x Precision Scope.',
    ],
    caution: 'Langsameres ADS und mehr Sway als die BMR-308; keine Vordergriffe montierbar.',
    ammo: {
      primary: 'AP / HP',
      note: 'AP für konstante 3-Tap-Brustkills gegen Rüstung; HP für 1–2-Tap-Hals-/Beckenschüsse.',
    },
    recommendedSummary: {
      sight: '3x Tactical Prism / 1x–6x LPVO / 6x Precision',
      muzzle: 'SVD 7.62x54R Brake oder Hexagon 762 Suppressor',
      underbarrel: 'SVD Bipod',
      magazine: 'SVDM 10 RND Standard (Pflicht statt 5er)',
    },
    preferredMatchers: {
      sight: ['id.item.sght_029', 'id.item.sght_011', 'id.item.sght_031', '3x tactical', 'lpvo'],
      muzzle: ['id.item.mzl_08', 'id.item.muzl_040', 'hexagon 762', 'svd 7.62'],
      underbarrel: ['id.item.fgrp_011', 'svd bipod'],
      magazine: ['id.item.svdmmagazine', '10'],
    },
    favoriteKeywords: ['3x tactical', 'lpvo', '6x precision', 'svd bipod', 'hexagon 762', 'svd 7.62'],
  },
  'id.item.rfb': {
    weaponIdLower: 'id.item.rfb',
    tierBadge: 'S-Tier (Creator- & Allround-König)',
    tierTone: 's',
    roleLabel: 'Bullpup-.308 DMR · Griffschiene & schnelles ADS',
    verdict:
      'Erklärter Favorit großer Creator & Reddit: Dank Picatinny-Schiene mit echten Vordergriffen und schnellem ADS auch stehend extrem tödlich.',
    highlights: [
      'Struktureller Vorteil gegen SVD/M14: akzeptiert echte Vertical Foregrips, 10er-Mags belegen nur 1 Slot, durchschlägt fast alle Fahrzeugscheiben (außer Havoc).',
      'Community-Tipp: Die 20-Schuss-Magazine der FAL passen direkt auf die BMR-308!',
      'BMR-308 Suppressor (-5 % Vert. Recoil) + Vertical Foregrip + mittlere 2x–4x Optik (2.5x Combat / 4x Spectr).',
    ],
    caution: 'Akzeptiert bauartbedingt keine extremen 6x–10x Long-Range-Sniper-Scopes.',
    ammo: {
      primary: 'AP / HP',
      note: 'HP auf offenem Feld für 2-Tap-Beintreffer; .308 AP gegen gepanzerte Squads (3-Tap-Brust).',
    },
    recommendedSummary: {
      sight: '2.5x Combat Optic oder 4x Elcan Spectr (2x–4x)',
      muzzle: 'BMR-308 Suppressor (oder Three Port Brake)',
      underbarrel: 'RVG / TDG Vertical Foregrip',
      magazine: 'FAL 20 RND Magazine (Community-Tipp)',
    },
    preferredMatchers: {
      sight: ['id.item.opt_08', 'id.item.4xelcanspectr', 'id.item.sght_029', '2.5x combat', 'elcan'],
      muzzle: ['id.item.muzl_056', 'id.item.muzl_030', 'bmr-308 suppressor', 'three port'],
      underbarrel: ['id.item.fgrp_006', 'id.item.fgp_02', 'rvg', 'tdg'],
      magazine: ['20 rnd'],
    },
    favoriteKeywords: ['2.5x combat', 'elcan', '3x tactical', 'bmr-308 suppressor', 'rvg', 'tdg', '20 rnd'],
  },
  'id.item.wepn_034': {
    weaponIdLower: 'id.item.wepn_034',
    tierBadge: 'S-Tier (Papier) · Umstritten',
    tierTone: 'contested',
    roleLabel: 'Vollauto-.308 DMR · Bipod-Pflicht',
    verdict:
      'Führt das Season-3-Schadensranking an, wird auf Reddit ohne Zweibein aber wegen heftigem Kick und $7.400 Preis meist abgelehnt.',
    highlights: [
      '„Ohne Bipod tritt sie wie ein Maultier“ – der M14 Bipod ist Pflicht und beruhigt den Rückstoß schlagartig.',
      'Im Vollautomatik-Stehen klar unterlegen gegen Galil/M4; Stärke liegt im gestützten Einzelfeuer.',
      '30-Schuss-Magazin ist das begehrte Grind-Ziel; dazu 2.5x–4x Optik + .30 Cal Brake oder Suppressor.',
    ],
    caution:
      'Ohne Bipod extrem unruhig und im Preis-Leistungs-Vergleich klar hinter BMR-308 und SVD.',
    ammo: {
      primary: 'AP / HP',
      note: '.308 AP für 3-Tap-Brustkills oder HP auf ungeschützte Zonen.',
    },
    recommendedSummary: {
      sight: '2.5x Combat Optic bis 4x Optik',
      muzzle: '.30 Cal SS Phosphate Brake oder Suppressor',
      underbarrel: 'M14 Bipod (Pflicht)',
      magazine: 'M14 20 RND / 30 RND (Grind-Ziel)',
    },
    preferredMatchers: {
      sight: ['id.item.opt_08', 'id.item.sght_029', 'id.item.4xelcanspectr', '2.5x combat'],
      muzzle: ['id.item.muzl_071', 'id.item.mzl_05', 'id.item.muzl_030', 'phosphate'],
      underbarrel: ['id.item.fgrp_020', 'm14 bipod'],
      magazine: ['30 rnd', '20 rnd'],
    },
    favoriteKeywords: ['m14 bipod', 'phosphate', 'three port', '2.5x combat', '3x tactical', '30 rnd'],
  },
};

export function getWeaponMetaGuide(weapon) {
  return WEAPON_META_GUIDES[weapon.idLower] ?? null;
}

export function resolveCommunityMetaLoadout(weapon, meta) {
  const findMatch = (slot) => {
    const candidates = weapon.compatibleSlots[slot];
    if (candidates.length === 0) return null;
    const matchers = meta.preferredMatchers[slot] ?? [];
    for (const token of matchers) {
      const lower = token.toLowerCase();
      const exact = candidates.find((c) => c.idLower === lower);
      if (exact) return exact;
      const byName = candidates.find((c) => c.name.toLowerCase().includes(lower));
      if (byName) return byName;
    }
    if (slot === 'magazine') {
      return candidates.find((c) => c.idLower === weapon.defaultMagazineId) ?? candidates[0] ?? null;
    }
    return null;
  };

  return {
    sight: findMatch('sight'),
    muzzle: findMatch('muzzle'),
    underbarrel: findMatch('underbarrel'),
    magazine: findMatch('magazine'),
  };
}

export function getAttachmentPraxisHints(attachment, weapon, meta) {
  const hints = [];
  const nameLower = attachment.name.toLowerCase();
  const isFullAutoCapable = weapon.fireModes.some((m) => m.toLowerCase().includes('auto'));

  if (meta && meta.favoriteKeywords.some((kw) => nameLower.includes(kw.toLowerCase()))) {
    hints.push({
      text: `Season-3 Community-Favorit für ${weapon.name}`,
      tone: 'meta',
    });
  }

  if (attachment.slotKey === 'sight') {
    const zoom = attachment.zoom ?? 1.2;
    if (
      zoom >= 3 &&
      (weapon.category === 'AR' || weapon.category === 'SMG' || weapon.category === 'LMG') &&
      isFullAutoCapable
    ) {
      hints.push({
        text: 'Screen-Shake-Warnung: Ab 3x auf Vollautomatik starkes visuelles Wackeln – eher für Einzelfeuer/Tap-Fire',
        tone: 'warning',
      });
    } else if (nameLower.includes('tricon')) {
      hints.push({
        text: 'Reddit Top-Allzweckvisier (1.5x) – optimale Balance aus Übersicht & Reichweite bis ~200 m',
        tone: 'tip',
      });
    } else if (nameLower.includes('holographic')) {
      hints.push({
        text: '1.2x Nahbereich – mildert subjektiv visuelles Wackeln im Dauerfeuer',
        tone: 'tip',
      });
    } else if (
      nameLower.includes('elcan') ||
      nameLower.includes('+ reflex') ||
      nameLower.includes('with reflex')
    ) {
      hints.push({
        text: 'Bietet integriertes Backup-Nahvisier für flexible Gefechtsdistanzen',
        tone: 'tip',
      });
    }
  }

  if (attachment.slotKey === 'underbarrel') {
    if (attachment.type === 'Bipod' && attachment.modifiers.length === 0) {
      hints.push({
        text: 'API enthält keine Zahlenwerte – laut Community-Tests eliminiert der Bipod liegend fast den gesamten Rückstoß',
        tone: 'meta',
      });
    } else if (nameLower.includes('tdg vertical')) {
      if (weapon.category === 'SMG') {
        hints.push({
          text: 'SMG-Favorit: Schnelles SMG-Basis-ADS fängt den +10 % ADS-Malus locker ab',
          tone: 'tip',
        });
      } else {
        hints.push({
          text: 'Maximale vertikale Dämpfung (-30 %), bremst aber auf schweren Gewehren das ADS merklich ab',
          tone: 'warning',
        });
      }
    } else if (nameLower.includes('rvg vertical')) {
      hints.push({
        text: 'Beliebtester AR-Allround-Griff: starke vertikale Dämpfung (-25 %) kombiniert mit -10 % ADS-Bonus',
        tone: 'tip',
      });
    } else if (nameLower.includes('afg') || nameLower.includes('angled') || nameLower.includes('shift')) {
      hints.push({
        text: 'Stark gegen horizontalen Rückstoß & schont/beschleunigt ADS – ideal bei sicherer vertikaler Mauskontrolle',
        tone: 'tip',
      });
    }
  }

  if (attachment.slotKey === 'muzzle') {
    if (attachment.isSuppressor) {
      const weightNote =
        attachment.weight >= 0.45
          ? `Hohes Gewicht (${attachment.weight.toFixed(2).replace('.', ',')} kg) & `
          : '';
      hints.push({
        text: `${weightNote}Verlustrisiko bei Tod – Tracer bleiben bei FMJ/AP sichtbar (nur HP ohne Leuchtspur)`,
        tone: 'warning',
      });
    } else if (nameLower.includes('hexagon brake')) {
      hints.push({
        text: 'Spezialist gegen horizontalen Rückstoß (-22 %), aber laut mit Mündungsfeuer',
        tone: 'tip',
      });
    } else if (
      nameLower.includes('topcomp') ||
      nameLower.includes('3-chamber') ||
      nameLower.includes('orpheus')
    ) {
      hints.push({
        text: 'Starke vertikale Rückstoßbremse – günstigere Alternative zum Suppressor bei höherer Lautstärke',
        tone: 'tip',
      });
    }
  }

  if (attachment.slotKey === 'magazine' && attachment.magazineCapacity !== null) {
    if (weapon.category === 'AR' && attachment.magazineCapacity >= 50) {
      hints.push({
        text: 'Community-Warnung: Große 50er–75er Magazine verschlechtern auf ARs Rückstoß, ADS und Mobilität spürbar',
        tone: 'warning',
      });
    } else if (weapon.category === 'AR' && attachment.magazineCapacity <= 20) {
      hints.push({
        text: 'Kompakt-Kniff: Weniger Gewicht & schnelleres Handling für aggressive CQC-Builds',
        tone: 'tip',
      });
    } else if (weapon.idLower === 'id.item.rfb' && attachment.magazineCapacity === 20) {
      hints.push({
        text: 'Community-Tipp: Verdoppelt die Kapazität der BMR-308 auf 20 Schuss per FAL-Magazin',
        tone: 'tip',
      });
    } else if (weapon.idLower === 'id.item.svdm' && attachment.magazineCapacity >= 10) {
      hints.push({
        text: 'Pflicht-Upgrade gegenüber dem 5-Schuss-Magazin (trotz 2 Rucksack-Slots)',
        tone: 'tip',
      });
    }
  }

  return hints;
}

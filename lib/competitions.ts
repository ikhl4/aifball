export interface Competition {
  ar: string;
  en: string;
  kind: 'club' | 'national';
  seasonFormat: 'calendar' | 'split';
  aliases: string[];
  fotmobId?: number;
  /** Competitions available through verified official-site search, not ESPN widgets. */
  searchOnly?: boolean;
  standingsSource?: 'SAFF';
  saudiSection?: 'senior' | 'women' | 'youth' | 'girls' | 'academy';
  saffId?: number;
  saffFixtures?: boolean;
  officialUrl?: string;
}

// SAFF codes belong to the 2026/27 catalogue, not to ESPN's numbering.
function saudi(saffId: number, saudiSection: Competition['saudiSection'], ar: string, en: string, aliases: string[] = []): Competition {
  return {
    ar, en, aliases, kind: 'club', seasonFormat: 'split', searchOnly: true,
    standingsSource: 'SAFF', saffId, saudiSection,
    // The academy calendars exceed the 500-game feed; their tables are complete.
    saffFixtures: saudiSection !== 'academy',
    officialUrl: `https://saff.com.sa/Championships/live-${saffId}`,
  };
}

// Verified ESPN standings identifiers; missing tables stay explicitly unavailable.
export const COMPETITIONS: Record<string, Competition> = {
  "ksa.1": {
    "saudiSection": "senior",
    "ar": "دوري روشن السعودي",
    "en": "Saudi Pro League",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "الدوري السعودي",
      "روشن",
      "الدوري السعودي للمحترفين"
    ],
    "fotmobId": 536
  },
  'ksa.2': saudi(362, 'senior', 'دوري يلو · الدرجة الأولى', 'Saudi First Division (Yelo)', [
    'دوري يلو', 'دوري يلو للدرجة الأولى', 'دوري يلو السعودي', 'دوري يلو للمحترفين', 'دوري يلو لأندية الدرجة الأولى', 'يلو', 'دوري الدرجة الأولى للمحترفين', 'الدرجة الأولى السعودية',
    'دوري الدرجة الأولى السعودي', 'الدوري السعودي الدرجة الأولى', 'الدرجة الأولى السعودي', 'دوري الأولى السعودي',
    'Saudi First Division', 'Saudi Division 1', 'Yelo League',
  ]),
  'ksa.3': saudi(363, 'senior', 'دوري الدرجة الثانية السعودي', 'Saudi Second Division', [
    'الدرجة الثانية السعودية', 'الدوري السعودي الدرجة الثانية', 'الدرجة الثانية السعودي', 'دوري الثانية السعودي', 'Saudi Division 2',
  ]),
  'ksa.4': saudi(370, 'senior', 'دوري الدرجة الثالثة السعودي', 'Saudi Third Division', [
    'الدرجة الثالثة السعودية', 'الدوري السعودي الدرجة الثالثة', 'الدرجة الثالثة السعودي', 'دوري الثالثة السعودي', 'Saudi Division 3',
  ]),
  'ksa.5': saudi(375, 'senior', 'دوري الدرجة الرابعة السعودي', 'Saudi Fourth Division', [
    'الدرجة الرابعة السعودية', 'الدوري السعودي الدرجة الرابعة', 'الدرجة الرابعة السعودي', 'دوري الرابعة السعودي',
    'بطولة المملكة لأندية الدرجة الرابعة', 'Saudi Division 4',
  ]),
  'ksa.w.1': saudi(373, 'women', 'الدوري السعودي الممتاز للسيدات', "Saudi Women's Premier League", ['الدوري الممتاز لكرة قدم السيدات', 'الدوري السعودي للسيدات']),
  'ksa.w.2': saudi(371, 'women', 'دوري الدرجة الأولى للسيدات', "Saudi Women's First Division", ['الدرجة الأولى السعودية للسيدات']),
  'ksa.w.3': saudi(382, 'women', 'دوري الدرجة الثانية للسيدات', "Saudi Women's Second Division", ['الدرجة الثانية السعودية للسيدات']),
  "ksa.jawwy.u21": {
    "ar": "دوري جوّي للنخبة تحت 21",
    "en": "Jawwy Elite League U21",
    "kind": "club",
    "seasonFormat": "split",
    "searchOnly": true,
    "standingsSource": "SAFF",
    "saudiSection": "youth",
    "saffId": 399,
    "saffFixtures": true,
    "officialUrl": "https://saff.com.sa/Championships/live-399",
    "aliases": [
      "دوري جوي",
      "دوري جوّي",
      "جوي للنخبة تحت 21",
      "دوري جوي للنخبة تحت 21",
      "jawwy elite league",
      "jawwy elite league u21"
    ]
  },
  'ksa.u21.2': saudi(402, 'youth', 'الدرجة الأولى تحت 21 سنة', 'Saudi U21 First Division', ['بطولة أندية المملكة تحت 21 الدرجة الأولى']),
  'ksa.u18.1': saudi(364, 'youth', 'الدوري السعودي الممتاز تحت 18 سنة', 'Saudi U18 Premier League'),
  'ksa.u17.1': saudi(365, 'youth', 'الدوري السعودي الممتاز تحت 17 سنة', 'Saudi U17 Premier League'),
  'ksa.u16.1': saudi(384, 'youth', 'الدوري السعودي الممتاز تحت 16 سنة', 'Saudi U16 Premier League'),
  'ksa.u15.1': saudi(368, 'youth', 'الدوري السعودي الممتاز تحت 15 سنة', 'Saudi U15 Premier League'),
  'ksa.u18.2': saudi(366, 'youth', 'دوري الدرجة الأولى تحت 18 سنة', 'Saudi U18 First Division', ['بطولة المملكة للدرجة الأولى تحت 18 سنة']),
  'ksa.u17.2': saudi(367, 'youth', 'دوري الدرجة الأولى تحت 17 سنة', 'Saudi U17 First Division', ['بطولة المملكة للدرجة الأولى تحت 17 سنة']),
  'ksa.u16.2': saudi(385, 'youth', 'دوري الدرجة الأولى تحت 16 سنة', 'Saudi U16 First Division', ['بطولة المملكة للدرجة الأولى تحت 16 سنة']),
  'ksa.u15.2': saudi(386, 'youth', 'دوري الدرجة الأولى تحت 15 سنة', 'Saudi U15 First Division', ['بطولة المملكة للدرجة الأولى تحت 15 سنة']),
  'ksa.u18.3': saudi(374, 'youth', 'دوري الدرجة الثانية تحت 18 سنة', 'Saudi U18 Second Division', ['بطولة المملكة للدرجة الثانية تحت 18 سنة']),
  'ksa.u17.3': saudi(379, 'youth', 'دوري الدرجة الثانية تحت 17 سنة', 'Saudi U17 Second Division', ['بطولة المملكة للدرجة الثانية تحت 17 سنة']),
  'ksa.u16.3': saudi(387, 'youth', 'دوري الدرجة الثانية تحت 16 سنة', 'Saudi U16 Second Division', ['بطولة المملكة للدرجة الثانية تحت 16 سنة']),
  'ksa.u15.3': saudi(376, 'youth', 'دوري الدرجة الثانية تحت 15 سنة', 'Saudi U15 Second Division', ['بطولة المملكة للدرجة الثانية تحت 15 سنة']),
  'ksa.girls.u17.1': saudi(397, 'girls', 'الدوري الممتاز للناشئات تحت 17 سنة', 'Saudi Girls U17 Premier League'),
  'ksa.girls.u17.2': saudi(378, 'girls', 'دوري الدرجة الأولى للناشئات تحت 17 سنة', 'Saudi Girls U17 First Division'),
  'ksa.girls.u15': saudi(393, 'girls', 'بطولة الفتيات تحت 15 سنة', 'Saudi Girls U15 Championship'),
  'ksa.u14': saudi(388, 'academy', 'دوري الواعدين تحت 14', 'Saudi U14 League'),
  'ksa.u13': saudi(389, 'academy', 'دوري الواعدين تحت 13', 'Saudi U13 League'),
  'ksa.u12': saudi(390, 'academy', 'دوري الواعدين تحت 12', 'Saudi U12 League'),
  'ksa.u11': saudi(391, 'academy', 'دوري الواعدين تحت 11', 'Saudi U11 League'),
  'ksa.u9': saudi(412, 'academy', 'دوري البراعم تحت 9', 'Saudi U9 League'),
  'ksa.u7': saudi(414, 'academy', 'دوري البراعم تحت 7', 'Saudi U7 League'),
  'ksa.u5': saudi(413, 'academy', 'دوري البراعم تحت 5', 'Saudi U5 League'),
  "eng.1": {
    "ar": "الدوري الإنجليزي الممتاز",
    "en": "Premier League",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "الدوري الانجليزي",
      "البريميرليج",
      "البريميرليغ",
      "english premier league",
      "epl"
    ],
    "fotmobId": 47
  },
  "esp.1": {
    "ar": "الدوري الإسباني",
    "en": "LaLiga",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "الدوري الاسباني",
      "الليغا",
      "la liga"
    ],
    "fotmobId": 87
  },
  "ita.1": {
    "ar": "الدوري الإيطالي",
    "en": "Serie A",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "الدوري الايطالي",
      "الكالتشيو",
      "italian serie a"
    ],
    "fotmobId": 55
  },
  "ger.1": {
    "ar": "الدوري الألماني",
    "en": "Bundesliga",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "الدوري الالماني",
      "البوندسليغا"
    ],
    "fotmobId": 54
  },
  "fra.1": {
    "ar": "الدوري الفرنسي",
    "en": "Ligue 1",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "الدوري الفرنسي",
      "ligue one"
    ],
    "fotmobId": 53
  },
  "usa.1": {
    "ar": "الدوري الأمريكي MLS",
    "en": "Major League Soccer",
    "kind": "club",
    "seasonFormat": "calendar",
    "aliases": [
      "الدوري الامريكي",
      "mls"
    ]
  },
  "uefa.champions": {
    "ar": "دوري أبطال أوروبا",
    "en": "UEFA Champions League",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "ابطال اوروبا",
      "تشامبيونز ليغ",
      "ucl"
    ],
    "fotmobId": 42
  },
  "afc.champions": {
    "ar": "دوري أبطال آسيا للنخبة",
    "en": "AFC Champions League Elite",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "نخبة اسيا",
      "نخبه اسيا",
      "النخبة الاسيوية",
      "دوري النخبة",
      "دوري ابطال اسيا",
      "اسيا للنخبة",
      "اسيا للنخبه"
    ]
  },
  "uefa.europa": {
    "ar": "الدوري الأوروبي",
    "en": "UEFA Europa League",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "الدوري الاوروبي",
      "يوروبا ليغ",
      "يوروبا ليج"
    ]
  },
  "uefa.europa.conf": {
    "ar": "دوري المؤتمر الأوروبي",
    "en": "UEFA Conference League",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "دوري المؤتمر",
      "المؤتمر الاوروبي"
    ]
  },
  "afc.cup": {
    "ar": "دوري أبطال آسيا 2",
    "en": "AFC Champions League Two",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "ابطال اسيا 2",
      "ابطال اسيا الثاني",
      "كاس الاتحاد الاسيوي"
    ]
  },
  "conmebol.libertadores": {
    "ar": "كوبا ليبرتادوريس",
    "en": "CONMEBOL Libertadores",
    "kind": "club",
    "seasonFormat": "calendar",
    "aliases": [
      "ليبرتادوريس",
      "كوبا ليبرتادورس"
    ]
  },
  "conmebol.sudamericana": {
    "ar": "كوبا سودأمريكانا",
    "en": "CONMEBOL Sudamericana",
    "kind": "club",
    "seasonFormat": "calendar",
    "aliases": [
      "سودامريكانا",
      "سود امريكانا"
    ]
  },
  "por.1": {
    "ar": "الدوري البرتغالي",
    "en": "Primeira Liga",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "الدوري البرتغالي",
      "portuguese league"
    ]
  },
  "ned.1": {
    "ar": "الدوري الهولندي",
    "en": "Eredivisie",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "الدوري الهولندي",
      "dutch league"
    ]
  },
  "tur.1": {
    "ar": "الدوري التركي",
    "en": "Turkish Super Lig",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "الدوري التركي"
    ]
  },
  "bel.1": {
    "ar": "الدوري البلجيكي",
    "en": "Belgian Pro League",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "الدوري البلجيكي"
    ]
  },
  "sco.1": {
    "ar": "الدوري الإسكتلندي",
    "en": "Scottish Premiership",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "الدوري الاسكتلندي"
    ]
  },
  "bra.1": {
    "ar": "الدوري البرازيلي",
    "en": "Brazilian Serie A",
    "kind": "club",
    "seasonFormat": "calendar",
    "aliases": [
      "الدوري البرازيلي",
      "brasileirao"
    ]
  },
  "arg.1": {
    "ar": "الدوري الأرجنتيني",
    "en": "Argentine Liga Profesional",
    "kind": "club",
    "seasonFormat": "calendar",
    "aliases": [
      "الدوري الارجنتيني"
    ]
  },
  "mex.1": {
    "ar": "الدوري المكسيكي",
    "en": "Liga MX",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "الدوري المكسيكي"
    ]
  },
  "jpn.1": {
    "ar": "الدوري الياباني",
    "en": "J1 League",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "الدوري الياباني"
    ]
  },
  "aus.1": {
    "ar": "الدوري الأسترالي",
    "en": "A-League Men",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "الدوري الاسترالي"
    ]
  },
  "fifa.world": {
    "ar": "كأس العالم للمنتخبات",
    "en": "FIFA World Cup",
    "kind": "national",
    "seasonFormat": "calendar",
    "aliases": [
      "كاس العالم",
      "world cup"
    ]
  },
  "fifa.worldq.afc": {
    "ar": "تصفيات كأس العالم — آسيا",
    "en": "World Cup Qualifying — AFC",
    "kind": "national",
    "seasonFormat": "calendar",
    "aliases": [
      "تصفيات اسيا",
      "تصفيات كاس العالم اسيا",
      "التصفيات الاسيوية",
      "world cup qualifying afc"
    ]
  },
  "fifa.worldq.uefa": {
    "ar": "تصفيات كأس العالم — أوروبا",
    "en": "World Cup Qualifying — UEFA",
    "kind": "national",
    "seasonFormat": "calendar",
    "aliases": [
      "تصفيات اوروبا لكاس العالم",
      "تصفيات كاس العالم اوروبا",
      "world cup qualifying uefa"
    ]
  },
  "fifa.worldq.caf": {
    "ar": "تصفيات كأس العالم — أفريقيا",
    "en": "World Cup Qualifying — CAF",
    "kind": "national",
    "seasonFormat": "calendar",
    "aliases": [
      "تصفيات افريقيا لكاس العالم",
      "تصفيات كاس العالم افريقيا",
      "world cup qualifying caf"
    ]
  },
  "fifa.worldq.conmebol": {
    "ar": "تصفيات كأس العالم — أمريكا الجنوبية",
    "en": "World Cup Qualifying — CONMEBOL",
    "kind": "national",
    "seasonFormat": "calendar",
    "aliases": [
      "تصفيات امريكا الجنوبية",
      "تصفيات كاس العالم امريكا الجنوبية"
    ]
  },
  "fifa.worldq.concacaf": {
    "ar": "تصفيات كأس العالم — كونكاكاف",
    "en": "World Cup Qualifying — Concacaf",
    "kind": "national",
    "seasonFormat": "calendar",
    "aliases": [
      "تصفيات الكونكاكاف",
      "تصفيات كاس العالم كونكاكاف"
    ]
  },
  "fifa.worldq.ofc": {
    "ar": "تصفيات كأس العالم — أوقيانوسيا",
    "en": "World Cup Qualifying — OFC",
    "kind": "national",
    "seasonFormat": "calendar",
    "aliases": [
      "تصفيات اوقيانوسيا",
      "تصفيات كاس العالم اوقيانوسيا"
    ]
  },
  "afc.asian.cup": {
    "ar": "كأس آسيا للمنتخبات",
    "en": "AFC Asian Cup",
    "kind": "national",
    "seasonFormat": "calendar",
    "aliases": [
      "كاس اسيا",
      "asian cup"
    ]
  },
  "uefa.euro": {
    "ar": "كأس أمم أوروبا",
    "en": "UEFA European Championship",
    "kind": "national",
    "seasonFormat": "calendar",
    "aliases": [
      "اليورو",
      "كاس امم اوروبا",
      "euro"
    ]
  },
  "uefa.euroq": {
    "ar": "تصفيات كأس أمم أوروبا",
    "en": "European Championship Qualifying",
    "kind": "national",
    "seasonFormat": "calendar",
    "aliases": [
      "تصفيات اليورو",
      "تصفيات امم اوروبا"
    ]
  },
  "uefa.nations": {
    "ar": "دوري الأمم الأوروبية",
    "en": "UEFA Nations League",
    "kind": "national",
    "seasonFormat": "split",
    "aliases": [
      "دوري الامم الاوروبية",
      "امم اوروبا للمنتخبات"
    ]
  },
  "caf.nations": {
    "ar": "كأس أمم أفريقيا",
    "en": "Africa Cup of Nations",
    "kind": "national",
    "seasonFormat": "calendar",
    "aliases": [
      "امم افريقيا",
      "كاس افريقيا",
      "afcon"
    ]
  },
  "caf.nations_qual": {
    "ar": "تصفيات كأس أمم أفريقيا",
    "en": "Africa Cup of Nations Qualifying",
    "kind": "national",
    "seasonFormat": "calendar",
    "aliases": [
      "تصفيات امم افريقيا",
      "تصفيات كاس افريقيا"
    ]
  },
  "conmebol.america": {
    "ar": "كوبا أمريكا",
    "en": "Copa América",
    "kind": "national",
    "seasonFormat": "calendar",
    "aliases": [
      "كوبا امريكا",
      "copa america"
    ]
  },
  "concacaf.gold": {
    "ar": "الكأس الذهبية",
    "en": "Concacaf Gold Cup",
    "kind": "national",
    "seasonFormat": "calendar",
    "aliases": [
      "الكاس الذهبية",
      "الكاس الذهبيه",
      "gold cup"
    ]
  },
  "concacaf.nations.league": {
    "ar": "دوري أمم الكونكاكاف",
    "en": "Concacaf Nations League",
    "kind": "national",
    "seasonFormat": "split",
    "aliases": [
      "دوري امم الكونكاكاف",
      "امم الكونكاكاف"
    ]
  },
  "caf.champions": {
    "ar": "دوري أبطال أفريقيا",
    "en": "CAF Champions League",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "ابطال افريقيا",
      "دوري الابطال الافريقي"
    ]
  },
  "caf.confed": {
    "ar": "كأس الكونفدرالية الأفريقية",
    "en": "CAF Confederation Cup",
    "kind": "club",
    "seasonFormat": "split",
    "aliases": [
      "الكونفدرالية",
      "كاس الاتحاد الافريقي"
    ]
  },
  "fifa.cwc": {
    "ar": "كأس العالم للأندية",
    "en": "FIFA Club World Cup",
    "kind": "club",
    "seasonFormat": "calendar",
    "aliases": [
      "كاس العالم للانديه",
      "مونديال الانديه",
      "club world cup"
    ]
  }
};

function normalize(value: string): string {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\u0670ـ]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[—–_.,!?؟،:؛/\-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

// Handle only explicit, unambiguous table requests. Analysis, rankings and
// comparisons continue through the existing assistant workflow.
export function resolveStandingsRequest(query: string): { league: string; season: string } | null {
  const input = normalize(query);
  if (!/(?:جدول|ترتيب|standings|table)/i.test(input) ||
      /(?:تصنيف|fifa ranking|world ranking|قارن|مقارنه|لماذا|ليش|حلل|تحليل|توقع|هداف|صناع|scorer|assist|مباريات|مواعيد|نتائج|الجوله|جوله|fixtures|schedule|matchday|round)/i.test(input)) return null;
  if (/(?:\sو(?:ال|دوري|كاس)|\band\b)/i.test(input)) return null;
  const matchingInput = input.replace(/\b(?:19|20)\d{2}(?:\s+(?:\d{2}|(?:19|20)\d{2}))?\b/g, ' ').replace(/\s+/g, ' ').trim();
  // In the Saudi assistant, a bare division (without another country or age)
  // refers to the senior pyramid. Qualified names are matched in full below.
  const bare = matchingInput.match(/^(?:جدول (?:ترتيب )?|ترتيب )(?:دوري )?الدرجه (الاولي|الثانيه|الثالثه|الرابعه)(?: (?:في السعوديه|بالسعوديه|لكره القدم السعوديه))?$/);
  const senior = bare && ['الاولي','الثانيه','الثالثه','الرابعه'].indexOf(bare[1]);
  const matches = Object.entries(COMPETITIONS).map(([league, competition]) => {
    const names = [league, competition.ar, competition.en, ...competition.aliases];
    const score = senior !== null && league === `ksa.${senior+2}` ? matchingInput.length : Math.max(0, ...names.map(name => {
      const alias = normalize(name);
      return (` ${matchingInput} `).includes(` ${alias} `) ? alias.length : 0;
    }));
    return { league, score };
  }).filter(match => match.score > 0).sort((a, b) => b.score - a.score);
  if (!matches.length || matches[0].score === matches[1]?.score) return null;
  // Requests naming more than one independent competition are not intercepted.
  if (matches[0].league === 'fifa.world' && /(?:تصفيات|qualif|للانديه|للاندية|club)/i.test(input)) return null;
  const winner = COMPETITIONS[matches[0].league];
  if (winner.searchOnly && !winner.standingsSource) return null;
  const winningAliases = [winner.ar, winner.en, ...winner.aliases].map(normalize);
  if (matches.slice(1).some(match => !winningAliases.some(alias =>
    [COMPETITIONS[match.league].ar, COMPETITIONS[match.league].en, ...COMPETITIONS[match.league].aliases]
      .map(normalize).some(other => alias.includes(other))))) return null;
  const year = input.match(/\b((?:19|20)\d{2})(?:\s+(\d{2}|(?:19|20)\d{2}))?\b/);
  return { league: matches[0].league, season: year ? year[1] + (year[2] ? '-' + year[2] : '') : '' };
}

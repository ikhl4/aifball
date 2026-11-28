import { retiredNoorLookup } from './player-identity';

/** Suggestions are navigation prompts, not assertions about a player's current status. */
export function playerFollowUpQuestions(query: string, answer: string, english = false): string[] {
  const retired = Boolean(retiredNoorLookup(query)) || /<aifball-player\b[^>]*\b(?:status|career_status)=["'](?:retired|معتزل)["']/i.test(answer);
  if (retired) return english ? [
    'What are his verified career figures for clubs and country?',
    'What were his main trophies and career milestones?',
    'Which matches best illustrate his playing style?',
  ] : [
    'ما أرقامه الموثقة خلال مسيرته مع الأندية والمنتخب؟',
    'ما أبرز بطولاته ومحطات مسيرته؟',
    'ما أبرز المباريات التي توضح أسلوب لعبه؟',
  ];
  return english ? [
    'What are this player’s stats this season?',
    'What are the highlights and trophies of his career?',
    'When does his contract expire, and what are his salary and market value?',
  ] : [
    'ما أرقام هذا اللاعب في الموسم الحالي؟',
    'ما أبرز بطولاته ومحطات مسيرته؟',
    'متى ينتهي عقده وكم راتبه وقيمته السوقية؟',
  ];
}

/** The profile owns its media identity checks; never add a second image search beside it. */
export function shouldFetchAutomaticImage(query: string, answer: string): boolean {
  return !/<aifball-player\b/i.test(answer) && /لاعب|مسيرة|قصة|تاريخ|ملعب|استاد|ستاد|نادي|رونالدو|ميسي|مبابي|يامال|صلاح|بنزيما|نيمار|player|stadium|club|history|career|story/i.test(query);
}

export type LeaderKind = 'goals' | 'assists';
export type FootballLeader = {
  id:number; name:string; team:string; photo:string|null; logo:string|null; value:number;
};

const officialStats = new Map([
  ['ita.1', 'https://en.legaseriea.it/serie-a/statistiche/giocatori'],
  ['ger.1', 'https://www.bundesliga.com/en/bundesliga/stats/players/'],
  ['usa.1', 'https://www.mlssoccer.com/stats/players/'],
  ['uefa.champions', 'https://www.uefa.com/uefachampionsleague/statistics/players/'],
  ['uefa.europa', 'https://www.uefa.com/uefaeuropaleague/statistics/players/'],
  ['uefa.europa.conf', 'https://www.uefa.com/uefaconferenceleague/statistics/players/'],
]);

export function officialStatsUrl(league:string, kind:LeaderKind, ar:boolean) {
  if (league === 'ksa.1') return 'https://www.spl.com.sa/' + (ar ? 'ar' : 'en') + '/stats/players';
  if (league === 'eng.1') return 'https://www.premierleague.com/en/stats/top/players?statMetric=' +
    (kind === 'goals' ? 'goals' : 'goalAssists');
  if (league === 'fra.1') return 'https://ligue1.com/fr/competitions/ligue1mcdonalds/standings?ranking=' + (kind === 'goals' ? 'scorers' : 'assists');
  if (league === 'esp.1') return 'https://www.laliga.com/en-GB/stats/laliga-easports/' +
    (kind === 'goals' ? 'scorers' : 'assists');
  return officialStats.get(league);
}

export type LeaderBoard =
  | {status:'loading' | 'unsupported' | 'empty'}
  | {status:'error'; retryAfter:number}
  | {status:'ready'; players:FootballLeader[]; source:string; season:number};

export async function readLeaders(response:Response, league:string, kind:LeaderKind): Promise<LeaderBoard> {
  if (response.status === 400) return {status:'unsupported'};
  if (!response.ok) {
    const seconds = Number(response.headers.get('Retry-After'));
    return {status:'error', retryAfter: Number.isSafeInteger(seconds) && seconds > 0 ? Math.min(seconds,86400) : 0};
  }
  const data = await response.json();
  if (data?.league !== league || data.kind !== kind || !Number.isInteger(data.season) ||
      !Array.isArray(data.players) || !data.source || typeof data.source !== 'string') {
    throw Error('Unexpected leaderboard');
  }
  if (!data.players.length) return {status:'empty'};
  if (!data.players.every((player:FootballLeader) => player && Number.isSafeInteger(player.id) &&
      typeof player.name === 'string' && player.name.trim() && typeof player.team === 'string' &&
      Number.isSafeInteger(player.value) && player.value >= 0)) throw Error('Invalid leader');
  return {status:'ready', players:data.players, source:data.source, season:data.season};
}

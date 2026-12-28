// Keep the sport and the provider explicit. IDs are not globally unique.
export function espnSoccerBadge(id: unknown): string | undefined {
  const key = String(id);
  if (!/^[1-9]\d{0,8}$/.test(key)) return;
  return 'https://a.espncdn.com/i/teamlogos/soccer/500/' + key + '.png';
}

export function espnClubId(href: unknown): string | undefined {
  if (typeof href !== 'string') return;
  return /^https:\/\/(?:www\.)?espn\.com\/soccer\/club\/_\/id\/([1-9]\d{0,8})(?:\/|$)/.exec(href)?.[1];
}

// F1's 2026 team and driver directories use separate asset keys from Jolpica.
// Only use the official season path for confirmed identities; no guessing
// from driver numbers (they are reused) or from translated display names.
const teams = new Map(Object.entries({
  red_bull:'redbullracing', rb:'racingbulls', haas:'haasf1team', aston_martin:'astonmartin',
  mercedes:'mercedes', ferrari:'ferrari', mclaren:'mclaren', williams:'williams',
  alpine:'alpine', audi:'audi', cadillac:'cadillac',
}));
const drivers = new Map(Object.entries({
  antonelli:'andant01', russell:'georus01', leclerc:'chalec01', hamilton:'lewham01',
  piastri:'oscpia01', norris:'lannor01', max_verstappen:'maxver01', hadjar:'isahad01',
  lawson:'lialaw01', arvid_lindblad:'arvlin01', gasly:'piegas01', colapinto:'fracol01',
  bearman:'olibea01', rafael_camara:'rafcam01', hulkenberg:'nichul01', bortoleto:'gabbor01',
  albon:'alealb01', sainz:'carsai01', alonso:'feralo01', stroll:'lanstr01',
  perez:'serper01', bottas:'valbot01',
}));

export function formulaMedia(year:number, constructorId:string, driverId?:string) {
  const team = teams.get(constructorId);
  if (!team || year !== 2026) return {};
  const base = 'https://media.formula1.com/image/upload/';
  const path = 'v1740000001/common/f1/2026/'+team+'/';
  const logo = base+'c_lfill,w_48/q_auto/'+path+'2026'+team+'logowhite.webp';
  const driver = driverId && drivers.get(driverId);
  const photo = driver ? base+'c_lfill,w_440/q_auto/d_common:f1:2026:fallback:driver:2026fallbackdriverright.webp/'+path+driver+'/2026'+team+driver+'right.webp' : undefined;
  return {logo, photo};
}

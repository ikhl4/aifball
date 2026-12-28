export function officialClubBadge(name: string): string | undefined {
  const normalized = name.trim().toLowerCase().replace(/[\s-]+/g, ' ');
  if (/^(الفتح|al (?:fateh|fath)(?: (?:fc|sc))?)$/.test(normalized)) {
    return '/club-badges/al-fateh.webp';
  }
  if (/^(الخليج|al khaleej(?: (?:fc|sc|saihat))?)$/.test(normalized)) {
    return '/club-badges/al-khaleej.webp';
  }
}

// Match on the provider's team ID, not a translated or abbreviated name.
// The ten local crests cover missing ESPN logos in both AFC Elite regions.
const espnBadges = new Map<string, string>([
  ['790', '/club-badges/shabab-al-ahli.png'],
  ['7525', '/club-badges/esteghlal.png'],
  ['21575', '/club-badges/al-shamal.png'],
  ['7119', '/club-badges/jeonbuk.png'],
  ['131375', '/club-badges/cong-an-ha-noi.png'],
  ['133171', '/club-badges/daejeon.png'],
  ['7530', '/club-badges/neftchi-fergana.png'],
  ['20912', '/club-badges/al-quwa-al-jawiya.png'],
  ['15107', '/club-badges/tractor.png'],
  ['7123', '/club-badges/pakhtakor.png'],
]);

export function standingsBadge(source: string | null, id: string): string | undefined {
  return source === 'ESPN' ? espnBadges.get(id) : undefined;
}

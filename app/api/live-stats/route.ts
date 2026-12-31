import {liveStatsTeams} from '../../../lib/live-stats-intent';
import {liveStatsAnswer} from '../../../lib/live-stats';

// Read-only endpoint, independent of chat generation and conversation history.
export async function GET(request:Request) {
  const names=new URL(request.url).searchParams.getAll('team');
  if(names.length!==2 || names.some(n=>!n||n.length>100))return new Response(null,{status:400});
  const teams=liveStatsTeams('إحصائيات مباراة '+names.join(' و ')+' الآن');
  if(!teams||teams.some((team,i)=>team!==names[i]))return new Response(null,{status:400});
  const answer=await liveStatsAnswer(teams,request.signal);
  return Response.json({answer},{headers:{'Cache-Control':'no-store'}});
}

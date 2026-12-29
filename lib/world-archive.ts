import { worldTurn } from './world-football';

// Historical snapshots only. A missing field is a request for research,
// not an invitation to infer a founding year or an all-time trophy count.
type Snapshot={intro:string;foundation?:string;milestones:string[];sources:[string,string][]};
const snapshots:Record<string,Snapshot>={
  yangon:{
    intro:'**يانغون يونايتد (Yangon United)** نادٍ من مدينة يانغون في ميانمار.',
    foundation:'تأسس يانغون يونايتد يوم **18 يوليو 2007** باسم «إير باغان» (Air Bagan).',
    milestones:['في 2013 صار أول نادٍ من ميانمار يتأهل إلى دور الـ16 من كأس الاتحاد الآسيوي.'],
    sources:[['سجل تأسيس أندية ميانمار','https://www.rsssf.org/tablesm/myanfound.html'],['الاتحاد الآسيوي – كرة القدم في ميانمار','https://assets.the-afc.com/migration/w/a/wamq2mdtwzshy1ruw3f8.pdf#page=24']],
  },
  guaira:{
    intro:'**ديبورتيفو لا غوايرا (Deportivo La Guaira)** نادٍ فنزويلي لكرة القدم.',
    foundation:'يعود ظهور النادي باسم ديبورتيفو لا غوايرا إلى **2013** بحسب سجل الدوري الفنزويلي.',
    milestones:['فاز بكأس فنزويلا عامي 2014 و2015.','في 2020 حقق أول لقب له في دوري الدرجة الأولى، ثم فاز بالكأس مجددًا في 2024.'],
    sources:[['رابطة الدوري الفنزويلي','https://ligafutve.org/team/deportivo-la-guaira-fc/']],
  },
  santiago:{
    intro:'**سانتياغو دي كوبا (Santiago de Cuba)** فريق كرة قدم كوبي يُلقّب بالشياطين الحمر.',
    milestones:['فاز ببطولة كوبا الوطنية عامي 2017 و2018، وشارك في درع أندية الكاريبي عام 2019.',
      'في نهائي بطولة الافتتاح عام 2023، قلب تأخّره أمام سيينفويغوس وفاز 2–1.'],
    sources:[['غرانما – بطولتا 2017 و2018','https://www.granma.cu/deportes/2019-04-08/sequia-de-goles-08-04-2019-22-04-50'],['غرانما – نهائي الافتتاح 2023','https://www.granma.cu/deportes/2023-04-09/santiago-sigue-siendo-el-rey-09-04-2023-22-04-49']],
  },
};
export function worldAnswer(turn:ReturnType<typeof worldTurn>){
  if(!turn)return;
  if(turn.clarify)return 'تقصد دولة ميانمار (بورما)، أو نادي اسمه ميرامار؟ إذا تقصد نادي، وش بلده أو الدوري اللي يلعب فيه؟';
  if(!turn.answerKey)return;
  const item=snapshots[turn.answerKey];
  if(!item)return;
  const {intro,foundation,milestones,sources}=item;
  const lead=turn.conditional?'إذا تقصد **ميانمار (بورما)**، ':'';
  if((turn.kind==='founded'&&!foundation) || (turn.kind==='honors'&&turn.answerKey==='yangon'))return;
  const facts=turn.kind==='founded'?[foundation]:turn.kind==='honors'?[intro,'من أبرز إنجازاته:',...milestones]:
    [intro,foundation,...milestones];
  const refs=turn.refs?'\n\n'+sources.slice(0,turn.kind==='founded'?1:undefined).map(([title,url])=>'['+title+']('+url+')').join(' · '):'';
  return lead+facts.filter(Boolean).join(turn.kind==='history'?'\n\n':' ')+refs;
}

const names = new Map<string,string>();
for(const entry of `
Nott'm Forest=نوتنغهام فورست|C.A. Osasuna=أوساسونا|R. Racing Club=راسينغ سانتاندير
Samu=سامو|Mailson=مايلسون|Nacho=ناتشو|Pululu=بولولو|Simakan=سيماكان|Adli=عدلي|Celina=سيلينا|El Mahdioui=المهديوي|Martinelli=مارتينيلي|Galeno=غالينو|Souza=سوزا|Belaid=بلعيد|Savić=سافيتش|Danilo Pereira=دانيلو بيريرا|Koulibaly=كوليبالي|Martínez=مارتينيز|Iker=إيكر|Batna=باتنا|Lázaro=لازارو|Crespo=كريسبو|Y. Al Shahrani=ياسر الشهراني|Maximiano=ماكسيميانو|Abu Taha=أبو طه|Kante=كانتي|Diakité=دياكيتي|Brownhill=براونهيل|Hendry=هندري|Rodak=روداك|Al Mufarrij=المفرج
Sarr=سار|Ângelo=أنجيلو|Summerville=سامرفيل|Girotto=جيروتو|Khateeb=الخطيب|Álvarez=ألفاريز|Zeze=زيزي|Trincao=ترينكاو|Bono=بونو|Casteels=كاستيلس|Rajkovic=رايكوفيتش|Boushal=بوشل|Medrán=ميدران|Spertsyan=سبيرتسيان|Faris Abdi=فارس عبدي|Borjan=بوريان|Mascarell=ماسكاريل|Bah=باه|Aouar=عوار|Gana=غانا|Mbemba=مبيمبا|Benrahma=بن رحمة|Mugisha=موغيشا|Haraslín=هاراسلين|A. Al Amri=العمري|El Bahraoui=البحراوي|Al Shanqeeti=الشنقيطي
Verbruggen=فيربروغن|Gomez=غوميز|Elvedi=إلفيدي|Vuskovic=فوشكوفيتش|Calvert-Lewin=كالفرت لوين|Hume=هيوم|F.Kadıoğlu=كاديوغلو|Kostoulas=كوستولاس|Osorio=أوسوريو|O'Nien=أونين|Struijk=سترايك|Tzolakis=تزولاكيس|Trafford=ترافورد|Mukiele=موكيلي|Ødegaard=أوديغارد|Caicedo=كايسيدو|Yeremy=يريمي|J.Murphy=مورفي|Havertz=هافيرتز|Hill=هيل|O.Dango=دانغو|Hinshelwood=هينشلوود|Justin=جاستن|Muharemović=محرموفيتش|Enzo=إنزو|Guéhi=غيهي|Danso=دانسو|Ajayi=أجايي|Doku=دوكو|Maatsen=ماتسن
Stach=شتاخ|Longstaff=لونغستاف|Rulli=رولي|Tarkowski=تاركوفسكي|Rúben=روبن|Marmoush=مرموش|Pickford=بيكفورد|Branthwaite=برانثويت|O'Brien=أوبراين|Mykolenko=ميكولينكو|Rodon=رودون|Bogle=بوغل|Raya=رايا|Gabriel=غابرييل|Tavernier=تافيرنييه|Van Hecke=فان هيكه|Evanilson=إيفانيلسون|Rogers=روجرز|Hall=هول|Dewsbury-Hall=ديوسبري هول|Silva=سيلفا|Lewis-Potter=لويس بوتر|Ajer=أير|Neto=نيتو|Kinsky=كينسكي|Alysson=أليسون|Rudoni=رودوني|Belloumi=بلومي|McBurnie=ماكبيرني|Jacquet=جاكيه|Boscagli=بوسكالي|A.Becker=أليسون بيكر|Szoboszlai=سوبوسلاي|Truffert=تروفير
T. Martínez=توني مارتينيز|Adeyemi=أديمي|Mikautadze=ميكوتادزه|Javi Hernández=خافي هيرنانديز|Vargas=فارغاس|Kike Salas=كيكي سالاس|A. Castrín=كاسترين|Deossa=ديوسا|Roberto=روبرتو|Kochorashvili=كوتشوراشفيلي|Suazo=سوازو|De Frutos=دي فروتوس|C. Romero=روميرو|Cancelo=كانسيلو|Moleiro=موليرو|Rodri=رودري|Juan Iglesias=خوان إغليسياس|Eric=إريك|Riedel=ريدل|Álvaro García=ألفارو غارسيا|Ángel Pérez=أنخيل بيريز|Javi Guerra=خافي غيرا|A. Fortuño=فورتونيو|Vlachodimos=فلاخوديموس
Álvaro Vallés=ألفارو فاليس|Ionut Radu=يونوت رادو|Y. Zabiri=الزبيري|Diomande=ديوماندي|Berenguer=بيرينغير|Álex Baena=أليكس باينا|Budimir=بوديمير|Dimitrievski=ديميتريفسكي|Nico Williams=نيكو ويليامز|David Soria=دافيد سوريا|Sivera=سيفيرا|Kang-In Lee=لي كانغ إن|Giuliano=جوليانو|Huijsen=هويسن|Hancko=هانتسكو|Valverde=فالفيردي|Pedri=بيدري|Ryan=رايان|Gordon=غوردون|M. Dituro=ديتورو|Mario Soriano=ماريو سوريانو|Fofana=فوفانا|Laporte=لابورت|Leo Román=ليو رومان|Marcos Llorente=ماركوس يورينتي|Oyarzabal=أويارزابال|Félix Correia=فيليكس كوريا|Agirrezabala=أغيريزابالا|Pepelu=بيبلو|Edu Expósito=إيدو إكسبوسيتو|Olmo=أولمو|Guridi=غوريدي|Niño=نينيو|Bryan=برايان|Cuti Romero=كوتي روميرو|A. Rodriguez=رودريغيز|Cardona=كاردونا|Gerard Martín=جيرارد مارتين
`.trim().split(/[|\n]/)){
  const [key,value]=entry.split('=');
  names.set(key,value);
}
const letters:Record<string,string>={a:'ا',b:'ب',c:'ك',d:'د',e:'ي',f:'ف',g:'غ',h:'ه',i:'ي',j:'ج',k:'ك',l:'ل',m:'م',n:'ن',o:'و',p:'ب',q:'ق',r:'ر',s:'س',t:'ت',u:'و',v:'ف',w:'و',x:'كس',y:'ي',z:'ز','ø':'و','ı':'ي','ł':'ل','đ':'د','ß':'س','æ':'اي','ð':'ذ','þ':'ث'};
export function arabicName(value:string){
  if(names.has(value))return names.get(value)!;
  if(!/\p{Script=Latin}/u.test(value))return value;
  return value.toLowerCase().replace(/ñ/g,'ني').replace(/[ćč]/g,'تش').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/\bal[ -]+/g,'ال').replace(/(?:sch|sh)/g,'ش').replace(/ch/g,'تش').replace(/kh/g,'خ').replace(/gh/g,'غ')
    .replace(/ph/g,'ف').replace(/th/g,'ث').replace(/ou|oo/g,'و').replace(/ee|ie/g,'ي').replace(/c(?=[iey])/g,'س')
    .replace(/([a-z])\1/g,'$1').replace(/\p{Script=Latin}/gu,l=>letters[l]||'').replace(/['’]/g,'');
}
const months='يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر'.split(' ');
const digits=(s:string)=>s.replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[Number(d)]);
const injuries:Record<string,string>={knee:'الركبة',ankle:'الكاحل',groin:'العضلة الضامة',foot:'القدم',calf:'ربلة الساق',hamstring:'العضلة الخلفية',achilles:'وتر أخيل',thigh:'الفخذ',shoulder:'الكتف',back:'الظهر',head:'الرأس',hip:'الورك'};
export function arabicNews(raw:string){
  if(!raw)return '';
  if(/[ء-ي]/.test(raw)&&!/[a-z]/i.test(raw))return digits(raw);
  const date=raw.match(/(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/);
  const when=date?digits(date[1])+' '+months['Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').indexOf(date[2])]:'';
  const part=injuries[raw.split(' ')[0].toLowerCase()];
  if(/suspended until/i.test(raw)&&when)return 'موقوف حتى '+when;
  if(/joined|moved to|on loan/i.test(raw))return 'انتقل إلى فريق آخر';
  const reason=/injury/i.test(raw)?part?'إصابة في '+part:'إصابة':/illness/i.test(raw)?'وعكة صحية':'';
  const chance=raw.match(/(\d+)% chance of playing/);
  return [reason,when&&/expected back/i.test(raw)?'العودة المتوقعة '+when:
    /unknown return date/i.test(raw)?'موعد العودة غير محدد':chance?'فرصة المشاركة '+digits(chance[1])+'٪':''].filter(Boolean).join(' · ');
}

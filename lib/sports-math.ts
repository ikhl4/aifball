// Literal user-supplied figures only. No player lookup, assumed match length,
// season totals from memory, or rounding the inputs before dividing.
const normalize=(input:string)=>input.normalize('NFKC').replace(/[\p{M}ـ]/gu,'').toLowerCase()
  .replace(/[أآإٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي')
  .replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .replace(/[؟?!،,.]/g,' ').replace(/\s+/g,' ').trim();
const decimal=new Intl.NumberFormat('en-US',{maximumFractionDigits:2,useGrouping:false});
const format=(value:number)=>decimal.format(value);
const intro=/^(?:(?:لو |اذا )?(?:عندي |لاعب |مهاجم |حارس |فريق |لاعب سله |سباح |عداء )?(?:عنده |سجلت |سجل |جاب |جبت |احرز |حقق |لعبت |لعب |ركضت |ركض |جريت |قطعت |سبحت |سبح )?|(?:if )?(?:(?:(?:a |an )?(?:player|team|keeper|runner|swimmer)|he|she|i|we|they) )?(?:scored |had |ran |swam |made )?)(?=[0-9])/;
const numeric='([0-9]{1,5})';
const metric='(اهداف|هدفا|هدف|اسيست|تمريرات حاسمه|تمريره حاسمه|مساهمه|مساهمات|نقطه|نقاط|goals?|assists?|goal contributions?|points?)';
const units='(مباراه|مباريات|ماتش|ماتشات|لقاء|لقاءات|دقيقه|دقايق|matches|match|games?|minutes?|mins?)';
const line=new RegExp('^'+numeric+' '+metric+' (?:في|خلال|من|ب|in|over|across) '+numeric+' '+units+'$');
const rate=/ (?:وش |ايش |ما |احسب |اعطيني |عطني |احسب لي |ابي |ابغى |كم )?(?:هو |يكون )?(?:معدل(?:ي|ه|ها|ي في المباراه)?|المعدل|المتوسط|متوسطه|بالمباراه|في المباراه|لكل مباراه|كل مباراه|بالدقيقه|كل 90(?: دقيقه)?|لكل 90(?: دقيقه)?|بال?متوسط|في كل مباراه|per (?:match|game|90(?: minutes?)?)|average|(?:what is |what's |calculate )?(?:(?:the|my|his|her|their) )?(?:average|rate)(?: per (?:match|game|90))?)$/;

export function instantMath(input:string,locale:string) {
  if(!['ar','en'].includes(locale)||input.length>170||/[0-9٠-٩][.,٫٬][0-9٠-٩]|[<>\n]/.test(input))return;
  const q=normalize(input);
  const en=locale==='en';
  const short=/ (?:الرقم فقط|الرقم بس|بس الرقم|just the number)$/.test(q);
  const body=q.replace(/^(?:طيب |تمام |ok |okay )/,'').replace(/ (?:كيف حسبتها|مع الطريقه|مع الحسبه|show the math|show your work|الرقم فقط|الرقم بس|بس الرقم|just the number)$/,'').replace(intro,'');
  const brief=(answer:string,math:string,value:string)=>short?value:'**'+answer+'**\n\n'+math;
  // Sum only explicit goals and assists. Never infer an assist from team goals
  // or translate a match count into minutes. Both inputs belong to the user.
  const pair=body.match(/^([0-9]{1,5}) (?:هدف|اهداف|هدفا|goals?) (?:و\s*(صنع |صنعت |سويت )?|and )([0-9]{1,5})(?: (اسيست|تمريرات حاسمه|تمريره حاسمه|صناعات|assists?))?(?: (?:في|خلال|in|over) ([0-9]{1,5}) (مباراه|مباريات|دقيقه|دقايق|games?|match(?:es)?|minutes?))? (?:كم (?:مساهمه|مساهماتي|مساهماته|عدد المساهمات|معدل المساهمات|معدل مساهماته|معدل مساهماتي)|(?:how many |what are (?:my |his |the )?)?(?:total )?goal contributions?)(?: (بالمباراه|لكل مباراه|لكل 90(?: دقيقه)?|per (?:game|match|90(?: minutes?)?)))?$/);
  if(pair) {
    const [,goals,verb,assists,assistUnit,count,unit,per]=pair;
    if(!verb && !assistUnit)return;
    const total=Number(goals)+Number(assists);
    const work=goals+' + '+assists+' = '+total;
    if(!per){
      if(/معدل/.test(body))return;
      return brief(total+(en?(total===1?' goal contribution.':' goal contributions.'):' مساهمة تهديفية.'),work,String(total));
    }
    const minutes=/90/.test(per);
    if(!Number(count)||minutes!==/دقيقه|دقايق|minutes?/.test(unit))return;
    const factor=minutes?90:1;
    const value=format(total*factor/Number(count));
    const label=en?(value==='1'?' goal contribution':' goal contributions')+(minutes?' per 90 minutes.':' per game.'):
      ' مساهمة تهديفية'+(minutes?' لكل ٩٠ دقيقة.':' في المباراة.');
    const sign=(total*factor*100)%Number(count)===0?' = ':' ≈ ';
    return brief(value+label,work+'\n\n'+total+(minutes?' × 90':'')+' ÷ '+count+sign+value,value);
  }
  const data=body.replace(/ (?:كم |وش |احسب |احسب لي )?(?:معدله |معدلي |المعدل |معدل التسجيل |معدل الاهداف )?(?:لكل|كل) 90(?: دقيقه)?$/,'').replace(rate,'');
  const m=data.match(line);
  if(m && data!==body){
    const [,a,kind,b,unit]=m;
    const minutes=/دقيقه|دقايق|min/.test(unit);
    const suffix=body.slice(data.length);
    const ninety=/90/.test(suffix);
    if(minutes!==ninety)return;
    if(!+b)return en?'How many games or minutes did they play? I need a non-zero total.':'كم مباراة أو دقيقة لعب؟ أحتاج عددًا أكبر من صفر لحساب المعدّل.';
    const label=/هدف|اهداف|^goal(?! contribution)/.test(kind)?['هدف','goals']:
      /اسيست|تمرير|assist/.test(kind)?['تمريرة حاسمة','assists']:/نقطه|نقاط|point/.test(kind)?['نقطة','points']:['مساهمة','goal contributions'];
    const factor=minutes?90:1;
    const value=format(+a*factor/+b);
    const sentence=en?value+' '+(value==='1'?label[1].replace(/s$/,''):label[1])+(minutes?' per 90 minutes.':' per game.'):
      value+' '+label[0]+(minutes?' لكل ٩٠ دقيقة.':' في المباراة.');
    const equation=a+(minutes?' × 90':'')+' ÷ '+b;
    return brief(sentence,(en?'Calculation: ':'الحسبة: ')+equation+(Number(value)*Number(b)===+a*factor?' = ':' ≈ ')+value,value);
  }
  // Only a literal made/attempted ratio; not eFG%, save percentages from vague box scores or career data.
  const pct=body.match(/^(?:(?:نسبه النجاح|نسبه الفوز|كم النسبه|نسبه التصويب|كم نسبه التصويب|what percentage is|what is the percentage|win percentage|shooting percentage) )?([0-9]{1,5}) (?:من(?: اصل)?|out of|of) ([0-9]{1,5})(?: (?:محاوله|محاولات|تسديده|تسديدات|رميه|رميات|مباراه|مباريات|shots?|attempts?|games?))?(?: (?:كم النسبه|كم نسبتي|كم نسبته|كم نسبه نجاحي|كم نسبه الفوز|كم نسبه التصويب|كنسبه مئويه|وش النسبه|what percentage|as a percentage|shooting percentage|win percentage))?$/);
  if(pct && /نسب|percentage/.test(body) && +pct[2] && +pct[1]<=+pct[2]){
    const n=format(100*Number(pct[1])/Number(pct[2]))+'%';
    return brief(n,(en?'Calculation: ':'الحسبة: ')+pct[1]+' ÷ '+pct[2]+' × 100',n);
  }
  const pace=body.match(/^([0-9]{1,3})\s*(?:كم|كيلو|كيلومتر|km|kilomet(?:er|re)s?) (?:في|خلال|in) ([0-9]{1,4}) (?:دقيقه|دقايق|minutes?|mins?) (?:كم |وش |what is |what's )?(?:البيس|الوتيره|وتيرتي|دقيقه لكل كيلو|سرعتي|سرعته|السرعه|متوسط السرعه|(?:my |the )?(?:average )?(?:pace|speed)(?: per km)?)$/);
  if(pace && +pace[1] && +pace[2]){
    const km=+pace[1],min=+pace[2];
    if(/سرع|speed/.test(body)){
      const n=format(km*60/min);
      return brief(n+(en?' km/h':' كم/ساعة'),km+' × 60 ÷ '+min,n);
    }
    const sec=Math.round(min*60/km);
    if(!sec)return;
    const n=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
    return brief(n+(en?' min/km':' دقيقة لكل كيلومتر'),min+(en?' minutes ÷ ':' دقيقة ÷ ')+km+(en?' km':' كم'),n);
  }
}

// A number alone is ambiguous. Only replace a measurement when both its
// unit and the previous local answer match. Store the revised problem, not
// a chain of edits, so another change still uses the right denominator.
export function mathTurn(input:string,prior:string,previous:string,locale:string) {
  if(!prior || !previous || !['ar','en'].includes(locale) || input.length>100 || /[0-9٠-٩][.,٫٬][0-9٠-٩]/.test(input))return;
  const q=normalize(input).replace(/^(?:طيب |and )?/,'');
  const more=/^(?:كيف حسبتها|كيف طلعت النتيجه|وش الحسبه|show the math|how did you calculate that|show your work)$/.test(q);
  const less=/^(?:الرقم (?:فقط|بس)|بس الرقم|اختصرها|just the number|only the number)$/.test(q);
  const change=q.match(/^(?:(?:ولو|لو|واذا|اذا|and|what if|if) )?(?:صنع |صنعت |لعب |لعبت |سجل |سجلت |كان |كانت |في |بدلها |بدالها |in |he played |he scored |he made |i ran |i scored )?([0-9]{1,5}) (اسيست|تمريرات حاسمه|تمريره حاسمه|assists?|هدف|اهداف|هدفا|مباراه|مباريات|دقيقه|دقايق|goals?|games?|matches|match|minutes?|mins?)$/);
  const translate=/^(?:بالانجليزي|بالعربي|in arabic|in english)$/.test(q);
  if(!more && !less && !change && !translate)return;
  if(previous!==instantMath(prior,'ar') && previous!==instantMath(prior,'en'))return;
  let question=normalize(prior).replace(/ (?:الرقم فقط|الرقم بس|بس الرقم|just the number|كيف حسبتها|مع الطريقه|مع الحسبه|show the math|show your work)$/,'');
  if(change) {
    const unit=change[2];
    const category=/هدف|اهداف|goal/.test(unit)?'goal':/اسيست|تمرير|assist/.test(unit)?'assist':/min|دقيقه|دقايق/.test(unit)?'time':'games';
    const pattern=category==='goal'?/\b\d+ (?=اهداف |هدف |هدفا |goals? )/:
      category==='assist'?/(?:\b|(?<=و))\d+ (?=اسيست |تمريرات حاسمه |تمريره حاسمه |assists? )|(?<=صنع |صنعت |سويت )\d+ /:
      category==='time'?/\b\d+ (?=دقيقه |دقايق |minutes? |mins? )/:/\b\d+ (?=مباريات |مباراه |matches |match |games? )/;
    // Do not replace the “90” in the requested output unit.
    if(!pattern.test(question))return;
    question=question.replace(pattern,change[1]+' ');
  }
  if(less)question+=' '+(locale==='en'?'just the number':'الرقم فقط');
  const answer=instantMath(question,locale);
  if(answer)return {answer,question};
}


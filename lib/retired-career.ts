export function careerCount(value:unknown):number|null {
 if(typeof value!=='string'||!/^\d{1,6}$/.test(value.trim()))return null;
 return Number(value.trim());
}
export function careerStats(attrs:Record<string,string>){
 const matches=careerCount(attrs.matches),goals=careerCount(attrs.goals),assists=careerCount(attrs.assists);
 let source:string|null=null;
 try{const url=new URL(attrs.source);if(url.protocol==='https:'&&!url.username&&!url.password)source=url.href;}catch{}
 if(!source)return {matches:null,goals:null,assists:null,contributions:null,source};
 return {matches,goals,assists,contributions:goals!==null&&assists!==null?goals+assists:null,source};
}

export type OfflineLead={externalId:string;name:string;phoneNumber:string;emailAddress?:string;accountName?:string;description?:string;capturedAt?:string};
type StorageLike=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const KEY='bidar_offline_leads';
export const MAX_QUEUED_LEADS=500;

export function readOfflineLeadQueue(storage:StorageLike=window.localStorage):OfflineLead[]{
  try{const value=JSON.parse(storage.getItem(KEY)||'[]') as unknown;if(!Array.isArray(value))return[];return value.filter(isOfflineLead)}catch{return[]}
}

export function enqueueOfflineLead(lead:OfflineLead,storage:StorageLike=window.localStorage):void{
  if(!isOfflineLead(lead))throw new TypeError('A lead ID, name, and phone number are required.');
  const queue=readOfflineLeadQueue(storage);
  if(queue.some(item=>item.externalId===lead.externalId))return;
  if(queue.length>=MAX_QUEUED_LEADS)throw new Error('Offline lead queue is full. Connect to the internet to sync saved leads.');
  queue.push(lead);storage.setItem(KEY,JSON.stringify(queue));
}

export async function flushOfflineLeadQueue(send:(lead:OfflineLead)=>Promise<boolean>,storage:StorageLike=window.localStorage):Promise<{sent:number;remaining:number}>{
  const queue=readOfflineLeadQueue(storage);const pending:OfflineLead[]=[];let sent=0;
  for(let index=0;index<queue.length;index++){
    const lead=queue[index];
    try{if(await send(lead)){sent++;continue}}catch{/* Keep the lead queued for the next connection. */}
    pending.push(lead,...queue.slice(index+1));break;
  }
  if(pending.length)storage.setItem(KEY,JSON.stringify(pending));else storage.removeItem(KEY);
  return{sent,remaining:pending.length};
}

function isOfflineLead(value:unknown):value is OfflineLead{
  if(!value||typeof value!=='object')return false;const lead=value as Partial<OfflineLead>;
  return typeof lead.externalId==='string'&&/^[A-Za-z0-9._:-]{1,80}$/.test(lead.externalId)&&typeof lead.name==='string'&&lead.name.trim()!==''&&typeof lead.phoneNumber==='string'&&lead.phoneNumber.trim()!=='';
}

import {describe,expect,it} from 'vitest';
import {enqueueOfflineLead,flushOfflineLeadQueue,readOfflineLeadQueue} from '../features/leads/offlineLeadQueue';

describe('offline lead queue',()=>{
it('retains an external id across enqueue and retries without duplicate queue records',()=>{const storage=new MemoryStorage();const lead={externalId:'expo-1',name:'سارا رضایی',phoneNumber:'09120000000'};enqueueOfflineLead(lead,storage);enqueueOfflineLead(lead,storage);expect(readOfflineLeadQueue(storage)).toEqual([lead]);});
it('removes only successfully synchronized leads',async()=>{const storage=new MemoryStorage();enqueueOfflineLead({externalId:'ok',name:'الف',phoneNumber:'09120000001'},storage);enqueueOfflineLead({externalId:'retry',name:'ب',phoneNumber:'09120000002'},storage);const result=await flushOfflineLeadQueue(async lead=>lead.externalId==='ok',storage);expect(result).toEqual({sent:1,remaining:1});expect(readOfflineLeadQueue(storage).map(lead=>lead.externalId)).toEqual(['retry']);});
it('caps queue size and rejects malformed persisted queue content',()=>{const storage=new MemoryStorage();storage.setItem('bidar_offline_leads','not-json');expect(readOfflineLeadQueue(storage)).toEqual([]);expect(()=>enqueueOfflineLead({externalId:'',name:'',phoneNumber:''},storage)).toThrow();});
it('keeps every queued lead and rejects the next one at the safety limit',()=>{const storage=new MemoryStorage();for(let i=0;i<500;i++)enqueueOfflineLead({externalId:`lead-${i}`,name:'مخاطب',phoneNumber:'09120000000'},storage);expect(readOfflineLeadQueue(storage)).toHaveLength(500);expect(()=>enqueueOfflineLead({externalId:'lead-overflow',name:'مخاطب',phoneNumber:'09120000000'},storage)).toThrow(/queue is full/i);expect(readOfflineLeadQueue(storage)).toHaveLength(500);});
});

class MemoryStorage implements Pick<Storage,'getItem'|'setItem'|'removeItem'>{private values=new Map<string,string>();getItem(key:string){return this.values.get(key)??null}setItem(key:string,value:string){this.values.set(key,value)}removeItem(key:string){this.values.delete(key)}}

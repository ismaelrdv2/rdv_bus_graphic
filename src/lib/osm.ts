import type {Track,MapLine} from './telemetry';
export type Region={key:string;south:number;west:number;north:number;east:number};
const step=.04;
export function osmRegions(track:Track):Region[]{
 if(track.demo)return [];
 const regions=new Map<string,Region>();
 for(const p of track.points){
  if(!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||Math.abs(p.lat)>85||Math.abs(p.lon)>179.9)continue;
  const y=Math.floor(p.lat/step),x=Math.floor(p.lon/step),key=y+':'+x;
  if(regions.has(key))continue;
  if(regions.size>=16)throw Error('Percurso excede 16 regiões nesta alpha. Importe um trecho menor ou um GeoJSON local.');
  const dy=.024,dx=dy/Math.max(.1,Math.cos((y+.5)*step*Math.PI/180));
  regions.set(key,{key,south:Math.max(-85,y*step-dy),north:Math.min(85,(y+1)*step+dy),west:Math.max(-180,x*step-dx),east:Math.min(180,(x+1)*step+dx)});
 }
 return [...regions.values()];
}
export function osmQuery(r:Region){return '[out:json][timeout:25][maxsize:33554432];way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|road|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link|pedestrian|track)$"]('+[r.south,r.west,r.north,r.east].map(x=>x.toFixed(5)).join(',')+');out tags geom;';}
export function parseOsm(raw:unknown):MapLine[]{
 const obj=raw as {elements?:unknown[];remark?:string};
 if(obj?.remark||!Array.isArray(obj?.elements)||obj.elements.length>50000)throw Error('Resposta OSM incompleta ou muito extensa.');
 let count=0;const lines:MapLine[]=[];
 for(const item of obj.elements){
  const w=item as {type?:string;id?:number;tags?:Record<string,string>;geometry?:{lat:number;lon:number}[]};
  if(w?.type!=='way'||!Number.isSafeInteger(w.id)||!Array.isArray(w.geometry))continue;
  const coords=w.geometry.filter(p=>p&&Number.isFinite(p.lon)&&Number.isFinite(p.lat)&&Math.abs(p.lon)<=180&&Math.abs(p.lat)<=90).map(p=>[p.lon,p.lat] as [number,number]);
  count+=coords.length;if(count>300000)throw Error('Cartografia muito extensa.');
  if(coords.length>=2)lines.push({coords,name:(w.tags?.name||w.tags?.ref||'').slice(0,120)||undefined,highway:w.tags?.highway,osmId:w.id,source:'osm'});
 }
 return lines;
}
export const OSM_ENDPOINTS=[
 'https://overpass-api.de/api/interpreter',
 'https://overpass.private.coffee/api/interpreter'
] as const;
function waitRetry(signal:AbortSignal):Promise<void>{
 return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(Error('Carregamento cancelado.'));return;}
  const stop=()=>{clearTimeout(timer);signal.removeEventListener('abort',stop);reject(Error('Carregamento cancelado.'));};
  const timer=setTimeout(()=>{signal.removeEventListener('abort',stop);resolve();},1200);
  signal.addEventListener('abort',stop,{once:true});
 });
}
/** Uma tentativa por servidor; evita repetição agressiva quando há limite ou indisponibilidade. */
export async function requestOsmRegion(region:Region,signal:AbortSignal,report:(message:string)=>void=()=>{},preferred=0,fetcher:typeof fetch=fetch):Promise<{lines:MapLine[];provider:number}>{
 const failures:string[]=[];
 const order=[preferred,1-preferred];
 for(const [index,provider] of order.entries()){
  if(signal.aborted)throw Error('Carregamento cancelado.');
  if(index)await waitRetry(signal);
  const endpoint=OSM_ENDPOINTS[provider],name=provider===0?'Overpass principal':'Overpass alternativo';
  report(index?'Servidor indisponível. Tentando '+name+'…':'Consultando '+name+'…');
  const controller=new AbortController(),cancel=()=>controller.abort();
  signal.addEventListener('abort',cancel,{once:true});
  if(signal.aborted)cancel();
  const timer=setTimeout(cancel,40000);
  try{
   const res=await fetcher(endpoint,{method:'POST',body:new URLSearchParams({data:osmQuery(region)}),signal:controller.signal,credentials:'omit'});
   if(!res.ok)throw Error('HTTP '+res.status);
   const length=Number(res.headers.get('content-length')||0);
   if(length>20000000)throw Error('Mapa acima do limite.');
   const data=await res.text();if(data.length>20000000)throw Error('Mapa acima do limite.');
   const lines=parseOsm(JSON.parse(data));
   if(signal.aborted)throw Error('Carregamento cancelado.');
   return {lines,provider};
  }catch(e){
   if(signal.aborted)throw Error('Carregamento cancelado.');
   failures.push(name+': '+(controller.signal.aborted?'tempo limite':e instanceof Error?e.message:String(e)));
  }finally{clearTimeout(timer);signal.removeEventListener('abort',cancel);}
 }
 throw Error('Servidores de cartografia indisponíveis ('+failures.join('; ')+'). Tente novamente mais tarde ou importe GeoJSON.');
}

type Entry={key:string;at:number;lines:MapLine[]};
const ttl=30*86400000;
function db():Promise<IDBDatabase>{return new Promise((ok,no)=>{const r=indexedDB.open('rdv-osm-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('regions',{keyPath:'key'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});}
async function cached(key:string):Promise<Entry|undefined>{
 let d:IDBDatabase|undefined;try{d=await db();return await new Promise((ok,no)=>{const r=d!.transaction('regions','readonly').objectStore('regions').get(key);r.onsuccess=()=>ok(r.result as Entry|undefined);r.onerror=()=>no(r.error);});}catch{return undefined;}finally{d?.close();}
}
async function remember(entry:Entry){
 let d:IDBDatabase|undefined;try{d=await db();await new Promise<void>((ok,no)=>{const tx=d!.transaction('regions','readwrite'),s=tx.objectStore('regions');s.put(entry);const req=s.openCursor();const keys:{key:string;at:number}[]=[];req.onsuccess=()=>{const c=req.result;if(c){keys.push({key:c.value.key,at:c.value.at});c.continue();}else for(const k of keys.sort((a,b)=>b.at-a.at).slice(24))s.delete(k.key);};tx.oncomplete=()=>ok();tx.onerror=()=>no(tx.error);tx.onabort=()=>no(tx.error);});}catch{/* mapa permanece em memória */}finally{d?.close();}
}
export async function loadOsm(track:Track,authorize:()=>boolean,progress:(done:number,total:number)=>void,signal:AbortSignal,report:(message:string)=>void=()=>{}):Promise<{lines:MapLine[];partial:boolean}>{
 const regions=osmRegions(track);if(!regions.length)throw Error('Importe GPS real com coordenadas válidas.');
 const entries=await Promise.all(regions.map(r=>cached(r.key)));
 let online=entries.some(e=>!e||Date.now()-e.at>ttl)&&authorize(),partial=false,vertices=0,reason='',preferred=0;
 const merged=new Map<number,MapLine>();
 for(let i=0;i<regions.length;i++){
  if(signal.aborted)throw Error('Carregamento cancelado.');
  let entry=entries[i];
  if(!entry||Date.now()-entry.at>ttl){
   if(online){
    try{
     const result=await requestOsmRegion(regions[i],signal,report,preferred);
     preferred=result.provider;
     entry={key:regions[i].key,at:Date.now(),lines:result.lines};await remember(entry);
    }catch(e){if(signal.aborted)throw e;online=false;partial=true;reason=e instanceof Error?e.message:String(e);}
   }else if(!entry){partial=true;}
  }
  if(entry)for(const line of entry.lines){if(line.osmId!==undefined&&!merged.has(line.osmId)){vertices+=line.coords.length;if(vertices>300000)throw Error('Cartografia excede limite de memória desta alpha.');merged.set(line.osmId,line);}}
  progress(i+1,regions.length);
 }
 if(!merged.size)throw Error(reason||'Sem cartografia local; tente novamente ou importe GeoJSON.');
 return {lines:[...merged.values()],partial};
}

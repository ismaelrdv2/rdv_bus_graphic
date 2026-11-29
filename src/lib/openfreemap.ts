import {VectorTile} from '@mapbox/vector-tile';
import Pbf from 'pbf';
import type {Track,MapLine} from './telemetry';

export const TILEJSON='https://tiles.openfreemap.org/planet/latest';
type Tile={x:number;y:number;z:number};
const MAX_TILES=144, MAX_VERTICES=300000;
const roadClasses=new Set(['motorway','trunk','primary','secondary','tertiary','minor','service','track','path','residential','unclassified','living_street','pedestrian','road']);
export function routeTiles(track:Track,z=14):Tile[]{
 if(track.demo)return [];
 const n=2**z,tiles=new Map<string,Tile>();
 for(const p of track.points){
  if(!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||Math.abs(p.lat)>85||Math.abs(p.lon)>180)continue;
  const x=Math.floor((p.lon+180)/360*n),a=p.lat*Math.PI/180,y=Math.floor((1-Math.asinh(Math.tan(a))/Math.PI)/2*n);
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
   const xx=((x+dx)%n+n)%n,yy=y+dy;if(yy<0||yy>=n)continue;
   const key=xx+':'+yy;if(!tiles.has(key))tiles.set(key,{x:xx,y:yy,z});
   if(tiles.size>MAX_TILES)throw Error('Percurso muito extenso para esta versão. Divida o GPS em trechos menores.');
  }
 }
 return [...tiles.values()];
}
export function decodeRoads(bytes:Uint8Array,t:Tile):MapLine[]{
 if(!bytes.length)return [];
 const tile=new VectorTile(new Pbf(bytes)),roads:MapLine[]=[];
 let vertices=0;
 for(const nameLayer of ['transportation_name','transportation']){
  const layer=tile.layers[nameLayer];if(!layer)continue;
  for(let i=0;i<layer.length;i++){
   const f=layer.feature(i),props=f.properties,highway=String(props.class||'road');
   if(f.type!==2||!roadClasses.has(highway))continue;
   const name=String(props['name:pt']||props.name||props['name:latin']||props.ref||'').slice(0,120)||undefined;
   if(nameLayer==='transportation_name'&&!name)continue;
   const g=f.toGeoJSON(t.x,t.y,t.z).geometry;
   const paths=g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[];
   for(const path of paths){
    const coords=path.filter(p=>Number.isFinite(p[0])&&Number.isFinite(p[1])).map(p=>[p[0],p[1]] as [number,number]);
    vertices+=coords.length;if(vertices>MAX_VERTICES)throw Error('Bloco cartográfico muito extenso.');
    if(coords.length>1)roads.push({coords,name,highway,source:'openfreemap'});
   }
  }
 }
 return roads;
}
async function timedFetch(url:string,signal:AbortSignal,fetcher:typeof fetch){
 if(signal.aborted)throw Error('Carregamento cancelado.');
 const controller=new AbortController(),abort=()=>controller.abort();
 signal.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(abort,20000);
 try{
  const res=await fetcher(url,{signal:controller.signal,credentials:'omit'});
  if(!res.ok)throw Error('HTTP '+res.status);
  const size=Number(res.headers.get('content-length')||0);
  if(size>8e6)throw Error('Resposta acima do limite.');
  const bytes=await res.arrayBuffer();if(bytes.byteLength>8e6)throw Error('Resposta acima do limite.');
  return new Uint8Array(bytes);
 }catch(e){if(signal.aborted)throw Error('Carregamento cancelado.');if(controller.signal.aborted)throw Error('Tempo limite de conexão.');throw e;}
 finally{clearTimeout(timer);signal.removeEventListener('abort',abort);}
}
export async function loadOpenFreeMap(track:Track,authorize:()=>boolean,progress:(done:number,total:number)=>void,signal:AbortSignal,report:(message:string)=>void=()=>{},fetcher:typeof fetch=fetch):Promise<{lines:MapLine[];partial:boolean}>{
 const tiles=routeTiles(track);if(!tiles.length)throw Error('Importe GPS real com coordenadas válidas.');
 if(!authorize())throw Error('Consulta online não autorizada. Importe GeoJSON ou tente novamente.');
 report('Conectando ao OpenFreeMap…');
 let template:string;
 try{
  const meta=JSON.parse(new TextDecoder().decode(await timedFetch(TILEJSON,signal,fetcher))) as {tiles?:string[]};
  template=meta.tiles?.[0]||'';
  const u=new URL(template.replace('{z}','14').replace('{x}','0').replace('{y}','0'));
  if(u.protocol!=='https:'||u.hostname!=='tiles.openfreemap.org'||!['{z}','{x}','{y}'].every(s=>template.includes(s)))throw Error('TileJSON inválido.');
 }catch(e){throw Error('OpenFreeMap (conexão/TileJSON): '+(e instanceof Error?e.message:String(e)));}
 const roads:MapLine[]=[],seen=new Set<string>();let done=0,failures=0,vertices=0,lastError='';
 for(let i=0;i<tiles.length;i+=4){
  if(signal.aborted)throw Error('Carregamento cancelado.');
  const batch=await Promise.allSettled(tiles.slice(i,i+4).map(async t=>{
   const url=template.replace('{z}',String(t.z)).replace('{x}',String(t.x)).replace('{y}',String(t.y));
   return decodeRoads(await timedFetch(url,signal,fetcher),t);
  }));
  if(signal.aborted)throw Error('Carregamento cancelado.');
  for(const result of batch){
   if(result.status==='rejected'){failures++;lastError=String(result.reason);}
   else for(const l of result.value){
    const key=(l.name||'')+'|'+l.coords.map(p=>p.join(',')).join(';');
    if(seen.has(key))continue;seen.add(key);
    vertices+=l.coords.length;if(vertices>MAX_VERTICES)throw Error('Cartografia excede o limite de memória; divida o percurso.');
    roads.push(l);
   }
   progress(++done,tiles.length);
  }
  if(failures===done&&done>=8)break;
 }
 if(!roads.length)throw Error('OpenFreeMap: nenhuma via carregada. '+(lastError||'Região sem cartografia disponível.'));
 return {lines:roads,partial:failures>0};
}

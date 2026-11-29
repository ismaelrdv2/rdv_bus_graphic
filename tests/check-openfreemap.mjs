import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import Pbf from 'pbf';
const source=readFileSync(new URL('../src/lib/openfreemap.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replaceAll("'@mapbox/vector-tile'",JSON.stringify(import.meta.resolve('@mapbox/vector-tile'))).replaceAll("'pbf'",JSON.stringify(import.meta.resolve('pbf')));
const m=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const track={points:[{lat:-15.6,lon:-56.1}]};
assert.equal(m.routeTiles(track).length,9);
assert.equal(m.routeTiles({...track,demo:true}).length,0);
const p=new Pbf();
p.writeMessage(3,(_,l)=>{
 l.writeStringField(1,'transportation_name');l.writeVarintField(15,2);l.writeVarintField(5,4096);
 l.writeStringField(3,'name');l.writeStringField(3,'class');
 l.writeMessage(4,(_,v)=>v.writeStringField(1,'Rua Teste'),null);
 l.writeMessage(4,(_,v)=>v.writeStringField(1,'minor'),null);
 l.writeMessage(2,(_,f)=>{f.writeVarintField(3,2);f.writePackedVarint(2,[0,0,1,1]);f.writePackedVarint(4,[9,20,20,10,40,0]);},null);
},null);
const data=p.finish(),roads=m.decodeRoads(data,m.routeTiles(track)[0]);
assert.equal(roads[0].name,'Rua Teste');assert.equal(roads[0].coords.length,2);assert.equal(roads[0].source,'openfreemap');
let calls=0;
const result=await m.loadOpenFreeMap(track,()=>true,()=>{},new AbortController().signal,()=>{},async url=>{
 calls++;return url===m.TILEJSON?new Response(JSON.stringify({tiles:['https://tiles.openfreemap.org/planet/test/{z}/{x}/{y}.pbf']})):new Response(data);
});
assert.equal(calls,10);assert.equal(result.partial,false);assert(result.lines.length>0);
await assert.rejects(()=>m.loadOpenFreeMap(track,()=>false,()=>{},new AbortController().signal),/não autorizada/);
await assert.rejects(()=>m.loadOpenFreeMap(track,()=>true,()=>{},new AbortController().signal,()=>{},async()=>new Response('',{status:503})),/HTTP 503/);
console.log('OpenFreeMap: tiles, MVT, nomes, consentimento e erros HTTP OK.');

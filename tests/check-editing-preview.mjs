import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import ts from 'typescript';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const code=ts.transpileModule(read('src/lib/timing.ts'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {editingPreviewTime,motionAt,exportFrameTime}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
assert.equal(editingPreviewTime(5.3),2.5);
for(const d of [1,1.1,1.5,2,3,5.3,10,60]){
 const t=editingPreviewTime(d);assert(t>=Math.min(.8,d*.65));assert(t<d-Math.min(.5,d*.25));assert.equal(motionAt(t,d,'fade').alpha,1);assert.equal(exportFrameTime(0,20,d),0);
}
const app=read('src/App.svelte');
for(const x of ["if(mode==='wizard')startWizard();else showEditingFrame();","selectedId=target.id;showEditingFrame();","restoreMode();showEditingFrame();editorEntered=true","function stopAndRewind(): void { stopPlayback(); time = 0; }","time = clamp(value, 0, activeDuration);"])assert(app.includes(x),x);
console.log('Quadro estável, categorias e transporte Desktop: OK.');

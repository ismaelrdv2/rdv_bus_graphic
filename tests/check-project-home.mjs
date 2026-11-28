import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const app=read('src/App.svelte'),home=read('src/components/ProjectHome.svelte');
for(const x of ['editorEntered','hasResume','restoreMode','onNew={enterNew}','if(editorEntered) autosaveOk','changeCanvas(\'orientation\',format)','saveProject({...project,productionMode})'])assert(app.includes(x),x);
for(const x of ['Novo projeto','Abrir existente','16:9','9:16','Passo a passo (ZIP)','Continuar último projeto','branding/splash.jpg'])assert(home.includes(x),x);
assert(read('src/lib/validation.ts').includes("productionMode: raw.productionMode==='wizard'"));
console.log('Tela inicial, seleção de projeto e autosave: OK.');

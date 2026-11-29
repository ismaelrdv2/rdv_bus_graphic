import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const video = read('src/lib/video.ts');
const app = read('src/App.svelte');
const native = read('src-tauri/src/lib.rs');

for (const format of ['mov-qtrle','mov-prores','mkv-ffv1','webm-vp9'])
  assert(video.includes(format) && native.includes(format), 'Formato alfa removido: '+format);
assert(video.includes("'mp4-h264'"), 'Preset MP4 ausente');
assert(native.includes('"mp4-h264" => Some(("mp4"'), 'Backend FFmpeg não reconhece MP4');
assert(native.includes('"libx264"') && native.includes('"yuv420p"'), 'Codificação H.264 inválida');
assert(video.includes("green:'#00ff00'") && video.includes("blue:'#0000ff'"), 'Cor Chroma Key divergente');
assert(video.includes("background !== 'transparent'"), 'Ramo de composição alfa incorreto');
assert(video.includes("getContext('2d', { alpha: background === 'transparent' })"));
assert(app.includes('value="green"') && app.includes('value="blue"'), 'Opções Chroma Key ausentes');
assert(app.includes("disabled={videoFormat==='mp4-h264'}"), 'MP4 não deve permitir alfa');
assert(app.includes('effectiveBackground'), 'MP4 deve ter fundo opaco mesmo durante troca de preset');
console.log('Contratos da exportação Desktop (alfa nativo e MP4/Chroma Key): OK.');

const navigator=readFileSync(new URL('../src/components/Navigator.svelte',import.meta.url),'utf8');
assert(navigator.includes('option value="webm"'));
assert(app.includes("mode==='webm'?'webm-vp9'"));
assert(native.includes('frames: u64')&&native.includes('frames == 0'));
assert(!native.includes('max_frames')&&!app.includes('frames>1800')&&!app.includes('frames>216000'));
assert(native.includes('fs2::available_space')&&native.includes('job.written % 60'));
assert(navigator.includes('option value="mkv"')&&navigator.includes('option value="prores"'));
console.log('Navigator: WebM VP9 alpha e duração longa OK.');

import ts from 'typescript';
const timingSource=read('src/lib/timing.ts');
const js=ts.transpileModule(timingSource,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const timing=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
for(const fps of [30,60])for(const seconds of [254.35,1801,7200,14400]){
 assert.equal(timing.videoFrameCount(seconds,fps,'ceil'),Math.ceil(seconds*fps));
 assert.equal(timing.normalizeDuration(seconds),seconds);
}
for(const bad of [0,-1,NaN,Infinity,Number.MAX_VALUE])assert.throws(()=>timing.videoFrameCount(bad,60));
assert.throws(()=>timing.videoFrameCount(10,0));
assert(read('src/lib/validation.ts').includes('duration: normalizeDuration(canvas.duration)'));
assert(!read('src/components/PropertiesPanel.svelte').includes('min="1" max="60" step="0.1"'));
console.log('Durações acima de 4 horas, validação numérica, espaço livre e formatos Navigator: OK.');

<script lang="ts">
  import {onMount} from 'svelte';
  export let platform:'Mobile'|'Desktop'='Mobile';
  export let version='';
  export let ready=true;
  export let lastName='';
  export let error='';
  export let onNew:(format:'landscape'|'portrait',mode:'manual'|'wizard')=>void;
  export let onOpen:()=>void;
  export let onResume:()=>void;
  let splash=true;
  let format:'landscape'|'portrait'='landscape';
  let mode:'manual'|'wizard'='manual';
  onMount(()=>{const timer=setTimeout(()=>splash=false,1600);return ()=>clearTimeout(timer);});
</script>
{#if splash}
  <div class="rdv-startup rdv-splash" role="status" aria-label="RDV Bus Studio">
    <img src="./branding/splash.jpg" alt="RDV Bus Studio — RDV Software"/>
    <small>{platform.toUpperCase()} · {version}</small>
    <button type="button" on:click={()=>splash=false}>Continuar</button>
  </div>
{:else}
  <div class="rdv-startup">
    <div class="rdv-home">
      <div class="rdv-brand">
        <img src="./branding/splash.jpg" alt="RDV Bus Studio e RDV Software"/>
        <small>{platform.toUpperCase()} · {version}</small>
      </div>
      <section class="rdv-home-panel" aria-label="Projetos">
        <h1>Bem-vindo ao RDV Bus Studio</h1>
        <div class="rdv-home-actions">
          <button type="button" class="rdv-gold" disabled={!ready} on:click={()=>onNew(format,mode)}>＋ Novo projeto</button>
          <button type="button" disabled={!ready} on:click={onOpen}>▱ Abrir existente</button>
        </div>
        <fieldset>
          <legend>Proporção da tela</legend>
          <div class="rdv-home-actions">
            <button type="button" class:chosen={format==='landscape'} aria-pressed={format==='landscape'} on:click={()=>format='landscape'}><span class="rdv-aspect horizontal"></span>16:9</button>
            <button type="button" class:chosen={format==='portrait'} aria-pressed={format==='portrait'} on:click={()=>format='portrait'}><span class="rdv-aspect vertical"></span>9:16</button>
          </div>
        </fieldset>
        <fieldset>
          <legend>Modo de trabalho</legend>
          <div class="rdv-home-actions">
            <button type="button" class:chosen={mode==='manual'} aria-pressed={mode==='manual'} on:click={()=>mode='manual'}><strong>Manual</strong><small>Produção individual</small></button>
            <button type="button" class:chosen={mode==='wizard'} aria-pressed={mode==='wizard'} on:click={()=>mode='wizard'}><strong>Passo a passo (ZIP)</strong><small>Produção guiada</small></button>
          </div>
        </fieldset>
        <p class="rdv-hint">As opções acima são para novos projetos. Arquivos existentes mantêm suas configurações.</p>
        {#if lastName}<button type="button" class="rdv-resume" disabled={!ready} on:click={onResume}>Continuar último projeto · {lastName}</button>{/if}
        {#if !ready}<p role="status">Carregando projetos locais…</p>{/if}
        {#if error}<p class="rdv-error" role="alert">{error}</p>{/if}
      </section>
    </div>
  </div>
{/if}
<style>
  .rdv-startup{position:fixed;inset:0;z-index:300;overflow:auto;overscroll-behavior:contain;display:grid;place-items:center;padding:calc(18px + var(--safe-area-inset-top,env(safe-area-inset-top,0px))) 18px calc(18px + var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px)));box-sizing:border-box;background:radial-gradient(ellipse at 25% 25%,#49205b,#231031 55%,#160b22);color:#f9efff;font:inherit}
  .rdv-home{width:min(100%,1100px);display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr);align-items:center;gap:24px}
  .rdv-brand,.rdv-splash{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px}
  .rdv-brand img,.rdv-splash img{display:block;width:min(100%,340px);max-height:55dvh;object-fit:contain;border-radius:16px;box-shadow:0 20px 60px #0006}
  .rdv-splash img{width:min(86vw,390px);max-height:73dvh;animation:rdv-intro .5s ease-out both}
  @keyframes rdv-intro{from{opacity:0;transform:scale(.98)}to{opacity:1;transform:scale(1)}}
  .rdv-brand small,.rdv-splash small{color:#d0b6de;font-size:12px;letter-spacing:1px}
  .rdv-home-panel{display:flex;flex-direction:column;gap:14px;min-width:0;padding:clamp(16px,3vw,32px);border:1px solid #78518b;border-radius:20px;background:#2e193de8;box-shadow:0 18px 65px #0004}
  .rdv-home-panel h1{font-size:clamp(19px,2.4vw,28px);margin:0 0 4px;color:#f6d37e}
  .rdv-home-actions{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  button{font:inherit;min-height:48px;padding:12px 10px;border:1px solid #78568b;border-radius:11px;background:#3d2750;color:#f6eafa;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px;cursor:pointer;font-weight:700}
  button:disabled{opacity:.5;cursor:default}button:focus-visible{outline:2px solid #ffe18e;outline-offset:3px}
  button.rdv-gold{background:linear-gradient(125deg,#ffe08a,#d69c35);color:#24152c;border-color:#f7d16d}
  button.chosen{background:#63405b;border-color:#f6cb68;box-shadow:inset 0 0 0 1px #f6cb68}
  button small{width:100%;font-weight:400;color:#dfcce9;font-size:12px}
  fieldset{border:0;margin:0;padding:0;min-width:0}legend{font-size:14px;font-weight:750;color:#edca79;margin-bottom:8px}
  .rdv-aspect{display:inline-block;border:2px solid currentColor;border-radius:3px;width:26px;height:15px}.rdv-aspect.vertical{width:15px;height:26px}
  .rdv-hint{margin:0;font-size:12px;color:#cbb0d9;line-height:1.45}.rdv-resume{width:100%;overflow-wrap:anywhere}.rdv-error{color:#ffc1c1;margin:0}
  @media(max-width:740px),(orientation:portrait){.rdv-home{grid-template-columns:1fr;gap:16px}.rdv-brand img{width:min(60vw,215px);max-height:32dvh}.rdv-home-panel{gap:11px}.rdv-startup{align-items:start}.rdv-splash{align-items:center}}
  @media(prefers-reduced-motion:reduce){.rdv-splash img{animation:none}}
</style>

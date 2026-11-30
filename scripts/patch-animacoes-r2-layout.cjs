const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const catalog = require('../src/data/animacoesCatalog.json');

const R2_CONFIG = {
  endpoint: 'https://f654819db5e99f6d7f9475abf6e3f834.r2.cloudflarestorage.com',
  accessKeyId: '199f43b3ef1e89db1506e45430cb4660',
  secretAccessKey: '6ac079b15bc8f24d9bbeacdf5bbb7ad9ead1b1caa96eafe1ba1b75d15200c6bc',
  bucket: 'estudos-juridicos-midias',
};

const s3 = new S3Client({
  region: 'auto',
  endpoint: R2_CONFIG.endpoint,
  credentials: {
    accessKeyId: R2_CONFIG.accessKeyId,
    secretAccessKey: R2_CONFIG.secretAccessKey,
  },
});

const OVERRIDE_STYLE = `<style id="app-prime-override">
  :root {
    --bg: #09090b !important;
    --panel: #141416 !important;
    --ink: #fafafa !important;
    --ink2: #a1a1aa !important;
    --line: rgba(255, 255, 255, 0.1) !important;
    --chip: #18181b !important;
    --navy: #27272a !important;
    --shadow: none !important;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #09090b !important;
      --panel: #141416 !important;
      --ink: #fafafa !important;
      --ink2: #a1a1aa !important;
      --line: rgba(255, 255, 255, 0.1) !important;
      --chip: #18181b !important;
      --navy: #27272a !important;
    }
  }
  html, body {
    margin: 0 !important;
    padding: 0 !important;
    background: #09090b !important;
    color: #fafafa !important;
    overflow: hidden !important;
  }
  .wrap {
    width: 100% !important;
    max-width: 100% !important;
    margin: 0 !important;
    padding: 0 0 8px 0 !important;
    gap: 8px !important;
    background: #09090b !important;
  }
  .dochead,
  .ptime,
  #chaps,
  .chaps,
  .note,
  .caption,
  #caption,
  .caption .who,
  #capwho {
    display: none !important;
  }
  .stagebox {
    width: 100% !important;
    max-width: 100% !important;
    height: auto !important;
    max-height: none !important;
    aspect-ratio: 5 / 7 !important;
    margin: 0 !important;
    border-radius: 14px !important;
    border: 1px solid rgba(255, 255, 255, 0.1) !important;
    background: #141416 !important;
    box-shadow: none !important;
  }
  .controls {
    border-radius: 14px !important;
    border: 1px solid rgba(255, 255, 255, 0.1) !important;
    background: #141416 !important;
    padding: 10px 12px !important;
    gap: 8px !important;
    box-shadow: none !important;
  }
  .controls button:not(.primary):not([data-primary="1"]) {
    background: #18181b !important;
    color: #fafafa !important;
    border: 1px solid rgba(255, 255, 255, 0.12) !important;
  }
  .progress, .bar, .track {
    background: #27272a !important;
  }
  /* Compatibilidade com template alternativo (q58) */
  #wrap {
    background: #09090b !important;
  }
  #stageBox {
    padding: 0 !important;
    background: #141416 !important;
  }
  #stage {
    border-radius: 14px !important;
    box-shadow: none !important;
  }
  :fullscreen .stagebox,
  :-webkit-full-screen .stagebox {
    width: auto !important;
    height: 100dvh !important;
    margin: 0 auto !important;
  }
</style>`;

const RESIZE_SCRIPT = `<script id="app-prime-resize">
(function(){
  function sendHeight(){
    try {
      var wrap = document.querySelector('.wrap') || document.getElementById('wrap') || document.body;
      var h = Math.ceil(wrap ? wrap.getBoundingClientRect().height : document.documentElement.scrollHeight);
      if (h > 100 && window.parent !== window) {
        window.parent.postMessage({ type: 'animacao-resize', height: h }, '*');
      }
    } catch(e) {}
  }
  window.addEventListener('load', sendHeight);
  window.addEventListener('resize', sendHeight);
  if (typeof ResizeObserver !== 'undefined') {
    var ro = new ResizeObserver(sendHeight);
    ro.observe(document.documentElement);
  }
  setInterval(sendHeight, 600);
  sendHeight();
})();
</script>`;

const AMB_CAP_SCRIPT = `<script id="app-prime-amb-cap">
(function(){
  var ambNodes = [];
  function stopAmb(){
    while(ambNodes.length){
      var n = ambNodes.pop();
      try{ if(n.stop) n.stop(); }catch(e){}
      try{ if(n.pause) n.pause(); }catch(e){}
    }
  }
  var origPlaySfx = window.playSfx;
  if(typeof origPlaySfx === 'function'){
    window.playSfx = function(key, gain, when){
      var isAmb = typeof key === 'string' && key.indexOf('amb') === 0;
      if(isAmb){
        if(typeof window.sceneIdx === 'number' && window.sceneIdx >= 2) return;
        if(typeof AC !== 'undefined' && AC && typeof sfxBuf !== 'undefined' && sfxBuf[key] && typeof soundOn !== 'undefined' && soundOn){
          try{
            var t0 = AC.currentTime + (when || 0);
            var src = AC.createBufferSource(); src.buffer = sfxBuf[key];
            var g = AC.createGain(); g.gain.value = (gain > 0 ? Math.min(gain, 0.18) : 0.18);
            src.connect(g); g.connect(master); src.start(t0);
            ambNodes.push(src);
            return;
          }catch(e){}
        }
        return;
      }
      return origPlaySfx.apply(this, arguments);
    };
  }
  setInterval(function(){
    if(typeof window.sceneIdx === 'number' && window.sceneIdx >= 2) stopAmb();
  }, 200);
})();
</script>`;

async function patchOne(item, idx, total) {
  const res = await fetch(`${item.htmlR2Url}?nocache=${Date.now()}`);
  if (!res.ok) throw new Error(`HTTP ${res.status} ao baixar ${item.slug}`);
  let html = await res.text();

  // Remove overrides antigos se existirem (idempotente)
  html = html.replace(/<style id="app-prime-override">[\s\S]*?<\/style>\s*/i, '');
  html = html.replace(/<script id="app-prime-resize">[\s\S]*?<\/script>\s*/i, '');
  html = html.replace(/<script id="app-prime-amb-cap">[\s\S]*?<\/script>\s*/i, '');

  if (html.includes('</head>')) {
    html = html.replace('</head>', `${OVERRIDE_STYLE}\n</head>`);
  } else {
    html = `${OVERRIDE_STYLE}\n${html}`;
  }

  const isQuestao = item.htmlR2Url.includes('animacoes-questoes');
  const tailScripts = isQuestao ? `${RESIZE_SCRIPT}\n${AMB_CAP_SCRIPT}` : RESIZE_SCRIPT;

  if (html.includes('</body>')) {
    html = html.replace('</body>', `${tailScripts}\n</body>`);
  } else {
    html = `${html}\n${tailScripts}`;
  }

  const key = item.htmlR2Url.replace('https://pub-571d075cadcb4d2196a6545456271ce4.r2.dev/', '');
  await s3.send(
    new PutObjectCommand({
      Bucket: R2_CONFIG.bucket,
      Key: key,
      Body: Buffer.from(html, 'utf8'),
      ContentType: 'text/html; charset=utf-8',
      CacheControl: 'public, max-age=300, must-revalidate',
    })
  );
  console.log(`[${idx + 1}/${total}] Atualizado no R2: ${key}`);
}

(async () => {
  console.log(`Aplicando patch full-bleed em ${catalog.length} animações...`);
  const concurrency = 5;
  for (let i = 0; i < catalog.length; i += concurrency) {
    const batch = catalog.slice(i, i + concurrency);
    await Promise.all(batch.map((item, j) => patchOne(item, i + j, catalog.length)));
  }
  console.log('Todas as animações foram atualizadas no R2 com sucesso.');
})();

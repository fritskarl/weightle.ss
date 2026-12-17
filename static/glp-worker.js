/* GLP demo Web Worker: runs the llama.cpp wasm off the main thread so the page
 * stays responsive during generation. Receives {type, payload} messages and
 * posts back {type: 'ready'|'stock'|'steered'|'error'|'status', ...}.
 */
'use strict';

let mod = null;
let ready = false;

function post(type, data) {
  self.postMessage(Object.assign({ type }, data || {}));
}

async function loadModule(loaderUrl, payload) {
  importScripts(loaderUrl);
  const createGlpDemo = self.createGlpDemo;
  if (typeof createGlpDemo !== 'function') throw new Error('createGlpDemo not found in ' + loaderUrl);

  const mod_ = await createGlpDemo();
  mod_.FS_createDataFile('/', 'model.gguf', new Uint8Array(payload.modelBuffer), true, true, true);
  // await: WebGPU/JSPI builds return Promises from these embind calls
  if (!await mod_.loadModel('/model.gguf')) throw new Error('loadModel failed');

  mod_.FS_createDataFile('/', 'vector.gguf', new Uint8Array(payload.vectorBuffer), true, true, true);
  if (!await mod_.loadVector('/vector.gguf')) throw new Error('loadVector failed');
  return mod_;
}

async function load(payload) {
  try {
    let backend = null;
    if (payload.wantWebgpu && payload.webgpuLoader) {
      try {
        post('status', { text: 'Initializing the WebGPU module…' });
        mod = await loadModule(payload.webgpuLoader, payload);
        backend = 'WebGPU';
      } catch (e) {
        // any WebGPU failure (no adapter, shader error, OOM) -> CPU fallback
        post('status', { text: 'WebGPU unavailable (' + String(e && e.stack || e).slice(0, 600) + ') — falling back to CPU…' });
        mod = null;
      }
    }
    if (!mod) {
      post('status', { text: 'Initializing the CPU wasm module…' });
      mod = await loadModule(payload.wasmLoader, payload);
      backend = 'CPU';
    }
    ready = true;
    post('ready', { backend });
  } catch (e) {
    post('error', { message: String(e && e.message || e) });
  }
}

async function generate(prompt, alpha, maxNew) {
  // stream each token + thinking flag to the page (live feedback + styling)
  mod.onToken((token, inThink) => {
    self.postMessage({ type: 'token', token, thinking: !!inThink });
  });
  mod.setAlpha(alpha);
  // EOS-bound: generation stops at <|im_end|> (the C++ loop breaks on EOS);
  // the cap only guards the 2048-token context
  const cap = Math.min(1600, Math.max(50, maxNew || 1600));
  // WebGPU/JSPI returns a Promise; CPU returns a string (await handles both)
  return await mod.generate(prompt, cap);
}

self.onmessage = async (e) => {
  const { type, payload } = e.data || {};
  if (type === 'load') {
    load(payload);
  } else if (type === 'generate') {
    if (!ready) { post('error', { message: 'not ready' }); return; }
    try {
      post('status', { text: 'Generating stock (α=0)…' });
      const stock = await generate(payload.prompt, 0.0, payload.maxNew);
      post('stock', { text: stock });
      post('status', { text: 'Generating steered (α=' + payload.alpha.toFixed(2) + ')…' });
      const steered = await generate(payload.prompt, payload.alpha, payload.maxNew);
      post('steered', { text: steered });
    } catch (err) {
      post('error', { message: String(err && err.message || err) });
    }
  }
};

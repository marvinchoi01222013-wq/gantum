// Actual in-browser neural text generation. No Firestore access or tools.
// The pinned library and public model weights are downloaded on first use.
const MODELS=Object.freeze({compact:'HuggingFaceTB/SmolLM2-135M-Instruct',balanced:'HuggingFaceTB/SmolLM2-360M-Instruct'});
let generator=null,loadedModel=null,busy=false;
const send=(type,id,text)=>self.postMessage({type,id,text});
async function initialize(model,id){
 if(generator&&loadedModel===model)return generator;
 if(generator){try{await generator.dispose()}catch{}generator=null;loadedModel=null;}
 send('progress',id,'Loading the AI library…');
 const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1');
 env.allowLocalModels=false;env.useBrowserCache=true;
 if(env.backends?.onnx?.wasm)env.backends.onnx.wasm.numThreads=1;
 send('progress',id,'Downloading model weights. First use may take several minutes…');
 generator=await pipeline('text-generation',MODELS[model],{device:'wasm',dtype:'q8',progress_callback:p=>{if(p?.status==='progress'&&Number.isFinite(p.progress))send('progress',id,`Downloading AI model · ${Math.round(p.progress)}%`);else if(p?.status==='ready')send('progress',id,'AI model ready. Generating reply…');}});loadedModel=model;return generator;
}
self.onmessage=async({data})=>{
 if(data?.type!=='generate'||!Number.isSafeInteger(data.id))return;const {id,model,messages}=data;
 if(busy){send('error',id,'AI is already generating a reply.');return;}
 if(!Object.hasOwn(MODELS,model)||!Array.isArray(messages)||messages.length!==2||messages[0]?.role!=='system'||messages[1]?.role!=='user'||messages.some(m=>typeof m.content!=='string'||m.content.length>5000)){send('error',id,'The local model needs a short Gantum question.');return;}
 busy=true;try{const pipe=await initialize(model,id);send('progress',id,'Generating an original model reply…');
  const output=await pipe(messages,{max_new_tokens:96,return_full_text:false,do_sample:true,temperature:0.72,top_p:0.9,repetition_penalty:1.1});
  const result=output?.[0]?.generated_text;const message=Array.isArray(result)?result.at(-1):null;
  const text=message?.role==='assistant'?message.content:typeof result==='string'?result:null;
  if(typeof text!=='string'||!text.trim())throw Error('The model did not generate a reply.');send('result',id,text);
 }catch(e){console.warn('Local model unavailable',e);send('error',id,'Could not generate a reply. Check that the browser can download and run the model, or try Compact. No scripted fallback is used.');}finally{busy=false;}
};

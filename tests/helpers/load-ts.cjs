const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
// Resolve real relative modules so a new import cannot silently become the wrong mock.
module.exports=function createLoader(overrides={},globals={}) {
 const cache=new Map();
 function load(file) {
  file=path.resolve(file);
  if(!fs.existsSync(file)) file=['.ts','.tsx','.js'].map(ext=>file+ext).find(fs.existsSync)||file;
  if(file.endsWith(".json"))return require(file);
  if(cache.has(file))return cache.get(file).exports;
  const m={exports:{}};cache.set(file,m);
  const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  vm.runInNewContext(code,{module:m,exports:m.exports,require:n=>Object.hasOwn(overrides,n)?overrides[n]:n.startsWith('.')?load(path.resolve(path.dirname(file),n)):require(n),URL,URLSearchParams,Request,Response,AbortController,AbortSignal,ReadableStream,TextDecoder,TextEncoder,performance,fetch,setTimeout,clearTimeout,console,process:{env:{}},...globals},{filename:file});
  return m.exports;
 }
 return load;
};

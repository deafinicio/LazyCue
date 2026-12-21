// Bundled ahead of the sandboxed preload, which cannot import Node modules.
function chooseInput(options,saved){
  const selected=options.find(o=>saved===null?
    /blackmagic/i.test(o.text)&&!['default','communications'].includes(o.value):o.value===saved);
  return selected?.value||'';
}

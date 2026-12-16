const fs=require('node:fs');
const read=name=>fs.readFileSync(name,'utf8');
let html=read('index.html').replace(/assets\/[a-z]+\.webp/g,file=>'data:image/webp;base64,'+fs.readFileSync(file).toString('base64'));
const css=name=>read(name).replace(/assets\/[a-z]+\.webp/g,file=>'data:image/webp;base64,'+fs.readFileSync(file).toString('base64'));
html=html.replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,name)=>'<style>'+css(name)+'</style>').replace(/<script src="([^"]+)"><\/script>/g,(_,name)=>'<script>\n'+read(name)+'\n</script>');
fs.writeFileSync('거울의탑.html',html);
console.log((Buffer.byteLength(html)/1048576).toFixed(2)+' MiB');

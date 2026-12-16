const fs=require('node:fs'),Zip=require('jszip'),sharp=require('sharp'),assert=require('node:assert/strict');
(async()=>{
 const zip=new Zip(),dir='기획서용 화면',file='거울의탑 시연 자료.zip';
 for(const name of ['거울의탑.html','사용 안내.md'])zip.file(name,fs.readFileSync(name));
 const list=fs.readdirSync(dir).filter(name=>/\.(gif|png)$/i.test(name));
 assert.equal(list.filter(n=>n.endsWith('.png')).length,33);assert.equal(list.length,35);
 assert(list.includes('18 전투 캐릭터 15종.png')&&list.includes('17 기본 직업과 전직 일러스트.png')&&list.includes('01 카일 장착 슬롯 10칸.png')&&list.includes('01 세레나 개인 설정.png'));
 for(const name of list){
   const path=dir+'/'+name;
   const meta=await sharp(path,{animated:true}).metadata();
   if(name.endsWith('.gif')){
     assert(name.startsWith('15 ')?meta.pages>=10&&meta.pageHeight===648:meta.pages>90&&meta.pageHeight===540);
     console.log(name,meta.pages,meta.delay.reduce((a,b)=>a+b,0),'ms');
   }else assert(meta.height===1080&&meta.width===1920);
   zip.file(path,fs.readFileSync(path));
 }
 const buf=await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE',compressionOptions:{level:2}});
 fs.writeFileSync(file,buf);
 const validated=await Zip.loadAsync(fs.readFileSync(file),{checkCRC32:true});
 for(const name of Object.keys(validated.files))if(!validated.files[name].dir){
   const bytes=await validated.files[name].async('nodebuffer');assert(bytes.equals(fs.readFileSync(name)));
 }
 console.log(file,buf.length,'bytes verified');
})()

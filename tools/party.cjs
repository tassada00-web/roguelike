'use strict';
// Recruit the original trio through the public controls for the combat demos.
async function recruitParty(page,difficulty){
  await page.evaluate(mode=>{
    function press(key){
      const button=document.querySelector('[data-do="'+key+'"]');
      if(!button||button.disabled)throw Error('Unavailable action '+key+' in '+s.scene);
      button.click();
    }
    press('difficulty:'+mode);
    press('pick:0');press('confirmMain');
    if(document.querySelector('[data-do="replace"]'))press('replace');
    press('visit:recruit');
    for(const id of [6,7]){
      for(let day=0;day<60&&!s.city.board.includes(id);day++)press('tomorrow');
      press('hire:'+id);
    }
    press('visit:city');
  },difficulty);
}
async function depart(page){
  await page.locator('[data-do="visit:talent"]').click();
  await page.locator('.talent').first().click();
}
async function returnToTitle(page){
  await page.evaluate(()=>{
    for(const key of ['reset','retreat','returnHome','reset','restart']){
      document.querySelector('[data-do="'+key+'"]').click();
    }
  });
}
module.exports={recruitParty,depart,returnToTitle};

import test from 'node:test';
import assert from 'node:assert/strict';
import {dockVisible} from './dock.mjs';

function windowStub(visible){
  let destroyed=false;
  return {destroy(){destroyed=true;},isDestroyed(){return destroyed;},isVisible(){
    assert.equal(destroyed,false,'queried a destroyed window');
    return visible;
  }};
}

for(const first of ['indicator','rail']){
  test('poll while closing '+first+' first',()=>{
    const rail=windowStub(false),indicator=windowStub(true);
    assert.equal(dockVisible(rail,indicator),true);
    (first==='rail'?rail:indicator).destroy();
    for(let i=0;i<10;i++)assert.equal(dockVisible(rail,indicator),false);
    (first==='rail'?indicator:rail).destroy();
    assert.equal(dockVisible(rail,indicator),false);
  });
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {dockVisible,dockBounds,contains,edges} from './dock.mjs';

for(const edge of edges){
 test('collapsed and expanded '+edge+' stay within the work area',()=>{
  for(const area of [{x:0,y:0,width:1920,height:1040},{x:-1280,y:-80,width:1280,height:720},{x:0,y:0,width:360,height:480}]){
   for(const anchor of [0,.3285939968404423,.5,1])for(const open of [false,true]){
    const b=dockBounds(area,edge,open,540,anchor);
    assert.ok(contains(area,{x:b.x,y:b.y}));
    assert.ok(b.x+b.width<=area.x+area.width);
    assert.ok(b.y+b.height<=area.y+area.height);
    assert.ok(b.width>0&&b.height>0);
   }
  }
 });
}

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

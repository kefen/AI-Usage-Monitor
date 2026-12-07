export function trackWorkspaceDock(win,dock){
  let pending=Promise.resolve();
  // dock.show() is asynchronous; finish it before applying a later hide.
  const sync=()=>{
    pending=pending.then(()=>{
      if(win.isDestroyed())return;
      const visible=win.isVisible()&&!win.isMinimized();
      if(visible!==dock.isVisible())return visible?dock.show():dock.hide();
    }).catch(error=>console.warn('Dock visibility:',error.message));
  };
  for(const event of ['show','restore','hide','minimize'])win.on(event,sync);
  sync();
}

// Compiled with the workbench module to use exactly the same field formatting and read permissions.
function openDesktopRail(){return window.aumDesktop.dock('open');}
function renderRail(){
  if(renderRail.dragging)return;
  textSetup();applyMaterial();
  const html=document.documentElement;html.dataset.rail='true';html.dataset.theme=resolvedTheme();
  const ids=enabledIds(prefs),filter=localStorage.getItem('aum-dock-filter'),shown=ids.includes(filter)?[filter]:ids;
  const item=(id,k)=>{
    const n=reading(id)[k],bar=['week','short'].includes(k)&&Number.isFinite(n);
    return '<div class="rail-field"><span>'+escape(fieldLabel(id,k))+'</span><b>'+escape(value(id,k))+'</b>'+(bar?'<progress max="100" value="'+Math.min(100,Math.max(0,n))+'"></progress>':'')+'</div>';
  };
  const head='<header class="rail-head"><img src="'+appLogo+'" alt=""><strong>AI Usage Monitor</strong><button id="railGrip" title="拖动位置" aria-label="拖动位置">'+icon('grip-vertical')+'</button></header>';
  const fields=shown.map(id=>'<section class="'+id+'"><h2>'+brand(id)+names[id]+'</h2><div class="rail-fields">'+(prefs.fields[id].quick.map(k=>item(id,k)).join('')||'<p>'+t('noFields')+'</p>')+'</div></section>').join('');
  const home='<button id="railHome" title="打开工作台" aria-label="打开工作台">'+icon('panels-top-left')+'</button>';
  $('#root').innerHTML=head+'<main class="rail-data">'+fields+'</main><footer class="rail-foot"><span>'+escape(freshnessLabel(shown))+'</span><button data-action="refresh" title="刷新读数" aria-label="刷新读数">'+icon('refresh-cw')+'</button>'+home+'</footer>';
  const tool=(action,label,name,pressed)=>'<button data-rail-tool="'+action+'" title="'+label+'" aria-label="'+label+'" aria-pressed="'+pressed+'">'+icon(name)+'</button>';
  $('#railHome').insertAdjacentHTML('afterend',tool('above','总在最前','layers',html.dataset.above!=='false')+tool('lock','固定位置','pin',html.dataset.fixed==='true'));
  document.querySelectorAll('[data-rail-tool]').forEach(b=>b.onclick=()=>window.aumDesktop.dock(b.dataset.railTool));
  $('#railGrip').disabled=html.dataset.fixed==='true';
  $('#railGrip').title='拖动位置，靠近屏幕边缘时吸附';
  icons();syncBusyButtons();
  $('#railHome').onclick=()=>window.aumDesktop.dock('workspace');
  const grip=$('#railGrip');grip.onpointerdown=e=>{if(e.button!==0)return;renderRail.dragging=true;window.aumDesktop.dock('drag-start');grip.setPointerCapture(e.pointerId);};
  grip.onpointermove=e=>{if(grip.hasPointerCapture(e.pointerId))window.aumDesktop.dock('drag-move');};
  grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=()=>{if(!renderRail.dragging)return;renderRail.dragging=false;window.aumDesktop.dock('drag-end');};
  if(html.dataset.open!=='false')
    requestAnimationFrame(()=>{
      const rows=[...document.querySelectorAll('.rail-data section')].map(node=>node.getBoundingClientRect().height);
      const height=$('.rail-head').offsetHeight+$('.rail-foot').offsetHeight+2+
        rows.reduce((a,b)=>a+b,0);
      return window.aumDesktop.dock('size',height);
    });
}

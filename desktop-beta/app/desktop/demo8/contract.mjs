import {fileURLToPath} from 'node:url';
import {DEMO_VERSION as version} from '../../docs/previews/dual-platform-v2/model.mjs';
export {version};

const demo = '/docs/previews/dual-platform-v2/';
const shared = '/docs/previews/dual-platform/';
const assets = new Set([
  ...['frosted.html','setup.html','style.css','setup.css','app.mjs','setup.mjs','model.mjs','i18n.mjs','journey.mjs','coast.jpg','logo-concept-a.png'].map(name => demo + name),
  ...['style.css','vendor/lucide.min.js','vendor/chart.umd.min.js','vendor/claude.png','vendor/codex-app-ga-logo.dfddfb85d7.png'].map(name => shared + name)
]);
export function demoUrl(platform, surface = 'workspace', params = {}) {
  const url = new URL('aum-preview://demo8' + demo + (surface === 'setup' ? 'setup.html' : 'frosted.html'));
  const os = platform === 'darwin' ? 'mac' : 'win';
  url.search = new URLSearchParams({sample:'dual', update:'current', ...params, os});
  return url;
}
export function resolveAsset(url) {
  if (url.protocol !== 'aum-preview:' || url.hostname !== 'demo8') return null;
  if (url.pathname === '/window.css') return fileURLToPath(new URL('./window.css', import.meta.url));
  if (!assets.has(url.pathname)) return null;
  return fileURLToPath(new URL('../..' + url.pathname, import.meta.url));
}
export function windowMaterial(platform, release, reduced = false) {
  if (!reduced && platform === 'darwin') return {vibrancy:'under-window', visualEffectState:'active', transparent:true, backgroundColor:'#00000000'};
  if (!reduced && platform === 'win32' && Number(release.split('.')[2]) >= 22621) return {backgroundMaterial:'acrylic', backgroundColor:'#00000000'};
  return {backgroundColor:'#e7edef'};
}
export function compositionCheck(pixels) {
  const samples=['blue','green','solid'].map(key=>pixels?.[key]);
  const valid=samples.every(entry=>entry && entry.frontPoints>0 && entry.sample?.length===3 &&
    entry.sample.every(channel=>Number.isInteger(channel)&&channel>=0&&channel<=255) &&
    entry.width===samples[0].width && entry.height===samples[0].height);
  if(!valid)return {passed:false,reason:'incomplete-or-mismatched-frames'};
  const delta=(a,b)=>a.reduce((sum,channel,i)=>sum+Math.abs(channel-b[i]),0);
  const backgroundDelta=delta(samples[0].sample,samples[1].sample);
  const opaqueDelta=delta(samples[1].sample,samples[2].sample);
  return {passed:backgroundDelta>=8&&opaqueDelta>=8,backgroundDelta,opaqueDelta};
}
export function profileName(argv) {
  const matches=argv.filter(arg=>arg.startsWith('--profile='));
  if(!matches.length)return null;
  const name=matches[0].slice('--profile='.length);
  if(matches.length!==1 || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(name) ||
     /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(name))throw new Error('Invalid desktop profile');
  return name;
}

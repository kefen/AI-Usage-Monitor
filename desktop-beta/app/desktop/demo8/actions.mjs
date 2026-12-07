import {win32} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

const run=promisify(execFile);
const activateCodex=String.raw`
$ErrorActionPreference = 'Stop'
$package = Get-AppxPackage -Name OpenAI.Codex -PackageTypeFilter Main | Where-Object { $_.SignatureKind -eq 'Store' -and !$_.IsDevelopmentMode } | Sort-Object Version -Descending | Select-Object -First 1
if (-not $package) { 'not-found'; exit 0 }
$main = @((Get-AppxPackageManifest $package).Package.Applications.Application | Where-Object { $_.Id -eq 'App' })
if ($main.Count -ne 1) { 'activation-failed'; exit 0 }
$definition = @'
using System;
using System.Runtime.InteropServices;
[ComImport, Guid("2e941141-7f97-4756-ba1d-9decde894a3d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IActivationManager {
  [PreserveSig] int ActivateApplication([MarshalAs(UnmanagedType.LPWStr)] string app,
    [MarshalAs(UnmanagedType.LPWStr)] string args, uint options, out uint pid);
}
public static class CodexActivation {
  public static void Request(string app, string arguments) {
    var clsid = new Guid("45ba127d-10a8-46ea-8ab7-56ea9078943c");
    var manager = (IActivationManager)Activator.CreateInstance(Type.GetTypeFromCLSID(clsid));
    try { uint pid; Marshal.ThrowExceptionForHR(manager.ActivateApplication(app, arguments, 0, out pid)); }
    finally { Marshal.ReleaseComObject(manager); }
  }
}
'@
Add-Type -TypeDefinition $definition
[CodexActivation]::Request($package.PackageFamilyName + '!' + $main[0].Id, '__CODEX_ARGUMENTS__')
'requested'
`;
export function codexLaunchCommand(platform,systemRoot,{debug=false}={}){
  if(platform==='darwin')return ['/usr/bin/open',['-b','com.openai.codex']];
  if(platform==='win32'&&typeof systemRoot==='string'&&/^[a-z]:\\/i.test(systemRoot))
    return [win32.join(systemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe'),
      ['-NoProfile','-NonInteractive','-Command',activateCodex.replace('__CODEX_ARGUMENTS__',debug?'--remote-debugging-address=127.0.0.1 --remote-debugging-port=9229':'')]];
  return null;
}
export function desktopActionAllowed(frameUrl,isMainFrame,action){
  if(action==='embedded-sidebar')action='check-codex-sidebar';
  if(!isMainFrame||!['connect-claude','open-codex','show-codex-panel','show-workspace','panel-pin','copy-claude','quit','check-updates','material','copy-claude-statusline','check-claude-statusline','check-codex-sidebar','sync-sidebar-fields','choose-sidebar-settings','locate-integration','fit-content'].includes(action))return false;
  try{
    const url=new URL(frameUrl);
    return url.protocol==='aum-preview:'&&url.hostname==='demo8'&&
      url.pathname==='/docs/previews/dual-platform-v2/frosted.html';
  }catch{return false;}
}
export async function openCodex({platform=process.platform,systemRoot=process.env.SystemRoot||process.env.windir,execute=run,debug=false}={}){
  const command=codexLaunchCommand(platform,systemRoot,{debug});
  if(!command)return {state:'not-found'};
  const env={...process.env};
  for(const key of Object.keys(env))if(key.toLowerCase()==='psmodulepath')delete env[key];
  try{
    const {stdout}=await execute(command[0],command[1],{windowsHide:true,timeout:10000,env,maxBuffer:8192});
    const state=platform==='darwin'?'requested':String(stdout).trim();
    return {state:['requested','not-found'].includes(state)?state:'activation-failed'};
  }catch{return {state:'activation-failed'};}
}

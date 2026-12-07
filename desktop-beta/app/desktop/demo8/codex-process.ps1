param([ValidateSet('inspect','stop')][string]$Action='inspect',[string]$Expected)
$ErrorActionPreference='Stop'
$p=Get-AppxPackage -Name OpenAI.Codex -PackageTypeFilter Main | Where-Object { $_.SignatureKind -eq 'Store' -and !$_.IsDevelopmentMode } | Sort-Object Version -Descending | Select-Object -First 1
if(!$p){throw 'Codex Store package not found'}
$exe=Join-Path $p.InstallLocation 'app/ChatGPT.exe'
if(!(Test-Path -LiteralPath $exe -PathType Leaf)){throw 'Codex executable missing'}
function Snapshot {
 $items=@()
 foreach($proc in @(Get-Process ChatGPT -ErrorAction SilentlyContinue)){
  if($proc.Path -eq $exe){$items+=@{pid=$proc.Id;executablePath=$proc.Path;startedAt=$proc.StartTime.ToUniversalTime().ToString('o')}}
 }
 return @($items)
}
if($Action -eq 'stop'){
 if(!$Expected){throw 'No confirmed process set'}
 $s=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Expected)) | ConvertFrom-Json
 if($s.executable -ne $exe -or !@($s.processes).Count){throw 'Application identity changed'}
 # Verify all identities before stopping any process; recheck at each stop boundary.
 foreach($pass in @(1,2)){
  foreach($e in $s.processes){
   $proc=Get-Process -Id $e.pid -ErrorAction SilentlyContinue
   if(!$proc -or $proc.HasExited){continue}
   if($proc.Path -ne $exe -or $proc.StartTime.ToUniversalTime().ToString('o') -cne $e.startedAt){throw 'Process identity changed'}
   if($pass -eq 2){try{$proc.Kill()}catch{if(!$proc.HasExited){throw}}}
  }
 }
}
@{executable=$exe;processes=@(Snapshot)} | ConvertTo-Json -Depth 5 -Compress

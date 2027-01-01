# Abre Proyektor como aplicacion: en su propia ventana, sin barra de direcciones.
# Lo ejecuta el icono "Proyektor Bethesda" del escritorio (a traves de abrir-app.vbs,
# para que no se vea ninguna ventana negra). Funciona sin internet.
$ErrorActionPreference = 'Continue'
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
$raiz = [IO.Path]::GetFullPath((Split-Path -Parent $aqui))
$url = 'http://localhost:8780/'

function Funciona {
  try {
    $wc = New-Object Net.WebClient
    return ($wc.DownloadString($url + 'proyektor-ping') -eq 'proyektor')
  } catch { return $false }
}

# 1) El servidor local (si no esta ya funcionando), escondido.
if (-not (Funciona)) {
  $exe = (Get-Process -Id $PID).Path
  Start-Process -FilePath $exe -WindowStyle Hidden -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + (Join-Path $aqui 'servidor.ps1') + '"'), '-SinAbrir')
  $listo = $false
  for ($i = 0; $i -lt 40; $i++) { Start-Sleep -Milliseconds 300; if (Funciona) { $listo = $true; break } }
  if (-not $listo) {
    # Sin servidor: se abre desde el disco (todo funciona; las fotos nuevas de
    # Favoritos aparecen al volver a abrir).
    try { & (Join-Path $aqui 'actualizar-fondos.ps1') | Out-Null } catch { }
    Start-Process (Join-Path $raiz 'index.html')
    exit 0
  }
}

# 2) La ventana de aplicacion. Primero Chrome (ahi estan tus notas y fotos del
#    carrusel), si no hay Chrome, Microsoft Edge.
$navegadores = @(
  (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
  (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe'),
  (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe'),
  (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'),
  (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe')
)
foreach ($n in $navegadores) {
  if ($n -and (Test-Path -LiteralPath $n)) {
    Start-Process -FilePath $n -ArgumentList @('--app=' + $url, '--start-maximized')
    exit 0
  }
}
Start-Process $url

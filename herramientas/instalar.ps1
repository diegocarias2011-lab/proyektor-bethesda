# Instala Proyektor como aplicacion en esta computadora (se hace una sola vez):
#  - crea el icono "Proyektor Bethesda" en el escritorio y en el menu Inicio
#  - revisa que las actualizaciones funcionen (no necesita ninguna llave)
# Lo ejecuta "Instalar Proyektor.bat".
$ErrorActionPreference = 'Stop'
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
$raiz = [IO.Path]::GetFullPath((Split-Path -Parent $aqui))
$datos = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'ProyektorBethesda'
if (-not (Test-Path -LiteralPath $datos)) { New-Item -ItemType Directory -Path $datos -Force | Out-Null }

function Linea { Write-Host '  ------------------------------------------------------------' -ForegroundColor DarkYellow }
Clear-Host
Write-Host ''
Linea
Write-Host '   INSTALAR PROYEKTOR - Iglesia Cristiana Bethesda Internacional' -ForegroundColor Yellow
Linea
Write-Host ''
Write-Host '   Esto se hace una sola vez. Tus fotos de Favoritos, tus notas'
Write-Host '   y lo que subiste al carrusel NO se tocan.'
Write-Host ''

# Los archivos que vienen de un ZIP bajado de internet quedan "bloqueados" por Windows
# (y pide permiso cada vez). Se desbloquean los de Proyektor.
try { Get-ChildItem -LiteralPath $raiz -Recurse -File | Unblock-File -ErrorAction SilentlyContinue } catch { }

# Ya no se usa llave: si quedo una de antes, se borra.
try { Remove-Item -LiteralPath (Join-Path $datos 'llave.txt') -Force -ErrorAction SilentlyContinue } catch { }

# ---- 1) Iconos ----
Write-Host '   PASO 1 de 2: icono de Proyektor' -ForegroundColor Cyan
$shell = New-Object -ComObject WScript.Shell
$icono = Join-Path $raiz 'assets\proyektor.ico'
$vbs = Join-Path $aqui 'abrir-app.vbs'
$lugares = @(
  [Environment]::GetFolderPath('Desktop'),
  (Join-Path ([Environment]::GetFolderPath('StartMenu')) 'Programs')
)
foreach ($lugar in $lugares) {
  if (-not $lugar -or -not (Test-Path -LiteralPath $lugar)) { continue }
  $acceso = $shell.CreateShortcut((Join-Path $lugar 'Proyektor Bethesda.lnk'))
  $acceso.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
  $acceso.Arguments = '"' + $vbs + '"'
  $acceso.WorkingDirectory = $raiz
  $acceso.IconLocation = $icono + ',0'
  $acceso.Description = 'Proyektor - Iglesia Cristiana Bethesda Internacional'
  $acceso.Save()
}
Write-Host '   Listo: "Proyektor Bethesda" esta en el escritorio y en el menu Inicio.' -ForegroundColor Green
Write-Host ''

# ---- 2) Actualizaciones (sin llave) ----
Write-Host '   PASO 2 de 2: actualizaciones' -ForegroundColor Cyan
Write-Host '   Revisando la conexion con las actualizaciones...' -ForegroundColor DarkGray
$salida = $null
try { $salida = & (Join-Path $aqui 'actualizar.ps1') -Accion Revisar 2>&1 | Out-String } catch { $salida = $_.Exception.Message }
$json = ($salida -split "`r?`n" | Where-Object { $_.Trim().StartsWith('{') } | Select-Object -Last 1)
$r = $null; try { $r = $json | ConvertFrom-Json } catch { }
if ($r -and ($r.estado -eq 'al-dia' -or $r.estado -eq 'hay')) {
  Write-Host '   Funciona. Proyektor te avisara cuando haya una actualizacion.' -ForegroundColor Green
  if ($r.estado -eq 'hay') { Write-Host '   (Ya hay una version nueva: al abrir Proyektor toca "Actualizar".)' -ForegroundColor Yellow }
} elseif ($r -and $r.estado -eq 'sin-internet') {
  Write-Host '   No hay internet ahora. No pasa nada: revisara cuando haya internet.' -ForegroundColor Yellow
} elseif ($r -and $r.estado -eq 'sin-acceso') {
  Write-Host '   No se encontro Proyektor en GitHub: el espacio proyektor-bethesda' -ForegroundColor Red
  Write-Host '   tiene que estar en PUBLICO. Cuando lo cambies, las actualizaciones'
  Write-Host '   funcionan solas (no hace falta volver a instalar).'
} else {
  $detalle = if ($r -and $r.detalle) { [string]$r.detalle } else { ([string]$salida).Trim() }
  if ($detalle.Length -gt 300) { $detalle = $detalle.Substring(0, 300) }
  Write-Host ('   No se pudo revisar ahora: ' + $detalle) -ForegroundColor Yellow
  Write-Host '   Proyektor funciona igual; volvera a revisar la proxima vez.'
}
Write-Host ''
Linea
Write-Host '   PROYEKTOR QUEDO INSTALADO' -ForegroundColor Yellow
Write-Host '   Abrelo siempre con el icono "Proyektor Bethesda".'
Write-Host '   Funciona sin internet. Cuando haya una actualizacion te va a'
Write-Host '   llegar un aviso: tocas "Actualizar" y listo.'
Linea
Write-Host ''
$abrir = Read-Host '   Presiona Enter para abrir Proyektor ahora'
Start-Process -FilePath (Join-Path $env:WINDIR 'System32\wscript.exe') -ArgumentList ('"' + $vbs + '"')

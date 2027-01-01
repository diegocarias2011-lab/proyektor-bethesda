# Instala Proyektor como aplicacion en esta computadora (se hace una sola vez):
#  - guarda la llave para recibir actualizaciones
#  - crea el icono "Proyektor Bethesda" en el escritorio y en el menu Inicio
# Lo ejecuta "Instalar Proyektor.bat".
$ErrorActionPreference = 'Stop'
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
$raiz = [IO.Path]::GetFullPath((Split-Path -Parent $aqui))
$datos = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'ProyektorBethesda'
if (-not (Test-Path -LiteralPath $datos)) { New-Item -ItemType Directory -Path $datos -Force | Out-Null }
$archivoLlave = Join-Path $datos 'llave.txt'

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

# ---- 1) Llave de actualizaciones ----
Write-Host '   PASO 1 de 2: llave de actualizaciones' -ForegroundColor Cyan
Write-Host ''
$tiene = Test-Path -LiteralPath $archivoLlave
if ($tiene) {
  Write-Host '   Ya hay una llave guardada en esta computadora.'
  Write-Host '   Presiona Enter para dejarla, o pega una llave nueva.'
} else {
  Write-Host '   Pega la llave de GitHub (clic derecho = pegar) y presiona Enter.'
  Write-Host '   Si todavia no la tienes, solo presiona Enter: Proyektor funciona'
  Write-Host '   igual, solo que sin avisos de actualizacion (la puedes poner despues'
  Write-Host '   volviendo a abrir "Instalar Proyektor").'
}
Write-Host ''
while ($true) {
  $llave = (Read-Host '   Llave').Trim()
  if (-not $llave) { break }
  Write-Host '   Probando la llave...' -ForegroundColor DarkGray
  $salida = & (Join-Path $aqui 'actualizar.ps1') -Accion Revisar -Llave $llave | Select-Object -Last 1
  $r = $null; try { $r = $salida | ConvertFrom-Json } catch { }
  if ($r -and ($r.estado -eq 'hay' -or $r.estado -eq 'al-dia')) {
    [IO.File]::WriteAllText($archivoLlave, $llave)
    Write-Host '   Llave correcta. Proyektor te avisara cuando haya una actualizacion.' -ForegroundColor Green
    break
  }
  if ($r -and $r.estado -eq 'sin-internet') {
    [IO.File]::WriteAllText($archivoLlave, $llave)
    Write-Host '   No hay internet ahora para probarla. Se guardo; se probara cuando haya internet.' -ForegroundColor Yellow
    break
  }
  Write-Host '   Esa llave no funciono. Revisa que la copiaste completa (empieza con github_pat_).' -ForegroundColor Red
  Write-Host '   Intenta de nuevo, o presiona Enter para seguir sin llave.'
}
Write-Host ''

# ---- 2) Iconos ----
Write-Host '   PASO 2 de 2: icono de Proyektor' -ForegroundColor Cyan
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
Linea
Write-Host '   PROYEKTOR QUEDO INSTALADO' -ForegroundColor Yellow
Write-Host '   Abrelo siempre con el icono "Proyektor Bethesda".'
Write-Host '   Funciona sin internet. Cuando haya una actualizacion te va a'
Write-Host '   llegar un aviso: tocas "Actualizar" y listo.'
Linea
Write-Host ''
$abrir = Read-Host '   Presiona Enter para abrir Proyektor ahora'
Start-Process -FilePath (Join-Path $env:WINDIR 'System32\wscript.exe') -ArgumentList ('"' + $vbs + '"')

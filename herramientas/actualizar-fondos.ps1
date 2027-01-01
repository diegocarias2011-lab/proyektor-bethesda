# Revisa las carpetas de "fondos" y escribe la lista en fondos.js, para que la
# pagina muestre todas las imagenes y videos que haya en ellas.
# Lo ejecuta "Abrir Proyektor.bat"; tambien se puede ejecutar solo.
$ErrorActionPreference = 'Stop'
$aqui  = Split-Path -Parent $MyInvocation.MyCommand.Path
$raiz  = Split-Path -Parent $aqui
$fondos = Join-Path $raiz 'fondos'
$imagenes = @('.jpg', '.jpeg', '.jfif', '.png', '.gif', '.webp', '.avif', '.bmp')
$videos   = @('.mp4', '.webm', '.ogg', '.ogv', '.mov', '.m4v')

function Esc([string]$s) { return $s.Replace('\', '\\').Replace('"', '\"') }

if (-not (Test-Path -LiteralPath $fondos)) { New-Item -ItemType Directory -Path $fondos | Out-Null }

$carpetas = @()
$total = 0
foreach ($d in (Get-ChildItem -LiteralPath $fondos | Where-Object { $_.PSIsContainer } | Sort-Object Name)) {
  $items = @()
  foreach ($f in (Get-ChildItem -LiteralPath $d.FullName | Where-Object { -not $_.PSIsContainer } | Sort-Object Name)) {
    $ext = $f.Extension.ToLower()
    if ($imagenes -contains $ext) { $tipo = 'i' }
    elseif ($videos -contains $ext) { $tipo = 'v' }
    else { continue }
    $items += '["' + (Esc $f.Name) + '","' + $tipo + '"]'
    $total++
  }
  $carpetas += ' "' + (Esc $d.Name) + '": [' + ($items -join ', ') + ']'
}

$js = "// Generado automaticamente por 'Abrir Proyektor.bat'. No hace falta editarlo.`n" +
      "window.PROYEKTOR_FONDOS = {`n" + ($carpetas -join ",`n") + "`n};`n"
[IO.File]::WriteAllText((Join-Path $raiz 'fondos.js'), $js, (New-Object Text.UTF8Encoding $false))
Write-Host ("Fondos actualizados: " + $carpetas.Count + " carpetas, " + $total + " archivos.")

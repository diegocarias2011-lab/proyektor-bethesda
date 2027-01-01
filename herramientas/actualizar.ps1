# Actualizaciones de Proyektor.
# Revisa en GitHub (diegocarias2011-lab/proyektor-bethesda, publico, sin llave) si hay
# una version nueva y la instala. NUNCA toca la carpeta "fondos" (tus fotos de
# Favoritos), ni fondos.js, ni los datos guardados en el navegador (notas,
# historial, fotos subidas al carrusel).
#
#   -Accion Revisar   dice si hay una version nueva (responde en JSON)
#   -Accion Aplicar   baja solo los archivos que cambiaron y los instala
#   -Accion Avisar    revisa y, si hay version nueva, muestra una notificacion de Windows
#
# Lo usa el servidor local (servidor.ps1); no hace falta ejecutarlo a mano.
param(
  [ValidateSet('Revisar', 'Aplicar', 'Avisar')][string]$Accion = 'Revisar'
)

$ErrorActionPreference = 'Stop'
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
$raiz = [IO.Path]::GetFullPath((Split-Path -Parent $aqui))

$REPO = 'diegocarias2011-lab/proyektor-bethesda'
$RAMA = 'main'
$API = "https://api.github.com/repos/$REPO/"
$RAW = "https://raw.githubusercontent.com/$REPO/"
if ($env:PROYEKTOR_API) { $API = $env:PROYEKTOR_API }              # solo para pruebas
if ($env:PROYEKTOR_RAW) { $RAW = $env:PROYEKTOR_RAW }

# Datos de la actualizacion (copias de respaldo): fuera de la carpeta de Proyektor.
$datos = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'ProyektorBethesda'
if ($env:PROYEKTOR_DATOS) { $datos = $env:PROYEKTOR_DATOS }        # solo para pruebas
if (-not (Test-Path -LiteralPath $datos)) { New-Item -ItemType Directory -Path $datos -Force | Out-Null }

function Salir($obj) {
  Write-Output ($obj | ConvertTo-Json -Compress -Depth 6)
  exit 0
}

try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch { }


# Carpetas y archivos que son del usuario: la actualizacion nunca los cambia.
function Protegido([string]$ruta) {
  $r = $ruta.Replace('\', '/').TrimStart('/')
  return ($r -like 'fondos/*') -or ($r -eq 'fondos') -or ($r -eq 'fondos.js') -or ($r -eq 'actualizacion.json') -or ($r -like '.git/*')
}

# Una ruta del manifiesto solo puede apuntar dentro de la carpeta de Proyektor.
function RutaLocal([string]$ruta) {
  if ($ruta -match '(^|[\\/])\.\.([\\/]|$)' -or $ruta -match '^[\\/]' -or $ruta -match '^[A-Za-z]:') { throw "Ruta no valida: $ruta" }
  $completa = [IO.Path]::GetFullPath([IO.Path]::Combine($raiz, $ruta.Replace('/', [IO.Path]::DirectorySeparatorChar)))
  $sep = [IO.Path]::DirectorySeparatorChar
  if (-not $completa.StartsWith($raiz.TrimEnd($sep) + $sep, [StringComparison]::OrdinalIgnoreCase)) { throw "Ruta no valida: $ruta" }
  return $completa
}

function Pedir([string]$url, [string]$tipo) {
  $req = [Net.HttpWebRequest]::Create($url)
  $req.Method = 'GET'
  $req.Timeout = 30000
  $req.ReadWriteTimeout = 60000
  $req.UserAgent = 'ProyektorBethesda'
  if ($tipo) { $req.Accept = $tipo }
  $resp = $req.GetResponse()
  try {
    $ms = New-Object IO.MemoryStream
    $resp.GetResponseStream().CopyTo($ms)
    return , $ms.ToArray()
  } finally { $resp.Close() }
}
# Los archivos se bajan de la version exacta ($commit): nunca se mezclan dos versiones.
$commit = ''
function Bajar([string]$ruta) {
  $partes = $ruta.Split('/') | ForEach-Object { [Uri]::EscapeDataString($_) }
  return , (Pedir ($RAW + $commit + '/' + ($partes -join '/')) '')
}

function Sha([byte[]]$bytes) {
  $h = [Security.Cryptography.SHA256]::Create()
  try { return ([BitConverter]::ToString($h.ComputeHash($bytes))).Replace('-', '').ToLower() } finally { $h.Dispose() }
}
function ShaArchivo([string]$archivo) {
  $h = [Security.Cryptography.SHA256]::Create()
  $fs = [IO.File]::Open($archivo, 'Open', 'Read', 'ReadWrite')
  try { return ([BitConverter]::ToString($h.ComputeHash($fs))).Replace('-', '').ToLower() } finally { $fs.Close(); $h.Dispose() }
}

function LeerManifiesto([byte[]]$bytes) {
  $texto = (New-Object Text.UTF8Encoding $false).GetString($bytes).TrimStart([char]0xFEFF)
  return $texto | ConvertFrom-Json
}

function Archivos($m) {
  $lista = @{}
  if ($m -and $m.archivos) { foreach ($p in $m.archivos.PSObject.Properties) { $lista[$p.Name] = $p.Value } }
  return $lista
}

# ---- Version instalada ----
$local = $null
$rutaManifiesto = Join-Path $raiz 'actualizacion.json'
if (Test-Path -LiteralPath $rutaManifiesto) {
  try { $local = LeerManifiesto ([IO.File]::ReadAllBytes($rutaManifiesto)) } catch { $local = $null }
}
$numeroLocal = 0; $versionLocal = ''
if ($local) { $numeroLocal = [int]$local.numero; $versionLocal = [string]$local.version }

# ---- Version en GitHub ----
try {
  $commit = ((New-Object Text.UTF8Encoding $false).GetString((Pedir ($API + 'commits/' + $RAMA) 'application/vnd.github.sha'))).Trim()
  if ($commit -notmatch '^[0-9a-f]{40}$') { throw 'Respuesta inesperada de GitHub.' }
  $bytesRemoto = Bajar 'actualizacion.json'
  $remoto = LeerManifiesto $bytesRemoto
} catch {
  # PowerShell envuelve el error de red: se busca el original.
  $ex = $_.Exception
  while ($ex -and -not ($ex -is [Net.WebException])) { $ex = $ex.InnerException }
  if (-not $ex) { Salir @{ estado = 'error'; detalle = $_.Exception.Message; actual = $versionLocal } }
  $codigo = 0
  if ($ex.Response) { $codigo = [int]$ex.Response.StatusCode }
  if ($codigo -eq 401 -or $codigo -eq 404) { Salir @{ estado = 'sin-acceso'; codigo = $codigo; detalle = 'No se encontro Proyektor en GitHub (el espacio debe ser publico).'; actual = $versionLocal } }
  if ($codigo -eq 403 -or $codigo -eq 429) { Salir @{ estado = 'sin-internet'; codigo = $codigo; actual = $versionLocal } }   # GitHub pide esperar un rato
  Salir @{ estado = 'sin-internet'; actual = $versionLocal }
}

$numeroRemoto = [int]$remoto.numero
$hay = $numeroRemoto -gt $numeroLocal
$info = @{ actual = $versionLocal; version = [string]$remoto.version; notas = [string]$remoto.notas }

# ---- Revisar ----
if ($Accion -eq 'Revisar') {
  if ($hay) { $info.estado = 'hay' } else { $info.estado = 'al-dia' }
  Salir $info
}

# ---- Avisar (notificacion de Windows, una vez por version) ----
if ($Accion -eq 'Avisar') {
  if (-not $hay) { Salir @{ estado = 'al-dia' } }
  $marca = Join-Path $datos 'avisado.txt'
  if ((Test-Path -LiteralPath $marca) -and ([IO.File]::ReadAllText($marca).Trim() -eq [string]$numeroRemoto)) { Salir @{ estado = 'ya-avisado' } }
  [IO.File]::WriteAllText($marca, [string]$numeroRemoto)
  $texto = 'Abre Proyektor y toca "Actualizar". Tus fotos de Favoritos no se tocan.'
  if ($remoto.notas) { $texto = [string]$remoto.notas + "`n" + $texto }
  $aviso = Join-Path $aqui 'aviso.ps1'
  & $aviso -Titulo 'Hay una actualizacion de Proyektor' -Texto $texto
  Salir @{ estado = 'avisado' }
}

# ---- Aplicar ----
if (-not $hay) { Salir @{ estado = 'al-dia'; actual = $versionLocal } }

$candado = Join-Path $datos 'actualizando.lock'
if ((Test-Path -LiteralPath $candado) -and ((Get-Date) - (Get-Item -LiteralPath $candado).LastWriteTime).TotalMinutes -lt 10) {
  Salir @{ estado = 'error'; detalle = 'Ya se esta actualizando.' }
}
[IO.File]::WriteAllText($candado, [string](Get-Date))

$nuevos = Archivos $remoto
$viejos = Archivos $local
$descarga = Join-Path $datos ('descarga-' + $numeroRemoto)
$respaldo = Join-Path $datos ('respaldo-version-' + $numeroLocal)
$hechos = New-Object Collections.ArrayList     # lo que ya se cambio (para deshacer si algo falla)

try {
  # 1) Que archivos cambiaron (se compara con lo que hay en la carpeta, no solo con la lista).
  $cambiar = New-Object Collections.ArrayList
  foreach ($ruta in $nuevos.Keys) {
    if (Protegido $ruta) { continue }
    $destino = RutaLocal $ruta
    $sha = ([string]$nuevos[$ruta].sha).ToLower()
    if ((Test-Path -LiteralPath $destino) -and ((ShaArchivo $destino) -eq $sha)) { continue }
    [void]$cambiar.Add($ruta)
  }
  $borrar = New-Object Collections.ArrayList
  foreach ($ruta in $viejos.Keys) {
    if ((Protegido $ruta) -or $nuevos.ContainsKey($ruta)) { continue }
    $destino = RutaLocal $ruta
    if (Test-Path -LiteralPath $destino) { [void]$borrar.Add($ruta) }
  }

  # 2) Bajar todo a una carpeta aparte y comprobar que llego completo.
  if (Test-Path -LiteralPath $descarga) { Remove-Item -LiteralPath $descarga -Recurse -Force }
  New-Item -ItemType Directory -Path $descarga -Force | Out-Null
  foreach ($ruta in $cambiar) {
    $bytes = Bajar $ruta
    if ((Sha $bytes) -ne ([string]$nuevos[$ruta].sha).ToLower()) { throw "El archivo $ruta no llego completo. Intenta de nuevo." }
    $tmp = Join-Path $descarga ([Guid]::NewGuid().ToString('N'))
    [IO.File]::WriteAllBytes($tmp, $bytes)
    $nuevos[$ruta] | Add-Member -NotePropertyName tmp -NotePropertyValue $tmp -Force
  }

  # 3) Copia de respaldo de lo que se va a reemplazar o quitar.
  if (Test-Path -LiteralPath $respaldo) { Remove-Item -LiteralPath $respaldo -Recurse -Force }
  New-Item -ItemType Directory -Path $respaldo -Force | Out-Null
  foreach ($ruta in @($cambiar) + @($borrar)) {
    $destino = RutaLocal $ruta
    if (Test-Path -LiteralPath $destino) {
      $copia = Join-Path $respaldo $ruta.Replace('/', [IO.Path]::DirectorySeparatorChar)
      New-Item -ItemType Directory -Path (Split-Path -Parent $copia) -Force | Out-Null
      Copy-Item -LiteralPath $destino -Destination $copia -Force
    }
  }
  if (Test-Path -LiteralPath $rutaManifiesto) { Copy-Item -LiteralPath $rutaManifiesto -Destination (Join-Path $respaldo 'actualizacion.json') -Force }

  # 4) Instalar.
  foreach ($ruta in $cambiar) {
    $destino = RutaLocal $ruta
    $existia = Test-Path -LiteralPath $destino
    New-Item -ItemType Directory -Path (Split-Path -Parent $destino) -Force | Out-Null
    [void]$hechos.Add(@{ ruta = $ruta; existia = $existia })
    Copy-Item -LiteralPath $nuevos[$ruta].tmp -Destination $destino -Force
  }
  foreach ($ruta in $borrar) {
    [void]$hechos.Add(@{ ruta = $ruta; existia = $true })
    Remove-Item -LiteralPath (RutaLocal $ruta) -Force
  }
  [IO.File]::WriteAllBytes($rutaManifiesto, $bytesRemoto)

  # 5) Limpiar: la descarga y los respaldos viejos (se guardan los 2 mas recientes).
  Remove-Item -LiteralPath $descarga -Recurse -Force -ErrorAction SilentlyContinue
  Get-ChildItem -LiteralPath $datos -Directory | Where-Object { $_.Name -like 'respaldo-version-*' } |
    Sort-Object { [int]($_.Name -replace '\D', '') } -Descending | Select-Object -Skip 2 |
    ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue }
  Remove-Item -LiteralPath $candado -Force -ErrorAction SilentlyContinue

  Salir @{ estado = 'listo'; version = [string]$remoto.version; cambiados = $cambiar.Count; quitados = $borrar.Count; reiniciar = $true }
} catch {
  $motivo = $_.Exception.Message
  # Algo fallo: se deja todo como estaba.
  for ($i = $hechos.Count - 1; $i -ge 0; $i--) {
    $h = $hechos[$i]
    try {
      $destino = RutaLocal $h.ruta
      $copia = Join-Path $respaldo $h.ruta.Replace('/', [IO.Path]::DirectorySeparatorChar)
      if ($h.existia -and (Test-Path -LiteralPath $copia)) { Copy-Item -LiteralPath $copia -Destination $destino -Force }
      elseif (-not $h.existia -and (Test-Path -LiteralPath $destino)) { Remove-Item -LiteralPath $destino -Force }
    } catch { }
  }
  $copiaManifiesto = Join-Path $respaldo 'actualizacion.json'
  if (Test-Path -LiteralPath $copiaManifiesto) { try { Copy-Item -LiteralPath $copiaManifiesto -Destination $rutaManifiesto -Force } catch { } }
  Remove-Item -LiteralPath $descarga -Recurse -Force -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $candado -Force -ErrorAction SilentlyContinue
  Salir @{ estado = 'error'; detalle = $motivo; actual = $versionLocal }
}

# Servidor local de Proyektor: sirve la pagina en http://localhost:8780/
# Lo ejecuta "Abrir Proyektor.bat". Mientras esta ventana este abierta, Proyektor
# funciona. La lista de fondos (fondos.js) se arma en el momento, cada vez que la
# pagina la pide: una foto que pongas en fondos\Favoritos aparece sin reiniciar.
# Solo acepta conexiones de esta misma computadora.
param([int]$Puerto = 8780, [switch]$SinAbrir, [switch]$EsperarPuerto)

$ErrorActionPreference = 'Stop'
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
$raiz = [IO.Path]::GetFullPath((Split-Path -Parent $aqui))
$url  = "http://localhost:$Puerto/"

function Abrir-Navegador { if (-not $SinAbrir) { Start-Process $url } }

# Si Proyektor ya esta abierto en otra ventana, solo se abre el navegador.
try {
  $wc = New-Object Net.WebClient
  if ($wc.DownloadString($url + 'proyektor-ping') -eq 'proyektor') {
    Write-Host 'Proyektor ya estaba funcionando. Se abre en el navegador.'
    Abrir-Navegador
    exit 0
  }
} catch { }

$listener = New-Object Net.HttpListener
$listener.Prefixes.Add($url)
# Despues de una actualizacion el servidor se reinicia: espera a que el anterior suelte el puerto.
$intentos = 1
if ($EsperarPuerto) { $intentos = 40 }
for ($n = 1; $n -le $intentos; $n++) {
  try { $listener.Start(); break } catch {
    if ($n -ge $intentos) {
      Write-Host ''
      Write-Host ('No se pudo usar el puerto ' + $Puerto + ': ' + $_.Exception.Message)
      exit 1
    }
    Start-Sleep -Milliseconds 500
    $listener = New-Object Net.HttpListener
    $listener.Prefixes.Add($url)
  }
}

# Estado compartido con las peticiones (para actualizar y reiniciar).
$estado = [hashtable]::Synchronized(@{
  Reiniciar = $false
  Exe       = (Get-Process -Id $PID).Path
  Instancia = [Guid]::NewGuid().ToString('N')
})
$enWindows = ($env:OS -eq 'Windows_NT')

# Atiende una peticion. Corre en paralelo con las demas (un video largo no
# detiene al resto de la pagina).
$atender = {
  param($ctx, $raiz, $estado)
  $req = $ctx.Request
  $res = $ctx.Response

  function Esc([string]$s) { return $s.Replace('\', '\\').Replace('"', '\"') }
  function Enviar-Texto([string]$texto, [string]$tipo) {
    $bytes = (New-Object Text.UTF8Encoding $false).GetBytes($texto)
    $res.ContentType = $tipo
    $res.AddHeader('Cache-Control', 'no-store')
    $res.ContentLength64 = $bytes.Length
    if ($req.HttpMethod -ne 'HEAD') { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
  }

  try {
    $ruta = [Uri]::UnescapeDataString($req.Url.AbsolutePath)
    if ($ruta -eq '/') { $ruta = '/index.html' }

    if ($ruta -eq '/proyektor-ping') { $res.AddHeader('X-Proyektor-Instancia', $estado.Instancia); Enviar-Texto 'proyektor' 'text/plain'; return }

    # Actualizaciones. Solo desde la pagina de Proyektor: piden el encabezado X-Proyektor,
    # que otra pagina de internet no puede mandar a esta computadora.
    if ($ruta -eq '/proyektor-actualizacion' -or $ruta -eq '/proyektor-reiniciar') {
      if ($req.Headers['X-Proyektor'] -ne '1') { $res.StatusCode = 403; Enviar-Texto 'No permitido' 'text/plain'; return }
      if ($ruta -eq '/proyektor-reiniciar') {
        if ($req.HttpMethod -ne 'POST') { $res.StatusCode = 405; Enviar-Texto 'Usa POST' 'text/plain'; return }
        $estado.Reiniciar = $true
        Enviar-Texto '{"estado":"reiniciando"}' 'application/json; charset=utf-8'
        return
      }
      $accion = 'Revisar'
      if ($req.QueryString['accion'] -eq 'aplicar') {
        if ($req.HttpMethod -ne 'POST') { $res.StatusCode = 405; Enviar-Texto 'Usa POST' 'text/plain'; return }
        $accion = 'Aplicar'
      }
      $script = [IO.Path]::Combine($raiz, 'herramientas', 'actualizar.ps1')
      $salida = & $estado.Exe -NoProfile -ExecutionPolicy Bypass -File $script -Accion $accion 2>&1 | Out-String
      $json = ($salida -split "`r?`n" | Where-Object { $_.Trim().StartsWith('{') } | Select-Object -Last 1)
      if (-not $json) { $json = '{"estado":"error","detalle":"No se pudo revisar."}' }
      Enviar-Texto $json 'application/json; charset=utf-8'
      return
    }

    if ($ruta -eq '/fondos.js') {
      # La lista de fondos, leida de las carpetas en este momento.
      $imagenes = @('.jpg', '.jpeg', '.jfif', '.png', '.gif', '.webp', '.avif', '.bmp')
      $videos   = @('.mp4', '.webm', '.ogg', '.ogv', '.mov', '.m4v')
      $carpetas = @()
      $fondos = Join-Path $raiz 'fondos'
      if (Test-Path -LiteralPath $fondos) {
        foreach ($d in (Get-ChildItem -LiteralPath $fondos | Where-Object { $_.PSIsContainer } | Sort-Object Name)) {
          $items = @()
          foreach ($f in (Get-ChildItem -LiteralPath $d.FullName | Where-Object { -not $_.PSIsContainer } | Sort-Object Name)) {
            $ext = $f.Extension.ToLower()
            if ($imagenes -contains $ext) { $tipo = 'i' } elseif ($videos -contains $ext) { $tipo = 'v' } else { continue }
            $items += '["' + (Esc $f.Name) + '","' + $tipo + '"]'
          }
          $carpetas += ' "' + (Esc $d.Name) + '": [' + ($items -join ', ') + ']'
        }
      }
      Enviar-Texto ("window.PROYEKTOR_FONDOS = {`n" + ($carpetas -join ",`n") + "`n};`n") 'application/javascript; charset=utf-8'
      return
    }

    # Archivo de la carpeta de Proyektor (nunca de fuera de ella).
    $archivo = [IO.Path]::GetFullPath([IO.Path]::Combine($raiz, $ruta.TrimStart('/')))
    $sep = [IO.Path]::DirectorySeparatorChar
    if (-not $archivo.StartsWith($raiz.TrimEnd($sep) + $sep, [StringComparison]::OrdinalIgnoreCase) -or
        -not [IO.File]::Exists($archivo)) {
      $res.StatusCode = 404
      Enviar-Texto 'No encontrado' 'text/plain; charset=utf-8'
      return
    }

    $tipos = @{
      '.html' = 'text/html; charset=utf-8'; '.htm' = 'text/html; charset=utf-8'
      '.js' = 'application/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
      '.json' = 'application/json; charset=utf-8'; '.txt' = 'text/plain; charset=utf-8'; '.md' = 'text/plain; charset=utf-8'
      '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'; '.gif' = 'image/gif'
      '.webp' = 'image/webp'; '.jfif' = 'image/jpeg'; '.avif' = 'image/avif'; '.bmp' = 'image/bmp'; '.svg' = 'image/svg+xml'; '.ico' = 'image/x-icon'
      '.mp4' = 'video/mp4'; '.m4v' = 'video/mp4'; '.webm' = 'video/webm'; '.ogg' = 'video/ogg'
      '.ogv' = 'video/ogg'; '.mov' = 'video/mp4'; '.mp3' = 'audio/mpeg'
      '.woff' = 'font/woff'; '.woff2' = 'font/woff2'; '.ttf' = 'font/ttf'; '.eot' = 'application/vnd.ms-fontobject'
    }
    $info = New-Object IO.FileInfo $archivo
    $tipo = $tipos[$info.Extension.ToLower()]
    if (-not $tipo) { $tipo = 'application/octet-stream' }
    $res.ContentType = $tipo
    $res.AddHeader('Accept-Ranges', 'bytes')
    $res.AddHeader('Cache-Control', 'no-cache')

    # Si el navegador ya lo tiene y no cambio, no se vuelve a mandar.
    $fecha = $info.LastWriteTimeUtc.ToString('R')
    $res.AddHeader('Last-Modified', $fecha)
    if ($req.Headers['If-Modified-Since'] -eq $fecha -and -not $req.Headers['Range']) {
      $res.StatusCode = 304
      return
    }

    # Los videos se piden por partes (Range).
    $largo = $info.Length
    $inicio = [long]0
    $fin = $largo - 1
    $rango = $req.Headers['Range']
    if ($rango -and $rango -match '^bytes=(\d*)-(\d*)$') {
      if ($matches[1] -ne '') {
        $inicio = [long]$matches[1]
        if ($matches[2] -ne '') { $fin = [Math]::Min([long]$matches[2], $largo - 1) }
      } elseif ($matches[2] -ne '') {
        $inicio = [Math]::Max([long]0, $largo - [long]$matches[2])
      }
      if ($inicio -ge $largo -or $inicio -gt $fin) {
        $res.StatusCode = 416
        $res.AddHeader('Content-Range', "bytes */$largo")
        return
      }
      $res.StatusCode = 206
      $res.AddHeader('Content-Range', "bytes $inicio-$fin/$largo")
    }
    $res.ContentLength64 = $fin - $inicio + 1
    if ($req.HttpMethod -eq 'HEAD') { return }

    $fs = [IO.File]::Open($archivo, 'Open', 'Read', 'ReadWrite')
    try {
      $fs.Position = $inicio
      $buf = New-Object byte[] 262144
      $falta = $fin - $inicio + 1
      while ($falta -gt 0) {
        $n = $fs.Read($buf, 0, [int][Math]::Min([long]$buf.Length, $falta))
        if ($n -le 0) { break }
        $res.OutputStream.Write($buf, 0, $n)
        $falta -= $n
      }
    } finally { $fs.Close() }
  } catch {
    # El navegador cerro la conexion (por ejemplo, cambio de video): no pasa nada.
  } finally {
    try { $res.Close() } catch { }
  }
}

$pool = [RunspaceFactory]::CreateRunspacePool(1, 16)
$pool.Open()
$trabajos = New-Object Collections.ArrayList

Write-Host ''
Write-Host '  ============================================================'
Write-Host '   PROYEKTOR esta funcionando en:'
Write-Host ('   ' + $url)
Write-Host ''
Write-Host '   NO cierres esta ventana mientras uses Proyektor.'
Write-Host '   (Puedes minimizarla.) Para apagarlo, cierra esta ventana.'
Write-Host ''
Write-Host '   Las fotos que pongas en fondos\Favoritos aparecen solas,'
Write-Host '   sin reiniciar nada.'
Write-Host '  ============================================================'
Write-Host ''
Abrir-Navegador

# Revisa si hay una actualizacion y, si la hay, avisa con una notificacion de Windows.
if ($enWindows) {
  try {
    Start-Process -FilePath $estado.Exe -WindowStyle Hidden -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + (Join-Path $aqui 'actualizar.ps1') + '"'), '-Accion', 'Avisar')
  } catch { }
}

# Se reinicia con la version nueva del servidor (despues de actualizar).
function Reiniciar-Servidor {
  $args2 = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + $PSCommandPath + '"'), '-Puerto', $Puerto, '-SinAbrir', '-EsperarPuerto')
  if ($enWindows) { Start-Process -FilePath $estado.Exe -WindowStyle Hidden -ArgumentList $args2 }
  else { Start-Process -FilePath $estado.Exe -ArgumentList $args2 }
}

try {
  while ($listener.IsListening -and -not $estado.Reiniciar) {
    $espera = $listener.BeginGetContext($null, $null)
    while (-not $espera.AsyncWaitHandle.WaitOne(500)) {
      if ($estado.Reiniciar) { break }
      # Limpia las peticiones que ya terminaron.
      for ($i = $trabajos.Count - 1; $i -ge 0; $i--) {
        $t = $trabajos[$i]
        if ($t.H.IsCompleted) { try { $t.P.EndInvoke($t.H) | Out-Null } catch { }; $t.P.Dispose(); $trabajos.RemoveAt($i) }
      }
    }
    if ($estado.Reiniciar -and -not $espera.IsCompleted) { break }
    $ctx = $listener.EndGetContext($espera)
    $ps = [PowerShell]::Create()
    $ps.RunspacePool = $pool
    [void]$ps.AddScript($atender).AddArgument($ctx).AddArgument($raiz).AddArgument($estado)
    [void]$trabajos.Add(@{ P = $ps; H = $ps.BeginInvoke() })
  }
} finally {
  if ($estado.Reiniciar) {
    Start-Sleep -Milliseconds 400          # termina de contestar a la pagina
    $listener.Close()
    Reiniciar-Servidor
  } else { $listener.Close() }
  $pool.Close()
}

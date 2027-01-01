# Muestra una notificacion de Windows (abajo a la derecha) con el logo de Proyektor.
# Si la tocas, se abre Proyektor. La usa actualizar.ps1.
param([string]$Titulo = 'Proyektor', [string]$Texto = '')

$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
$raiz = Split-Path -Parent $aqui
try {
  Add-Type -AssemblyName System.Windows.Forms
  Add-Type -AssemblyName System.Drawing
} catch { exit 0 }   # sin Windows (o sin pantalla): no hay notificacion

$icono = Join-Path $raiz 'assets\proyektor.ico'
$n = New-Object System.Windows.Forms.NotifyIcon
try { $n.Icon = New-Object System.Drawing.Icon $icono } catch { $n.Icon = [System.Drawing.SystemIcons]::Information }
$n.Text = 'Proyektor'
$n.BalloonTipTitle = $Titulo
$n.BalloonTipText = $Texto
$n.BalloonTipIcon = [System.Windows.Forms.ToolTipIcon]::Info
$script:tocado = $false
$n.add_BalloonTipClicked({ $script:tocado = $true })
$n.add_Click({ $script:tocado = $true })
$n.Visible = $true
$n.ShowBalloonTip(20000)

$fin = (Get-Date).AddSeconds(25)
while ((Get-Date) -lt $fin -and -not $script:tocado) {
  [System.Windows.Forms.Application]::DoEvents()
  Start-Sleep -Milliseconds 200
}
$n.Visible = $false
$n.Dispose()
if ($script:tocado) {
  $vbs = Join-Path $aqui 'abrir-app.vbs'
  Start-Process -FilePath 'wscript.exe' -ArgumentList ('"' + $vbs + '"')
}

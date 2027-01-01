' Abre Proyektor sin mostrar ninguna ventana negra. Lo usa el icono del escritorio.
Set fso = CreateObject("Scripting.FileSystemObject")
carpeta = fso.GetParentFolderName(WScript.ScriptFullName)
CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & carpeta & "\abrir-app.ps1""", 0, False

#!/bin/bash
# Revisa las carpetas de "fondos" y escribe la lista en fondos.js (Mac y Linux).
cd "$(dirname "$0")/.." || exit 1
mkdir -p fondos
esc() { printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g'; }
{
  echo "// Generado automaticamente por 'Abrir Proyektor'. No hace falta editarlo."
  echo "window.PROYEKTOR_FONDOS = {"
  primera=1
  for d in fondos/*/; do
    [ -d "$d" ] || continue
    nombre=$(basename "$d")
    items=""
    for f in "$d"*; do
      [ -f "$f" ] || continue
      archivo=$(basename "$f")
      ext=$(printf '%s' "${archivo##*.}" | tr 'A-Z' 'a-z')
      case "$ext" in
        jpg|jpeg|jfif|png|gif|webp|avif|bmp) tipo=i ;;
        mp4|webm|ogg|ogv|mov|m4v) tipo=v ;;
        *) continue ;;
      esac
      [ -n "$items" ] && items="$items, "
      items="$items[\"$(esc "$archivo")\",\"$tipo\"]"
    done
    [ $primera -eq 1 ] || echo ","
    printf ' "%s": [%s]' "$(esc "$nombre")" "$items"
    primera=0
  done
  echo
  echo "};"
} > fondos.js
echo "Fondos actualizados."

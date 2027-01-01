#!/bin/bash
# Actualiza la lista de fondos y abre Proyektor (Mac).
cd "$(dirname "$0")" || exit 1
bash herramientas/actualizar-fondos.sh
open index.html

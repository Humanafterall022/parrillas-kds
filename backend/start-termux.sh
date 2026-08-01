#!/data/data/com.termux/files/usr/bin/bash
# Script de inicio automatizado para Parrillas Kandy en Termux

echo "=========================================="
echo "    Parrillas Kandy - Servidor Host"
echo "=========================================="

# 1. Obtener la IP local de la tablet en la red Wi-Fi
IP_LOCAL=$(ip addr show | grep -w inet | grep -v 127.0.0.1 | head -n 1 | awk '{print $2}' | cut -d/ -f1)
if [ -z "$IP_LOCAL" ]; then
    IP_LOCAL="Desconocida (Verifica tu conexión Wi-Fi)"
fi

# 2. Verificar si el servidor ya se está ejecutando en el puerto 3000
PORT_BUSY=$(netstat -an 2>/dev/null | grep 3000 | grep LISTEN)

if [ -n "$PORT_BUSY" ]; then
    echo "[-] El servidor ya se está ejecutando en el puerto 3000."
    echo "[+] Conéctate desde otras tablets usando: http://$IP_LOCAL:3000"
    echo "=========================================="
    exit 0
fi

# 3. Ejecutar el servidor
echo "[+] Iniciando servidor Node.js..."
echo "[+] URL de conexión local: http://$IP_LOCAL:3000"
echo "[+] Deja esta ventana de Termux abierta o en segundo plano."
echo "=========================================="
echo ""

# Navegar e iniciar el proceso
node server.js

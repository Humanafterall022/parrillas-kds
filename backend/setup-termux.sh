#!/data/data/com.termux/files/usr/bin/bash
# Script de instalación automática de Parrillas Kandy en Termux

echo "=========================================="
echo " Instalación de Parrillas Kandy en Termux"
echo "=========================================="

echo "[+] Actualizando repositorios e instalando Node.js, SQLite y Git..."
pkg update -y
pkg install nodejs git sqlite -y

echo "[+] Instalando dependencias del proyecto (package.json)..."
npm install

echo "[+] Configurando base de datos local SQLite con Prisma..."
npx prisma db push

echo "[+] Configurando permisos de ejecución..."
chmod +x start-termux.sh

# Agregar inicio automático al archivo .bashrc de Termux si no está configurado
START_CMD="bash $(pwd)/start-termux.sh"
if [ ! -f ~/.bashrc ] || ! grep -q "start-termux.sh" ~/.bashrc; then
    echo "$START_CMD" >> ~/.bashrc
    echo "[+] Se configuró el inicio automático al abrir la aplicación Termux."
fi

echo ""
echo "=========================================="
echo " ¡Instalación y Automatización completada!"
echo "[+] Para iniciar ahora mismo ejecuta: ./start-termux.sh"
echo "[+] En el futuro, el servidor iniciará solo al abrir Termux."
echo "=========================================="

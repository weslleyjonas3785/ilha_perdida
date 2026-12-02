@echo off
title Ilha Perdida - servidor do mundo
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo O Node.js nao esta instalado. Baixe a versao LTS em https://nodejs.org e rode este arquivo de novo.
  start https://nodejs.org
  pause
  exit /b
)
rem libera a porta 8790 no Firewall do Windows (so na primeira vez; pede permissao de administrador)
netsh advfirewall firewall show rule name="Ilha Perdida 8790" >nul 2>nul
if errorlevel 1 (
  echo Liberando a porta 8790 no Firewall do Windows - clique em SIM no aviso do administrador...
  powershell -NoProfile -Command "Start-Process netsh -ArgumentList 'advfirewall firewall add rule name=\"Ilha Perdida 8790\" dir=in action=allow protocol=TCP localport=8790 profile=any' -Verb RunAs -Wait"
)
rem libera tambem a porta 80 (assim o amigo pode digitar so o IP no navegador, sem :8790)
netsh advfirewall firewall show rule name="Ilha Perdida 80" >nul 2>nul
if errorlevel 1 (
  echo Liberando a porta 80 no Firewall do Windows - clique em SIM no aviso do administrador...
  powershell -NoProfile -Command "Start-Process netsh -ArgumentList 'advfirewall firewall add rule name=\"Ilha Perdida 80\" dir=in action=allow protocol=TCP localport=80 profile=any' -Verb RunAs -Wait"
)
echo Se o Windows perguntar sobre o Firewall, clique em PERMITIR (redes privadas e publicas).
node server.mjs
pause

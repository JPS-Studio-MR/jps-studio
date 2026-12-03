@echo off
title JPS Studio — Mini App Store
cd /d "%~dp0"
echo Starting JPS Studio Mini App Store...
start "" http://localhost:3000/
node server.js
pause

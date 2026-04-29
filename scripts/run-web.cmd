@echo off
cd /d "%~dp0.."
if not exist ".demo" mkdir ".demo"
npm run start --workspace @decentdraw/web -- --hostname 0.0.0.0 >> ".demo\web.log" 2>&1

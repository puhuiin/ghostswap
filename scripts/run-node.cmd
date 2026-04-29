@echo off
cd /d "%~dp0.."
if not exist ".demo" mkdir ".demo"
node --experimental-specifier-resolution=node --loader ts-node/esm apps\node\src\index.ts >> ".demo\node.log" 2>&1

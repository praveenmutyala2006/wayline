$root = Split-Path -Parent $PSScriptRoot
$backendDir = Join-Path $root "backend"
$frontendDir = Join-Path $root "frontend"

Write-Host "Starting Wayline backend on http://127.0.0.1:8002 ..."
$backendProc = Start-Process -FilePath (Join-Path $backendDir ".venv\Scripts\python.exe") `
  -ArgumentList "-m", "uvicorn", "handlers.local_api:app", "--host", "127.0.0.1", "--port", "8002" `
  -WorkingDirectory $backendDir -PassThru

Write-Host "Starting Wayline frontend on http://127.0.0.1:5174 ..."
$frontendProc = Start-Process -FilePath "npm.cmd" `
  -ArgumentList "run", "dev", "--", "--host", "127.0.0.1", "--port", "5174" `
  -WorkingDirectory $frontendDir -PassThru

Write-Host "Wayline is running. Press Ctrl+C to stop both servers."
try {
  Wait-Process -Id $backendProc.Id, $frontendProc.Id
} finally {
  if (!$backendProc.HasExited) { Stop-Process -Id $backendProc.Id -Force }
  if (!$frontendProc.HasExited) { Stop-Process -Id $frontendProc.Id -Force }
}

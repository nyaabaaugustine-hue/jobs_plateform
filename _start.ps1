$env:NEXT_WORKER = 'babel'
$env:PORT = '9002'
$env:HOSTNAME = '0.0.0.0'
Write-Host "Starting Next.js dev server on $env:HOSTNAME:$env:PORT ..."
Write-Host "SWC worker: $env:NEXT_WORKER"
& 'C:\Program Files\nodejs\node.exe' './node_modules/next/dist/bin/next' dev --port $env:PORT --hostname $env:HOSTNAME
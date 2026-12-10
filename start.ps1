Write-Host "=== DocChat - Starting everything ===" -ForegroundColor Cyan

# Check for .env
if (-not (Test-Path .env)) {
    Copy-Item .env.example .env
    Write-Host "Created .env from .env.example. Please edit it with your API keys, then run again." -ForegroundColor Yellow
    exit 1
}

# Install dependencies
Write-Host "Installing backend dependencies..."
Set-Location backend; npm install; Set-Location ..

Write-Host "Installing frontend dependencies..."
Set-Location frontend; npm install; Set-Location ..

# Start PostgreSQL
Write-Host "Starting PostgreSQL..."
docker compose up db -d

Start-Sleep -Seconds 3

# Run migrations
Write-Host "Running database migrations..."
Set-Location backend
$env:DATABASE_URL = "postgresql://chatdocs:chatdocs_dev@localhost:5432/chatdocs"
npx tsx src/db/migrate.ts
Set-Location ..

# Start backend
Write-Host "Starting backend on port 3001..."
$backend = Start-Process -NoNewWindow -PassThru -FilePath "npm" -ArgumentList "run","dev" -WorkingDirectory "backend"

# Start frontend
Write-Host "Starting frontend on port 3000..."
$frontend = Start-Process -NoNewWindow -PassThru -FilePath "npm" -ArgumentList "run","dev" -WorkingDirectory "frontend"

Write-Host ""
Write-Host "=== DocChat is running ===" -ForegroundColor Green
Write-Host "Frontend: http://localhost:3000"
Write-Host "Backend:  http://localhost:3001"
Write-Host ""
Write-Host "Press Ctrl+C to stop." -ForegroundColor Yellow

try { Wait-Process -Id $backend.Id,$frontend.Id }
finally {
    Stop-Process -Id $backend.Id -ErrorAction SilentlyContinue
    Stop-Process -Id $frontend.Id -ErrorAction SilentlyContinue
    docker compose stop db
}

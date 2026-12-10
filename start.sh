#!/bin/bash
set -e

echo "=== DocChat - Starting everything ==="

# Check for .env
if [ ! -f .env ]; then
  echo "No .env file found. Creating from .env.example..."
  cp .env.example .env
  echo "Please edit .env with your API keys, then run this script again."
  exit 1
fi

# Install backend dependencies
echo "Installing backend dependencies..."
cd backend
npm install
cd ..

# Install frontend dependencies
echo "Installing frontend dependencies..."
cd frontend
npm install
cd ..

# Start PostgreSQL with pgvector via Docker
echo "Starting PostgreSQL..."
docker compose up db -d

# Wait for DB
echo "Waiting for database..."
sleep 3

# Run migrations
echo "Running database migrations..."
cd backend
DATABASE_URL=postgresql://chatdocs:chatdocs_dev@localhost:5432/chatdocs npx tsx src/db/migrate.ts
cd ..

# Start backend
echo "Starting backend on port 3001..."
cd backend
DATABASE_URL=postgresql://chatdocs:chatdocs_dev@localhost:5432/chatdocs npm run dev &
BACKEND_PID=$!
cd ..

# Start frontend
echo "Starting frontend on port 3000..."
cd frontend
npm run dev &
FRONTEND_PID=$!
cd ..

echo ""
echo "=== DocChat is running ==="
echo "Frontend: http://localhost:3000"
echo "Backend:  http://localhost:3001"
echo ""
echo "Press Ctrl+C to stop everything."

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; docker compose stop db" EXIT
wait

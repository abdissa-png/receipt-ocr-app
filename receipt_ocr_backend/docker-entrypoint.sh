#!/bin/sh

set -e

echo "🚀 Starting Receipt OCR Backend..."

# Debug: Print environment variables
echo "🔍 Environment check:"
echo "DATABASE_URL: ${DATABASE_URL}"
echo "NODE_ENV: ${NODE_ENV}"
echo "LLM_PROVIDER: ${LLM_PROVIDER}"
echo "OCR_PROVIDER: ${OCR_PROVIDER}"

# Wait for database to be ready
echo "⏳ Waiting for database to be ready..."
wait_for_db() {
  until npx prisma db push --accept-data-loss --force-reset 2>/dev/null || npx prisma db push 2>/dev/null; do
    echo "⏳ Database not ready, waiting 3 seconds..."
    sleep 3
  done
}

# Try to connect and push schema
echo "🔧 Setting up database schema..."
if wait_for_db; then
  echo "✅ Database schema pushed successfully"
else
  echo "⚠️ Database schema push failed, trying migrations..."
  
  # Generate Prisma client
  echo "🔧 Generating Prisma client..."
  npx prisma generate
  
  # Try different migration approaches
  if [ "$NODE_ENV" = "production" ]; then
    echo "🔄 Deploying migrations for production..."
    npx prisma migrate deploy || {
      echo "⚠️ Migration deploy failed, trying db push..."
      npx prisma db push --force-reset || echo "⚠️ All migration attempts failed"
    }
  else
    echo "🔄 Running dev migrations..."
    npx prisma migrate dev --name auto-migration || {
      echo "⚠️ Dev migration failed, trying db push..."
      npx prisma db push || echo "⚠️ All migration attempts failed"
    }
  fi
fi

# Start the application
echo "🎉 Starting NestJS application..."
exec "$@"

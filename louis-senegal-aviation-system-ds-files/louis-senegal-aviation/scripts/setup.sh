#!/bin/bash

# Louis Senegal Aviation - Setup Script
# This script sets up the development environment and deploys to Vercel

set -e

echo "🚀 Setting up Louis Senegal Aviation Dynamic Pricing System..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    print_error "Node.js is not installed. Please install Node.js 18+ and try again."
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    print_error "Node.js version 18+ is required. Current version: $(node --version)"
    exit 1
fi

print_success "Node.js $(node --version) detected"

# Check if npm is available
if ! command -v npm &> /dev/null; then
    print_error "npm is not installed. Please install npm and try again."
    exit 1
fi

# Install dependencies
print_status "Installing dependencies..."
npm install

if [ $? -eq 0 ]; then
    print_success "Dependencies installed successfully"
else
    print_error "Failed to install dependencies"
    exit 1
fi

# Create .env.local if it doesn't exist
if [ ! -f .env.local ]; then
    print_status "Creating .env.local file from template..."
    cp .env.example .env.local
    
    print_warning "Please update .env.local with your actual values:"
    echo "  - DATABASE_URL (PostgreSQL connection string)"
    echo "  - REDIS_URL (Redis connection string)"
    echo "  - JWT_SECRET (secure random string)"
    echo "  - FLIGHTAWARE_API_KEY (FlightAware API key)"
    echo "  - External service API keys (SendGrid, Twilio, etc.)"
    echo ""
    echo "You can edit .env.local now or continue and update it later."
    
    read -p "Do you want to edit .env.local now? (y/n): " edit_env
    if [[ $edit_env =~ ^[Yy]$ ]]; then
        ${EDITOR:-nano} .env.local
    fi
else
    print_success ".env.local already exists"
fi

# Check if Vercel CLI is installed
if ! command -v vercel &> /dev/null; then
    print_status "Vercel CLI not found. Installing globally..."
    npm install -g vercel
    
    if [ $? -eq 0 ]; then
        print_success "Vercel CLI installed successfully"
    else
        print_error "Failed to install Vercel CLI"
        exit 1
    fi
else
    print_success "Vercel CLI already installed"
fi

# Run type checking
print_status "Running TypeScript type checking..."
npm run type-check

if [ $? -eq 0 ]; then
    print_success "Type checking passed"
else
    print_error "Type checking failed. Please fix the issues and try again."
    exit 1
fi

# Run linting
print_status "Running ESLint..."
npm run lint

if [ $? -eq 0 ]; then
    print_success "Linting passed"
else
    print_warning "Linting found issues. Please review and fix them."
fi

# Build the application
print_status "Building the application..."
npm run build

if [ $? -eq 0 ]; then
    print_success "Build completed successfully"
else
    print_error "Build failed. Please fix the issues and try again."
    exit 1
fi

print_success "✅ Setup completed successfully!"
echo ""
echo "Next steps:"
echo "1. Update .env.local with your actual configuration values"
echo "2. Set up your database (PostgreSQL + TimescaleDB)"
echo "3. Run database migrations: npm run db:migrate"
echo "4. Seed sample data: npm run db:seed"
echo "5. Deploy to Vercel: npm run deploy"
echo ""
echo "Development commands:"
echo "  npm run dev          - Start development server"
echo "  npm run build        - Build for production"
echo "  npm run start        - Start production server"
echo "  npm run type-check   - Run TypeScript checks"
echo "  npm run lint         - Run ESLint"
echo ""
echo "Database commands:"
echo "  npm run db:migrate   - Run database migrations"
echo "  npm run db:seed      - Seed sample data"
echo ""
echo "Deployment:"
echo "  vercel               - Deploy to preview"
echo "  vercel --prod        - Deploy to production"
echo ""

# Ask if user wants to deploy now
read -p "Do you want to deploy to Vercel now? (y/n): " deploy_now

if [[ $deploy_now =~ ^[Yy]$ ]]; then
    print_status "Logging in to Vercel..."
    vercel login
    
    print_status "Linking project to Vercel..."
    vercel link
    
    print_status "Deploying to preview environment..."
    vercel
    
    print_success "🎉 Deployment completed! Check your Vercel dashboard for the live URL."
    
    read -p "Do you want to deploy to production? (y/n): " deploy_prod
    if [[ $deploy_prod =~ ^[Yy]$ ]]; then
        print_status "Deploying to production..."
        vercel --prod
        print_success "🚀 Production deployment completed!"
    fi
else
    print_status "Skipping deployment. You can deploy later using 'vercel' command."
fi

echo ""
print_success "🎉 Louis Senegal Aviation Dynamic Pricing System is ready!"
echo ""
echo "Documentation:"
echo "  - README.md for detailed setup instructions"
echo "  - /docs folder for technical documentation"
echo "  - API documentation available at /api/docs after deployment"
echo ""
echo "Support:"
echo "  - Check the logs for any issues"
echo "  - Review the troubleshooting section in README.md"
echo "  - Ensure all environment variables are properly configured"
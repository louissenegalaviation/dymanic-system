# Louis Senegal Aviation - Complete Deployment Guide

This guide will walk you through deploying the Louis Senegal Aviation Dynamic Pricing System to production.

## 🚀 Quick Start (Automated)

### Option 1: One-Click Setup
```bash
git clone <your-repository-url>
cd louis-senegal-aviation
./scripts/setup.sh
```

The setup script will:
- Install dependencies
- Configure environment variables
- Build and test the application
- Deploy to Vercel
- Set up database and seed data

## 🔧 Manual Setup (Step by Step)

### Step 1: Prerequisites

Ensure you have:
- Node.js 18+ installed
- Vercel account created
- Database provider account (Neon/Railway/Supabase)
- Redis provider account (Upstash recommended)

### Step 2: Clone and Install

```bash
git clone <your-repository-url>
cd louis-senegal-aviation
npm install
```

### Step 3: Database Setup

#### Option A: Neon (Recommended)
1. Go to https://neon.tech
2. Create a new project
3. Create a database with TimescaleDB extension
4. Copy the connection string

#### Option B: Railway
1. Go to https://railway.app
2. Create a PostgreSQL service
3. Add TimescaleDB extension via SQL console:
   ```sql
   CREATE EXTENSION IF NOT EXISTS timescaledb;
   ```

#### Option C: Supabase
1. Go to https://supabase.com
2. Create a new project
3. Enable TimescaleDB in SQL editor:
   ```sql
   CREATE EXTENSION IF NOT EXISTS timescaledb;
   ```

### Step 4: Redis Setup

#### Upstash (Recommended)
1. Go to https://upstash.com
2. Create a Redis database
3. Copy the Redis URL

### Step 5: Environment Configuration

Create `.env.local`:
```bash
cp .env.example .env.local
```

Update `.env.local` with your values:
```bash
# Database
DATABASE_URL="your-postgresql-connection-string"
REDIS_URL="your-redis-connection-string"

# Authentication
JWT_SECRET="your-super-secure-32-character-secret"
JWT_REFRESH_SECRET="your-super-secure-refresh-secret"

# External APIs (Optional for demo)
FLIGHTAWARE_API_KEY="your-flightaware-api-key"
ADSB_EXCHANGE_API_KEY="your-adsb-exchange-api-key"

# Notifications (Optional for demo)  
SENDGRID_API_KEY="your-sendgrid-api-key"
SENDGRID_FROM_EMAIL="noreply@your-domain.com"
TWILIO_ACCOUNT_SID="your-twilio-account-sid"
TWILIO_AUTH_TOKEN="your-twilio-auth-token"
TWILIO_PHONE_NUMBER="+1234567890"

# Application
NEXT_PUBLIC_APP_URL="https://your-app-name.vercel.app"
CRON_SECRET="your-secure-cron-secret"
```

### Step 6: Database Migration

```bash
# Run migrations
node scripts/migrate.js

# Seed sample data
node scripts/seed.js
```

### Step 7: Build and Test

```bash
# Type check
npm run type-check

# Build
npm run build

# Test locally
npm run dev
```

### Step 8: Deploy to Vercel

```bash
# Install Vercel CLI
npm install -g vercel

# Login
vercel login

# Deploy
vercel --prod
```

### Step 9: Configure Environment Variables in Vercel

Go to your Vercel dashboard and add all environment variables from `.env.local`:

1. Go to your project settings
2. Navigate to Environment Variables
3. Add each variable for Production environment

### Step 10: Verify Deployment

Test your deployment:
```bash
# Test the deployed system
node scripts/test-system.js https://your-app-name.vercel.app
```

## 🔧 Configuration Details

### Required Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@host:5432/db` |
| `REDIS_URL` | Redis connection string | `redis://user:pass@host:6379` |
| `JWT_SECRET` | JWT signing secret (32+ chars) | `your-super-secure-jwt-secret` |
| `NEXT_PUBLIC_APP_URL` | Your application URL | `https://your-app.vercel.app` |
| `CRON_SECRET` | Secret for cron job authentication | `your-secure-cron-secret` |

### Optional Environment Variables

| Variable | Description | Required For |
|----------|-------------|--------------|
| `FLIGHTAWARE_API_KEY` | FlightAware API access | Live flight data |
| `SENDGRID_API_KEY` | SendGrid email service | Email notifications |
| `TWILIO_ACCOUNT_SID` | Twilio SMS service | SMS notifications |
| `TWILIO_AUTH_TOKEN` | Twilio authentication | SMS notifications |

## 📋 Post-Deployment Checklist

### 1. Database Verification
- [ ] All tables created successfully
- [ ] TimescaleDB hypertables are working
- [ ] Sample data is loaded
- [ ] Users can authenticate

### 2. Application Testing
- [ ] Home page loads correctly
- [ ] User authentication works
- [ ] Dashboard displays data
- [ ] API endpoints respond correctly
- [ ] Real-time features function

### 3. External Services
- [ ] Flight data API integration (if configured)
- [ ] Email notifications (if configured)
- [ ] SMS notifications (if configured)
- [ ] Cron jobs are running

### 4. Performance & Security
- [ ] SSL certificate is active
- [ ] Application loads quickly
- [ ] Database queries are optimized
- [ ] Error handling works correctly

## 🔍 Troubleshooting

### Common Issues

#### Database Connection Failed
```bash
# Check connection string format
# Verify SSL settings
# Test connection manually
psql "your-connection-string"
```

#### TimescaleDB Extension Not Found
```sql
-- Connect to your database and run:
CREATE EXTENSION IF NOT EXISTS timescaledb;
```

#### Vercel Build Fails
```bash
# Check build logs
vercel logs

# Common fixes:
# - Verify all dependencies are in package.json
# - Check TypeScript errors
# - Ensure environment variables are set
```

#### Flight Data Not Updating
```bash
# Check API keys
# Verify cron jobs are configured in vercel.json
# Check function logs
vercel logs --follow
```

### Getting Help

1. Check the application logs:
   ```bash
   vercel logs --follow
   ```

2. Test API endpoints manually:
   ```bash
   curl https://your-app.vercel.app/api/health
   ```

3. Verify database connectivity:
   ```bash
   node scripts/test-system.js https://your-app.vercel.app
   ```

## 🚀 Production Optimization

### Performance Tuning

1. **Database Optimization**
   - Enable connection pooling
   - Set up read replicas for analytics
   - Configure data retention policies

2. **Caching Strategy**
   - Verify Redis is working correctly
   - Monitor cache hit rates
   - Adjust TTL values based on usage

3. **Monitoring**
   - Set up error tracking (Sentry)
   - Configure performance monitoring
   - Set up uptime monitoring

### Security Hardening

1. **Environment Variables**
   - Use strong, unique secrets
   - Rotate API keys regularly
   - Never commit secrets to git

2. **Access Control**
   - Review user roles and permissions
   - Enable audit logging
   - Set up rate limiting

## 📊 Monitoring & Maintenance

### Health Checks
- Application health: `https://your-app.vercel.app/api/health`
- Database connectivity: Monitor through your provider
- Redis connectivity: Monitor through your provider

### Regular Maintenance
- Monitor disk usage (database grows over time)
- Review and archive old flight data
- Update dependencies regularly
- Backup database regularly

### Scaling Considerations
- Database: Upgrade plan as data grows
- Redis: Monitor memory usage
- Vercel: Function execution limits
- External APIs: Rate limit monitoring

## 🎉 Success!

Your Louis Senegal Aviation Dynamic Pricing System is now live!

### Default Login Credentials
- **Admin**: admin@louissenegalaviation.com / admin123
- **Operator**: operator@louissenegalaviation.com / admin123
- **Viewer**: viewer@example.com / admin123

**⚠️ Important**: Change these passwords immediately in production!

### Next Steps
1. Configure your specific airports and services
2. Set up pricing rules for your business
3. Integrate with your actual flight data APIs
4. Train your team on using the system
5. Set up monitoring and alerting

For support, please refer to the main README.md or contact your development team.
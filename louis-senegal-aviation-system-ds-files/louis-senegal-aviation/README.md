# Louis Senegal Aviation - Dynamic Pricing System

A comprehensive real-time aviation traffic monitoring and dynamic pricing system built for Louis Senegal Aviation. This system tracks private jet movements, calculates demand-based pricing, and provides visual analytics through an interactive dashboard.

![Louis Senegal Aviation](./public/hero-image.jpg)

## 🌟 Features

### Real-Time Flight Tracking
- **Live Aircraft Monitoring**: Integration with FlightAware and ADS-B Exchange APIs
- **Movement Classification**: Automatic categorization by aircraft type and flight category
- **Traffic Pattern Analysis**: Historical and predictive traffic analytics

### Dynamic Pricing Engine
- **Intelligent Rate Adjustment**: Automatic pricing based on traffic density and demand
- **Customizable Rules**: Time-based, seasonal, and demand-driven pricing rules
- **Multi-Service Support**: Handling, fuel, catering, ground support, and hangar services

### Visual Analytics Dashboard
- **Heat Map Calendar**: Interactive calendar showing traffic patterns and pricing trends
- **Real-Time Monitoring**: Live dashboard with current traffic and pricing status
- **Revenue Analytics**: Comprehensive reporting and trend analysis

### Notification System
- **Multi-Channel Alerts**: Email, SMS, and in-app notifications
- **Smart Triggers**: Rate changes, high traffic alerts, and booking confirmations
- **User Preferences**: Customizable notification settings per user

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ 
- PostgreSQL 15+ with TimescaleDB extension
- Redis 7+
- Vercel account (for deployment)

### Installation

1. **Clone and Setup**
   ```bash
   git clone <your-repo-url>
   cd louis-senegal-aviation
   chmod +x scripts/setup.sh
   ./scripts/setup.sh
   ```

2. **Configure Environment**
   ```bash
   cp .env.example .env.local
   # Edit .env.local with your actual values
   ```

3. **Database Setup**
   ```bash
   # Run migrations
   npm run db:migrate
   
   # Seed sample data
   npm run db:seed
   ```

4. **Start Development**
   ```bash
   npm run dev
   ```

5. **Deploy to Vercel**
   ```bash
   vercel --prod
   ```

## 🏗️ System Architecture

```
┌─────────────────────────────────────────┐
│             Frontend (Next.js)          │
│  Dashboard | Heat Map | Analytics       │
└─────────────────────────────────────────┘
                     ↓ ↑
┌─────────────────────────────────────────┐
│              API Layer                  │
│  Authentication | REST | WebSocket     │
└─────────────────────────────────────────┘
                     ↓ ↑
┌─────────────────────────────────────────┐
│           Business Logic                │
│  Flight Tracking | Pricing | Analytics │
└─────────────────────────────────────────┘
                     ↓ ↑
┌─────────────────────────────────────────┐
│              Data Layer                 │
│  PostgreSQL | TimescaleDB | Redis      │
└─────────────────────────────────────────┘
                     ↓ ↑
┌─────────────────────────────────────────┐
│           External APIs                 │
│  FlightAware | ADS-B | Notifications   │
└─────────────────────────────────────────┘
```

## 📊 Database Schema

### Core Tables
- **Users**: Authentication and user management
- **Airports**: Airport information and configuration
- **Flight Movements**: Real-time flight data (TimescaleDB)
- **Traffic Metrics**: Aggregated traffic analytics (TimescaleDB)
- **Services**: Available aviation services
- **Pricing Rules**: Dynamic pricing configuration
- **Pricing History**: Historical pricing data (TimescaleDB)

### Key Features
- **TimescaleDB Integration**: Optimized time-series data storage
- **Continuous Aggregates**: Real-time metrics calculation
- **Data Retention Policies**: Automatic data lifecycle management

## 🔧 Configuration

### Environment Variables

```bash
# Database
DATABASE_URL="postgresql://user:pass@host:5432/db"
REDIS_URL="redis://user:pass@host:6379"

# Authentication
JWT_SECRET="your-super-secure-jwt-secret"
JWT_REFRESH_SECRET="your-refresh-secret"

# External APIs
FLIGHTAWARE_API_KEY="your-flightaware-api-key"
ADSB_EXCHANGE_API_KEY="your-adsb-api-key"

# Notifications
SENDGRID_API_KEY="your-sendgrid-key"
TWILIO_ACCOUNT_SID="your-twilio-sid"
TWILIO_AUTH_TOKEN="your-twilio-token"

# Application
NEXT_PUBLIC_APP_URL="https://your-app.vercel.app"
CRON_SECRET="your-cron-secret"
```

### Services Configuration

The system supports multiple aviation services:

- **Aircraft Handling**: Ground handling for different aircraft categories
- **Fuel Services**: Jet A-1 fuel and mobile fuel truck services  
- **Ground Support**: GPU, air conditioning, baggage handling
- **Catering**: VIP and standard meal services
- **Hangar Services**: Overnight storage and parking

## 🎯 Usage

### Default User Accounts

```
Admin:     admin@louissenegalaviation.com / admin123
Operator:  operator@louissenegalaviation.com / admin123  
Viewer:    viewer@example.com / admin123
```

### Main Workflows

1. **Traffic Monitoring**
   - View live flight movements
   - Monitor heat scores and demand patterns
   - Analyze historical traffic data

2. **Pricing Management**
   - Set up dynamic pricing rules
   - Monitor current service rates
   - Review pricing history and trends

3. **Analytics & Reporting**
   - Generate revenue reports
   - Analyze traffic patterns
   - Export data for external analysis

## 🔄 Background Jobs

### Scheduled Tasks (Vercel Cron)
- **Flight Sync**: Every 2 minutes - Fetch latest flight data
- **Metrics Aggregation**: Every 5 minutes - Update pricing based on traffic
- **Hourly Metrics**: Every hour - Aggregate traffic statistics
- **Daily Metrics**: Daily - Generate daily summaries

### Queue Processing
- Real-time pricing calculations
- Notification delivery
- Data aggregation and cleanup

## 🔐 Security

### Authentication & Authorization
- JWT-based authentication with refresh tokens
- Role-based access control (Admin, Operator, Viewer)
- API rate limiting and request validation

### Data Security
- Password hashing with bcrypt (12 rounds)
- HTTPS/TLS encryption for all communications
- Input validation and sanitization
- SQL injection prevention

## 📱 API Documentation

### Core Endpoints

```
# Authentication
POST   /api/auth/login
GET    /api/auth/me

# Flight Data
GET    /api/flights/live?airport_id=xxx
GET    /api/flights/history?airport_id=xxx&from=xxx&to=xxx

# Traffic Analytics
GET    /api/traffic/current?airport_id=xxx
GET    /api/traffic/heatmap?airport_id=xxx&year=2024&month=1

# Pricing
GET    /api/pricing/current?airport_id=xxx
GET    /api/pricing/rules
POST   /api/pricing/rules
```

### WebSocket Events

```javascript
// Real-time events
{
  "event": "flight_movement",
  "data": { /* flight data */ }
}

{
  "event": "rate_change", 
  "data": { /* pricing update */ }
}
```

## 🚀 Deployment

### Vercel Deployment

1. **Initial Setup**
   ```bash
   vercel login
   vercel link
   ```

2. **Environment Configuration**
   ```bash
   # Set environment variables in Vercel dashboard
   # or use Vercel CLI
   vercel env add DATABASE_URL
   vercel env add REDIS_URL
   # ... add all required variables
   ```

3. **Deploy**
   ```bash
   # Preview deployment
   vercel
   
   # Production deployment  
   vercel --prod
   ```

### Database Setup

#### Option 1: Neon (Recommended)
```bash
# 1. Create account at https://neon.tech
# 2. Create database with TimescaleDB extension
# 3. Copy connection string to DATABASE_URL
```

#### Option 2: Railway
```bash
# 1. Create account at https://railway.app  
# 2. Deploy PostgreSQL service
# 3. Enable TimescaleDB extension
```

### Redis Setup

#### Upstash (Recommended)
```bash
# 1. Create account at https://upstash.com
# 2. Create Redis database
# 3. Copy connection string to REDIS_URL
```

## 🧪 Testing

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Run in watch mode
npm run test:watch

# Type checking
npm run type-check

# Linting
npm run lint
```

## 📈 Performance Optimization

### Caching Strategy
- **Level 1**: Current prices (1-minute TTL)
- **Level 2**: Live flights (30-second TTL)  
- **Level 3**: Heat map data (24-hour TTL)
- **Level 4**: Analytics (1-hour TTL)

### Database Optimization
- TimescaleDB continuous aggregates
- Proper indexing for time-series queries
- Data retention policies
- Connection pooling

## 🔧 Troubleshooting

### Common Issues

1. **Database Connection Failed**
   ```bash
   # Check DATABASE_URL format
   # Verify TimescaleDB extension is enabled
   # Test connection manually
   ```

2. **Flight Data Not Updating**
   ```bash
   # Check FlightAware API key
   # Verify cron jobs are running
   # Check API rate limits
   ```

3. **Redis Connection Issues**
   ```bash
   # Verify REDIS_URL format
   # Check Redis service status
   # Test connection manually
   ```

### Debugging

```bash
# Check application logs
vercel logs

# Monitor real-time logs  
vercel logs --follow

# Check function logs
vercel logs --since=1h
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Submit a pull request

## 📄 License

This project is proprietary software owned by Louis Senegal Aviation. All rights reserved.

## 📞 Support

For technical support or questions:
- Email: support@louissenegalaviation.com
- Documentation: [Link to detailed docs]
- Issues: [GitHub Issues Link]

---

**Louis Senegal Aviation** - Optimizing aviation services through intelligent dynamic pricing.

Made with ❤️ in Senegal 🇸🇳
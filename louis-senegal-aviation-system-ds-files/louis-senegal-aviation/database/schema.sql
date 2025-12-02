-- Louis Senegal Aviation - Database Schema
-- PostgreSQL + TimescaleDB

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS timescaledb;

-- Users & Authentication
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    role VARCHAR(50) NOT NULL DEFAULT 'viewer', -- admin, operator, viewer
    company_name VARCHAR(255),
    phone VARCHAR(20),
    is_active BOOLEAN DEFAULT true,
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Airports being monitored
CREATE TABLE airports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    icao_code VARCHAR(4) UNIQUE NOT NULL,
    iata_code VARCHAR(3),
    name VARCHAR(255) NOT NULL,
    city VARCHAR(100),
    state VARCHAR(50),
    country VARCHAR(50) DEFAULT 'Senegal',
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    timezone VARCHAR(50) DEFAULT 'Africa/Dakar',
    elevation_ft INTEGER,
    runway_count INTEGER DEFAULT 1,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Flight movements (TimescaleDB hypertable)
CREATE TABLE flight_movements (
    id UUID DEFAULT gen_random_uuid(),
    airport_id UUID REFERENCES airports(id),
    timestamp TIMESTAMP NOT NULL,
    flight_number VARCHAR(20),
    tail_number VARCHAR(20),
    aircraft_type VARCHAR(50),
    aircraft_category VARCHAR(20), -- light_jet, mid_jet, heavy_jet, turboprop
    movement_type VARCHAR(10) NOT NULL, -- arrival, departure
    origin_airport VARCHAR(4),
    destination_airport VARCHAR(4),
    operator VARCHAR(255),
    flight_category VARCHAR(50) DEFAULT 'private', -- private, charter, cargo, commercial
    passengers INTEGER,
    crew INTEGER,
    fuel_required DECIMAL(10, 2), -- in gallons
    parking_duration INTEGER, -- expected hours
    services_requested TEXT[], -- array of service IDs
    created_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (id, timestamp)
);

-- Convert to hypertable for time-series optimization
SELECT create_hypertable('flight_movements', 'timestamp', if_not_exists => TRUE);

-- Traffic metrics (aggregated data)
CREATE TABLE traffic_metrics (
    id UUID DEFAULT gen_random_uuid(),
    airport_id UUID REFERENCES airports(id),
    timestamp TIMESTAMP NOT NULL,
    period_type VARCHAR(10) NOT NULL, -- hourly, daily
    movement_count INTEGER DEFAULT 0,
    arrival_count INTEGER DEFAULT 0,
    departure_count INTEGER DEFAULT 0,
    heat_score DECIMAL(5, 2) DEFAULT 0, -- 0-100 scale
    avg_aircraft_size DECIMAL(3, 1), -- 1-5 scale (light to heavy)
    peak_hour INTEGER, -- hour with most traffic (0-23)
    created_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (id, timestamp)
);

SELECT create_hypertable('traffic_metrics', 'timestamp', if_not_exists => TRUE);

-- Services and base pricing
CREATE TABLE services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(100) NOT NULL, -- handling, fuel, catering, ground_support, hangar
    base_price DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'XOF', -- West African CFA franc
    unit VARCHAR(50) NOT NULL, -- per_flight, per_hour, per_day, per_gallon
    minimum_charge DECIMAL(10, 2),
    is_active BOOLEAN DEFAULT true,
    requires_advance_booking BOOLEAN DEFAULT false,
    booking_lead_time_hours INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Dynamic pricing rules
CREATE TABLE pricing_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id UUID REFERENCES services(id),
    airport_id UUID REFERENCES airports(id),
    rule_name VARCHAR(255) NOT NULL,
    heat_score_min DECIMAL(5, 2) DEFAULT 0, -- 0-100
    heat_score_max DECIMAL(5, 2) DEFAULT 100, -- 0-100
    time_of_day_start INTEGER, -- 0-23 (null = all day)
    time_of_day_end INTEGER, -- 0-23
    day_of_week INTEGER[], -- 0-6 (Sunday=0, null = all days)
    seasonal_months INTEGER[], -- 1-12 (null = all year)
    multiplier DECIMAL(5, 2) NOT NULL DEFAULT 1.0, -- 1.0 = base, 1.5 = 50% increase
    is_active BOOLEAN DEFAULT true,
    priority INTEGER DEFAULT 0, -- higher number = higher priority
    description TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Applied pricing history
CREATE TABLE pricing_history (
    id UUID DEFAULT gen_random_uuid(),
    timestamp TIMESTAMP NOT NULL,
    airport_id UUID REFERENCES airports(id),
    service_id UUID REFERENCES services(id),
    heat_score DECIMAL(5, 2),
    base_price DECIMAL(10, 2),
    applied_multiplier DECIMAL(5, 2) DEFAULT 1.0,
    final_price DECIMAL(10, 2),
    rule_id UUID REFERENCES pricing_rules(id),
    trigger_reason VARCHAR(100), -- heat_change, time_trigger, manual_override
    created_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (id, timestamp)
);

SELECT create_hypertable('pricing_history', 'timestamp', if_not_exists => TRUE);

-- Service bookings/requests
CREATE TABLE service_bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    flight_movement_id UUID,
    service_id UUID REFERENCES services(id),
    airport_id UUID REFERENCES airports(id),
    customer_name VARCHAR(255),
    customer_email VARCHAR(255),
    customer_phone VARCHAR(20),
    aircraft_registration VARCHAR(20),
    requested_datetime TIMESTAMP,
    quantity DECIMAL(10, 2) DEFAULT 1,
    unit_price DECIMAL(10, 2),
    total_price DECIMAL(10, 2),
    status VARCHAR(20) DEFAULT 'pending', -- pending, confirmed, completed, cancelled
    special_requests TEXT,
    booking_reference VARCHAR(50) UNIQUE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Client notifications
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    notification_type VARCHAR(50) NOT NULL, -- rate_change, high_traffic, alert, booking
    title VARCHAR(255) NOT NULL,
    message TEXT,
    data JSONB, -- additional structured data
    is_read BOOLEAN DEFAULT false,
    sent_via VARCHAR(20), -- email, sms, push, in_app
    sent_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Notification preferences
CREATE TABLE notification_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    channel VARCHAR(50) NOT NULL, -- email, sms, push, in_app
    event_type VARCHAR(50) NOT NULL, -- rate_change, traffic_alert, booking_status
    is_enabled BOOLEAN DEFAULT true,
    threshold_settings JSONB, -- custom thresholds
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, channel, event_type)
);

-- System configuration
CREATE TABLE system_config (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key VARCHAR(255) UNIQUE NOT NULL,
    value JSONB NOT NULL,
    description TEXT,
    category VARCHAR(100),
    is_editable BOOLEAN DEFAULT true,
    updated_by UUID REFERENCES users(id),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- API keys and external integrations
CREATE TABLE api_integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_name VARCHAR(100) NOT NULL,
    api_key_encrypted TEXT,
    endpoint_url VARCHAR(500),
    is_active BOOLEAN DEFAULT true,
    rate_limit_per_minute INTEGER,
    last_sync TIMESTAMP,
    sync_status VARCHAR(20) DEFAULT 'pending',
    error_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Audit log for sensitive operations
CREATE TABLE audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(50),
    resource_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    timestamp TIMESTAMP DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_flight_movements_airport_time ON flight_movements(airport_id, timestamp DESC);
CREATE INDEX idx_flight_movements_tail ON flight_movements(tail_number);
CREATE INDEX idx_flight_movements_type ON flight_movements(movement_type);
CREATE INDEX idx_flight_movements_category ON flight_movements(flight_category);

CREATE INDEX idx_traffic_metrics_airport_time ON traffic_metrics(airport_id, timestamp DESC);
CREATE INDEX idx_traffic_metrics_heat ON traffic_metrics(heat_score DESC);
CREATE INDEX idx_traffic_metrics_period ON traffic_metrics(period_type, timestamp DESC);

CREATE INDEX idx_pricing_history_airport_time ON pricing_history(airport_id, timestamp DESC);
CREATE INDEX idx_pricing_history_service ON pricing_history(service_id, timestamp DESC);

CREATE INDEX idx_notifications_user_time ON notifications(user_id, created_at DESC);
CREATE INDEX idx_notifications_unread ON notifications(user_id, is_read) WHERE is_read = false;
CREATE INDEX idx_notifications_type ON notifications(notification_type, created_at DESC);

CREATE INDEX idx_service_bookings_status ON service_bookings(status, created_at DESC);
CREATE INDEX idx_service_bookings_airport ON service_bookings(airport_id, requested_datetime);
CREATE INDEX idx_service_bookings_reference ON service_bookings(booking_reference);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_airports_icao ON airports(icao_code);
CREATE INDEX idx_airports_active ON airports(is_active);

-- Create continuous aggregates for performance
CREATE MATERIALIZED VIEW traffic_hourly_aggregate
WITH (timescaledb.continuous) AS
SELECT
    time_bucket('1 hour', timestamp) AS hour,
    airport_id,
    COUNT(*) as movement_count,
    COUNT(*) FILTER (WHERE movement_type = 'arrival') as arrival_count,
    COUNT(*) FILTER (WHERE movement_type = 'departure') as departure_count,
    AVG(CASE 
        WHEN aircraft_category = 'light_jet' THEN 1
        WHEN aircraft_category = 'mid_jet' THEN 2
        WHEN aircraft_category = 'heavy_jet' THEN 3
        WHEN aircraft_category = 'turboprop' THEN 1.5
        ELSE 2
    END) as avg_aircraft_size
FROM flight_movements
GROUP BY hour, airport_id;

-- Refresh policy for continuous aggregates
SELECT add_continuous_aggregate_policy('traffic_hourly_aggregate',
    start_offset => INTERVAL '3 hours',
    end_offset => INTERVAL '1 hour',
    schedule_interval => INTERVAL '1 hour');

-- Data retention policies
SELECT add_retention_policy('flight_movements', INTERVAL '2 years');
SELECT add_retention_policy('traffic_metrics', INTERVAL '5 years');
SELECT add_retention_policy('pricing_history', INTERVAL '7 years');
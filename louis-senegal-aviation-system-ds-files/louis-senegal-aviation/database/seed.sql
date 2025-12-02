-- Louis Senegal Aviation - Sample Data

-- Insert default system configuration
INSERT INTO system_config (key, value, description, category) VALUES
('heat_score_calculation', '{"base_multiplier": 10, "peak_hours": [6, 7, 8, 17, 18, 19], "weekend_factor": 0.8}', 'Configuration for heat score calculation algorithm', 'traffic'),
('pricing_update_interval', '300', 'Seconds between automatic pricing updates', 'pricing'),
('notification_batch_size', '50', 'Number of notifications to process in each batch', 'notifications'),
('max_heat_score', '100', 'Maximum possible heat score value', 'traffic'),
('default_currency', '"XOF"', 'Default currency for pricing (West African CFA franc)', 'pricing'),
('business_hours_start', '6', 'Airport business hours start (24h format)', 'operations'),
('business_hours_end', '22', 'Airport business hours end (24h format)', 'operations');

-- Insert sample airports (Senegal and West Africa focus)
INSERT INTO airports (icao_code, iata_code, name, city, country, latitude, longitude, timezone, elevation_ft, runway_count) VALUES
('GOOY', 'DKR', 'Blaise Diagne International Airport', 'Dakar', 'Senegal', 14.6700, -17.0732, 'Africa/Dakar', 85, 1),
('GOSS', 'CSK', 'Cap Skirring Airport', 'Cap Skirring', 'Senegal', 12.3731, -16.7481, 'Africa/Dakar', 52, 1),
('GOTK', 'TKD', 'Kédougou Airport', 'Kédougou', 'Senegal', 12.5722, -12.2203, 'Africa/Dakar', 584, 1),
('GOTT', 'TUD', 'Tambacounda Airport', 'Tambacounda', 'Senegal', 13.7531, -13.6531, 'Africa/Dakar', 164, 1),
('DIAP', 'ABJ', 'Félix-Houphouët-Boigny International Airport', 'Abidjan', 'Côte d''Ivoire', 5.2614, -3.9263, 'Africa/Abidjan', 21, 1);

-- Insert aviation services with West African pricing
INSERT INTO services (name, description, category, base_price, unit, minimum_charge, requires_advance_booking, booking_lead_time_hours) VALUES
-- Aircraft Handling Services
('Private Jet Handling', 'Complete ground handling service for private jets', 'handling', 85000, 'per_flight', 85000, false, 0),
('Turboprop Handling', 'Ground handling service for turboprop aircraft', 'handling', 65000, 'per_flight', 65000, false, 0),
('Heavy Jet Handling', 'Specialized handling for heavy jets and large aircraft', 'handling', 125000, 'per_flight', 125000, true, 2),

-- Fuel Services (Jet A-1 fuel)
('Jet A-1 Fuel', 'Premium aviation fuel with quality guarantee', 'fuel', 850, 'per_gallon', 42500, false, 0),
('Fuel Truck Service', 'Mobile fuel truck service to aircraft', 'fuel', 25000, 'per_service', 25000, false, 0),

-- Ground Support
('Ground Power Unit (GPU)', 'External electrical power for aircraft', 'ground_support', 15000, 'per_hour', 15000, false, 0),
('Air Conditioning Unit', 'Ground-based air conditioning service', 'ground_support', 12000, 'per_hour', 12000, false, 0),
('Baggage Handling', 'Professional baggage loading/unloading service', 'ground_support', 8000, 'per_service', 8000, false, 0),

-- Catering Services
('VIP Catering Package', 'Premium in-flight catering service', 'catering', 35000, 'per_person', 70000, true, 4),
('Standard Catering', 'Basic meal service for passengers', 'catering', 18000, 'per_person', 36000, true, 2),
('Beverage Service', 'Premium beverage selection', 'catering', 8500, 'per_person', 17000, false, 1),

-- Hangar Services
('Overnight Hangar Storage', 'Secure hangar storage for aircraft', 'hangar', 75000, 'per_night', 75000, true, 8),
('Short-term Parking', 'Secure apron parking (up to 4 hours)', 'hangar', 25000, 'per_day', 25000, false, 0),
('Extended Parking', 'Long-term secure parking (1-30 days)', 'hangar', 45000, 'per_day', 45000, false, 0),

-- Specialized Services
('Customs Clearance', 'Expedited customs processing service', 'handling', 55000, 'per_service', 55000, false, 0),
('Immigration Assistance', 'VIP immigration processing', 'handling', 35000, 'per_person', 70000, false, 0),
('Aircraft Cleaning', 'Interior and exterior aircraft cleaning', 'ground_support', 45000, 'per_service', 45000, true, 1);

-- Insert dynamic pricing rules
INSERT INTO pricing_rules (service_id, airport_id, rule_name, heat_score_min, heat_score_max, multiplier, priority, description) VALUES
-- Peak traffic pricing (applies to all services at main airport)
((SELECT id FROM services WHERE name = 'Private Jet Handling'), (SELECT id FROM airports WHERE icao_code = 'GOOY'), 'Peak Traffic Premium', 70, 100, 1.5, 10, 'High demand pricing during peak traffic periods'),
((SELECT id FROM services WHERE name = 'Jet A-1 Fuel'), (SELECT id FROM airports WHERE icao_code = 'GOOY'), 'High Demand Fuel', 60, 100, 1.3, 8, 'Fuel premium during high traffic periods'),

-- Time-based pricing (business hours)
((SELECT id FROM services WHERE name = 'VIP Catering Package'), (SELECT id FROM airports WHERE icao_code = 'GOOY'), 'Business Hours Premium', 0, 100, 1.2, 5, 'Premium pricing during business hours'),

-- Weekend pricing adjustments
((SELECT id FROM services WHERE name = 'Overnight Hangar Storage'), (SELECT id FROM airports WHERE icao_code = 'GOOY'), 'Weekend Discount', 0, 50, 0.85, 3, 'Weekend discount for hangar services'),

-- Seasonal adjustments (high season months: Nov-Mar for West Africa tourism)
((SELECT id FROM services WHERE name = 'Private Jet Handling'), (SELECT id FROM airports WHERE icao_code = 'GOSS'), 'Tourism Season Premium', 40, 100, 1.4, 7, 'Premium pricing during tourism peak season'),

-- Low traffic incentives
((SELECT id FROM services WHERE name = 'Heavy Jet Handling'), (SELECT id FROM airports WHERE icao_code = 'GOOY'), 'Off-Peak Discount', 0, 30, 0.9, 2, 'Discount during low traffic periods');

-- Insert sample users
INSERT INTO users (email, password_hash, first_name, last_name, role, company_name, phone) VALUES
('admin@louissenegalaviation.com', '$2a$12$LQv3c1yqBw5jhbwJZAXyO.7LShF/8yI8f5YLQB8/j1OmjGj3zfQrq', 'Amadou', 'Diop', 'admin', 'Louis Senegal Aviation', '+221771234567'),
('operator@louissenegalaviation.com', '$2a$12$LQv3c1yqBw5jhbwJZAXyO.7LShF/8yI8f5YLQB8/j1OmjGj3zfQrq', 'Fatou', 'Ndiaye', 'operator', 'Louis Senegal Aviation', '+221776543210'),
('viewer@example.com', '$2a$12$LQv3c1yqBw5jhbwJZAXyO.7LShF/8yI8f5YLQB8/j1OmjGj3zfQrq', 'Mamadou', 'Ba', 'viewer', 'Air Senegal Services', '+221779876543');

-- Insert sample flight movements (last 7 days)
INSERT INTO flight_movements (airport_id, timestamp, flight_number, tail_number, aircraft_type, aircraft_category, movement_type, origin_airport, destination_airport, operator, flight_category, passengers, crew, fuel_required, parking_duration) VALUES
-- Dakar Blaise Diagne International (GOOY) - Main hub
((SELECT id FROM airports WHERE icao_code = 'GOOY'), NOW() - INTERVAL '6 hours', 'LSA001', '6V-SEN', 'Falcon 7X', 'heavy_jet', 'arrival', 'LFPB', 'GOOY', 'Louis Senegal Aviation', 'private', 8, 3, 1200, 12),
((SELECT id FROM airports WHERE icao_code = 'GOOY'), NOW() - INTERVAL '5 hours', NULL, '9H-VIP', 'Citation CJ3', 'light_jet', 'arrival', 'LSGG', 'GOOY', 'Executive Jets Malta', 'charter', 4, 2, 450, 24),
((SELECT id FROM airports WHERE icao_code = 'GOOY'), NOW() - INTERVAL '4 hours', 'AFR717', 'F-GKXS', 'A330-200', 'heavy_jet', 'departure', 'GOOY', 'LFPG', 'Air France', 'commercial', 250, 12, 8500, 2),
((SELECT id FROM airports WHERE icao_code = 'GOOY'), NOW() - INTERVAL '3 hours', NULL, 'N123AB', 'King Air 350', 'turboprop', 'arrival', 'DIAP', 'GOOY', 'Private Owner', 'private', 6, 2, 180, 8),
((SELECT id FROM airports WHERE icao_code = 'GOOY'), NOW() - INTERVAL '2 hours', 'LSA002', '6V-AML', 'Global 6000', 'heavy_jet', 'departure', 'GOOY', 'EGLL', 'Louis Senegal Aviation', 'private', 12, 4, 2200, 1),
((SELECT id FROM airports WHERE icao_code = 'GOOY'), NOW() - INTERVAL '1 hour', NULL, 'HB-JET', 'Phenom 300', 'light_jet', 'departure', 'GOOY', 'LFMN', 'Swiss Private Jets', 'charter', 5, 2, 380, 1),

-- Cap Skirring (GOSS) - Tourism destination
((SELECT id FROM airports WHERE icao_code = 'GOSS'), NOW() - INTERVAL '8 hours', NULL, 'F-HTOU', 'TBM 930', 'turboprop', 'arrival', 'GOOY', 'GOSS', 'Casamance Air Services', 'charter', 3, 1, 85, 48),
((SELECT id FROM airports WHERE icao_code = 'GOSS'), NOW() - INTERVAL '12 hours', NULL, '9H-VJT', 'Citation Mustang', 'light_jet', 'arrival', 'DIAP', 'GOSS', 'VistaJet', 'private', 4, 2, 220, 72),

-- Yesterday's traffic
((SELECT id FROM airports WHERE icao_code = 'GOOY'), NOW() - INTERVAL '1 day 2 hours', 'TAP1491', 'CS-TOY', 'A330-200', 'heavy_jet', 'arrival', 'LPPT', 'GOOY', 'TAP Air Portugal', 'commercial', 280, 14, 9200, 3),
((SELECT id FROM airports WHERE icao_code = 'GOOY'), NOW() - INTERVAL '1 day 4 hours', NULL, 'N789XY', 'Challenger 350', 'mid_jet', 'departure', 'GOOY', 'KIAD', 'NetJets', 'private', 8, 3, 1100, 2),
((SELECT id FROM airports WHERE icao_code = 'GOOY'), NOW() - INTERVAL '1 day 6 hours', 'LSA003', '6V-LSA', 'Falcon 2000', 'heavy_jet', 'arrival', 'LFBO', 'GOOY', 'Louis Senegal Aviation', 'private', 10, 3, 980, 16),

-- Sample traffic for heat map generation (past week)
((SELECT id FROM airports WHERE icao_code = 'GOOY'), NOW() - INTERVAL '2 days', NULL, 'D-CJET', 'Citation CJ4', 'light_jet', 'arrival', 'EDDF', 'GOOY', 'German Private Aviation', 'private', 6, 2, 520, 24),
((SELECT id FROM airports WHERE icao_code = 'GOOY'), NOW() - INTERVAL '3 days', 'RAM541', 'CN-ROT', 'B737-800', 'heavy_jet', 'departure', 'GOOY', 'GMMN', 'Royal Air Maroc', 'commercial', 189, 8, 4200, 2),
((SELECT id FROM airports WHERE icao_code = 'GOOY'), NOW() - INTERVAL '4 days', NULL, 'OE-LSA', 'PC-12 NG', 'turboprop', 'arrival', 'LKPR', 'GOOY', 'European Charter Services', 'charter', 4, 1, 95, 12),
((SELECT id FROM airports WHERE icao_code = 'GOOY'), NOW() - INTERVAL '5 days', 'LSA004', '6V-AMB', 'Gulfstream G650', 'heavy_jet', 'departure', 'GOOY', 'KJFK', 'Louis Senegal Aviation', 'private', 14, 4, 3200, 1);

-- Insert sample service bookings
INSERT INTO service_bookings (service_id, airport_id, customer_name, customer_email, customer_phone, aircraft_registration, requested_datetime, quantity, unit_price, total_price, status, booking_reference) VALUES
((SELECT id FROM services WHERE name = 'Private Jet Handling'), (SELECT id FROM airports WHERE icao_code = 'GOOY'), 'Alpha Aviation Services', 'ops@alphaaviation.sn', '+221771111111', '6V-SEN', NOW() + INTERVAL '2 hours', 1, 127500, 127500, 'confirmed', 'LSA-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-001'),
((SELECT id FROM services WHERE name = 'Jet A-1 Fuel'), (SELECT id FROM airports WHERE icao_code = 'GOOY'), 'Executive Flight Solutions', 'fuel@execflight.com', '+221772222222', 'N123AB', NOW() + INTERVAL '4 hours', 450, 1105, 497250, 'pending', 'LSA-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-002'),
((SELECT id FROM services WHERE name = 'VIP Catering Package'), (SELECT id FROM airports WHERE icao_code = 'GOOY'), 'Luxury Air Charter', 'catering@luxuryair.net', '+221773333333', 'HB-JET', NOW() + INTERVAL '6 hours', 8, 42000, 336000, 'confirmed', 'LSA-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-003');

-- Insert sample notifications
INSERT INTO notifications (user_id, notification_type, title, message, data, sent_via) VALUES
((SELECT id FROM users WHERE email = 'admin@louissenegalaviation.com'), 'high_traffic', 'High Traffic Alert - GOOY', 'Traffic at Dakar Blaise Diagne has reached 85% capacity. Consider activating premium pricing.', '{"airport": "GOOY", "heat_score": 85, "current_movements": 12}', 'in_app'),
((SELECT id FROM users WHERE email = 'operator@louissenegalaviation.com'), 'rate_change', 'Price Update Applied', 'Private Jet Handling rates increased by 50% due to high demand at GOOY.', '{"service": "Private Jet Handling", "old_price": 85000, "new_price": 127500, "multiplier": 1.5}', 'email'),
((SELECT id FROM users WHERE email = 'admin@louissenegalaviation.com'), 'booking', 'New Service Booking', 'New VIP Catering booking received for 8 passengers.', '{"booking_ref": "LSA-20241202-003", "service": "VIP Catering Package", "amount": 336000}', 'in_app');

-- Insert notification preferences
INSERT INTO notification_preferences (user_id, channel, event_type, is_enabled, threshold_settings) VALUES
((SELECT id FROM users WHERE email = 'admin@louissenegalaviation.com'), 'email', 'rate_change', true, '{"min_change_percent": 20}'),
((SELECT id FROM users WHERE email = 'admin@louissenegalaviation.com'), 'in_app', 'high_traffic', true, '{"heat_score_threshold": 70}'),
((SELECT id FROM users WHERE email = 'operator@louissenegalaviation.com'), 'email', 'booking', true, '{"min_amount": 100000}'),
((SELECT id FROM users WHERE email = 'operator@louissenegalaviation.com'), 'sms', 'high_traffic', true, '{"heat_score_threshold": 80}');

-- Insert API integration configuration
INSERT INTO api_integrations (service_name, endpoint_url, is_active, rate_limit_per_minute, sync_status) VALUES
('FlightAware AeroAPI', 'https://aeroapi.flightaware.com/aeroapi', true, 100, 'active'),
('ADS-B Exchange', 'https://adsbexchange.com/api', true, 60, 'active'),
('OpenWeather API', 'https://api.openweathermap.org/data/2.5', true, 1000, 'active');

-- Generate some traffic metrics for heat map
INSERT INTO traffic_metrics (airport_id, timestamp, period_type, movement_count, arrival_count, departure_count, heat_score, avg_aircraft_size)
SELECT 
    (SELECT id FROM airports WHERE icao_code = 'GOOY'),
    generate_series(
        NOW() - INTERVAL '30 days',
        NOW(),
        INTERVAL '1 day'
    ) AS timestamp,
    'daily',
    FLOOR(RANDOM() * 20) + 5, -- 5-24 movements per day
    FLOOR(RANDOM() * 10) + 3, -- 3-12 arrivals
    FLOOR(RANDOM() * 10) + 2, -- 2-11 departures
    FLOOR(RANDOM() * 80) + 20, -- Heat score 20-99
    ROUND((RANDOM() * 2 + 1.5)::numeric, 1); -- Aircraft size 1.5-3.5

-- Generate hourly metrics for today
INSERT INTO traffic_metrics (airport_id, timestamp, period_type, movement_count, arrival_count, departure_count, heat_score, avg_aircraft_size)
SELECT 
    (SELECT id FROM airports WHERE icao_code = 'GOOY'),
    generate_series(
        DATE_TRUNC('day', NOW()),
        NOW(),
        INTERVAL '1 hour'
    ) AS timestamp,
    'hourly',
    FLOOR(RANDOM() * 4) + 0, -- 0-3 movements per hour
    FLOOR(RANDOM() * 2) + 0, -- 0-1 arrivals
    FLOOR(RANDOM() * 2) + 0, -- 0-1 departures
    CASE 
        WHEN EXTRACT(HOUR FROM generate_series) BETWEEN 6 AND 10 THEN FLOOR(RANDOM() * 40) + 60  -- Morning peak
        WHEN EXTRACT(HOUR FROM generate_series) BETWEEN 16 AND 20 THEN FLOOR(RANDOM() * 40) + 50 -- Evening peak
        ELSE FLOOR(RANDOM() * 30) + 10 -- Off-peak
    END,
    ROUND((RANDOM() * 2 + 1.5)::numeric, 1);

-- Generate pricing history
INSERT INTO pricing_history (airport_id, service_id, timestamp, heat_score, base_price, applied_multiplier, final_price, trigger_reason)
SELECT 
    (SELECT id FROM airports WHERE icao_code = 'GOOY'),
    s.id,
    generate_series(
        NOW() - INTERVAL '7 days',
        NOW(),
        INTERVAL '2 hours'
    ) AS timestamp,
    FLOOR(RANDOM() * 80) + 20, -- Heat score 20-99
    s.base_price,
    CASE 
        WHEN RANDOM() > 0.7 THEN 1.5  -- 30% chance of premium
        WHEN RANDOM() < 0.2 THEN 0.9  -- 20% chance of discount
        ELSE 1.0  -- 50% base price
    END,
    s.base_price * CASE 
        WHEN RANDOM() > 0.7 THEN 1.5
        WHEN RANDOM() < 0.2 THEN 0.9
        ELSE 1.0
    END,
    CASE 
        WHEN RANDOM() > 0.7 THEN 'heat_change'
        WHEN RANDOM() < 0.2 THEN 'time_trigger'
        ELSE 'base_rate'
    END
FROM services s
WHERE s.category IN ('handling', 'fuel')
LIMIT 200;
// Core domain types for Louis Senegal Aviation system

export interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: 'admin' | 'operator' | 'viewer';
  companyName?: string;
  phone?: string;
  isActive: boolean;
  lastLogin?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface Airport {
  id: string;
  icaoCode: string;
  iataCode?: string;
  name: string;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
  elevationFt?: number;
  runwayCount: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface FlightMovement {
  id: string;
  airportId: string;
  timestamp: Date;
  flightNumber?: string;
  tailNumber?: string;
  aircraftType?: string;
  aircraftCategory: 'light_jet' | 'mid_jet' | 'heavy_jet' | 'turboprop';
  movementType: 'arrival' | 'departure';
  originAirport?: string;
  destinationAirport?: string;
  operator?: string;
  flightCategory: 'private' | 'charter' | 'cargo' | 'commercial';
  passengers?: number;
  crew?: number;
  fuelRequired?: number;
  parkingDuration?: number;
  servicesRequested?: string[];
  createdAt: Date;
}

export interface TrafficMetrics {
  id: string;
  airportId: string;
  timestamp: Date;
  periodType: 'hourly' | 'daily';
  movementCount: number;
  arrivalCount: number;
  departureCount: number;
  heatScore: number; // 0-100
  avgAircraftSize?: number;
  peakHour?: number;
  createdAt: Date;
}

export interface Service {
  id: string;
  name: string;
  description?: string;
  category: 'handling' | 'fuel' | 'catering' | 'ground_support' | 'hangar';
  basePrice: number;
  currency: string;
  unit: 'per_flight' | 'per_hour' | 'per_day' | 'per_gallon' | 'per_person' | 'per_service' | 'per_night';
  minimumCharge?: number;
  isActive: boolean;
  requiresAdvanceBooking: boolean;
  bookingLeadTimeHours: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PricingRule {
  id: string;
  serviceId: string;
  airportId: string;
  ruleName: string;
  heatScoreMin: number;
  heatScoreMax: number;
  timeOfDayStart?: number;
  timeOfDayEnd?: number;
  dayOfWeek?: number[];
  seasonalMonths?: number[];
  multiplier: number;
  isActive: boolean;
  priority: number;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PricingHistory {
  id: string;
  timestamp: Date;
  airportId: string;
  serviceId: string;
  heatScore: number;
  basePrice: number;
  appliedMultiplier: number;
  finalPrice: number;
  ruleId?: string;
  triggerReason: string;
  createdAt: Date;
}

export interface ServiceBooking {
  id: string;
  flightMovementId?: string;
  serviceId: string;
  airportId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  aircraftRegistration?: string;
  requestedDatetime: Date;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  specialRequests?: string;
  bookingReference: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Notification {
  id: string;
  userId: string;
  notificationType: 'rate_change' | 'high_traffic' | 'alert' | 'booking';
  title: string;
  message: string;
  data?: Record<string, any>;
  isRead: boolean;
  sentVia?: 'email' | 'sms' | 'push' | 'in_app';
  sentAt?: Date;
  createdAt: Date;
}

export interface NotificationPreference {
  id: string;
  userId: string;
  channel: 'email' | 'sms' | 'push' | 'in_app';
  eventType: 'rate_change' | 'traffic_alert' | 'booking_status';
  isEnabled: boolean;
  thresholdSettings?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  timestamp: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Dashboard and Analytics types
export interface DashboardStats {
  totalFlights: number;
  todayFlights: number;
  currentHeatScore: number;
  activeServices: number;
  totalRevenue: number;
  revenueChange: number;
  averagePrice: number;
  priceChange: number;
}

export interface TrafficPattern {
  hour: number;
  dayOfWeek: number;
  averageMovements: number;
  peakMovements: number;
  averageHeatScore: number;
}

export interface RevenueAnalytics {
  totalRevenue: number;
  revenueByService: Array<{
    serviceId: string;
    serviceName: string;
    revenue: number;
    percentage: number;
  }>;
  revenueByDay: Array<{
    date: string;
    revenue: number;
    bookings: number;
  }>;
  projectedRevenue: number;
}

export interface HeatMapData {
  date: string;
  heatScore: number;
  movementCount: number;
  averagePrice: number;
  topServices: string[];
}

// Current pricing information
export interface CurrentPricing {
  serviceId: string;
  serviceName: string;
  category: string;
  basePrice: number;
  currentPrice: number;
  multiplier: number;
  currency: string;
  unit: string;
  lastUpdated: Date;
  appliedRule?: {
    id: string;
    name: string;
    reason: string;
  };
}

// WebSocket event types
export interface WebSocketEvent {
  type: 'flight_movement' | 'traffic_update' | 'rate_change' | 'heat_score_update' | 'booking_update';
  data: any;
  timestamp: Date;
}

export interface FlightMovementEvent extends WebSocketEvent {
  type: 'flight_movement';
  data: FlightMovement;
}

export interface TrafficUpdateEvent extends WebSocketEvent {
  type: 'traffic_update';
  data: {
    airportId: string;
    currentHeatScore: number;
    movementCount: number;
    trend: 'increasing' | 'decreasing' | 'stable';
  };
}

export interface RateChangeEvent extends WebSocketEvent {
  type: 'rate_change';
  data: {
    serviceId: string;
    serviceName: string;
    oldPrice: number;
    newPrice: number;
    multiplier: number;
    reason: string;
  };
}

// Form types
export interface LoginForm {
  email: string;
  password: string;
}

export interface ServiceBookingForm {
  serviceId: string;
  airportId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  aircraftRegistration?: string;
  requestedDatetime: string;
  quantity: number;
  specialRequests?: string;
}

export interface PricingRuleForm {
  serviceId: string;
  airportId: string;
  ruleName: string;
  heatScoreMin: number;
  heatScoreMax: number;
  timeOfDayStart?: number;
  timeOfDayEnd?: number;
  dayOfWeek?: number[];
  seasonalMonths?: number[];
  multiplier: number;
  description?: string;
}

// Filter and search types
export interface FlightFilter {
  airportId?: string;
  movementType?: 'arrival' | 'departure';
  flightCategory?: string;
  fromDate?: string;
  toDate?: string;
  tailNumber?: string;
  operator?: string;
}

export interface ServiceFilter {
  category?: string;
  airportId?: string;
  isActive?: boolean;
  minPrice?: number;
  maxPrice?: number;
}

export interface TrafficMetricsFilter {
  airportId: string;
  periodType: 'hourly' | 'daily';
  fromDate: string;
  toDate: string;
}

// Export and reporting types
export interface ExportRequest {
  type: 'flights' | 'pricing' | 'revenue' | 'traffic';
  format: 'csv' | 'pdf' | 'xlsx';
  filters: Record<string, any>;
  fromDate: string;
  toDate: string;
}

export interface ReportConfig {
  title: string;
  description?: string;
  type: 'dashboard' | 'financial' | 'operational' | 'analytics';
  sections: Array<{
    title: string;
    component: string;
    props?: Record<string, any>;
  }>;
}

// System configuration
export interface SystemConfig {
  key: string;
  value: any;
  description?: string;
  category?: string;
  isEditable: boolean;
  updatedBy?: string;
  updatedAt: Date;
}
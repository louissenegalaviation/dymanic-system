import axios from 'axios';
import { query, CacheService } from '@/lib/database';
import { FlightMovement, Airport } from '@/types';

interface FlightAwareResponse {
  flights: FlightAwareFlight[];
  links?: {
    next?: string;
  };
}

interface FlightAwareFlight {
  ident: string;
  fa_flight_id: string;
  actual_off?: string;
  actual_on?: string;
  origin?: {
    code: string;
    code_iata?: string;
    name?: string;
  };
  destination?: {
    code: string;
    code_iata?: string;
    name?: string;
  };
  aircraft_type?: string;
  registration?: string;
  operator?: string;
  operator_iata?: string;
}

interface ADSBExchangeResponse {
  ac: ADSBExchangeAircraft[];
}

interface ADSBExchangeAircraft {
  hex: string;
  reg?: string;
  t?: string; // aircraft type
  op?: string; // operator
  opicao?: string;
  lat?: number;
  lon?: number;
  alt_baro?: number;
  gs?: number; // ground speed
  track?: number;
  category?: string;
}

export class FlightTrackingService {
  private flightAwareApiKey: string;
  private flightAwareBaseUrl: string;
  private adsbExchangeApiKey: string;

  constructor() {
    this.flightAwareApiKey = process.env.FLIGHTAWARE_API_KEY || '';
    this.flightAwareBaseUrl = process.env.FLIGHTAWARE_API_URL || 'https://aeroapi.flightaware.com/aeroapi';
    this.adsbExchangeApiKey = process.env.ADSB_EXCHANGE_API_KEY || '';
  }

  // Get all active airports
  async getActiveAirports(): Promise<Airport[]> {
    const result = await query(
      'SELECT * FROM airports WHERE is_active = true ORDER BY name'
    );

    return result.rows.map(this.mapAirportFromDb);
  }

  // Sync flights for all active airports
  async syncAllAirports(): Promise<{ processed: number; errors: string[] }> {
    const airports = await this.getActiveAirports();
    let processed = 0;
    const errors: string[] = [];

    for (const airport of airports) {
      try {
        const flightCount = await this.syncAirportFlights(airport.id, airport.icaoCode);
        processed += flightCount;
        console.log(`Synced ${flightCount} flights for ${airport.icaoCode}`);
      } catch (error) {
        const errorMsg = `Failed to sync ${airport.icaoCode}: ${error.message}`;
        errors.push(errorMsg);
        console.error(errorMsg);
      }
    }

    return { processed, errors };
  }

  // Sync flights for a specific airport
  async syncAirportFlights(airportId: string, icaoCode: string): Promise<number> {
    try {
      // Try FlightAware first, fallback to ADS-B Exchange
      let flights: FlightMovement[] = [];
      
      if (this.flightAwareApiKey) {
        flights = await this.fetchFlightAwareData(airportId, icaoCode);
      }
      
      // If FlightAware fails or returns no data, try ADS-B Exchange
      if (flights.length === 0 && this.adsbExchangeApiKey) {
        flights = await this.fetchADSBExchangeData(airportId, icaoCode);
      }

      // Store new flights in database
      for (const flight of flights) {
        await this.storeFlightMovement(flight);
      }

      // Update cache
      await this.updateFlightCache(airportId, flights);

      return flights.length;
    } catch (error) {
      console.error(`Error syncing flights for ${icaoCode}:`, error);
      throw error;
    }
  }

  // Fetch data from FlightAware API
  private async fetchFlightAwareData(airportId: string, icaoCode: string): Promise<FlightMovement[]> {
    const flights: FlightMovement[] = [];
    
    try {
      // Fetch arrivals
      const arrivalsUrl = `${this.flightAwareBaseUrl}/airports/${icaoCode}/flights/arrivals`;
      const arrivalsResponse = await axios.get<FlightAwareResponse>(arrivalsUrl, {
        headers: {
          'x-apikey': this.flightAwareApiKey,
        },
        params: {
          max_pages: 2,
          cursor: '',
        },
        timeout: 10000,
      });

      // Process arrivals
      for (const faFlight of arrivalsResponse.data.flights || []) {
        if (faFlight.actual_on) {
          const flight = this.mapFlightAwareFlight(faFlight, airportId, 'arrival');
          flights.push(flight);
        }
      }

      // Fetch departures
      const departuresUrl = `${this.flightAwareBaseUrl}/airports/${icaoCode}/flights/departures`;
      const departuresResponse = await axios.get<FlightAwareResponse>(departuresUrl, {
        headers: {
          'x-apikey': this.flightAwareApiKey,
        },
        params: {
          max_pages: 2,
          cursor: '',
        },
        timeout: 10000,
      });

      // Process departures
      for (const faFlight of departuresResponse.data.flights || []) {
        if (faFlight.actual_off) {
          const flight = this.mapFlightAwareFlight(faFlight, airportId, 'departure');
          flights.push(flight);
        }
      }

    } catch (error) {
      console.error('FlightAware API error:', error.response?.data || error.message);
      throw error;
    }

    return flights;
  }

  // Fetch data from ADS-B Exchange API
  private async fetchADSBExchangeData(airportId: string, icaoCode: string): Promise<FlightMovement[]> {
    const flights: FlightMovement[] = [];
    
    try {
      // Get airport coordinates for radius search
      const airportResult = await query(
        'SELECT latitude, longitude FROM airports WHERE id = $1',
        [airportId]
      );

      if (airportResult.rows.length === 0) {
        return flights;
      }

      const { latitude, longitude } = airportResult.rows[0];
      
      // Search for aircraft within 10nm of airport
      const radiusUrl = `https://adsbexchange.com/api/aircraft/json/lat/${latitude}/lon/${longitude}/dist/10/`;
      
      const response = await axios.get<ADSBExchangeResponse>(radiusUrl, {
        headers: {
          'X-API-Key': this.adsbExchangeApiKey,
        },
        timeout: 10000,
      });

      // Process aircraft data
      for (const aircraft of response.data.ac || []) {
        if (aircraft.reg && aircraft.gs !== undefined && aircraft.gs < 50) {
          // Aircraft is likely on ground (low ground speed)
          const flight = this.mapADSBExchangeAircraft(aircraft, airportId);
          flights.push(flight);
        }
      }

    } catch (error) {
      console.error('ADS-B Exchange API error:', error.response?.data || error.message);
      throw error;
    }

    return flights;
  }

  // Store flight movement in database
  private async storeFlightMovement(flight: FlightMovement): Promise<void> {
    try {
      // Check if flight already exists (avoid duplicates)
      const existing = await query(
        `SELECT id FROM flight_movements 
         WHERE airport_id = $1 AND tail_number = $2 AND timestamp = $3 AND movement_type = $4`,
        [flight.airportId, flight.tailNumber, flight.timestamp, flight.movementType]
      );

      if (existing.rows.length > 0) {
        return; // Flight already exists
      }

      // Insert new flight movement
      await query(
        `INSERT INTO flight_movements (
          airport_id, timestamp, flight_number, tail_number, aircraft_type, 
          aircraft_category, movement_type, origin_airport, destination_airport, 
          operator, flight_category, passengers, crew, fuel_required, parking_duration
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
        [
          flight.airportId,
          flight.timestamp,
          flight.flightNumber,
          flight.tailNumber,
          flight.aircraftType,
          flight.aircraftCategory,
          flight.movementType,
          flight.originAirport,
          flight.destinationAirport,
          flight.operator,
          flight.flightCategory,
          flight.passengers || null,
          flight.crew || null,
          flight.fuelRequired || null,
          flight.parkingDuration || null,
        ]
      );

      console.log(`Stored flight movement: ${flight.tailNumber} ${flight.movementType} at ${flight.timestamp}`);
    } catch (error) {
      console.error('Error storing flight movement:', error);
      throw error;
    }
  }

  // Update flight cache
  private async updateFlightCache(airportId: string, flights: FlightMovement[]): Promise<void> {
    const cacheKey = `flights:live:${airportId}`;
    await CacheService.set(cacheKey, flights, 300); // 5 minutes TTL
  }

  // Get live flights from cache or database
  async getLiveFlights(airportId: string, limit: number = 50): Promise<FlightMovement[]> {
    const cacheKey = `flights:live:${airportId}`;
    
    // Try cache first
    const cached = await CacheService.get<FlightMovement[]>(cacheKey);
    if (cached) {
      return cached;
    }

    // Fetch from database
    const result = await query(
      `SELECT * FROM flight_movements 
       WHERE airport_id = $1 AND timestamp >= NOW() - INTERVAL '4 hours'
       ORDER BY timestamp DESC 
       LIMIT $2`,
      [airportId, limit]
    );

    const flights = result.rows.map(this.mapFlightFromDb);
    
    // Cache the results
    await CacheService.set(cacheKey, flights, 300);
    
    return flights;
  }

  // Get historical flights
  async getHistoricalFlights(
    airportId: string,
    fromDate: Date,
    toDate: Date,
    limit: number = 1000
  ): Promise<FlightMovement[]> {
    const result = await query(
      `SELECT * FROM flight_movements 
       WHERE airport_id = $1 AND timestamp BETWEEN $2 AND $3
       ORDER BY timestamp DESC 
       LIMIT $4`,
      [airportId, fromDate, toDate, limit]
    );

    return result.rows.map(this.mapFlightFromDb);
  }

  // Map FlightAware flight to our format
  private mapFlightAwareFlight(
    faFlight: FlightAwareFlight,
    airportId: string,
    movementType: 'arrival' | 'departure'
  ): FlightMovement {
    const timestamp = movementType === 'arrival' 
      ? new Date(faFlight.actual_on!)
      : new Date(faFlight.actual_off!);

    return {
      id: '', // Will be generated by database
      airportId,
      timestamp,
      flightNumber: faFlight.ident,
      tailNumber: faFlight.registration,
      aircraftType: faFlight.aircraft_type,
      aircraftCategory: this.categorizeAircraft(faFlight.aircraft_type),
      movementType,
      originAirport: movementType === 'arrival' ? faFlight.origin?.code : undefined,
      destinationAirport: movementType === 'departure' ? faFlight.destination?.code : undefined,
      operator: faFlight.operator,
      flightCategory: this.categorizeFlightType(faFlight.ident, faFlight.operator),
      createdAt: new Date(),
    };
  }

  // Map ADS-B Exchange aircraft to our format
  private mapADSBExchangeAircraft(
    aircraft: ADSBExchangeAircraft,
    airportId: string
  ): FlightMovement {
    return {
      id: '',
      airportId,
      timestamp: new Date(),
      tailNumber: aircraft.reg,
      aircraftType: aircraft.t,
      aircraftCategory: this.categorizeAircraft(aircraft.t),
      movementType: 'arrival', // Assume arrival for now
      operator: aircraft.op,
      flightCategory: 'private', // Default to private
      createdAt: new Date(),
    };
  }

  // Categorize aircraft by size/type
  private categorizeAircraft(aircraftType?: string): 'light_jet' | 'mid_jet' | 'heavy_jet' | 'turboprop' {
    if (!aircraftType) return 'light_jet';

    const type = aircraftType.toLowerCase();

    // Turboprop aircraft
    if (type.includes('tbm') || type.includes('king air') || type.includes('pc-12') || 
        type.includes('caravan') || type.includes('pilatus')) {
      return 'turboprop';
    }

    // Heavy jets
    if (type.includes('global') || type.includes('gulfstream') || type.includes('falcon 7x') ||
        type.includes('falcon 8x') || type.includes('challenger 8') || type.includes('a330') ||
        type.includes('b737') || type.includes('b747') || type.includes('a340')) {
      return 'heavy_jet';
    }

    // Mid-size jets
    if (type.includes('challenger') || type.includes('hawker') || type.includes('falcon 2000') ||
        type.includes('citation x') || type.includes('learjet 60')) {
      return 'mid_jet';
    }

    // Default to light jet
    return 'light_jet';
  }

  // Categorize flight type
  private categorizeFlightType(flightNumber?: string, operator?: string): 'private' | 'charter' | 'cargo' | 'commercial' {
    if (!flightNumber) return 'private';

    const flight = flightNumber.toLowerCase();
    const op = (operator || '').toLowerCase();

    // Commercial airlines
    if (flight.match(/^(af|air france|ba|british|lh|lufthansa|ram|royal air maroc|tap)/)) {
      return 'commercial';
    }

    // Cargo
    if (op.includes('cargo') || op.includes('fedex') || op.includes('ups') || op.includes('dhl')) {
      return 'cargo';
    }

    // Charter operators
    if (op.includes('charter') || op.includes('jet') || op.includes('vista')) {
      return 'charter';
    }

    return 'private';
  }

  // Map database row to FlightMovement
  private mapFlightFromDb(row: any): FlightMovement {
    return {
      id: row.id,
      airportId: row.airport_id,
      timestamp: row.timestamp,
      flightNumber: row.flight_number,
      tailNumber: row.tail_number,
      aircraftType: row.aircraft_type,
      aircraftCategory: row.aircraft_category,
      movementType: row.movement_type,
      originAirport: row.origin_airport,
      destinationAirport: row.destination_airport,
      operator: row.operator,
      flightCategory: row.flight_category,
      passengers: row.passengers,
      crew: row.crew,
      fuelRequired: row.fuel_required,
      parkingDuration: row.parking_duration,
      servicesRequested: row.services_requested,
      createdAt: row.created_at,
    };
  }

  // Map database row to Airport
  private mapAirportFromDb(row: any): Airport {
    return {
      id: row.id,
      icaoCode: row.icao_code,
      iataCode: row.iata_code,
      name: row.name,
      city: row.city,
      country: row.country,
      latitude: parseFloat(row.latitude),
      longitude: parseFloat(row.longitude),
      timezone: row.timezone,
      elevationFt: row.elevation_ft,
      runwayCount: row.runway_count,
      isActive: row.is_active,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  // Generate mock flight data for development/demo
  async generateMockFlightData(airportId: string, count: number = 10): Promise<void> {
    const mockTailNumbers = ['6V-SEN', '6V-AMB', '6V-LSA', 'N123AB', 'HB-JET', 'F-GKXS', '9H-VIP'];
    const mockOperators = ['Louis Senegal Aviation', 'Air France', 'Private Owner', 'NetJets', 'VistaJet'];
    const mockAircraftTypes = ['Falcon 7X', 'Citation CJ3', 'Global 6000', 'King Air 350', 'Phenom 300'];

    for (let i = 0; i < count; i++) {
      const mockFlight: FlightMovement = {
        id: '',
        airportId,
        timestamp: new Date(Date.now() - Math.random() * 24 * 60 * 60 * 1000), // Last 24 hours
        tailNumber: mockTailNumbers[Math.floor(Math.random() * mockTailNumbers.length)],
        aircraftType: mockAircraftTypes[Math.floor(Math.random() * mockAircraftTypes.length)],
        aircraftCategory: ['light_jet', 'mid_jet', 'heavy_jet'][Math.floor(Math.random() * 3)] as any,
        movementType: Math.random() > 0.5 ? 'arrival' : 'departure',
        operator: mockOperators[Math.floor(Math.random() * mockOperators.length)],
        flightCategory: 'private',
        passengers: Math.floor(Math.random() * 12) + 1,
        crew: Math.floor(Math.random() * 4) + 2,
        createdAt: new Date(),
      };

      await this.storeFlightMovement(mockFlight);
    }
  }
}
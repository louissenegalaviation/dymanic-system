import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { FlightTrackingService } from '@/services/flightTracking.service';
import { z } from 'zod';

const querySchema = z.object({
  airport_id: z.string().uuid('Invalid airport ID'),
  from: z.string().datetime('Invalid from date'),
  to: z.string().datetime('Invalid to date'),
  limit: z.string().transform(val => parseInt(val)).pipe(z.number().min(1).max(1000)).optional(),
  movement_type: z.enum(['arrival', 'departure']).optional(),
  flight_category: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    // Authentication check
    const user = await getCurrentUser(request);
    if (!user) {
      return NextResponse.json({
        success: false,
        error: 'Authentication required'
      }, { status: 401 });
    }

    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const validation = querySchema.safeParse({
      airport_id: searchParams.get('airport_id'),
      from: searchParams.get('from'),
      to: searchParams.get('to'),
      limit: searchParams.get('limit'),
      movement_type: searchParams.get('movement_type'),
      flight_category: searchParams.get('flight_category'),
    });

    if (!validation.success) {
      return NextResponse.json({
        success: false,
        error: 'Invalid query parameters',
        details: validation.error.issues.map(issue => ({
          field: issue.path.join('.'),
          message: issue.message
        }))
      }, { status: 400 });
    }

    const { airport_id, from, to, limit = 100 } = validation.data;

    // Get historical flights
    const flightService = new FlightTrackingService();
    const flights = await flightService.getHistoricalFlights(
      airport_id, 
      new Date(from), 
      new Date(to), 
      limit
    );

    // Filter by additional criteria if provided
    let filteredFlights = flights;
    
    if (validation.data.movement_type) {
      filteredFlights = filteredFlights.filter(
        flight => flight.movementType === validation.data.movement_type
      );
    }

    if (validation.data.flight_category) {
      filteredFlights = filteredFlights.filter(
        flight => flight.flightCategory === validation.data.flight_category
      );
    }

    // Calculate summary statistics
    const summary = {
      totalFlights: filteredFlights.length,
      arrivals: filteredFlights.filter(f => f.movementType === 'arrival').length,
      departures: filteredFlights.filter(f => f.movementType === 'departure').length,
      uniqueOperators: [...new Set(filteredFlights.map(f => f.operator).filter(Boolean))].length,
      uniqueAircraft: [...new Set(filteredFlights.map(f => f.tailNumber).filter(Boolean))].length,
    };

    return NextResponse.json({
      success: true,
      data: filteredFlights,
      summary,
      filters: {
        airport_id,
        from,
        to,
        limit,
        movement_type: validation.data.movement_type,
        flight_category: validation.data.flight_category,
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Get flight history error:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Failed to get flight history',
      message: error.message,
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}
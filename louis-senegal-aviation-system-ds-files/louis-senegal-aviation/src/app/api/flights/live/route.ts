import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { FlightTrackingService } from '@/services/flightTracking.service';
import { z } from 'zod';

const querySchema = z.object({
  airport_id: z.string().uuid('Invalid airport ID'),
  limit: z.string().transform(val => parseInt(val)).pipe(z.number().min(1).max(100)).optional(),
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
      limit: searchParams.get('limit'),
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

    const { airport_id, limit = 50 } = validation.data;

    // Get live flights
    const flightService = new FlightTrackingService();
    const flights = await flightService.getLiveFlights(airport_id, limit);

    return NextResponse.json({
      success: true,
      data: flights,
      count: flights.length,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Get live flights error:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Failed to get live flights',
      message: error.message,
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}
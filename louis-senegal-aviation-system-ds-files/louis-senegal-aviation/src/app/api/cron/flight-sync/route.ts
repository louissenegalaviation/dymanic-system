import { NextRequest, NextResponse } from 'next/server';
import { FlightTrackingService } from '@/services/flightTracking.service';
import { verifyCronAuth } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    // Verify cron job authentication
    if (!verifyCronAuth(request)) {
      return NextResponse.json({ 
        success: false,
        error: 'Unauthorized' 
      }, { status: 401 });
    }

    const flightService = new FlightTrackingService();
    const result = await flightService.syncAllAirports();

    return NextResponse.json({
      success: true,
      data: result,
      message: `Processed ${result.processed} flights with ${result.errors.length} errors`,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Flight sync cron error:', error);
    return NextResponse.json({
      success: false,
      error: 'Flight sync failed',
      message: error.message,
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}

export const maxDuration = 60; // 1 minute timeout
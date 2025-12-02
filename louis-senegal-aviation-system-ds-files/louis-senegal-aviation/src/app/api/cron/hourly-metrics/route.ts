import { NextRequest, NextResponse } from 'next/server';
import { TrafficAnalysisService } from '@/services/trafficAnalysis.service';
import { verifyCronAuth } from '@/lib/auth';
import { query } from '@/lib/database';

export async function POST(request: NextRequest) {
  try {
    // Verify cron job authentication
    if (!verifyCronAuth(request)) {
      return NextResponse.json({ 
        success: false,
        error: 'Unauthorized' 
      }, { status: 401 });
    }

    const trafficService = new TrafficAnalysisService();

    // Get all active airports
    const airportsResult = await query(
      'SELECT id, icao_code FROM airports WHERE is_active = true'
    );

    const results = [];

    for (const airport of airportsResult.rows) {
      try {
        // Aggregate hourly metrics for this airport
        await trafficService.aggregateMetrics(airport.id, 'hourly');
        
        results.push({
          airport: airport.icao_code,
          success: true,
        });
      } catch (error) {
        console.error(`Error aggregating hourly metrics for ${airport.icao_code}:`, error);
        results.push({
          airport: airport.icao_code,
          success: false,
          error: error.message,
        });
      }
    }

    const successCount = results.filter(r => r.success).length;
    const errorCount = results.filter(r => !r.success).length;

    return NextResponse.json({
      success: true,
      data: {
        processed: successCount,
        errors: errorCount,
        results,
      },
      message: `Aggregated hourly metrics for ${successCount} airports with ${errorCount} errors`,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Hourly metrics cron error:', error);
    return NextResponse.json({
      success: false,
      error: 'Hourly metrics aggregation failed',
      message: error.message,
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}

export const maxDuration = 60; // 1 minute timeout
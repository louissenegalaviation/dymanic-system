import { NextRequest, NextResponse } from 'next/server';
import { TrafficAnalysisService } from '@/services/trafficAnalysis.service';
import { PricingEngineService } from '@/services/pricingEngine.service';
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
    const pricingService = new PricingEngineService();

    // Get all active airports
    const airportsResult = await query(
      'SELECT id, icao_code FROM airports WHERE is_active = true'
    );

    const results = [];

    for (const airport of airportsResult.rows) {
      try {
        // Update pricing for airport based on current traffic
        await pricingService.updatePricesForAirport(airport.id);
        
        results.push({
          airport: airport.icao_code,
          success: true,
        });
      } catch (error) {
        console.error(`Error processing airport ${airport.icao_code}:`, error);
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
      message: `Updated pricing for ${successCount} airports with ${errorCount} errors`,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Metrics aggregation cron error:', error);
    return NextResponse.json({
      success: false,
      error: 'Metrics aggregation failed',
      message: error.message,
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}

export const maxDuration = 30; // 30 seconds timeout
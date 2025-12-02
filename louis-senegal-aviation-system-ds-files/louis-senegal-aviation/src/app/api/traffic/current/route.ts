import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { TrafficAnalysisService } from '@/services/trafficAnalysis.service';
import { z } from 'zod';

const querySchema = z.object({
  airport_id: z.string().uuid('Invalid airport ID'),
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

    const { airport_id } = validation.data;

    // Get current traffic metrics
    const trafficService = new TrafficAnalysisService();
    const metrics = await trafficService.calculateCurrentMetrics(airport_id);

    // Get overview stats for additional context
    const overviewStats = await trafficService.getOverviewStats(airport_id, '24h');

    return NextResponse.json({
      success: true,
      data: {
        current: metrics,
        overview: overviewStats,
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Get current traffic error:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Failed to get current traffic data',
      message: error.message,
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}
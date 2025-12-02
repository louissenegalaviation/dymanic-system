import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { TrafficAnalysisService } from '@/services/trafficAnalysis.service';
import { PricingEngineService } from '@/services/pricingEngine.service';
import { z } from 'zod';

const querySchema = z.object({
  airport_id: z.string().uuid('Invalid airport ID'),
  year: z.string().transform(val => parseInt(val)).pipe(z.number().min(2020).max(2030)),
  month: z.string().transform(val => parseInt(val)).pipe(z.number().min(1).max(12)),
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
      year: searchParams.get('year'),
      month: searchParams.get('month'),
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

    const { airport_id, year, month } = validation.data;

    // Calculate date range for the month
    const fromDate = new Date(year, month - 1, 1); // First day of month
    const toDate = new Date(year, month, 0); // Last day of month

    // Get traffic data for heat map
    const trafficService = new TrafficAnalysisService();
    const heatMapData = await trafficService.getDailyMetrics(airport_id, fromDate, toDate);

    // Enhance with pricing information
    const pricingService = new PricingEngineService();
    const enhancedData = await Promise.all(
      heatMapData.map(async (dayData) => {
        try {
          // Get pricing for this specific day (using noon as reference time)
          const referenceTime = new Date(dayData.date);
          referenceTime.setHours(12, 0, 0, 0);
          
          const currentPrices = await pricingService.getCurrentPrices(airport_id);
          
          // Calculate average price across all services
          const totalPrice = currentPrices.reduce((sum, price) => sum + price.currentPrice, 0);
          const averagePrice = currentPrices.length > 0 ? totalPrice / currentPrices.length : 0;
          
          // Get top 3 most expensive services
          const topServices = currentPrices
            .sort((a, b) => b.currentPrice - a.currentPrice)
            .slice(0, 3)
            .map(service => service.serviceName);

          return {
            ...dayData,
            averagePrice: Math.round(averagePrice),
            topServices,
          };
        } catch (error) {
          console.error(`Error enhancing data for ${dayData.date}:`, error);
          return {
            ...dayData,
            averagePrice: 0,
            topServices: [],
          };
        }
      })
    );

    // Generate calendar grid (include empty days for proper calendar display)
    const daysInMonth = toDate.getDate();
    const firstDayOfWeek = fromDate.getDay(); // 0 = Sunday, 1 = Monday, etc.
    
    // Create array with empty slots for days before month starts
    const calendarData = Array(firstDayOfWeek).fill(null);
    
    // Add actual days
    for (let day = 1; day <= daysInMonth; day++) {
      const dayString = `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
      const dayData = enhancedData.find(d => d.date === dayString);
      
      calendarData.push(dayData || {
        date: dayString,
        heatScore: 0,
        movementCount: 0,
        averagePrice: 0,
        topServices: [],
      });
    }

    // Calculate month statistics
    const monthStats = {
      totalMovements: enhancedData.reduce((sum, day) => sum + day.movementCount, 0),
      averageHeatScore: enhancedData.length > 0 
        ? enhancedData.reduce((sum, day) => sum + day.heatScore, 0) / enhancedData.length 
        : 0,
      peakDay: enhancedData.reduce((peak, day) => 
        day.heatScore > peak.heatScore ? day : peak, enhancedData[0] || { heatScore: 0 }
      ),
      lowDay: enhancedData.reduce((low, day) => 
        day.heatScore < low.heatScore ? day : low, enhancedData[0] || { heatScore: 100 }
      ),
    };

    return NextResponse.json({
      success: true,
      data: {
        calendar: calendarData,
        month: {
          year,
          month,
          name: new Date(year, month - 1).toLocaleString('en-US', { month: 'long' }),
          daysInMonth,
        },
        statistics: monthStats,
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Get heat map error:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Failed to get heat map data',
      message: error.message,
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}
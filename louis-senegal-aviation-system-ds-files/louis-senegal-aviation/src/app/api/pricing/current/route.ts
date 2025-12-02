import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { PricingEngineService } from '@/services/pricingEngine.service';
import { z } from 'zod';

const querySchema = z.object({
  airport_id: z.string().uuid('Invalid airport ID'),
  service_id: z.string().uuid('Invalid service ID').optional(),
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
      service_id: searchParams.get('service_id'),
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

    const { airport_id, service_id } = validation.data;

    const pricingService = new PricingEngineService();

    if (service_id) {
      // Get pricing for specific service
      const priceCalculation = await pricingService.calculatePrice(service_id, airport_id);
      
      return NextResponse.json({
        success: true,
        data: {
          service: priceCalculation,
        },
        timestamp: new Date().toISOString()
      });
    } else {
      // Get all current prices for the airport
      const currentPrices = await pricingService.getCurrentPrices(airport_id);
      
      // Group by category for better organization
      const categorizedPrices = currentPrices.reduce((acc, price) => {
        if (!acc[price.category]) {
          acc[price.category] = [];
        }
        acc[price.category].push(price);
        return acc;
      }, {} as Record<string, typeof currentPrices>);

      // Calculate statistics
      const stats = {
        totalServices: currentPrices.length,
        averageMultiplier: currentPrices.length > 0 
          ? currentPrices.reduce((sum, price) => sum + price.multiplier, 0) / currentPrices.length
          : 1.0,
        servicesWithPremium: currentPrices.filter(price => price.multiplier > 1.0).length,
        servicesWithDiscount: currentPrices.filter(price => price.multiplier < 1.0).length,
        highestMultiplier: Math.max(...currentPrices.map(price => price.multiplier), 1.0),
        lowestMultiplier: Math.min(...currentPrices.map(price => price.multiplier), 1.0),
      };

      return NextResponse.json({
        success: true,
        data: {
          prices: currentPrices,
          categorized: categorizedPrices,
          statistics: stats,
        },
        timestamp: new Date().toISOString()
      });
    }

  } catch (error) {
    console.error('Get current pricing error:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Failed to get current pricing',
      message: error.message,
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}
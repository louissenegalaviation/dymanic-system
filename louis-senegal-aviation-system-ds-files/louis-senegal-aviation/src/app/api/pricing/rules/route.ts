import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, hasPermission } from '@/lib/auth';
import { PricingEngineService } from '@/services/pricingEngine.service';
import { z } from 'zod';

const querySchema = z.object({
  airport_id: z.string().uuid('Invalid airport ID').optional(),
  service_id: z.string().uuid('Invalid service ID').optional(),
});

const createRuleSchema = z.object({
  serviceId: z.string().uuid('Invalid service ID'),
  airportId: z.string().uuid('Invalid airport ID'),
  ruleName: z.string().min(1, 'Rule name is required'),
  heatScoreMin: z.number().min(0).max(100),
  heatScoreMax: z.number().min(0).max(100),
  timeOfDayStart: z.number().min(0).max(23).optional(),
  timeOfDayEnd: z.number().min(0).max(23).optional(),
  dayOfWeek: z.array(z.number().min(0).max(6)).optional(),
  seasonalMonths: z.array(z.number().min(1).max(12)).optional(),
  multiplier: z.number().min(0.1).max(10),
  description: z.string().optional(),
  priority: z.number().min(0).max(100).optional(),
});

const updateRuleSchema = createRuleSchema.partial().extend({
  id: z.string().uuid('Invalid rule ID'),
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

    // Get pricing rules
    const pricingService = new PricingEngineService();
    const rules = await pricingService.getPricingRules(airport_id, service_id);

    return NextResponse.json({
      success: true,
      data: rules,
      count: rules.length,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Get pricing rules error:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Failed to get pricing rules',
      message: error.message,
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    // Authentication and permission check
    const user = await getCurrentUser(request);
    if (!user) {
      return NextResponse.json({
        success: false,
        error: 'Authentication required'
      }, { status: 401 });
    }

    if (!hasPermission(user, 'write', 'pricing')) {
      return NextResponse.json({
        success: false,
        error: 'Insufficient permissions'
      }, { status: 403 });
    }

    const body = await request.json();

    // Validate input
    const validation = createRuleSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({
        success: false,
        error: 'Invalid input',
        details: validation.error.issues.map(issue => ({
          field: issue.path.join('.'),
          message: issue.message
        }))
      }, { status: 400 });
    }

    const ruleData = validation.data;

    // Validate heat score range
    if (ruleData.heatScoreMin > ruleData.heatScoreMax) {
      return NextResponse.json({
        success: false,
        error: 'Heat score minimum cannot be greater than maximum'
      }, { status: 400 });
    }

    // Validate time range
    if (ruleData.timeOfDayStart !== undefined && ruleData.timeOfDayEnd !== undefined) {
      if (ruleData.timeOfDayStart > ruleData.timeOfDayEnd) {
        return NextResponse.json({
          success: false,
          error: 'Start time cannot be greater than end time'
        }, { status: 400 });
      }
    }

    // Create pricing rule
    const pricingService = new PricingEngineService();
    const newRule = await pricingService.savePricingRule(ruleData);

    return NextResponse.json({
      success: true,
      data: newRule,
      message: 'Pricing rule created successfully',
      timestamp: new Date().toISOString()
    }, { status: 201 });

  } catch (error) {
    console.error('Create pricing rule error:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Failed to create pricing rule',
      message: error.message,
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    // Authentication and permission check
    const user = await getCurrentUser(request);
    if (!user) {
      return NextResponse.json({
        success: false,
        error: 'Authentication required'
      }, { status: 401 });
    }

    if (!hasPermission(user, 'write', 'pricing')) {
      return NextResponse.json({
        success: false,
        error: 'Insufficient permissions'
      }, { status: 403 });
    }

    const body = await request.json();

    // Validate input
    const validation = updateRuleSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({
        success: false,
        error: 'Invalid input',
        details: validation.error.issues.map(issue => ({
          field: issue.path.join('.'),
          message: issue.message
        }))
      }, { status: 400 });
    }

    const ruleData = validation.data;

    // Validate heat score range
    if (ruleData.heatScoreMin !== undefined && ruleData.heatScoreMax !== undefined) {
      if (ruleData.heatScoreMin > ruleData.heatScoreMax) {
        return NextResponse.json({
          success: false,
          error: 'Heat score minimum cannot be greater than maximum'
        }, { status: 400 });
      }
    }

    // Update pricing rule
    const pricingService = new PricingEngineService();
    const updatedRule = await pricingService.savePricingRule(ruleData);

    return NextResponse.json({
      success: true,
      data: updatedRule,
      message: 'Pricing rule updated successfully',
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Update pricing rule error:', error);
    
    return NextResponse.json({
      success: false,
      error: 'Failed to update pricing rule',
      message: error.message,
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}
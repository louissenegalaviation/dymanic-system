import { query, CacheService } from '@/lib/database';
import { Service, PricingRule, CurrentPricing, PricingHistory } from '@/types';
import { TrafficAnalysisService } from './trafficAnalysis.service';

interface PriceCalculation {
  serviceId: string;
  serviceName: string;
  basePrice: number;
  appliedMultiplier: number;
  finalPrice: number;
  currency: string;
  unit: string;
  appliedRule?: PricingRule;
  heatScore: number;
  reason: string;
  calculatedAt: Date;
}

export class PricingEngineService {
  private trafficAnalysis: TrafficAnalysisService;

  constructor() {
    this.trafficAnalysis = new TrafficAnalysisService();
  }

  // Calculate current price for a service
  async calculatePrice(
    serviceId: string,
    airportId: string,
    timestamp: Date = new Date()
  ): Promise<PriceCalculation> {
    try {
      // Get service details
      const service = await this.getService(serviceId);
      if (!service) {
        throw new Error(`Service ${serviceId} not found`);
      }

      // Get current heat score
      const heatScore = await this.trafficAnalysis.calculateHeatScore(airportId, timestamp);

      // Find applicable pricing rules
      const applicableRules = await this.getApplicablePricingRules(
        serviceId,
        airportId,
        heatScore,
        timestamp
      );

      let appliedMultiplier = 1.0;
      let appliedRule: PricingRule | undefined;
      let reason = 'base_rate';

      // Apply the highest priority rule that matches
      if (applicableRules.length > 0) {
        appliedRule = applicableRules[0]; // Rules are sorted by priority desc
        appliedMultiplier = appliedRule.multiplier;
        reason = `rule_${appliedRule.ruleName.toLowerCase().replace(/\s+/g, '_')}`;
      }

      const finalPrice = Math.round(service.basePrice * appliedMultiplier);

      const calculation: PriceCalculation = {
        serviceId: service.id,
        serviceName: service.name,
        basePrice: service.basePrice,
        appliedMultiplier,
        finalPrice,
        currency: service.currency,
        unit: service.unit,
        appliedRule,
        heatScore,
        reason,
        calculatedAt: timestamp,
      };

      return calculation;
    } catch (error) {
      console.error('Error calculating price:', error);
      throw error;
    }
  }

  // Get applicable pricing rules for current conditions
  private async getApplicablePricingRules(
    serviceId: string,
    airportId: string,
    heatScore: number,
    timestamp: Date
  ): Promise<PricingRule[]> {
    const hour = timestamp.getHours();
    const dayOfWeek = timestamp.getDay();
    const month = timestamp.getMonth() + 1;

    const result = await query(
      `SELECT * FROM pricing_rules 
       WHERE service_id = $1 
       AND airport_id = $2 
       AND is_active = true
       AND heat_score_min <= $3 
       AND heat_score_max >= $3
       AND (time_of_day_start IS NULL OR time_of_day_end IS NULL OR 
            ($4 >= time_of_day_start AND $4 <= time_of_day_end))
       AND (day_of_week IS NULL OR $5 = ANY(day_of_week))
       AND (seasonal_months IS NULL OR $6 = ANY(seasonal_months))
       ORDER BY priority DESC, multiplier DESC`,
      [serviceId, airportId, heatScore, hour, dayOfWeek, month]
    );

    return result.rows.map(this.mapPricingRuleFromDb);
  }

  // Get all current prices for an airport
  async getCurrentPrices(airportId: string): Promise<CurrentPricing[]> {
    try {
      const cacheKey = `current_prices:${airportId}`;
      
      // Check cache first
      const cached = await CacheService.get<CurrentPricing[]>(cacheKey);
      if (cached) {
        return cached;
      }

      // Get all active services
      const servicesResult = await query(
        'SELECT * FROM services WHERE is_active = true ORDER BY category, name'
      );

      const services = servicesResult.rows.map(this.mapServiceFromDb);
      const currentPrices: CurrentPricing[] = [];

      // Calculate current price for each service
      for (const service of services) {
        const calculation = await this.calculatePrice(service.id, airportId);
        
        const currentPrice: CurrentPricing = {
          serviceId: service.id,
          serviceName: service.name,
          category: service.category,
          basePrice: service.basePrice,
          currentPrice: calculation.finalPrice,
          multiplier: calculation.appliedMultiplier,
          currency: service.currency,
          unit: service.unit,
          lastUpdated: calculation.calculatedAt,
          appliedRule: calculation.appliedRule ? {
            id: calculation.appliedRule.id,
            name: calculation.appliedRule.ruleName,
            reason: calculation.reason,
          } : undefined,
        };

        currentPrices.push(currentPrice);
      }

      // Cache for 5 minutes
      await CacheService.set(cacheKey, currentPrices, 300);

      return currentPrices;
    } catch (error) {
      console.error('Error getting current prices:', error);
      throw error;
    }
  }

  // Update prices for airport when conditions change
  async updatePricesForAirport(airportId: string): Promise<void> {
    try {
      const currentPrices = await this.getCurrentPrices(airportId);
      
      // Store pricing history for significant changes
      for (const price of currentPrices) {
        // Check if price has changed significantly (more than 5%)
        const lastPrice = await this.getLastPrice(price.serviceId, airportId);
        
        if (!lastPrice || Math.abs(price.currentPrice - lastPrice.finalPrice) / lastPrice.finalPrice > 0.05) {
          await this.recordPriceApplication(airportId, price);
        }
      }

      // Invalidate cache
      await CacheService.del(`current_prices:${airportId}`);
      
      console.log(`Updated prices for airport ${airportId}`);
    } catch (error) {
      console.error('Error updating prices for airport:', error);
      throw error;
    }
  }

  // Get last recorded price for a service
  private async getLastPrice(serviceId: string, airportId: string): Promise<PriceCalculation | null> {
    try {
      const result = await query(
        `SELECT * FROM pricing_history 
         WHERE service_id = $1 AND airport_id = $2 
         ORDER BY timestamp DESC LIMIT 1`,
        [serviceId, airportId]
      );

      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      return {
        serviceId: row.service_id,
        serviceName: '', // Not stored in history
        basePrice: parseFloat(row.base_price),
        appliedMultiplier: parseFloat(row.applied_multiplier),
        finalPrice: parseFloat(row.final_price),
        currency: 'XOF', // Default currency
        unit: '', // Not stored in history
        heatScore: parseFloat(row.heat_score),
        reason: row.trigger_reason,
        calculatedAt: row.timestamp,
      };
    } catch (error) {
      console.error('Error getting last price:', error);
      return null;
    }
  }

  // Record price application in history
  async recordPriceApplication(airportId: string, pricing: CurrentPricing): Promise<void> {
    try {
      const currentHeatScore = await this.trafficAnalysis.calculateHeatScore(airportId, new Date());

      await query(
        `INSERT INTO pricing_history (
          airport_id, service_id, timestamp, heat_score, base_price, 
          applied_multiplier, final_price, rule_id, trigger_reason
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          airportId,
          pricing.serviceId,
          new Date(),
          currentHeatScore,
          pricing.basePrice,
          pricing.multiplier,
          pricing.currentPrice,
          pricing.appliedRule?.id || null,
          pricing.appliedRule?.reason || 'base_rate',
        ]
      );
    } catch (error) {
      console.error('Error recording price application:', error);
      throw error;
    }
  }

  // Get pricing history for analytics
  async getPricingHistory(
    airportId: string,
    serviceId?: string,
    fromDate?: Date,
    toDate?: Date,
    limit: number = 1000
  ): Promise<PricingHistory[]> {
    try {
      let whereClause = 'WHERE airport_id = $1';
      const params: any[] = [airportId];

      if (serviceId) {
        whereClause += ` AND service_id = $${params.length + 1}`;
        params.push(serviceId);
      }

      if (fromDate) {
        whereClause += ` AND timestamp >= $${params.length + 1}`;
        params.push(fromDate);
      }

      if (toDate) {
        whereClause += ` AND timestamp <= $${params.length + 1}`;
        params.push(toDate);
      }

      const result = await query(
        `SELECT ph.*, s.name as service_name 
         FROM pricing_history ph
         JOIN services s ON ph.service_id = s.id
         ${whereClause}
         ORDER BY timestamp DESC 
         LIMIT $${params.length + 1}`,
        [...params, limit]
      );

      return result.rows.map(this.mapPricingHistoryFromDb);
    } catch (error) {
      console.error('Error getting pricing history:', error);
      throw error;
    }
  }

  // Create or update pricing rule
  async savePricingRule(rule: Partial<PricingRule>): Promise<PricingRule> {
    try {
      let result;

      if (rule.id) {
        // Update existing rule
        result = await query(
          `UPDATE pricing_rules SET
           service_id = $2, airport_id = $3, rule_name = $4, 
           heat_score_min = $5, heat_score_max = $6, time_of_day_start = $7,
           time_of_day_end = $8, day_of_week = $9, seasonal_months = $10,
           multiplier = $11, is_active = $12, priority = $13, description = $14,
           updated_at = NOW()
           WHERE id = $1
           RETURNING *`,
          [
            rule.id, rule.serviceId, rule.airportId, rule.ruleName,
            rule.heatScoreMin, rule.heatScoreMax, rule.timeOfDayStart,
            rule.timeOfDayEnd, rule.dayOfWeek, rule.seasonalMonths,
            rule.multiplier, rule.isActive, rule.priority, rule.description
          ]
        );
      } else {
        // Create new rule
        result = await query(
          `INSERT INTO pricing_rules (
           service_id, airport_id, rule_name, heat_score_min, heat_score_max,
           time_of_day_start, time_of_day_end, day_of_week, seasonal_months,
           multiplier, is_active, priority, description
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
           RETURNING *`,
          [
            rule.serviceId, rule.airportId, rule.ruleName, rule.heatScoreMin,
            rule.heatScoreMax, rule.timeOfDayStart, rule.timeOfDayEnd,
            rule.dayOfWeek, rule.seasonalMonths, rule.multiplier,
            rule.isActive ?? true, rule.priority ?? 0, rule.description
          ]
        );
      }

      // Invalidate pricing cache
      await CacheService.invalidatePattern(`current_prices:${rule.airportId}`);

      return this.mapPricingRuleFromDb(result.rows[0]);
    } catch (error) {
      console.error('Error saving pricing rule:', error);
      throw error;
    }
  }

  // Get all pricing rules
  async getPricingRules(airportId?: string, serviceId?: string): Promise<PricingRule[]> {
    try {
      let whereClause = '';
      const params: any[] = [];

      if (airportId || serviceId) {
        const conditions: string[] = [];
        
        if (airportId) {
          conditions.push(`airport_id = $${params.length + 1}`);
          params.push(airportId);
        }
        
        if (serviceId) {
          conditions.push(`service_id = $${params.length + 1}`);
          params.push(serviceId);
        }
        
        whereClause = `WHERE ${conditions.join(' AND ')}`;
      }

      const result = await query(
        `SELECT pr.*, s.name as service_name, a.name as airport_name
         FROM pricing_rules pr
         JOIN services s ON pr.service_id = s.id
         JOIN airports a ON pr.airport_id = a.id
         ${whereClause}
         ORDER BY priority DESC, created_at DESC`,
        params
      );

      return result.rows.map(this.mapPricingRuleFromDb);
    } catch (error) {
      console.error('Error getting pricing rules:', error);
      throw error;
    }
  }

  // Delete pricing rule
  async deletePricingRule(ruleId: string): Promise<void> {
    try {
      const result = await query(
        'DELETE FROM pricing_rules WHERE id = $1 RETURNING airport_id',
        [ruleId]
      );

      if (result.rows.length > 0) {
        const airportId = result.rows[0].airport_id;
        // Invalidate pricing cache
        await CacheService.invalidatePattern(`current_prices:${airportId}`);
      }
    } catch (error) {
      console.error('Error deleting pricing rule:', error);
      throw error;
    }
  }

  // Get service details
  private async getService(serviceId: string): Promise<Service | null> {
    try {
      const result = await query(
        'SELECT * FROM services WHERE id = $1 AND is_active = true',
        [serviceId]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapServiceFromDb(result.rows[0]);
    } catch (error) {
      console.error('Error getting service:', error);
      return null;
    }
  }

  // Get revenue analytics
  async getRevenueAnalytics(
    airportId: string,
    fromDate: Date,
    toDate: Date
  ): Promise<any> {
    try {
      // Total revenue from bookings
      const revenueResult = await query(
        `SELECT 
          SUM(total_price) as total_revenue,
          COUNT(*) as total_bookings,
          AVG(total_price) as avg_booking_value
         FROM service_bookings 
         WHERE airport_id = $1 
         AND status IN ('confirmed', 'completed')
         AND created_at BETWEEN $2 AND $3`,
        [airportId, fromDate, toDate]
      );

      // Revenue by service
      const serviceRevenueResult = await query(
        `SELECT 
          sb.service_id,
          s.name as service_name,
          s.category,
          SUM(sb.total_price) as revenue,
          COUNT(*) as bookings
         FROM service_bookings sb
         JOIN services s ON sb.service_id = s.id
         WHERE sb.airport_id = $1 
         AND sb.status IN ('confirmed', 'completed')
         AND sb.created_at BETWEEN $2 AND $3
         GROUP BY sb.service_id, s.name, s.category
         ORDER BY revenue DESC`,
        [airportId, fromDate, toDate]
      );

      // Daily revenue trend
      const dailyRevenueResult = await query(
        `SELECT 
          DATE(created_at) as date,
          SUM(total_price) as daily_revenue,
          COUNT(*) as daily_bookings
         FROM service_bookings 
         WHERE airport_id = $1 
         AND status IN ('confirmed', 'completed')
         AND created_at BETWEEN $2 AND $3
         GROUP BY DATE(created_at)
         ORDER BY date`,
        [airportId, fromDate, toDate]
      );

      const totalRevenue = parseFloat(revenueResult.rows[0].total_revenue) || 0;

      return {
        totalRevenue,
        totalBookings: parseInt(revenueResult.rows[0].total_bookings) || 0,
        avgBookingValue: parseFloat(revenueResult.rows[0].avg_booking_value) || 0,
        revenueByService: serviceRevenueResult.rows.map(row => ({
          serviceId: row.service_id,
          serviceName: row.service_name,
          category: row.category,
          revenue: parseFloat(row.revenue),
          bookings: parseInt(row.bookings),
          percentage: totalRevenue > 0 ? (parseFloat(row.revenue) / totalRevenue) * 100 : 0,
        })),
        dailyRevenue: dailyRevenueResult.rows.map(row => ({
          date: row.date,
          revenue: parseFloat(row.daily_revenue),
          bookings: parseInt(row.daily_bookings),
        })),
      };
    } catch (error) {
      console.error('Error getting revenue analytics:', error);
      throw error;
    }
  }

  // Map database rows to objects
  private mapServiceFromDb(row: any): Service {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      category: row.category,
      basePrice: parseFloat(row.base_price),
      currency: row.currency,
      unit: row.unit,
      minimumCharge: parseFloat(row.minimum_charge),
      isActive: row.is_active,
      requiresAdvanceBooking: row.requires_advance_booking,
      bookingLeadTimeHours: row.booking_lead_time_hours,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapPricingRuleFromDb(row: any): PricingRule {
    return {
      id: row.id,
      serviceId: row.service_id,
      airportId: row.airport_id,
      ruleName: row.rule_name,
      heatScoreMin: parseFloat(row.heat_score_min),
      heatScoreMax: parseFloat(row.heat_score_max),
      timeOfDayStart: row.time_of_day_start,
      timeOfDayEnd: row.time_of_day_end,
      dayOfWeek: row.day_of_week,
      seasonalMonths: row.seasonal_months,
      multiplier: parseFloat(row.multiplier),
      isActive: row.is_active,
      priority: row.priority,
      description: row.description,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapPricingHistoryFromDb(row: any): PricingHistory {
    return {
      id: row.id,
      timestamp: row.timestamp,
      airportId: row.airport_id,
      serviceId: row.service_id,
      heatScore: parseFloat(row.heat_score),
      basePrice: parseFloat(row.base_price),
      appliedMultiplier: parseFloat(row.applied_multiplier),
      finalPrice: parseFloat(row.final_price),
      ruleId: row.rule_id,
      triggerReason: row.trigger_reason,
      createdAt: row.created_at,
    };
  }
}
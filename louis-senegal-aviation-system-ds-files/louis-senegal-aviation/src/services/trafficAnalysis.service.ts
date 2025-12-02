import { query, CacheService } from '@/lib/database';
import { TrafficMetrics, HeatMapData } from '@/types';

export class TrafficAnalysisService {
  
  // Calculate current traffic metrics for an airport
  async calculateCurrentMetrics(airportId: string): Promise<TrafficMetrics> {
    try {
      // Get current hour's data
      const currentHour = new Date();
      currentHour.setMinutes(0, 0, 0);

      const result = await query(
        `SELECT 
          COUNT(*) as movement_count,
          COUNT(*) FILTER (WHERE movement_type = 'arrival') as arrival_count,
          COUNT(*) FILTER (WHERE movement_type = 'departure') as departure_count,
          AVG(CASE 
            WHEN aircraft_category = 'light_jet' THEN 1
            WHEN aircraft_category = 'mid_jet' THEN 2
            WHEN aircraft_category = 'heavy_jet' THEN 3
            WHEN aircraft_category = 'turboprop' THEN 1.5
            ELSE 2
          END) as avg_aircraft_size
        FROM flight_movements 
        WHERE airport_id = $1 
        AND timestamp >= $2 
        AND timestamp < $2 + INTERVAL '1 hour'`,
        [airportId, currentHour]
      );

      const data = result.rows[0];
      const movementCount = parseInt(data.movement_count) || 0;
      const arrivalCount = parseInt(data.arrival_count) || 0;
      const departureCount = parseInt(data.departure_count) || 0;
      const avgAircraftSize = parseFloat(data.avg_aircraft_size) || 2.0;

      // Calculate heat score
      const heatScore = await this.calculateHeatScore(airportId, currentHour);

      const metrics: TrafficMetrics = {
        id: '', // Will be generated if stored
        airportId,
        timestamp: currentHour,
        periodType: 'hourly',
        movementCount,
        arrivalCount,
        departureCount,
        heatScore,
        avgAircraftSize,
        peakHour: currentHour.getHours(),
        createdAt: new Date(),
      };

      return metrics;
    } catch (error) {
      console.error('Error calculating current metrics:', error);
      throw error;
    }
  }

  // Calculate heat score (0-100) based on historical patterns
  async calculateHeatScore(airportId: string, timestamp: Date): Promise<number> {
    try {
      const cacheKey = `heat_score:${airportId}:${timestamp.toISOString()}`;
      
      // Check cache first
      const cached = await CacheService.get<number>(cacheKey);
      if (cached !== null) {
        return cached;
      }

      // Get current movement count
      const currentResult = await query(
        `SELECT COUNT(*) as current_count
         FROM flight_movements 
         WHERE airport_id = $1 
         AND timestamp >= $2 
         AND timestamp < $2 + INTERVAL '1 hour'`,
        [airportId, timestamp]
      );

      const currentCount = parseInt(currentResult.rows[0].current_count) || 0;

      // Get historical averages for same hour/day of week
      const dayOfWeek = timestamp.getDay();
      const hour = timestamp.getHours();

      const historicalResult = await query(
        `SELECT 
          AVG(movement_count) as avg_movements,
          MAX(movement_count) as max_movements,
          STDDEV(movement_count) as stddev_movements
         FROM traffic_metrics 
         WHERE airport_id = $1 
         AND period_type = 'hourly'
         AND EXTRACT(DOW FROM timestamp) = $2
         AND EXTRACT(HOUR FROM timestamp) = $3
         AND timestamp >= NOW() - INTERVAL '90 days'
         AND timestamp < $4`,
        [airportId, dayOfWeek, hour, timestamp]
      );

      const historical = historicalResult.rows[0];
      const avgMovements = parseFloat(historical.avg_movements) || 0;
      const maxMovements = parseFloat(historical.max_movements) || 1;
      const stddevMovements = parseFloat(historical.stddev_movements) || 1;

      let heatScore = 0;

      if (avgMovements > 0) {
        // Calculate z-score normalized heat score
        const zScore = (currentCount - avgMovements) / Math.max(stddevMovements, 1);
        
        // Convert z-score to 0-100 scale
        // z-score of -2 = 0, z-score of +2 = 100
        heatScore = Math.max(0, Math.min(100, 50 + (zScore * 25)));
      } else {
        // No historical data, use simple percentage of max
        heatScore = Math.min(100, (currentCount / Math.max(maxMovements, 1)) * 100);
      }

      // Apply time-based multipliers
      heatScore = this.applyTimeBasedMultipliers(heatScore, timestamp);

      // Round to 2 decimal places
      heatScore = Math.round(heatScore * 100) / 100;

      // Cache the result for 5 minutes
      await CacheService.set(cacheKey, heatScore, 300);

      return heatScore;
    } catch (error) {
      console.error('Error calculating heat score:', error);
      return 0;
    }
  }

  // Apply time-based multipliers to heat score
  private applyTimeBasedMultipliers(baseScore: number, timestamp: Date): number {
    let multiplier = 1.0;
    const hour = timestamp.getHours();
    const dayOfWeek = timestamp.getDay();

    // Peak hours (6-10 AM, 4-8 PM)
    if ((hour >= 6 && hour <= 10) || (hour >= 16 && hour <= 20)) {
      multiplier *= 1.2;
    }

    // Weekend reduction (Friday evening to Sunday)
    if (dayOfWeek === 0 || dayOfWeek === 6 || (dayOfWeek === 5 && hour >= 18)) {
      multiplier *= 0.8;
    }

    // Late night/early morning reduction
    if (hour >= 22 || hour <= 5) {
      multiplier *= 0.6;
    }

    return Math.min(100, baseScore * multiplier);
  }

  // Get hourly metrics for a specific date
  async getHourlyMetrics(airportId: string, date: Date): Promise<TrafficMetrics[]> {
    try {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      
      const endOfDay = new Date(startOfDay);
      endOfDay.setDate(endOfDay.getDate() + 1);

      const result = await query(
        `SELECT * FROM traffic_metrics 
         WHERE airport_id = $1 
         AND period_type = 'hourly'
         AND timestamp >= $2 
         AND timestamp < $3
         ORDER BY timestamp`,
        [airportId, startOfDay, endOfDay]
      );

      return result.rows.map(this.mapTrafficMetricsFromDb);
    } catch (error) {
      console.error('Error getting hourly metrics:', error);
      throw error;
    }
  }

  // Get daily metrics for heat map
  async getDailyMetrics(airportId: string, fromDate: Date, toDate: Date): Promise<HeatMapData[]> {
    try {
      const cacheKey = `daily_metrics:${airportId}:${fromDate.toISOString()}:${toDate.toISOString()}`;
      
      // Check cache first (24-hour TTL)
      const cached = await CacheService.get<HeatMapData[]>(cacheKey);
      if (cached) {
        return cached;
      }

      const result = await query(
        `SELECT 
          DATE(timestamp) as date,
          AVG(heat_score) as avg_heat_score,
          SUM(movement_count) as total_movements,
          COUNT(*) as data_points
         FROM traffic_metrics 
         WHERE airport_id = $1 
         AND period_type = 'hourly'
         AND timestamp >= $2 
         AND timestamp <= $3
         GROUP BY DATE(timestamp)
         ORDER BY date`,
        [airportId, fromDate, toDate]
      );

      const heatMapData: HeatMapData[] = result.rows.map(row => ({
        date: row.date,
        heatScore: Math.round(parseFloat(row.avg_heat_score) * 100) / 100,
        movementCount: parseInt(row.total_movements),
        averagePrice: 0, // Will be filled by pricing service
        topServices: [], // Will be filled by pricing service
      }));

      // Cache for 24 hours
      await CacheService.set(cacheKey, heatMapData, 86400);

      return heatMapData;
    } catch (error) {
      console.error('Error getting daily metrics:', error);
      throw error;
    }
  }

  // Aggregate metrics for a time period (called by cron jobs)
  async aggregateMetrics(airportId: string, periodType: 'hourly' | 'daily'): Promise<void> {
    try {
      if (periodType === 'hourly') {
        await this.aggregateHourlyMetrics(airportId);
      } else {
        await this.aggregateDailyMetrics(airportId);
      }
    } catch (error) {
      console.error(`Error aggregating ${periodType} metrics:`, error);
      throw error;
    }
  }

  // Aggregate hourly metrics (run every hour)
  private async aggregateHourlyMetrics(airportId: string): Promise<void> {
    const previousHour = new Date();
    previousHour.setHours(previousHour.getHours() - 1, 0, 0, 0);

    const nextHour = new Date(previousHour);
    nextHour.setHours(nextHour.getHours() + 1);

    // Check if already aggregated
    const existingResult = await query(
      `SELECT id FROM traffic_metrics 
       WHERE airport_id = $1 AND timestamp = $2 AND period_type = 'hourly'`,
      [airportId, previousHour]
    );

    if (existingResult.rows.length > 0) {
      return; // Already aggregated
    }

    // Aggregate flight data for the hour
    const result = await query(
      `SELECT 
        COUNT(*) as movement_count,
        COUNT(*) FILTER (WHERE movement_type = 'arrival') as arrival_count,
        COUNT(*) FILTER (WHERE movement_type = 'departure') as departure_count,
        AVG(CASE 
          WHEN aircraft_category = 'light_jet' THEN 1
          WHEN aircraft_category = 'mid_jet' THEN 2
          WHEN aircraft_category = 'heavy_jet' THEN 3
          WHEN aircraft_category = 'turboprop' THEN 1.5
          ELSE 2
        END) as avg_aircraft_size
       FROM flight_movements 
       WHERE airport_id = $1 
       AND timestamp >= $2 
       AND timestamp < $3`,
      [airportId, previousHour, nextHour]
    );

    const data = result.rows[0];
    const movementCount = parseInt(data.movement_count) || 0;
    const arrivalCount = parseInt(data.arrival_count) || 0;
    const departureCount = parseInt(data.departure_count) || 0;
    const avgAircraftSize = parseFloat(data.avg_aircraft_size) || 2.0;

    // Calculate heat score for this hour
    const heatScore = await this.calculateHeatScore(airportId, previousHour);

    // Store aggregated metrics
    await query(
      `INSERT INTO traffic_metrics (
        airport_id, timestamp, period_type, movement_count, 
        arrival_count, departure_count, heat_score, avg_aircraft_size, peak_hour
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        airportId,
        previousHour,
        'hourly',
        movementCount,
        arrivalCount,
        departureCount,
        heatScore,
        avgAircraftSize,
        previousHour.getHours(),
      ]
    );

    console.log(`Aggregated hourly metrics for ${airportId} at ${previousHour.toISOString()}`);
  }

  // Aggregate daily metrics (run daily)
  private async aggregateDailyMetrics(airportId: string): Promise<void> {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);

    const today = new Date(yesterday);
    today.setDate(today.getDate() + 1);

    // Check if already aggregated
    const existingResult = await query(
      `SELECT id FROM traffic_metrics 
       WHERE airport_id = $1 AND timestamp = $2 AND period_type = 'daily'`,
      [airportId, yesterday]
    );

    if (existingResult.rows.length > 0) {
      return; // Already aggregated
    }

    // Aggregate hourly data into daily
    const result = await query(
      `SELECT 
        SUM(movement_count) as total_movements,
        SUM(arrival_count) as total_arrivals,
        SUM(departure_count) as total_departures,
        AVG(heat_score) as avg_heat_score,
        AVG(avg_aircraft_size) as avg_aircraft_size,
        MAX(heat_score) as max_heat_score,
        (SELECT peak_hour FROM traffic_metrics 
         WHERE airport_id = $1 AND DATE(timestamp) = DATE($2) 
         AND period_type = 'hourly' 
         ORDER BY movement_count DESC LIMIT 1) as peak_hour
       FROM traffic_metrics 
       WHERE airport_id = $1 
       AND DATE(timestamp) = DATE($2)
       AND period_type = 'hourly'`,
      [airportId, yesterday]
    );

    const data = result.rows[0];
    const totalMovements = parseInt(data.total_movements) || 0;
    const totalArrivals = parseInt(data.total_arrivals) || 0;
    const totalDepartures = parseInt(data.total_departures) || 0;
    const avgHeatScore = parseFloat(data.avg_heat_score) || 0;
    const avgAircraftSize = parseFloat(data.avg_aircraft_size) || 2.0;
    const peakHour = parseInt(data.peak_hour) || 12;

    // Store daily metrics
    await query(
      `INSERT INTO traffic_metrics (
        airport_id, timestamp, period_type, movement_count, 
        arrival_count, departure_count, heat_score, avg_aircraft_size, peak_hour
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        airportId,
        yesterday,
        'daily',
        totalMovements,
        totalArrivals,
        totalDepartures,
        avgHeatScore,
        avgAircraftSize,
        peakHour,
      ]
    );

    console.log(`Aggregated daily metrics for ${airportId} for ${yesterday.toDateString()}`);
  }

  // Get traffic patterns for analytics
  async getTrafficPatterns(
    airportId: string,
    type: 'weekly' | 'monthly' | 'yearly'
  ): Promise<any[]> {
    try {
      let groupBy: string;
      let interval: string;

      switch (type) {
        case 'weekly':
          groupBy = 'EXTRACT(DOW FROM timestamp), EXTRACT(HOUR FROM timestamp)';
          interval = '30 days';
          break;
        case 'monthly':
          groupBy = 'EXTRACT(DAY FROM timestamp)';
          interval = '12 months';
          break;
        case 'yearly':
          groupBy = 'EXTRACT(MONTH FROM timestamp)';
          interval = '5 years';
          break;
        default:
          throw new Error('Invalid pattern type');
      }

      const result = await query(
        `SELECT 
          ${groupBy} as period,
          AVG(movement_count) as avg_movements,
          MAX(movement_count) as max_movements,
          AVG(heat_score) as avg_heat_score,
          COUNT(*) as data_points
         FROM traffic_metrics 
         WHERE airport_id = $1 
         AND period_type = 'hourly'
         AND timestamp >= NOW() - INTERVAL '${interval}'
         GROUP BY ${groupBy}
         ORDER BY period`,
        [airportId]
      );

      return result.rows;
    } catch (error) {
      console.error('Error getting traffic patterns:', error);
      throw error;
    }
  }

  // Predict future traffic based on historical patterns
  async predictTraffic(airportId: string, targetDate: Date): Promise<TrafficMetrics[]> {
    try {
      const predictions: TrafficMetrics[] = [];
      const dayOfWeek = targetDate.getDay();

      // Get historical data for same day of week
      const historicalResult = await query(
        `SELECT 
          EXTRACT(HOUR FROM timestamp) as hour,
          AVG(movement_count) as avg_movements,
          AVG(heat_score) as avg_heat_score,
          STDDEV(movement_count) as stddev_movements
         FROM traffic_metrics 
         WHERE airport_id = $1 
         AND period_type = 'hourly'
         AND EXTRACT(DOW FROM timestamp) = $2
         AND timestamp >= NOW() - INTERVAL '90 days'
         GROUP BY EXTRACT(HOUR FROM timestamp)
         ORDER BY hour`,
        [airportId, dayOfWeek]
      );

      // Generate predictions for each hour
      for (let hour = 0; hour < 24; hour++) {
        const historicalData = historicalResult.rows.find(row => parseInt(row.hour) === hour);
        
        if (historicalData) {
          const predictedMovements = Math.round(parseFloat(historicalData.avg_movements));
          const predictedHeatScore = Math.round(parseFloat(historicalData.avg_heat_score) * 100) / 100;

          const predictedTimestamp = new Date(targetDate);
          predictedTimestamp.setHours(hour, 0, 0, 0);

          predictions.push({
            id: `predicted-${hour}`,
            airportId,
            timestamp: predictedTimestamp,
            periodType: 'hourly',
            movementCount: predictedMovements,
            arrivalCount: Math.round(predictedMovements * 0.5),
            departureCount: Math.round(predictedMovements * 0.5),
            heatScore: predictedHeatScore,
            avgAircraftSize: 2.0,
            peakHour: hour,
            createdAt: new Date(),
          });
        }
      }

      return predictions;
    } catch (error) {
      console.error('Error predicting traffic:', error);
      throw error;
    }
  }

  // Map database row to TrafficMetrics
  private mapTrafficMetricsFromDb(row: any): TrafficMetrics {
    return {
      id: row.id,
      airportId: row.airport_id,
      timestamp: row.timestamp,
      periodType: row.period_type,
      movementCount: row.movement_count,
      arrivalCount: row.arrival_count,
      departureCount: row.departure_count,
      heatScore: parseFloat(row.heat_score),
      avgAircraftSize: parseFloat(row.avg_aircraft_size),
      peakHour: row.peak_hour,
      createdAt: row.created_at,
    };
  }

  // Generate overview statistics
  async getOverviewStats(airportId: string, period: string = '24h'): Promise<any> {
    try {
      let interval: string;
      
      switch (period) {
        case '1h':
          interval = '1 hour';
          break;
        case '24h':
          interval = '24 hours';
          break;
        case '7d':
          interval = '7 days';
          break;
        case '30d':
          interval = '30 days';
          break;
        default:
          interval = '24 hours';
      }

      const result = await query(
        `SELECT 
          COUNT(*) as total_flights,
          COUNT(*) FILTER (WHERE timestamp >= NOW() - INTERVAL '24 hours') as today_flights,
          AVG(CASE 
            WHEN aircraft_category = 'light_jet' THEN 1
            WHEN aircraft_category = 'mid_jet' THEN 2
            WHEN aircraft_category = 'heavy_jet' THEN 3
            WHEN aircraft_category = 'turboprop' THEN 1.5
            ELSE 2
          END) as avg_aircraft_size,
          COUNT(DISTINCT tail_number) as unique_aircraft,
          COUNT(DISTINCT operator) as unique_operators
         FROM flight_movements 
         WHERE airport_id = $1 
         AND timestamp >= NOW() - INTERVAL '${interval}'`,
        [airportId]
      );

      // Get current heat score
      const currentHeatScore = await this.calculateHeatScore(airportId, new Date());

      return {
        totalFlights: parseInt(result.rows[0].total_flights),
        todayFlights: parseInt(result.rows[0].today_flights),
        currentHeatScore: Math.round(currentHeatScore * 100) / 100,
        avgAircraftSize: Math.round(parseFloat(result.rows[0].avg_aircraft_size) * 10) / 10,
        uniqueAircraft: parseInt(result.rows[0].unique_aircraft),
        uniqueOperators: parseInt(result.rows[0].unique_operators),
        period,
        lastUpdated: new Date(),
      };
    } catch (error) {
      console.error('Error getting overview stats:', error);
      throw error;
    }
  }
}
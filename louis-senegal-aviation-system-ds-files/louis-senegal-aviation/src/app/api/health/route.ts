import { NextRequest, NextResponse } from 'next/server';
import { checkDatabaseHealth, checkRedisHealth } from '@/lib/database';

export async function GET(request: NextRequest) {
  try {
    const [dbHealth, redisHealth] = await Promise.all([
      checkDatabaseHealth(),
      checkRedisHealth()
    ]);

    const status = dbHealth && redisHealth ? 200 : 503;
    
    return NextResponse.json({
      status: status === 200 ? 'healthy' : 'unhealthy',
      database: dbHealth,
      redis: redisHealth,
      timestamp: new Date().toISOString(),
      version: process.env.VERCEL_GIT_COMMIT_SHA?.substring(0, 7) || 'unknown',
      environment: process.env.NODE_ENV || 'development'
    }, { status });
  } catch (error) {
    return NextResponse.json({
      status: 'error',
      message: 'Health check failed',
      error: error.message,
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}
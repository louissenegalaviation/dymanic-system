'use client';

import { useState, useEffect } from 'react';
import Layout from '@/components/ui/Layout';

interface DashboardStats {
  totalFlights: number;
  todayFlights: number;
  currentHeatScore: number;
  avgAircraftSize: number;
  uniqueAircraft: number;
  uniqueOperators: number;
  period: string;
  lastUpdated: string;
}

interface CurrentPricing {
  serviceId: string;
  serviceName: string;
  category: string;
  basePrice: number;
  currentPrice: number;
  multiplier: number;
  currency: string;
  unit: string;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [pricing, setPricing] = useState<CurrentPricing[]>([]);
  const [selectedAirport, setSelectedAirport] = useState('');
  const [airports, setAirports] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadAirports();
  }, []);

  useEffect(() => {
    if (selectedAirport) {
      loadDashboardData();
    }
  }, [selectedAirport]);

  const loadAirports = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const response = await fetch('/api/airports', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setAirports(data.data);
          if (data.data.length > 0) {
            setSelectedAirport(data.data[0].id);
          }
        }
      }
    } catch (error) {
      console.error('Error loading airports:', error);
    }
  };

  const loadDashboardData = async () => {
    if (!selectedAirport) return;

    setIsLoading(true);
    setError('');

    try {
      const token = localStorage.getItem('accessToken');

      // Load traffic stats and pricing in parallel
      const [trafficResponse, pricingResponse] = await Promise.all([
        fetch(`/api/traffic/current?airport_id=${selectedAirport}`, {
          headers: { 'Authorization': `Bearer ${token}` },
        }),
        fetch(`/api/pricing/current?airport_id=${selectedAirport}`, {
          headers: { 'Authorization': `Bearer ${token}` },
        }),
      ]);

      if (trafficResponse.ok && pricingResponse.ok) {
        const [trafficData, pricingData] = await Promise.all([
          trafficResponse.json(),
          pricingResponse.json(),
        ]);

        if (trafficData.success) {
          setStats(trafficData.data.overview);
        }

        if (pricingData.success) {
          setPricing(pricingData.data.prices || []);
        }
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      setError('Failed to load dashboard data');
    } finally {
      setIsLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'XOF',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const getHeatScoreColor = (score: number) => {
    if (score >= 80) return 'text-red-600 bg-red-100';
    if (score >= 60) return 'text-orange-600 bg-orange-100';
    if (score >= 40) return 'text-yellow-600 bg-yellow-100';
    if (score >= 20) return 'text-blue-600 bg-blue-100';
    return 'text-gray-600 bg-gray-100';
  };

  const getMultiplierColor = (multiplier: number) => {
    if (multiplier > 1.2) return 'text-red-600 bg-red-100';
    if (multiplier > 1.0) return 'text-orange-600 bg-orange-100';
    if (multiplier < 0.9) return 'text-green-600 bg-green-100';
    return 'text-gray-600 bg-gray-100';
  };

  const selectedAirportData = airports.find(a => a.id === selectedAirport);

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
            <p className="text-gray-600 mt-1">
              Real-time aviation traffic and pricing overview
            </p>
          </div>

          {/* Airport Selector */}
          <div className="mt-4 sm:mt-0">
            <label htmlFor="airport" className="block text-sm font-medium text-gray-700 mb-1">
              Select Airport
            </label>
            <select
              id="airport"
              value={selectedAirport}
              onChange={(e) => setSelectedAirport(e.target.value)}
              className="form-input min-w-64"
            >
              {airports.map((airport) => (
                <option key={airport.id} value={airport.id}>
                  {airport.name} ({airport.icaoCode})
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-700">{error}</p>
          </div>
        )}

        {selectedAirportData && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="font-medium text-blue-900 mb-2">Current Airport</h3>
            <p className="text-blue-700">
              {selectedAirportData.name} - {selectedAirportData.city}, {selectedAirportData.country}
            </p>
            <p className="text-sm text-blue-600">
              ICAO: {selectedAirportData.icaoCode} | IATA: {selectedAirportData.iataCode || 'N/A'}
            </p>
          </div>
        )}

        {isLoading ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-600">Loading dashboard data...</p>
          </div>
        ) : (
          <>
            {/* Stats Grid */}
            {stats && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* Total Flights */}
                <div className="dashboard-card">
                  <div className="dashboard-card-header">
                    <div className="flex items-center">
                      <svg className="w-5 h-5 text-blue-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                      </svg>
                      <h3 className="dashboard-card-title">Total Flights</h3>
                    </div>
                  </div>
                  <div className="dashboard-card-value">{stats.totalFlights}</div>
                  <p className="text-sm text-gray-600">Last {stats.period}</p>
                </div>

                {/* Today's Flights */}
                <div className="dashboard-card">
                  <div className="dashboard-card-header">
                    <div className="flex items-center">
                      <svg className="w-5 h-5 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <h3 className="dashboard-card-title">Today</h3>
                    </div>
                  </div>
                  <div className="dashboard-card-value">{stats.todayFlights}</div>
                  <p className="text-sm text-gray-600">Flights today</p>
                </div>

                {/* Heat Score */}
                <div className="dashboard-card">
                  <div className="dashboard-card-header">
                    <div className="flex items-center">
                      <svg className="w-5 h-5 text-orange-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                      </svg>
                      <h3 className="dashboard-card-title">Heat Score</h3>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="dashboard-card-value">{stats.currentHeatScore}</div>
                    <div className={`px-2 py-1 rounded-full text-xs font-medium ${getHeatScoreColor(stats.currentHeatScore)}`}>
                      {stats.currentHeatScore >= 80 ? 'Very High' : 
                       stats.currentHeatScore >= 60 ? 'High' : 
                       stats.currentHeatScore >= 40 ? 'Medium' : 
                       stats.currentHeatScore >= 20 ? 'Low' : 'Very Low'}
                    </div>
                  </div>
                  <p className="text-sm text-gray-600">Current demand</p>
                </div>

                {/* Unique Aircraft */}
                <div className="dashboard-card">
                  <div className="dashboard-card-header">
                    <div className="flex items-center">
                      <svg className="w-5 h-5 text-purple-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                      </svg>
                      <h3 className="dashboard-card-title">Aircraft</h3>
                    </div>
                  </div>
                  <div className="dashboard-card-value">{stats.uniqueAircraft}</div>
                  <p className="text-sm text-gray-600">Unique registrations</p>
                </div>
              </div>
            )}

            {/* Current Pricing Overview */}
            <div className="grid lg:grid-cols-2 gap-6">
              {/* Pricing by Category */}
              <div className="dashboard-card">
                <div className="dashboard-card-header">
                  <h3 className="dashboard-card-title">Current Service Pricing</h3>
                  <span className="text-sm text-gray-500">
                    {pricing.length} services
                  </span>
                </div>

                <div className="space-y-3 max-h-96 overflow-y-auto custom-scrollbar">
                  {pricing.map((service) => (
                    <div key={service.serviceId} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-900 truncate">
                          {service.serviceName}
                        </p>
                        <p className="text-sm text-gray-600 capitalize">
                          {service.category.replace('_', ' ')}
                        </p>
                      </div>

                      <div className="flex items-center space-x-2 ml-4">
                        <div className="text-right">
                          <p className="font-semibold text-gray-900">
                            {formatCurrency(service.currentPrice)}
                          </p>
                          {service.multiplier !== 1.0 && (
                            <p className="text-xs text-gray-500 line-through">
                              {formatCurrency(service.basePrice)}
                            </p>
                          )}
                        </div>

                        {service.multiplier !== 1.0 && (
                          <div className={`px-2 py-1 rounded-full text-xs font-medium ${getMultiplierColor(service.multiplier)}`}>
                            {service.multiplier > 1.0 ? '+' : ''}{Math.round((service.multiplier - 1) * 100)}%
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {pricing.length === 0 && (
                  <div className="text-center py-6 text-gray-500">
                    No pricing data available
                  </div>
                )}
              </div>

              {/* Quick Actions */}
              <div className="dashboard-card">
                <div className="dashboard-card-header">
                  <h3 className="dashboard-card-title">Quick Actions</h3>
                </div>

                <div className="space-y-3">
                  <a
                    href="/dashboard/traffic"
                    className="flex items-center justify-between p-4 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors duration-200"
                  >
                    <div className="flex items-center">
                      <svg className="w-5 h-5 text-blue-600 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                      </svg>
                      <div>
                        <p className="font-medium text-blue-900">View Live Traffic</p>
                        <p className="text-sm text-blue-600">Real-time flight monitoring</p>
                      </div>
                    </div>
                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </a>

                  <a
                    href="/dashboard/heatmap"
                    className="flex items-center justify-between p-4 bg-orange-50 hover:bg-orange-100 rounded-lg transition-colors duration-200"
                  >
                    <div className="flex items-center">
                      <svg className="w-5 h-5 text-orange-600 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                      </svg>
                      <div>
                        <p className="font-medium text-orange-900">Heat Map Calendar</p>
                        <p className="text-sm text-orange-600">Traffic patterns analysis</p>
                      </div>
                    </div>
                    <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </a>

                  <a
                    href="/dashboard/pricing"
                    className="flex items-center justify-between p-4 bg-green-50 hover:bg-green-100 rounded-lg transition-colors duration-200"
                  >
                    <div className="flex items-center">
                      <svg className="w-5 h-5 text-green-600 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                      </svg>
                      <div>
                        <p className="font-medium text-green-900">Manage Pricing</p>
                        <p className="text-sm text-green-600">Rules and rate adjustments</p>
                      </div>
                    </div>
                    <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </a>
                </div>
              </div>
            </div>

            {/* Last Updated */}
            {stats && (
              <div className="text-center text-sm text-gray-500">
                Last updated: {new Date(stats.lastUpdated).toLocaleString()}
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}
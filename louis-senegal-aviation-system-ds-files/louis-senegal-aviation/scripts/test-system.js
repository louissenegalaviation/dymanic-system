#!/usr/bin/env node

/**
 * Louis Senegal Aviation - System Test Script
 * This script tests all major system components and API endpoints
 */

const https = require('https');
const http = require('http');

class SystemTester {
  constructor(baseUrl = 'http://localhost:3000') {
    this.baseUrl = baseUrl;
    this.accessToken = null;
    this.testResults = [];
  }

  async makeRequest(path, method = 'GET', body = null, headers = {}) {
    return new Promise((resolve, reject) => {
      const url = new URL(path, this.baseUrl);
      const isHttps = url.protocol === 'https:';
      const client = isHttps ? https : http;

      const defaultHeaders = {
        'Content-Type': 'application/json',
        'User-Agent': 'LSA-System-Tester/1.0',
      };

      if (this.accessToken) {
        defaultHeaders['Authorization'] = `Bearer ${this.accessToken}`;
      }

      const options = {
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: url.pathname + url.search,
        method,
        headers: { ...defaultHeaders, ...headers },
        timeout: 30000,
      };

      const req = client.request(options, (res) => {
        let data = '';
        
        res.on('data', (chunk) => {
          data += chunk;
        });
        
        res.on('end', () => {
          try {
            const jsonData = data ? JSON.parse(data) : {};
            resolve({
              status: res.statusCode,
              headers: res.headers,
              data: jsonData,
              raw: data,
            });
          } catch (error) {
            resolve({
              status: res.statusCode,
              headers: res.headers,
              data: null,
              raw: data,
            });
          }
        });
      });

      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Request timeout'));
      });

      if (body) {
        req.write(typeof body === 'string' ? body : JSON.stringify(body));
      }

      req.end();
    });
  }

  log(message, type = 'info') {
    const timestamp = new Date().toISOString();
    const colors = {
      info: '\x1b[36m',
      success: '\x1b[32m', 
      warning: '\x1b[33m',
      error: '\x1b[31m',
      reset: '\x1b[0m',
    };

    console.log(`${colors[type]}[${type.toUpperCase()}]${colors.reset} ${timestamp} - ${message}`);
  }

  async test(name, testFn) {
    this.log(`Testing: ${name}`);
    const startTime = Date.now();
    
    try {
      await testFn();
      const duration = Date.now() - startTime;
      this.log(`✅ ${name} - PASSED (${duration}ms)`, 'success');
      this.testResults.push({ name, status: 'PASSED', duration, error: null });
    } catch (error) {
      const duration = Date.now() - startTime;
      this.log(`❌ ${name} - FAILED: ${error.message}`, 'error');
      this.testResults.push({ name, status: 'FAILED', duration, error: error.message });
    }
  }

  async testHealthCheck() {
    const response = await this.makeRequest('/api/health');
    if (response.status !== 200) {
      throw new Error(`Health check failed with status ${response.status}`);
    }
    if (!response.data.status || response.data.status !== 'healthy') {
      throw new Error(`System is not healthy: ${JSON.stringify(response.data)}`);
    }
  }

  async testAuthentication() {
    // Test with demo credentials
    const loginData = {
      email: 'admin@louissenegalaviation.com',
      password: 'admin123'
    };

    const response = await this.makeRequest('/api/auth/login', 'POST', loginData);
    
    if (response.status !== 200) {
      throw new Error(`Login failed with status ${response.status}: ${response.raw}`);
    }

    if (!response.data.success || !response.data.data.accessToken) {
      throw new Error(`Login response invalid: ${JSON.stringify(response.data)}`);
    }

    // Store token for subsequent tests
    this.accessToken = response.data.data.accessToken;
    this.log('Authentication token obtained', 'success');
  }

  async testUserProfile() {
    if (!this.accessToken) {
      throw new Error('No access token available');
    }

    const response = await this.makeRequest('/api/auth/me');
    
    if (response.status !== 200) {
      throw new Error(`Profile fetch failed with status ${response.status}`);
    }

    if (!response.data.success || !response.data.data.email) {
      throw new Error(`Profile data invalid: ${JSON.stringify(response.data)}`);
    }
  }

  async testAirports() {
    const response = await this.makeRequest('/api/airports');
    
    if (response.status !== 200) {
      throw new Error(`Airports fetch failed with status ${response.status}`);
    }

    if (!response.data.success || !Array.isArray(response.data.data)) {
      throw new Error(`Airports data invalid: ${JSON.stringify(response.data)}`);
    }

    if (response.data.data.length === 0) {
      throw new Error('No airports found in database');
    }

    return response.data.data[0]; // Return first airport for other tests
  }

  async testTrafficData(airport) {
    const response = await this.makeRequest(`/api/traffic/current?airport_id=${airport.id}`);
    
    if (response.status !== 200) {
      throw new Error(`Traffic data fetch failed with status ${response.status}`);
    }

    if (!response.data.success) {
      throw new Error(`Traffic data invalid: ${JSON.stringify(response.data)}`);
    }
  }

  async testPricingData(airport) {
    const response = await this.makeRequest(`/api/pricing/current?airport_id=${airport.id}`);
    
    if (response.status !== 200) {
      throw new Error(`Pricing data fetch failed with status ${response.status}`);
    }

    if (!response.data.success) {
      throw new Error(`Pricing data invalid: ${JSON.stringify(response.data)}`);
    }
  }

  async testHeatMapData(airport) {
    const currentDate = new Date();
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth() + 1;

    const response = await this.makeRequest(
      `/api/traffic/heatmap?airport_id=${airport.id}&year=${year}&month=${month}`
    );
    
    if (response.status !== 200) {
      throw new Error(`Heat map data fetch failed with status ${response.status}`);
    }

    if (!response.data.success || !response.data.data.calendar) {
      throw new Error(`Heat map data invalid: ${JSON.stringify(response.data)}`);
    }
  }

  async testFlightData(airport) {
    const response = await this.makeRequest(`/api/flights/live?airport_id=${airport.id}&limit=10`);
    
    if (response.status !== 200) {
      throw new Error(`Flight data fetch failed with status ${response.status}`);
    }

    if (!response.data.success || !Array.isArray(response.data.data)) {
      throw new Error(`Flight data invalid: ${JSON.stringify(response.data)}`);
    }
  }

  async testStaticPages() {
    // Test home page
    const homeResponse = await this.makeRequest('/');
    if (homeResponse.status !== 200) {
      throw new Error(`Home page failed with status ${homeResponse.status}`);
    }

    // Test login page
    const loginResponse = await this.makeRequest('/login');
    if (loginResponse.status !== 200) {
      throw new Error(`Login page failed with status ${loginResponse.status}`);
    }
  }

  async runAllTests() {
    this.log('🚀 Starting Louis Senegal Aviation System Tests', 'info');
    this.log(`Base URL: ${this.baseUrl}`, 'info');
    console.log('');

    let airport = null;

    // Core system tests
    await this.test('Health Check', () => this.testHealthCheck());
    await this.test('Static Pages', () => this.testStaticPages());
    await this.test('Authentication', () => this.testAuthentication());
    await this.test('User Profile', () => this.testUserProfile());
    
    // Data tests
    await this.test('Airports Data', async () => {
      airport = await this.testAirports();
    });

    if (airport) {
      await this.test('Traffic Data', () => this.testTrafficData(airport));
      await this.test('Pricing Data', () => this.testPricingData(airport));
      await this.test('Heat Map Data', () => this.testHeatMapData(airport));
      await this.test('Flight Data', () => this.testFlightData(airport));
    }

    // Generate report
    this.generateReport();
  }

  generateReport() {
    console.log('');
    console.log('='.repeat(60));
    console.log('📊 TEST REPORT');
    console.log('='.repeat(60));

    const passed = this.testResults.filter(r => r.status === 'PASSED');
    const failed = this.testResults.filter(r => r.status === 'FAILED');
    
    console.log(`Total Tests: ${this.testResults.length}`);
    console.log(`Passed: ${passed.length}`);
    console.log(`Failed: ${failed.length}`);
    console.log(`Success Rate: ${((passed.length / this.testResults.length) * 100).toFixed(1)}%`);
    console.log('');

    if (failed.length > 0) {
      console.log('❌ FAILED TESTS:');
      failed.forEach(test => {
        console.log(`  - ${test.name}: ${test.error}`);
      });
      console.log('');
    }

    console.log('✅ PASSED TESTS:');
    passed.forEach(test => {
      console.log(`  - ${test.name} (${test.duration}ms)`);
    });
    console.log('');

    const avgDuration = this.testResults.reduce((sum, test) => sum + test.duration, 0) / this.testResults.length;
    console.log(`Average Response Time: ${avgDuration.toFixed(0)}ms`);
    console.log('');

    if (failed.length === 0) {
      this.log('🎉 ALL TESTS PASSED! System is working correctly.', 'success');
    } else {
      this.log(`⚠️  ${failed.length} tests failed. Please review the issues above.`, 'warning');
      process.exit(1);
    }
  }
}

// Run tests
async function main() {
  const baseUrl = process.argv[2] || 'http://localhost:3000';
  const tester = new SystemTester(baseUrl);
  
  try {
    await tester.runAllTests();
  } catch (error) {
    console.error('Test runner failed:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = SystemTester;
#!/usr/bin/env node

/**
 * Louis Senegal Aviation - Database Migration Script
 * This script sets up the database schema and runs migrations
 */

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

async function runMigrations() {
  // Load environment variables
  require('dotenv').config({ path: '.env.local' });

  if (!process.env.DATABASE_URL) {
    console.error('❌ DATABASE_URL environment variable is required');
    process.exit(1);
  }

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  });

  try {
    console.log('🔗 Connecting to database...');
    const client = await pool.connect();
    
    console.log('✅ Database connected successfully');

    // Check if TimescaleDB extension exists
    console.log('🔍 Checking for TimescaleDB extension...');
    const extensionCheck = await client.query(
      "SELECT * FROM pg_extension WHERE extname = 'timescaledb'"
    );

    if (extensionCheck.rows.length === 0) {
      console.log('📦 Installing TimescaleDB extension...');
      await client.query('CREATE EXTENSION IF NOT EXISTS timescaledb;');
      console.log('✅ TimescaleDB extension installed');
    } else {
      console.log('✅ TimescaleDB extension already installed');
    }

    // Run main schema
    console.log('📋 Running database schema...');
    const schemaPath = path.join(__dirname, '../database/schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    
    // Split schema into individual statements and execute
    const statements = schema
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'));

    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      if (statement) {
        try {
          await client.query(statement + ';');
          console.log(`✅ Statement ${i + 1}/${statements.length} executed`);
        } catch (error) {
          // Some statements might fail if they already exist, that's ok
          if (error.message.includes('already exists')) {
            console.log(`⚠️  Statement ${i + 1}/${statements.length} - already exists`);
          } else {
            console.error(`❌ Statement ${i + 1}/${statements.length} failed:`, error.message);
            throw error;
          }
        }
      }
    }

    console.log('✅ Database schema applied successfully');

    // Check if migrations directory exists
    const migrationsDir = path.join(__dirname, '../database/migrations');
    if (fs.existsSync(migrationsDir)) {
      console.log('📁 Running additional migrations...');
      
      const migrationFiles = fs.readdirSync(migrationsDir)
        .filter(file => file.endsWith('.sql'))
        .sort();

      for (const file of migrationFiles) {
        console.log(`🔄 Running migration: ${file}`);
        const migrationPath = path.join(migrationsDir, file);
        const migration = fs.readFileSync(migrationPath, 'utf8');
        
        await client.query(migration);
        console.log(`✅ Migration ${file} completed`);
      }
    }

    // Verify core tables exist
    console.log('🔍 Verifying table creation...');
    const tableCheck = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);

    const expectedTables = [
      'users', 'airports', 'flight_movements', 'traffic_metrics',
      'services', 'pricing_rules', 'pricing_history', 'service_bookings',
      'notifications', 'notification_preferences', 'system_config'
    ];

    const actualTables = tableCheck.rows.map(row => row.table_name);
    
    console.log('📊 Created tables:');
    actualTables.forEach(table => {
      console.log(`  ✅ ${table}`);
    });

    const missingTables = expectedTables.filter(table => !actualTables.includes(table));
    if (missingTables.length > 0) {
      console.error('❌ Missing tables:', missingTables);
      throw new Error('Some required tables were not created');
    }

    // Verify TimescaleDB hypertables
    console.log('🔍 Verifying hypertables...');
    const hypertableCheck = await client.query(`
      SELECT hypertable_name 
      FROM timescaledb_information.hypertables
    `);

    const hypertables = hypertableCheck.rows.map(row => row.hypertable_name);
    console.log('⏰ TimescaleDB hypertables:');
    hypertables.forEach(table => {
      console.log(`  ✅ ${table}`);
    });

    client.release();
    console.log('🎉 Database migration completed successfully!');

  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  runMigrations();
}

module.exports = runMigrations;
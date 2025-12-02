#!/usr/bin/env node

/**
 * Louis Senegal Aviation - Database Seeding Script
 * This script populates the database with sample data
 */

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

async function seedDatabase() {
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

    // Check if data already exists
    console.log('🔍 Checking for existing data...');
    const userCheck = await client.query('SELECT COUNT(*) FROM users');
    const userCount = parseInt(userCheck.rows[0].count);

    if (userCount > 0) {
      console.log(`⚠️  Found ${userCount} existing users`);
      
      const readline = require('readline');
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
      });

      const answer = await new Promise(resolve => {
        rl.question('Do you want to continue and add more sample data? (y/n): ', resolve);
      });
      rl.close();

      if (answer.toLowerCase() !== 'y' && answer.toLowerCase() !== 'yes') {
        console.log('❌ Seeding cancelled by user');
        return;
      }
    }

    // Run seed data
    console.log('🌱 Seeding database with sample data...');
    const seedPath = path.join(__dirname, '../database/seed.sql');
    const seedData = fs.readFileSync(seedPath, 'utf8');
    
    // Split seed data into individual statements and execute
    const statements = seedData
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'));

    console.log(`📋 Executing ${statements.length} seed statements...`);

    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      if (statement) {
        try {
          await client.query(statement + ';');
          
          // Show progress for longer operations
          if (i % 10 === 0 || i === statements.length - 1) {
            console.log(`✅ Progress: ${i + 1}/${statements.length} statements executed`);
          }
        } catch (error) {
          // Some statements might fail if data already exists, that's usually ok
          if (error.message.includes('duplicate key') || 
              error.message.includes('already exists') ||
              error.message.includes('violates unique constraint')) {
            console.log(`⚠️  Statement ${i + 1} - data already exists, skipping`);
          } else {
            console.error(`❌ Statement ${i + 1} failed:`, error.message);
            console.log(`Statement: ${statement.substring(0, 100)}...`);
            // Don't throw error, continue with other statements
          }
        }
      }
    }

    // Verify seeded data
    console.log('🔍 Verifying seeded data...');
    
    const checks = [
      { table: 'users', description: 'Users' },
      { table: 'airports', description: 'Airports' },
      { table: 'services', description: 'Services' },
      { table: 'pricing_rules', description: 'Pricing Rules' },
      { table: 'flight_movements', description: 'Flight Movements' },
      { table: 'traffic_metrics', description: 'Traffic Metrics' },
    ];

    for (const check of checks) {
      const result = await client.query(`SELECT COUNT(*) FROM ${check.table}`);
      const count = parseInt(result.rows[0].count);
      console.log(`  ✅ ${check.description}: ${count} records`);
    }

    // Create default admin if none exists
    console.log('👤 Checking for admin user...');
    const adminCheck = await client.query(
      "SELECT COUNT(*) FROM users WHERE email = 'admin@louissenegalaviation.com'"
    );
    const adminCount = parseInt(adminCheck.rows[0].count);

    if (adminCount === 0) {
      console.log('👤 Creating default admin user...');
      
      // Hash password (admin123)
      const bcrypt = require('bcryptjs');
      const hashedPassword = await bcrypt.hash('admin123', 12);
      
      await client.query(`
        INSERT INTO users (email, password_hash, first_name, last_name, role, company_name) 
        VALUES ($1, $2, $3, $4, $5, $6)
      `, [
        'admin@louissenegalaviation.com',
        hashedPassword,
        'System',
        'Administrator',
        'admin',
        'Louis Senegal Aviation'
      ]);

      console.log('✅ Default admin user created');
      console.log('📧 Email: admin@louissenegalaviation.com');
      console.log('🔑 Password: admin123 (PLEASE CHANGE THIS!)');
    } else {
      console.log('✅ Admin user already exists');
    }

    // Display sample credentials
    console.log('');
    console.log('🔐 SAMPLE CREDENTIALS:');
    console.log('════════════════════════════════════════');
    console.log('Admin:     admin@louissenegalaviation.com / admin123');
    console.log('Operator:  operator@louissenegalaviation.com / admin123');
    console.log('Viewer:    viewer@example.com / admin123');
    console.log('');
    console.log('⚠️  IMPORTANT: Change these passwords in production!');

    client.release();
    console.log('🎉 Database seeding completed successfully!');

  } catch (error) {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  seedDatabase();
}

module.exports = seedDatabase;
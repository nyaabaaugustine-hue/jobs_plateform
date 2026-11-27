import dotenv from 'dotenv';
dotenv.config();

import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

async function testConnection() {
  try {
    const pong = await redis.ping();
    console.log('✅ Redis connected! PONG:', pong);
    process.exit(0);
  } catch (error) {
    console.error('❌ Redis connection failed:', error);
    process.exit(1);
  }
}

testConnection();
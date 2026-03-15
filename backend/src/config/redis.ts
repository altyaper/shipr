import IORedis from "ioredis";

export const redisConfig = {
  host: process.env.REDIS_HOST || "localhost",
  port: parseInt(process.env.REDIS_PORT || "6379", 10),
  password: process.env.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: null as null, // Required by BullMQ
};

const redisConnection = new IORedis(redisConfig);

export async function testRedisConnection(): Promise<void> {
  await redisConnection.ping();
}

export default redisConnection;

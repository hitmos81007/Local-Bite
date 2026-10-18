/**
 * LocalBite Background Queue Worker Process
 * Consumes BullMQ queues for order timeouts, outbox events, and notifications.
 */

async function main() {
  console.log('LocalBite Worker process initialized');

  // Handle graceful shutdown signals
  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}, shutting down workers gracefully...`);
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  console.error('Fatal error in worker process:', err);
  process.exit(1);
});

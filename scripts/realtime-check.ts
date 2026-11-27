/**
 * End-to-end Realtime proof: seals a deterministic query with the branch
 * secret, opens the direct WebSocket subscription, waits for its first rows,
 * then closes cleanly.
 */
import 'dotenv/config';
import { activeJobsQuery, createNeonRealtime } from '../src/lib/neon-realtime';

async function main(): Promise<void> {
  const realtime = createNeonRealtime();

  try {
    const subscription = await realtime.subscribe(activeJobsQuery(3));
    await subscription.awaitRows((rows) => rows.length > 0, 30_000);

    const snapshot = subscription.getSnapshot();
    console.log(
      JSON.stringify(
        {
          ok: true,
          status: snapshot.status,
          rows: (snapshot.data ?? []).map((row) => ({
            id: row.id,
            title: row.title,
            location: row.location,
          })),
        },
        null,
        2,
      ),
    );
    subscription.unsubscribe();
  } finally {
    realtime.close();
  }
}

main().catch((error) => {
  console.error('[realtime-check] failed:', error);
  process.exitCode = 1;
});

import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }

  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Boot-time env validation (FAULT_TOLERANCE_PLAN.md §6.4): a missing
    // critical variable fails the process with a clear message instead of a
    // 500 on the first request; feature variables only warn.
    const { validateEnv } = await import("./lib/env");
    try {
      validateEnv();
    } catch (error) {
      // Rethrow after Sentry had a chance to capture: on the serverless
      // platform this fails the cold start fast and visibly.
      throw error;
    }

    // Process-level safety net (FAULT_TOLERANCE_PLAN.md §6.3): an unhandled
    // rejection or uncaught exception is logged and reported before exit
    // instead of disappearing with the isolate.
    process.on("unhandledRejection", (reason) => {
      console.error("[process] Unhandled rejection:", reason);
      Sentry.captureException(reason);
    });
    process.on("uncaughtException", (error) => {
      console.error("[process] Uncaught exception:", error);
      Sentry.captureException(error);
    });

    // Graceful shutdown: stop taking work, flush error reports, close the
    // database socket. Keeps Render/Vercel rollouts from truncating in-flight
    // requests or losing buffered Sentry events.
    let shuttingDown = false;
    const shutdown = async (signal: string) => {
      if (shuttingDown) return;
      shuttingDown = true;
      console.info(`[process] ${signal} received — shutting down gracefully`);
      try {
        await Sentry.flush(2_000);
      } catch {
        // Flushing is best-effort; never block shutdown on it.
      }
      try {
        const { closeDb } = await import("./db");
        await closeDb();
      } catch (error) {
        console.error("[process] Error while closing the database:", error);
      }
      process.exit(0);
    };
    process.on("SIGTERM", () => void shutdown("SIGTERM"));
    process.on("SIGINT", () => void shutdown("SIGINT"));
  }
}

// Capture errors from Server Components, middleware, and proxies.
// (onRequestError requires Next.js 15+; this project is on 14, so omitted.)

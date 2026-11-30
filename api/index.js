const express = require('express');
const app = express();
const port = 8000;

app.get('/api/health', (req, res) => {
  res.status(200).json({"msg": "ok"});
});

async function main() {
    app.listen(port, "0.0.0.0", (e) => {
        console.log(`[*] App listening on port ${port}`);
    });
    app.once("error", (e) => {
        console.error("[-] Failed to start.");
        process.exit(1);
    });

    let stopping = false;

    const shutdown = async (signal) => {
        if (stopping)
            return;
        stopping = true;
        console.log(`[*] ${signal} received, shutting down.`);
        process.exit(0);
    };

    const crash = async (err, origin) => {
        if (stopping)
            return process.exit(1);
        stopping = true;
        console.error(`[-] ${origin}:`, err);
        process.exit(1);
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("uncaughtException", (err) => crash(err, "uncaughtException"));
    process.on("unhandledRejection", (err) => crash(err, "unhandledRejection"));
}

main()
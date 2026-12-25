import { defineConfig, devices } from "@playwright/test";

// Own ports and a fresh in-memory API, so a running dev server does not affect the result.
const API_PORT = 4100;
const WEB_PORT = 3100;
const apiUrl = `http://localhost:${API_PORT}`;
const webUrl = `http://localhost:${WEB_PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: { baseURL: webUrl, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "node server.js",
      cwd: "booking-api",
      url: `${apiUrl}/api/health`,
      env: { PORT: String(API_PORT), DB_FILE: ":memory:", LOG_LEVEL: "warn" },
    },
    {
      command: `npm run build && npm start -- -p ${WEB_PORT}`,
      url: webUrl,
      timeout: 180_000,
      env: {
        API_BASE_URL: apiUrl,
        NEXTAUTH_URL: webUrl,
        NEXTAUTH_SECRET: "playwright-only-secret",
        LOG_LEVEL: "warn",
      },
    },
  ],
});

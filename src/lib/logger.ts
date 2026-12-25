import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  base: { service: "sehat-desk-web" },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: ["password", "accessToken", "authorization", "cookie"],
});

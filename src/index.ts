import "dotenv/config";
import { OpenRouter } from "./libs/openRouter";
import { Waha } from "./libs/waha";
import { BullMQ } from "./libs/bullMQ";

import express, { Request, Response, NextFunction } from "express";
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);

const app = express();
const PORT = process.env.SERVER_PORT || 4000;

const waha = new Waha();
const openRouter = new OpenRouter();
const bull = new BullMQ(openRouter, waha);

// Middleware
app.use(express.json());
app.use(express.static("public"));
app.use(express.urlencoded({ extended: true }));

// Routes
app.get("/", (_req: Request, res: Response) => {
  res.json({ message: "Hello World!" });
});

// Health check endpoint
app.get("/health", (_req: Request, res: Response) => {
  res.status(200).json({ status: "OK", timestamp: new Date().toISOString() });
});

app.post("/send-message", async (_req: Request, res: Response) => {
  const { message, phoneNumber, reply_to } = _req.body;
  if (!message || !phoneNumber || !reply_to) {
    return res
      .status(400)
      .json({ error: "Message and phone number and reply_to are required" });
  }
  const apiKeyHeader = _req.headers["x-api-key"] as string;
  if (!apiKeyHeader) {
    return res.status(400).json({ error: "API key is required" });
  }

  const response = await waha.sendMessage({
    message,
    reply_to,
  });
  if (!response.success) {
    console.error("response: ", response.error);
    return res.status(400).json({ error: "Failed to send message" });
  }

  console.error("response: ", response.message);
  return res.status(200).json({ response: "Message sent successfully" });
});

app.post("/receive-message", async (_req: Request, res: Response) => {
  const { payload, event } = _req.body;
  if (event !== "message" && event !== "message.any") {
    return res.status(200).json({ message: "Message received" });
  }
  if (!payload) {
    console.log("No payload in request body");
    return res.status(400).json({ error: "Payload is required" });
  }
  const { body } = payload;
  if (!body) {
    // console.log("No body in payload");
    return res.status(400).json({ error: "Body is required" });
  }
  if (!payload.fromMe) {
    return res.status(200).json({ message: "Message is not mine" });
  }

  console.log("\n\n=== WEBHOOK RECEIVED ===");
  // console.log("Headers:", _req.headers);
  // console.log("Body:", _req.body);
  // console.log("Query:", _req.query);
  console.log("fromMe? ", payload.fromMe);
  console.log("Message body: ", body);

  if (body.includes("!hello")) {
    console.log("bot:hello");
    await waha.sendMessage({
      message: `Hello world from reply message (${new Date().toISOString()})`,
      reply_to: payload.id,
    });
    // console.log("reply response : ", await response.json());
  } else if (body.includes("!ask")) {
    console.log("bot:ask");
    const messageParsed = body.replace("!ask ", "");

    try {
      bull.insertJob({ message: messageParsed, reply_to: payload.id });
    } catch (e) {
      console.error("Bull queue not worked");
      return res.status(400).json({ error: "Failed to generate your message" });
    }
  }

  console.log("=== WEBHOOK PROCESSED ===");
  return res.status(200).json({ message: "Message received" });
});

app.post("/ask-ai", async (_req: Request, res: Response) => {
  const { message } = _req.body;
  if (!message) {
    console.log("Missing message field");
    return res.status(400).json({ error: "Message is required" });
  }

  const { success, content } = await openRouter.chatCompletion({
    message: message,
  });

  if (!success || !content) {
    console.error("Unable to generate Open Router response");
    return res
      .status(400)
      .json({ error: "Unable to generate Open Router response" });
  }

  console.log("AI Response: ", content);
  return res.status(200).json({ response: content });
});

app.post("/create-checkout-session", async (_req, res) => {
  const session = await stripe.checkout.sessions.create({
    line_items: [
      {
        // Provide the exact Price ID (for example, price_1234) of the product you want to sell
        price: "price_1S5W5J4c7AtZ4haFOA5QzCNz",
        quantity: 1,
      },
    ],
    mode: "payment",
    success_url: `http://localhost:4000/success.html`,
    cancel_url: `http://localhost:4000/cancel.html`,
  });

  res.redirect(303, session.url);
});

// 404 handler
app.use("*", (_req: Request, res: Response) => {
  res.status(404).json({ error: "Route not found" });
});

// Error handling middleware
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error("Error:", err);
  res.status(500).json({ error: "Internal server error" });
});

// Start server
app.listen(PORT as number, "0.0.0.0", () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`Server bound to all interfaces (0.0.0.0:${PORT})`);
  console.log(`Hello World endpoint: http://localhost:${PORT}/`);
  console.log(`Webhook endpoint: http://localhost:${PORT}/receive-message`);
});

export default app;

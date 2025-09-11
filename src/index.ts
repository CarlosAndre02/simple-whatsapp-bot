import "dotenv/config";
import { OpenRouter } from "./libs/openRouter";
import { Waha } from "./libs/waha";
import { BullMQ } from "./libs/bullMQ";
import { seedSubscriptionsTable } from "./database/scripts/seedSubscriptionsTable";

import express, { Request, Response, NextFunction } from "express";
import { db } from "./database/connection";
import { subscriptionsTable } from "./database/schema";
export const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);

const app = express();
const PORT = process.env.SERVER_PORT || 4000;

seedSubscriptionsTable();
const waha = new Waha();
const openRouter = new OpenRouter();
const bull = new BullMQ(openRouter, waha);

// Middleware
app.use(express.static("public"));
app.use(express.urlencoded({ extended: true }));

// JSON middleware for all routes except webhook
app.use((req, res, next) => {
  if (req.path === "/webhook") {
    return next();
  }
  express.json()(req, res, next);
});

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

  if (body[0] !== "!") {
    return res.status(200).json({ message: "Message received" });
  }

  console.log("\n\n=== WEBHOOK RECEIVED ===");
  // console.log("Headers:", _req.headers);
  // console.log("Body:", _req.body);
  // console.log("Query:", _req.query);
  console.log("fromMe? ", payload.fromMe);
  console.log("Message body: ", body);

  // Extract command from message body
  const command = body.split(" ")[0];

  switch (command) {
    case "!hello": {
      console.log("bot:hello");
      await waha.sendMessage({
        message: `Hello world from reply message (${new Date().toISOString()})`,
        reply_to: payload.id,
      });
      break;
    }

    case "!ask": {
      console.log("bot:ask");
      const messageParsed = body.replace("!ask ", "");

      try {
        bull.insertJob({ message: messageParsed, reply_to: payload.id });
      } catch (e) {
        console.error("Bull queue not worked");
        return res
          .status(400)
          .json({ error: "Failed to generate your message" });
      }
      break;
    }

    case "!inscricoes": {
      const data = await db.select().from(subscriptionsTable);

      const { success, content } = await openRouter.getSubscriptionsDetailed(
        data
      );

      if (!success || !content) {
        console.error("Unable to generate Open Router response");
        return res
          .status(400)
          .json({ error: "Unable to generate Open Router response" });
      }

      console.log("inscrições content: ", content);

      await waha.sendMessage({
        message: content,
        reply_to: payload.id,
      });

      break;
    }

    case "!assinar": {
      const data = await db.select().from(subscriptionsTable);

      const messageParsed2 = body.replace("!assinar ", "");
      const { success, content } = (await openRouter.getSubscriptionInJson(
        messageParsed2
      )) as any;

      if (!success || !content) {
        console.error("Unable to generate Open Router response");
        return res
          .status(400)
          .json({ error: "Unable to generate Open Router response" });
      }

      const contentParsed = JSON.parse(content);
      console.log("content vindo do open router: ", contentParsed.subscription);

      const subscriptionSelected = data.find((el) =>
        el.subscription.includes(contentParsed.subscription)
      );
      console.log("subscription selected: ", subscriptionSelected);

      if (!subscriptionSelected) {
        console.log("Didn't find subscription for match");
        await waha.sendMessage({
          message: "Não foi possível achar nenhuma assinatura relacionada.",
          reply_to: payload.id,
        });
        return res
          .status(400)
          .json({ error: "Didn't find subscription for match" });
      }

      const session = await stripe.checkout.sessions.create({
        billing_address_collection: "auto",
        line_items: [
          {
            price: subscriptionSelected.priceId,
            // For usage-based billing, don't pass quantity
            quantity: 1,
          },
        ],
        mode: "subscription",
        success_url: `http://localhost:4000/success-subscription.html?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `http://localhost:4000/cancel-subscription.html`,
      });
      if (!session) {
        console.log("Unable to get stripe response");
        return res.status(400).json({ error: "Unable to get stripe response" });
      }

      await waha.sendMessage({
        message: `Segue o link para assinatura: ${session.url}`,
        reply_to: payload.id,
      });
    }

    default:
      // No recognized command, do nothing
      break;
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

  const { success, content } = await openRouter.getSupportChatCompletion({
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

app.post("/create-checkout-subscription-session", async (req, res) => {
  const prices = await stripe.prices.list({
    lookup_keys: [req.body.lookup_key],
    expand: ["data.product"],
  });
  const session = await stripe.checkout.sessions.create({
    billing_address_collection: "auto",
    line_items: [
      {
        price: prices.data[0].id,
        // For usage-based billing, don't pass quantity
        quantity: 1,
      },
    ],
    mode: "subscription",
    success_url: `http://localhost:4000/success-subscription.html?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `http://localhost:4000/cancel-subscription.html`,
  });

  res.redirect(303, session.url);
});

app.post("/create-portal-session", async (req, res) => {
  // For demonstration purposes, we're using the Checkout session to retrieve the customer ID.
  // Typically this is stored alongside the authenticated user in your database.
  const { session_id } = req.body;
  const checkoutSession = await stripe.checkout.sessions.retrieve(session_id);

  // This is the url to which the customer will be redirected when they're done
  // managing their billing with the portal.
  const returnUrl = "http://localhost:4000/cancel.html";

  const portalSession = await stripe.billingPortal.sessions.create({
    customer: checkoutSession.customer,
    return_url: returnUrl,
  });

  res.redirect(303, portalSession.url);
});

app.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  (request, response) => {
    let event = request.body;
    // Replace this endpoint secret with your endpoint's unique secret
    // If you are testing with the CLI, find the secret by running 'stripe listen'
    // If you are using an endpoint defined with the API or dashboard, look in your webhook settings
    // at https://dashboard.stripe.com/webhooks
    const endpointSecret = process.env.STRIPE_WEBHOOK;
    // Only verify the event if you have an endpoint secret defined.
    // Otherwise use the basic event deserialized with JSON.parse
    if (endpointSecret) {
      // Get the signature sent by Stripe
      const signature = request.headers["stripe-signature"];
      try {
        event = stripe.webhooks.constructEvent(
          request.body,
          signature,
          endpointSecret
        );
      } catch (err) {
        console.log(
          `⚠️  Webhook signature verification failed.`,
          (err as any).message
        );
        return response.sendStatus(400);
      }
    }
    let subscription;
    let status;
    // Handle the event
    switch (event.type) {
      case "customer.subscription.trial_will_end":
        subscription = event.data.object;
        status = subscription.status;
        console.log(`Subscription status is ${status}.`);
        // Then define and call a method to handle the subscription trial ending.
        // handleSubscriptionTrialEnding(subscription);
        break;
      case "customer.subscription.deleted":
        subscription = event.data.object;
        status = subscription.status;
        console.log(`Subscription status is ${status}.`);
        // Then define and call a method to handle the subscription deleted.
        // handleSubscriptionDeleted(subscriptionDeleted);
        break;
      case "customer.subscription.created":
        subscription = event.data.object;
        status = subscription.status;
        console.log(`Subscription status is ${status}.`);
        // Then define and call a method to handle the subscription created.
        // handleSubscriptionCreated(subscription);
        break;
      case "customer.subscription.updated":
        subscription = event.data.object;
        status = subscription.status;
        console.log(`Subscription status is ${status}.`);
        // Then define and call a method to handle the subscription update.
        // handleSubscriptionUpdated(subscription);
        break;
      case "entitlements.active_entitlement_summary.updated":
        subscription = event.data.object;
        console.log(`Active entitlement summary updated for ${subscription}.`);
        // Then define and call a method to handle active entitlement summary updated
        // handleEntitlementUpdated(subscription);
        break;
      default:
        // Unexpected event type
        console.log(`Unhandled event type ${event.type}`);
    }
    // Return a 200 response to acknowledge receipt of the event
    return response.send();
  }
);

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

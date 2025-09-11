import { db } from "../connection";
import { subscriptionsTable } from "../schema";
import { count } from "drizzle-orm";
import Stripe from "stripe";

// Initialize Stripe
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2025-08-27.basil",
});

export async function seedSubscriptionsTable() {
  try {
    console.log("🌱 Starting subscription table seeding...");

    // Check if subscription table has records
    const existingRecords = await db
      .select({ count: count() })
      .from(subscriptionsTable);

    const recordCount = existingRecords[0]?.count || 0;

    if (recordCount > 0) {
      console.log(
        `✅ Subscription table already has ${recordCount} records. Skipping seeding.`
      );
      return;
    }

    console.log("📦 Creating Stripe products and prices...");

    // Create first product
    const product1 = await stripe.products.create({
      name: "Starter Plan",
      description: "Plano inicial com recursos básicos",
      type: "service",
    });

    // Create first price for product 1
    const price1 = await stripe.prices.create({
      product: product1.id,
      unit_amount: 2000, // R$ 20
      currency: "brl",
      recurring: {
        interval: "month",
      },
    });

    // Create second product
    const product2 = await stripe.products.create({
      name: "Premium Plan",
      description: "Plano premium com todos recursos liberados",
      type: "service",
    });

    // Create second price for product 2
    const price2 = await stripe.prices.create({
      product: product2.id,
      unit_amount: 8000, // R$ 80
      currency: "brl",
      recurring: {
        interval: "month",
      },
    });

    console.log("✅ Stripe products and prices created successfully!");

    // Insert records into subscription table
    await db.insert(subscriptionsTable).values([
      {
        subscription: product1.name,
        description: product1.description ?? "",
        price: `$${(price1.unit_amount! / 100).toFixed(2)}`,
        priceId: price1.id,
      },
      {
        subscription: product2.name,
        description: product2.description ?? "",
        price: `$${(price2.unit_amount! / 100).toFixed(2)}`,
        priceId: price2.id,
      },
    ]);

    console.log("✅ Subscription table seeded successfully!");
    console.log(`📊 Created 2 subscription records:`);
    console.log(`   - ${product1.name}: ${price1.id}`);
    console.log(`   - ${product2.name}: ${price2.id}`);
  } catch (error) {
    console.error("❌ Error seeding subscription table:", error);
    throw error;
  }
}

import "dotenv/config";
import { seedSubscriptionsTable } from "./seedSubscriptionsTable";

async function main() {
  try {
    await seedSubscriptionsTable();
    console.log("🎉 Seeding completed successfully!");
    process.exit(0);
  } catch (error) {
    console.error("💥 Seeding failed:", error);
    process.exit(1);
  }
}

main();

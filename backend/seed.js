const mongoose = require("mongoose");
const { seedIfEmpty, resetDatabase } = require("./src/seed");

async function main() {
  if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI is not set");
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI);
  if (process.argv.includes("--reset")) {
    await resetDatabase();
    console.log("Database reset and seeded with demo data");
  } else {
    const seeded = await seedIfEmpty();
    console.log(seeded ? "Demo data seeded" : "Users already exist, nothing seeded");
  }
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

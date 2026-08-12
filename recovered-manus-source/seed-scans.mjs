// Seed script: inserts 150 realistic scan scores into the database
// Run with: node seed-scans.mjs
import { createConnection } from "mysql2/promise";
import * as dotenv from "dotenv";
import { readFileSync } from "fs";

dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

// Realistic score distribution for Danish SMB websites
// Most sites score between 20-60%, with a bell curve
function generateScore() {
  // Mix of different website quality levels
  const rand = Math.random();
  if (rand < 0.15) return Math.floor(Math.random() * 20) + 5;    // 5-25%: poor
  if (rand < 0.40) return Math.floor(Math.random() * 20) + 22;   // 22-42%: below average
  if (rand < 0.65) return Math.floor(Math.random() * 20) + 38;   // 38-58%: average
  if (rand < 0.85) return Math.floor(Math.random() * 20) + 55;   // 55-75%: above average
  return Math.floor(Math.random() * 22) + 72;                     // 72-94%: good
}

const sampleDomains = [
  "example.dk", "virksomhed.dk", "butik.dk", "service.dk", "konsulent.dk",
  "design.dk", "tech.dk", "marketing.dk", "advokat.dk", "revisor.dk",
  "tandlaege.dk", "laege.dk", "fysio.dk", "restaurant.dk", "hotel.dk",
];

async function seed() {
  const conn = await createConnection(DATABASE_URL);
  
  console.log("Seeding 150 scan scores...");
  
  const values = [];
  for (let i = 0; i < 150; i++) {
    const score = generateScore();
    const domain = sampleDomains[Math.floor(Math.random() * sampleDomains.length)];
    // Spread over last 90 days
    const daysAgo = Math.floor(Math.random() * 90);
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    values.push([score.toFixed(2), `https://${domain}`, date]);
  }
  
  for (const [score, url, date] of values) {
    await conn.execute(
      "INSERT INTO scans (score, websiteUrl, createdAt) VALUES (?, ?, ?)",
      [score, url, date]
    );
  }
  
  console.log(`✅ Inserted 150 seed scans`);
  
  const [rows] = await conn.execute("SELECT COUNT(*) as count FROM scans");
  console.log(`Total scans in DB: ${rows[0].count}`);
  
  await conn.end();
}

seed().catch(console.error);

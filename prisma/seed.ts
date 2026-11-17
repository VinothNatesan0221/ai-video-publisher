import { PrismaClient } from "../src/generated/prisma";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // Create a sample job in draft state
  await prisma.videoJob.create({
    data: {
      topic: "Sample: 5 AI Tools That Will Blow Your Mind",
      prompt: "Make it exciting and fast-paced for TikTok/Reels",
      platforms: JSON.stringify(["youtube", "instagram"]),
      status: "draft",
    },
  });

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
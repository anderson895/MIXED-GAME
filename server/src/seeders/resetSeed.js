import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {


  // Delete all data in the correct order to avoid foreign key constraints

  await prisma.chatMessage.deleteMany();


  await prisma.triviaAnswer.deleteMany();


  await prisma.userAchievement.deleteMany();


  await prisma.userCostume.deleteMany();


  await prisma.eventParticipant.deleteMany();


  await prisma.matchParticipant.deleteMany();


  await prisma.match.deleteMany();


  await prisma.gameStat.deleteMany();


  await prisma.refreshToken.deleteMany();


  await prisma.trivia.deleteMany();


  await prisma.event.deleteMany();


  await prisma.costume.deleteMany();


  await prisma.achievement.deleteMany();


  await prisma.user.deleteMany();


  await prisma.game.deleteMany();





}

main()
  .catch((e) => {
    console.error('❌ Error during database reset:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

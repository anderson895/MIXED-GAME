import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {


  // Get existing data
  const games = await prisma.game.findMany();
  const users = await prisma.user.findMany();
  const achievements = await prisma.achievement.findMany();

  if (games.length === 0 || users.length === 0) {

    return;
  }

  const tumbangPreso = games.find(g => g.name === 'tumbang-preso');
  const patintero = games.find(g => g.name === 'patintero');
  const luksongBaka = games.find(g => g.name === 'luksong-baka');
  const adminUser = users.find(u => u.isAdmin);
  const regularUser = users.find(u => !u.isAdmin);

  // Create sample matches

  const sampleMatches = [
    {
      gameId: tumbangPreso.id,
      status: 'COMPLETED',
      mode: 'MULTIPLAYER',
      maxPlayers: 4,
      currentPlayers: 4,
      winnerId: regularUser.id,
      scores: JSON.stringify({
        [regularUser.id]: 85,
        [adminUser.id]: 72,
        'player3': 68,
        'player4': 45
      }),
      duration: 300, // 5 minutes
      startedAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
      endedAt: new Date(Date.now() - 1.5 * 60 * 60 * 1000), // 1.5 hours ago
    },
    {
      gameId: patintero.id,
      status: 'COMPLETED',
      mode: 'MULTIPLAYER',
      maxPlayers: 6,
      currentPlayers: 6,
      winnerId: adminUser.id,
      scores: JSON.stringify({
        [adminUser.id]: 95,
        [regularUser.id]: 88,
        'player3': 76,
        'player4': 65,
        'player5': 54,
        'player6': 43
      }),
      duration: 420, // 7 minutes
      startedAt: new Date(Date.now() - 4 * 60 * 60 * 1000), // 4 hours ago
      endedAt: new Date(Date.now() - 3.3 * 60 * 60 * 1000), // 3.3 hours ago
    },
    {
      gameId: luksongBaka.id,
      status: 'COMPLETED',
      mode: 'MULTIPLAYER',
      maxPlayers: 4,
      currentPlayers: 4,
      winnerId: regularUser.id,
      scores: JSON.stringify({
        [regularUser.id]: 120,
        [adminUser.id]: 98,
        'player3': 87,
        'player4': 65
      }),
      duration: 180, // 3 minutes
      startedAt: new Date(Date.now() - 6 * 60 * 60 * 1000), // 6 hours ago
      endedAt: new Date(Date.now() - 5.7 * 60 * 60 * 1000), // 5.7 hours ago
    },
  ];

  for (const matchData of sampleMatches) {
    const match = await prisma.match.create({
      data: matchData,
    });

    // Create match participants
    const participantScores = JSON.parse(matchData.scores);
    let position = 1;
    
    for (const [userId, score] of Object.entries(participantScores)) {
      if (userId === regularUser.id || userId === adminUser.id) {
        await prisma.matchParticipant.create({
          data: {
            matchId: match.id,
            userId: userId,
            score: score,
            position: position,
          },
        });
      }
      position++;
    }
  }

  // Create sample chat messages

  const chatMessages = [
    {
      userId: regularUser.id,
      gameId: tumbangPreso.id,
      room: `game-${tumbangPreso.id}`,
      message: 'Great game everyone! That was intense!',
      createdAt: new Date(Date.now() - 1.5 * 60 * 60 * 1000),
    },
    {
      userId: adminUser.id,
      gameId: tumbangPreso.id,
      room: `game-${tumbangPreso.id}`,
      message: 'Well played! Your aim was really good today.',
      createdAt: new Date(Date.now() - 1.4 * 60 * 60 * 1000),
    },
    {
      userId: regularUser.id,
      gameId: patintero.id,
      room: `game-${patintero.id}`,
      message: 'Patintero is so much fun! I love the strategy involved.',
      createdAt: new Date(Date.now() - 3.2 * 60 * 60 * 1000),
    },
    {
      userId: adminUser.id,
      gameId: patintero.id,
      room: `game-${patintero.id}`,
      message: 'The teamwork in this game is amazing. Great coordination!',
      createdAt: new Date(Date.now() - 3.1 * 60 * 60 * 1000),
    },
    {
      userId: regularUser.id,
      gameId: luksongBaka.id,
      room: `game-${luksongBaka.id}`,
      message: 'Luksong Baka is getting harder! The obstacles are so high now.',
      createdAt: new Date(Date.now() - 5.6 * 60 * 60 * 1000),
    },
    {
      userId: adminUser.id,
      gameId: luksongBaka.id,
      room: `game-${luksongBaka.id}`,
      message: 'That jump was incredible! You really have the technique down.',
      createdAt: new Date(Date.now() - 5.5 * 60 * 60 * 1000),
    },
  ];

  for (const message of chatMessages) {
    await prisma.chatMessage.create({
      data: message,
    });
  }

  // Create sample trivia answers

  const trivia = await prisma.trivia.findMany();
  
  const triviaAnswers = [
    {
      userId: regularUser.id,
      triviaId: trivia[0].id, // First trivia question
      answer: 'Knock down the can',
      isCorrect: true,
      answeredAt: new Date(Date.now() - 1 * 60 * 60 * 1000),
    },
    {
      userId: regularUser.id,
      triviaId: trivia[1].id, // Second trivia question
      answer: 'Slippers',
      isCorrect: true,
      answeredAt: new Date(Date.now() - 0.8 * 60 * 60 * 1000),
    },
    {
      userId: regularUser.id,
      triviaId: trivia[4].id, // Patintero question
      answer: 'Line game',
      isCorrect: true,
      answeredAt: new Date(Date.now() - 0.6 * 60 * 60 * 1000),
    },
    {
      userId: adminUser.id,
      triviaId: trivia[0].id,
      answer: 'Knock down the can',
      isCorrect: true,
      answeredAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    },
    {
      userId: adminUser.id,
      triviaId: trivia[8].id, // Luksong Baka question
      answer: 'Jumping Cow',
      isCorrect: true,
      answeredAt: new Date(Date.now() - 1.8 * 60 * 60 * 1000),
    },
  ];

  for (const answer of triviaAnswers) {
    await prisma.triviaAnswer.create({
      data: answer,
    });
  }

  // Create sample user achievements

  const userAchievements = [
    {
      userId: regularUser.id,
      achievementId: achievements.find(a => a.name === 'First Steps').id,
      unlockedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
    },
    {
      userId: regularUser.id,
      achievementId: achievements.find(a => a.name === 'Victory Dance').id,
      unlockedAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000), // 6 days ago
    },
    {
      userId: regularUser.id,
      achievementId: achievements.find(a => a.name === 'Cultural Scholar').id,
      unlockedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
    },
    {
      userId: adminUser.id,
      achievementId: achievements.find(a => a.name === 'First Steps').id,
      unlockedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), // 10 days ago
    },
    {
      userId: adminUser.id,
      achievementId: achievements.find(a => a.name === 'Victory Dance').id,
      unlockedAt: new Date(Date.now() - 9 * 24 * 60 * 60 * 1000), // 9 days ago
    },
    {
      userId: adminUser.id,
      achievementId: achievements.find(a => a.name === 'Century Club').id,
      unlockedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
    },
  ];

  for (const userAchievement of userAchievements) {
    await prisma.userAchievement.create({
      data: userAchievement,
    });
  }

  // Create sample user costumes

  const costumes = await prisma.costume.findMany();
  
  const userCostumes = [
    {
      userId: regularUser.id,
      costumeId: costumes.find(c => c.name === 'Traditional Barong').id,
      purchasedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    },
    {
      userId: regularUser.id,
      costumeId: costumes.find(c => c.name === 'Bahay Kubo Hat').id,
      purchasedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    },
    {
      userId: adminUser.id,
      costumeId: costumes.find(c => c.name === 'Sampaguita Crown').id,
      purchasedAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
    },
    {
      userId: adminUser.id,
      costumeId: costumes.find(c => c.name === 'Kalesa Driver').id,
      purchasedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
    },
  ];

  for (const userCostume of userCostumes) {
    await prisma.userCostume.create({
      data: userCostume,
    });
  }

  // Create sample event participants

  const events = await prisma.event.findMany();
  
  const eventParticipants = [
    {
      eventId: events[0].id, // Tumbang Preso Tournament
      userId: regularUser.id,
      joinedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
    },
    {
      eventId: events[0].id,
      userId: adminUser.id,
      joinedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    },
    {
      eventId: events[1].id, // Patintero Community Challenge
      userId: regularUser.id,
      joinedAt: new Date(Date.now() - 0.5 * 24 * 60 * 60 * 1000),
    },
    {
      eventId: events[2].id, // Cultural Festival
      userId: regularUser.id,
      joinedAt: new Date(Date.now() - 0.2 * 24 * 60 * 60 * 1000),
    },
    {
      eventId: events[2].id,
      userId: adminUser.id,
      joinedAt: new Date(Date.now() - 0.1 * 24 * 60 * 60 * 1000),
    },
  ];

  for (const participant of eventParticipants) {
    await prisma.eventParticipant.create({
      data: participant,
    });
  }









  


}

main()
  .catch((e) => {
    console.error('❌ Error during advanced seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

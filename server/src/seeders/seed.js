import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {


  // Create games

  const tumbangPreso = await prisma.game.upsert({
    where: { name: 'tumbang-preso' },
    update: {},
    create: {
      name: 'tumbang-preso',
      displayName: 'Tumbang Preso',
      description: 'A traditional Filipino game where players try to knock down a can using slippers. The objective is to hit the can and run back to the starting line without being tagged.',
      minPlayers: 2,
      maxPlayers: 8,
      isActive: true,
    },
  });

  const patintero = await prisma.game.upsert({
    where: { name: 'patintero' },
    update: {},
    create: {
      name: 'patintero',
      displayName: 'Patintero',
      description: 'A grid-based chasing game where players try to cross lines without being tagged. It develops agility, speed, and strategic thinking.',
      minPlayers: 4,
      maxPlayers: 8,
      isActive: true,
    },
  });

  const luksongBaka = await prisma.game.upsert({
    where: { name: 'luksong-baka' },
    update: {},
    create: {
      name: 'luksong-baka',
      displayName: 'Luksong Baka',
      description: 'A jumping game where players leap over obstacles that increase in height. It builds physical strength and courage.',
      minPlayers: 2,
      maxPlayers: 6,
      isActive: true,
    },
  });

  // Create achievements

  const achievements = [
    {
      name: 'First Steps',
      description: 'Play your first game',
      icon: '👶',
      xpReward: 50,
      condition: JSON.stringify({ type: 'games_played', minGames: 1 }),
    },
    {
      name: 'Victory Dance',
      description: 'Win your first match',
      icon: '🎉',
      xpReward: 100,
      condition: JSON.stringify({ type: 'first_victory' }),
    },
    {
      name: 'High Scorer',
      description: 'Score 50 points in a single game',
      icon: '🎯',
      xpReward: 200,
      condition: JSON.stringify({ type: 'high_score', minScore: 50 }),
    },
    {
      name: 'Level Up',
      description: 'Reach level 5',
      icon: '📈',
      xpReward: 300,
      condition: JSON.stringify({ type: 'level_reached', minLevel: 5 }),
    },
    {
      name: 'Century Club',
      description: 'Play 100 games',
      icon: '💯',
      xpReward: 500,
      condition: JSON.stringify({ type: 'games_played', minGames: 100 }),
    },
    {
      name: 'Patintero Master',
      description: 'Score 100 points in Patintero',
      icon: '🏃',
      xpReward: 400,
      condition: JSON.stringify({ type: 'high_score', minScore: 100 }),
    },
    {
      name: 'Level 10',
      description: 'Reach level 10',
      icon: '🏆',
      xpReward: 1000,
      condition: JSON.stringify({ type: 'level_reached', minLevel: 10 }),
    },
  ];

  for (const achievement of achievements) {
    await prisma.achievement.upsert({
      where: { name: achievement.name },
      update: {},
      create: achievement,
    });
  }

  // Create costumes

  const costumes = [
    {
      name: 'Traditional Barong',
      description: 'Elegant Filipino formal wear',
      icon: '👔',
      price: 100,
    },
    {
      name: 'Bahay Kubo Hat',
      description: 'Traditional Filipino farmer hat',
      icon: '👒',
      price: 50,
    },
    {
      name: 'Sampaguita Crown',
      description: 'Crown made of the national flower',
      icon: '👑',
      price: 75,
    },
    {
      name: 'Bamboo Accessories',
      description: 'Traditional bamboo jewelry set',
      icon: '💍',
      price: 60,
    },
    {
      name: 'Anahaw Fan',
      description: 'Traditional Filipino fan',
      icon: '🌿',
      price: 40,
    },
    {
      name: 'Kalesa Driver',
      description: 'Traditional horse-drawn carriage driver outfit',
      icon: '🐴',
      price: 150,
    },
    {
      name: 'Mestiza Dress',
      description: 'Traditional Filipino dress',
      icon: '👗',
      price: 120,
    },
    {
      name: 'Bakya Slippers',
      description: 'Traditional wooden clogs',
      icon: '🩴',
      price: 30,
    },
  ];

  for (const costume of costumes) {
    await prisma.costume.upsert({
      where: { name: costume.name },
      update: {},
      create: costume,
    });
  }

  // Create trivia questions

  const triviaQuestions = [
    // Tumbang Preso trivia
    {
      gameId: tumbangPreso.id,
      question: 'What is the main objective of Tumbang Preso?',
      answer: 'Knock down the can',
      options: ['Knock down the can', 'Tag other players', 'Jump over obstacles', 'Run to the finish line'],
      difficulty: 'EASY',
    },
    {
      gameId: tumbangPreso.id,
      question: 'What do players use to knock down the can in Tumbang Preso?',
      answer: 'Slippers',
      options: ['Slippers', 'Stones', 'Sticks', 'Balls'],
      difficulty: 'EASY',
    },
    {
      gameId: tumbangPreso.id,
      question: 'What happens if the "it" player catches you after knocking down the can?',
      answer: 'You become the new "it"',
      options: ['You become the new "it"', 'You get eliminated', 'You lose points', 'You have to sit out'],
      difficulty: 'MEDIUM',
    },
    {
      gameId: tumbangPreso.id,
      question: 'In which region of the Philippines did Tumbang Preso originate?',
      answer: 'Luzon',
      options: ['Luzon', 'Visayas', 'Mindanao', 'All regions'],
      difficulty: 'HARD',
    },

    // Patintero trivia
    {
      gameId: patintero.id,
      question: 'What does "Patintero" mean in Filipino?',
      answer: 'Line game',
      options: ['Line game', 'Grid game', 'Chase game', 'Jump game'],
      difficulty: 'EASY',
    },
    {
      gameId: patintero.id,
      question: 'How many lines are typically drawn in a Patintero grid?',
      answer: '4',
      options: ['2', '3', '4', '5'],
      difficulty: 'MEDIUM',
    },
    {
      gameId: patintero.id,
      question: 'What is the main skill developed by playing Patintero?',
      answer: 'Agility and speed',
      options: ['Agility and speed', 'Strength', 'Accuracy', 'Endurance'],
      difficulty: 'EASY',
    },
    {
      gameId: patintero.id,
      question: 'What happens if a player steps on a line in Patintero?',
      answer: 'They are out',
      options: ['They are out', 'They lose points', 'They have to restart', 'Nothing happens'],
      difficulty: 'MEDIUM',
    },

    // Luksong Baka trivia
    {
      gameId: luksongBaka.id,
      question: 'What does "Luksong Baka" translate to in English?',
      answer: 'Jumping Cow',
      options: ['Jumping Cow', 'Jumping Game', 'Cow Jump', 'High Jump'],
      difficulty: 'EASY',
    },
    {
      gameId: luksongBaka.id,
      question: 'What happens to the obstacle height in Luksong Baka as the game progresses?',
      answer: 'It increases',
      options: ['It increases', 'It decreases', 'It stays the same', 'It changes randomly'],
      difficulty: 'EASY',
    },
    {
      gameId: luksongBaka.id,
      question: 'What body part do players use to jump over the obstacle?',
      answer: 'Both hands and feet',
      options: ['Just hands', 'Just feet', 'Both hands and feet', 'Just one hand'],
      difficulty: 'MEDIUM',
    },
    {
      gameId: luksongBaka.id,
      question: 'What is the traditional material used for the obstacle in Luksong Baka?',
      answer: 'Bamboo',
      options: ['Bamboo', 'Wood', 'Metal', 'Rope'],
      difficulty: 'HARD',
    },

    // General Filipino games trivia
    {
      gameId: tumbangPreso.id,
      question: 'What is the common theme among traditional Filipino games?',
      answer: 'Community and cooperation',
      options: ['Community and cooperation', 'Individual competition', 'Technology', 'Money'],
      difficulty: 'MEDIUM',
    },
    {
      gameId: patintero.id,
      question: 'Why are traditional Filipino games important to preserve?',
      answer: 'They teach cultural values',
      options: ['They teach cultural values', 'They make money', 'They are easy', 'They are modern'],
      difficulty: 'MEDIUM',
    },
    {
      gameId: luksongBaka.id,
      question: 'What Filipino value does Luksong Baka best represent?',
      answer: 'Perseverance and courage',
      options: ['Perseverance and courage', 'Wealth', 'Fame', 'Luck'],
      difficulty: 'HARD',
    },
  ];

  for (const trivia of triviaQuestions) {
    // Check if trivia already exists
    const existingTrivia = await prisma.trivia.findFirst({
      where: {
        gameId: trivia.gameId,
        question: trivia.question,
      },
    });

    if (!existingTrivia) {
      await prisma.trivia.create({
        data: trivia,
      });
    }
  }

  // Create sample admin user

  const hashedPassword = await bcrypt.hash('admin123', 12);
  
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@sari-laro.com' },
    update: {},
    create: {
      email: 'admin@sari-laro.com',
      username: 'admin',
      password: hashedPassword,
      firstName: 'Admin',
      lastName: 'User',
      isAdmin: true,
      isActive: true,
      xp: 1000,
      level: 10,
    },
  });

  // Create sample regular user

  const userPassword = await bcrypt.hash('user123', 12);
  
  const regularUser = await prisma.user.upsert({
    where: { email: 'user@sari-laro.com' },
    update: {},
    create: {
      email: 'user@sari-laro.com',
      username: 'testuser',
      password: userPassword,
      firstName: 'Test',
      lastName: 'User',
      isAdmin: false,
      isActive: true,
      xp: 250,
      level: 3,
      totalGamesPlayed: 15,
      totalWins: 8,
      totalLosses: 7,
    },
  });

  // Create sample game stats for the regular user

  const gameStats = [
    {
      userId: regularUser.id,
      gameId: tumbangPreso.id,
      gamesPlayed: 8,
      wins: 5,
      losses: 3,
      totalScore: 450,
      bestScore: 85,
      averageScore: 56.25,
      winRate: 62.5,
    },
    {
      userId: regularUser.id,
      gameId: patintero.id,
      gamesPlayed: 4,
      wins: 2,
      losses: 2,
      totalScore: 200,
      bestScore: 60,
      averageScore: 50,
      winRate: 50,
    },
    {
      userId: regularUser.id,
      gameId: luksongBaka.id,
      gamesPlayed: 3,
      wins: 1,
      losses: 2,
      totalScore: 120,
      bestScore: 45,
      averageScore: 40,
      winRate: 33.33,
    },
  ];

  for (const stat of gameStats) {
    await prisma.gameStat.upsert({
      where: {
        userId_gameId: {
          userId: stat.userId,
          gameId: stat.gameId,
        },
      },
      update: {},
      create: stat,
    });
  }

  // Create sample events

  const events = [
    {
      gameId: tumbangPreso.id,
      name: 'Tumbang Preso Tournament',
      description: 'Join our monthly Tumbang Preso tournament and compete for the championship title!',
      type: 'TOURNAMENT',
      startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days from now
      maxParticipants: 32,
      isActive: true,
    },
    {
      gameId: patintero.id,
      name: 'Patintero Community Challenge',
      description: 'A community-wide challenge to see which team can achieve the highest score!',
      type: 'BAYANIHAN_CHALLENGE',
      startDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
      endDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000), // 10 days from now
      maxParticipants: 100,
      isActive: true,
    },
    {
      name: 'Filipino Games Cultural Festival',
      description: 'Celebrate Filipino culture through traditional games and activities!',
      type: 'COMMUNITY',
      startDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
      endDate: new Date(Date.now() + 37 * 24 * 60 * 60 * 1000), // 37 days from now
      maxParticipants: 500,
      isActive: true,
    },
  ];

  for (const event of events) {
    // Check if event already exists
    const existingEvent = await prisma.event.findFirst({
      where: {
        name: event.name,
      },
    });

    if (!existingEvent) {
      await prisma.event.create({
        data: event,
      });
    }
  }










  



}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

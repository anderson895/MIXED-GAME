import OpenAI from 'openai';
import { logger } from '../utils/logger.js';

class AIService {
  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }

  // AI-powered matchmaking
  async findOptimalMatch(userId, gameId, userStats, availablePlayers) {
    try {
      const prompt = this.createMatchmakingPrompt(userStats, availablePlayers, gameId);
      
      const response = await this.openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are an AI matchmaking system for traditional Filipino games. Analyze player statistics and suggest the best match based on skill level, play style, and game preferences.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 500,
        temperature: 0.7,
      });

      const matchSuggestion = JSON.parse(response.choices[0].message.content);
      return matchSuggestion;

    } catch (error) {
      logger.error('AI matchmaking error:', error);
      // Fallback to basic matchmaking
      return this.fallbackMatchmaking(userStats, availablePlayers);
    }
  }

  createMatchmakingPrompt(userStats, availablePlayers, gameId) {
    return `
    Analyze the following player data for optimal matchmaking in ${gameId}:

    Current Player Stats:
    - Level: ${userStats.level}
    - Win Rate: ${userStats.winRate}%
    - Games Played: ${userStats.gamesPlayed}
    - Average Score: ${userStats.averageScore}
    - Preferred Game Mode: ${userStats.preferredMode || 'any'}

    Available Players:
    ${availablePlayers.map(player => `
    - Player ${player.id}: Level ${player.level}, Win Rate ${player.winRate}%, Games ${player.gamesPlayed}
    `).join('')}

    Please return a JSON response with:
    {
      "recommendedPlayerId": "player_id",
      "confidence": 0.85,
      "reasoning": "Brief explanation of why this match is recommended",
      "expectedMatchQuality": "high|medium|low"
    }
    `;
  }

  fallbackMatchmaking(userStats, availablePlayers) {
    // Simple skill-based matching
    const userSkill = userStats.level * 0.4 + userStats.winRate * 0.6;
    
    let bestMatch = null;
    let bestScore = Infinity;

    for (const player of availablePlayers) {
      const playerSkill = player.level * 0.4 + player.winRate * 0.6;
      const skillDiff = Math.abs(userSkill - playerSkill);
      
      if (skillDiff < bestScore) {
        bestScore = skillDiff;
        bestMatch = player;
      }
    }

    return {
      recommendedPlayerId: bestMatch?.id || null,
      confidence: 0.6,
      reasoning: 'Skill-based matching fallback',
      expectedMatchQuality: bestScore < 10 ? 'high' : bestScore < 20 ? 'medium' : 'low'
    };
  }

  // Generate cultural trivia
  async generateTrivia(gameId, difficulty = 'medium') {
    try {
      const gameInfo = this.getGameInfo(gameId);
      
      const prompt = `
      Generate a cultural trivia question about the traditional Filipino game "${gameInfo.name}".

      Game Information:
      - Name: ${gameInfo.name}
      - Description: ${gameInfo.description}
      - Cultural Significance: ${gameInfo.culturalSignificance}
      - Difficulty Level: ${difficulty}

      Please return a JSON response with:
      {
        "question": "Your trivia question here",
        "options": ["Option A", "Option B", "Option C", "Option D"],
        "correctAnswer": "Option A",
        "explanation": "Brief explanation of the correct answer",
        "culturalContext": "Additional cultural information about this game"
      }

      Make the question educational and culturally relevant.
      `;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are a cultural expert on traditional Filipino games. Create educational trivia questions that help players learn about Filipino culture and traditions.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 400,
        temperature: 0.8,
      });

      const trivia = JSON.parse(response.choices[0].message.content);
      return {
        ...trivia,
        gameId,
        difficulty: difficulty.toUpperCase(),
        isActive: true
      };

    } catch (error) {
      logger.error('AI trivia generation error:', error);
      return this.generateFallbackTrivia(gameId, difficulty);
    }
  }

  getGameInfo(gameId) {
    const games = {
      'tumbang-preso': {
        name: 'Tumbang Preso',
        description: 'A traditional Filipino game where players try to knock down a can using slippers',
        culturalSignificance: 'Teaches accuracy, strategy, and teamwork. Popular in rural areas and represents Filipino ingenuity in creating games with simple materials.'
      },
      'patintero': {
        name: 'Patintero',
        description: 'A grid-based chasing game where players try to cross lines without being tagged',
        culturalSignificance: 'Develops agility, speed, and strategic thinking. Reflects the Filipino value of community and cooperation.'
      },
      'luksong-baka': {
        name: 'Luksong Baka',
        description: 'A jumping game where players leap over obstacles that increase in height',
        culturalSignificance: 'Builds physical strength and courage. Represents overcoming challenges and personal growth in Filipino culture.'
      }
    };

    return games[gameId] || {
      name: 'Traditional Filipino Game',
      description: 'A classic Filipino game',
      culturalSignificance: 'Part of Filipino cultural heritage'
    };
  }

  generateFallbackTrivia(gameId, difficulty) {
    const gameInfo = this.getGameInfo(gameId);
    
    const fallbackQuestions = {
      'tumbang-preso': [
        {
          question: 'What is the main objective of Tumbang Preso?',
          options: ['Knock down the can', 'Tag other players', 'Jump over obstacles', 'Run to the finish line'],
          correctAnswer: 'Knock down the can',
          explanation: 'Players use slippers to knock down a can placed in the center.',
          culturalContext: 'This game teaches precision and is often played in Filipino neighborhoods.'
        }
      ],
      'patintero': [
        {
          question: 'What does "Patintero" mean in Filipino?',
          options: ['Grid game', 'Line game', 'Chase game', 'Jump game'],
          correctAnswer: 'Line game',
          explanation: 'Patintero comes from the Spanish word "patin" meaning line.',
          culturalContext: 'This game is popular in schools and communities across the Philippines.'
        }
      ],
      'luksong-baka': [
        {
          question: 'What does "Luksong Baka" translate to in English?',
          options: ['Jumping Cow', 'Jumping Game', 'Cow Jump', 'High Jump'],
          correctAnswer: 'Jumping Cow',
          explanation: 'The game simulates jumping over a cow, with obstacles representing the cow.',
          culturalContext: 'This game builds courage and physical strength in Filipino children.'
        }
      ]
    };

    const questions = fallbackQuestions[gameId] || fallbackQuestions['tumbang-preso'];
    return {
      ...questions[0],
      gameId,
      difficulty: difficulty.toUpperCase(),
      isActive: true
    };
  }

  // Generate adaptive learning content
  async generateLearningContent(gameId, playerLevel, learningGoals) {
    try {
      const gameInfo = this.getGameInfo(gameId);
      
      const prompt = `
      Create adaptive learning content for a player at level ${playerLevel} learning "${gameInfo.name}".

      Learning Goals: ${learningGoals.join(', ')}

      Please return a JSON response with:
      {
        "title": "Learning content title",
        "content": "Detailed explanation of game mechanics, strategies, and cultural significance",
        "tips": ["Tip 1", "Tip 2", "Tip 3"],
        "practiceExercises": ["Exercise 1", "Exercise 2"],
        "culturalNotes": "Additional cultural information",
        "difficultyLevel": "beginner|intermediate|advanced"
      }
      `;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are an educational expert specializing in traditional Filipino games. Create engaging, culturally rich learning content that helps players improve their skills while learning about Filipino culture.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 600,
        temperature: 0.7,
      });

      return JSON.parse(response.choices[0].message.content);

    } catch (error) {
      logger.error('AI learning content generation error:', error);
      return this.generateFallbackLearningContent(gameId, playerLevel);
    }
  }

  generateFallbackLearningContent(gameId, playerLevel) {
    const gameInfo = this.getGameInfo(gameId);
    
    return {
      title: `Learn ${gameInfo.name}`,
      content: `Welcome to ${gameInfo.name}! This traditional Filipino game is a great way to learn about Filipino culture while having fun.`,
      tips: [
        'Practice your aim and timing',
        'Work on your strategy',
        'Learn from experienced players'
      ],
      practiceExercises: [
        'Practice the basic movements',
        'Try different strategies',
        'Play with friends'
      ],
      culturalNotes: gameInfo.culturalSignificance,
      difficultyLevel: playerLevel < 5 ? 'beginner' : playerLevel < 10 ? 'intermediate' : 'advanced'
    };
  }

  // Generate personalized game recommendations
  async generateGameRecommendations(userId, userStats, gameHistory) {
    try {
      const prompt = `
      Analyze the following player data and recommend games:

      Player Stats:
      - Level: ${userStats.level}
      - Win Rate: ${userStats.winRate}%
      - Games Played: ${userStats.gamesPlayed}
      - Preferred Games: ${gameHistory.map(g => g.gameName).join(', ')}

      Please return a JSON response with:
      {
        "recommendations": [
          {
            "gameId": "game_id",
            "gameName": "Game Name",
            "reason": "Why this game is recommended",
            "confidence": 0.85
          }
        ],
        "personalizedTips": ["Tip 1", "Tip 2"],
        "learningPath": "Suggested progression through games"
      }
      `;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are a gaming expert specializing in traditional Filipino games. Provide personalized recommendations based on player preferences and skill level.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 500,
        temperature: 0.7,
      });

      return JSON.parse(response.choices[0].message.content);

    } catch (error) {
      logger.error('AI game recommendations error:', error);
      return this.generateFallbackRecommendations(userStats);
    }
  }

  generateFallbackRecommendations(userStats) {
    const allGames = ['tumbang-preso', 'patintero', 'luksong-baka'];
    
    return {
      recommendations: allGames.map(gameId => ({
        gameId,
        gameName: this.getGameInfo(gameId).name,
        reason: 'Based on your skill level and preferences',
        confidence: 0.6
      })),
      personalizedTips: [
        'Try different games to find your favorite',
        'Practice regularly to improve your skills'
      ],
      learningPath: 'Start with Tumbang Preso, then try Patintero, and finally Luksong Baka'
    };
  }
}

export default new AIService();

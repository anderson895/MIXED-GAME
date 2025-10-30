# Database Seeders

This directory contains database seeders for the Sari-Saring Laro platform. Seeders populate the database with initial data for development and testing.

## Available Seeders

### 1. Basic Seeder (`seed.js`)
Populates the database with essential data:
- **Games**: Tumbang Preso, Patintero, Luksong Baka
- **Achievements**: 10 different achievements with XP rewards
- **Costumes**: 8 traditional Filipino costumes
- **Trivia**: 15 cultural trivia questions
- **Sample Users**: Admin and regular user accounts
- **Game Statistics**: Sample stats for the regular user
- **Events**: 3 sample events (tournament, challenge, festival)

### 2. Advanced Seeder (`advancedSeed.js`)
Adds comprehensive sample data:
- **Matches**: Completed matches with scores and participants
- **Chat Messages**: Sample in-game conversations
- **Trivia Answers**: User responses to trivia questions
- **User Achievements**: Unlocked achievements for sample users
- **User Costumes**: Purchased costumes for sample users
- **Event Participants**: Users registered for events

## Usage

### Run Basic Seeder
```bash
npm run db:seed
```

### Run Advanced Seeder
```bash
npm run db:seed:advanced
```

### Run Both Seeders
```bash
npm run db:seed
npm run db:seed:advanced
```

## Sample Login Credentials

After running the seeders, you can use these accounts:

### Admin Account
- **Email**: admin@sari-laro.com
- **Password**: admin123
- **Role**: Administrator
- **Features**: Full access to admin dashboard

### Regular User Account
- **Email**: user@sari-laro.com
- **Password**: user123
- **Role**: Regular user
- **Features**: Play games, view leaderboards, participate in events

## Data Created

### Games (3)
1. **Tumbang Preso** - Target-throwing game with slippers
2. **Patintero** - Grid-based chasing game
3. **Luksong Baka** - Jumping game with increasing obstacles

### Achievements (10)
- First Steps (50 XP)
- Victory Dance (100 XP)
- Tumbang Master (200 XP)
- Patintero Champion (200 XP)
- Luksong Legend (200 XP)
- Century Club (500 XP)
- Win Streak (300 XP)
- Cultural Scholar (400 XP)
- Social Butterfly (250 XP)
- Perfectionist (350 XP)

### Costumes (8)
- Traditional Barong (100 XP)
- Bahay Kubo Hat (50 XP)
- Sampaguita Crown (75 XP)
- Bamboo Accessories (60 XP)
- Anahaw Fan (40 XP)
- Kalesa Driver (150 XP)
- Mestiza Dress (120 XP)
- Bakya Slippers (30 XP)

### Trivia Questions (15)
- 4 questions about Tumbang Preso
- 4 questions about Patintero
- 4 questions about Luksong Baka
- 3 general Filipino games questions

### Events (3)
1. **Tumbang Preso Tournament** - Competitive tournament
2. **Patintero Community Challenge** - Bayanihan challenge
3. **Filipino Games Cultural Festival** - Community celebration

## Notes

- Seeders use `upsert` operations, so they can be run multiple times safely
- Existing data will not be duplicated
- Sample users have realistic game statistics and achievements
- All data is culturally appropriate and educational
- Events are scheduled for future dates to allow testing

## Troubleshooting

If you encounter errors:
1. Make sure the database is set up: `npm run db:push`
2. Ensure Prisma client is generated: `npm run db:generate`
3. Check that the database connection is working
4. Verify all dependencies are installed: `npm install`

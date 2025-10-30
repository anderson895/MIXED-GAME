# Sari-Saring Laro: Interactive Traditional Game Hub

A comprehensive web-based platform for traditional Filipino games with AI-powered matchmaking, real-time multiplayer gameplay, and cultural education features.

## 🎮 Overview

Sari-Saring Laro brings traditional Filipino games like Tumbang Preso, Patintero, and Luksong Baka into the digital age. The platform combines authentic gameplay with modern technology, featuring AI-powered matchmaking, real-time multiplayer, and educational content about Filipino culture.

## ✨ Features

### 🎯 Core Games
- **Tumbang Preso**: Physics-based target-throwing game
- **Patintero**: Grid-movement chase game with strategy elements
- **Luksong Baka**: Timed jumping/reflex game with increasing difficulty

### 🤖 AI-Powered Features
- **Smart Matchmaking**: AI analyzes player skill, win rate, and preferences
- **Cultural Trivia**: AI-generated questions about Filipino games and culture
- **Adaptive Learning**: Personalized tutorials and skill development paths
- **Game Recommendations**: AI suggests games based on player preferences

### 🌐 Real-time Multiplayer
- **Socket.io Integration**: Real-time matchmaking and gameplay synchronization
- **Live Chat**: In-game communication with other players
- **Match Lobbies**: Join or create matches with friends
- **Tournament Mode**: Competitive events and challenges

### 📱 Progressive Web App
- **Offline Support**: Play games and view content without internet
- **Service Worker**: Background sync and caching
- **IndexedDB**: Local data storage for offline functionality
- **Push Notifications**: Match invitations and game updates

### 👥 User Management
- **JWT Authentication**: Secure login with refresh tokens
- **User Profiles**: XP, levels, achievements, and statistics
- **Leaderboards**: Global and game-specific rankings
- **Achievement System**: Unlock badges and rewards

### 🛠️ Admin Dashboard
- **User Management**: View and manage user accounts
- **Game Configuration**: Enable/disable games and adjust settings
- **Trivia Management**: Create and manage cultural trivia
- **Analytics**: Player statistics and platform insights

## 🏗️ Architecture

### Frontend (Client)
- **React 19** with Vite for fast development
- **TailwindCSS** for responsive, modern UI
- **Phaser.js** for game engine and physics
- **Socket.io Client** for real-time communication
- **React Query** for efficient data fetching
- **Framer Motion** for smooth animations

### Backend (Server)
- **Node.js** with Express.js framework
- **Socket.io** for real-time multiplayer
- **Prisma ORM** with MySQL database
- **JWT** for secure authentication
- **OpenAI API** for AI features
- **Winston** for comprehensive logging

### Database Schema
- **Users**: Authentication, profiles, and statistics
- **Games**: Game configurations and metadata
- **Matches**: Match history and results
- **Trivia**: Cultural questions and answers
- **Achievements**: Badges and rewards system

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ and npm
- MySQL 8.0+
- OpenAI API key (for AI features)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/sari-saring-laro.git
   cd sari-saring-laro
   ```

2. **Install dependencies**
   ```bash
   # Install client dependencies
   cd client
   npm install
   
   # Install server dependencies
   cd ../server
   npm install
   ```

3. **Set up environment variables**
   ```bash
   # Server environment
   cp server/env.example server/.env
   # Edit server/.env with your configuration
   
   # Client environment
   cp client/.env.example client/.env
   # Edit client/.env with your API URLs
   ```

4. **Set up the database**
   ```bash
   cd server
   npx prisma generate
   npx prisma db push
   ```

5. **Start the development servers**
   ```bash
   # Start the backend server
   cd server
   npm run dev
   
   # Start the frontend client (in a new terminal)
   cd client
   npm run dev
   ```

6. **Access the application**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:5000
   - Admin Dashboard: http://localhost:5173/admin

## 🎨 Logo Generation

### Logo Design Prompt

Generate the main logo for Sari-Saring Laro using an AI image generator (DALL-E, Midjourney, Stable Diffusion, etc.):

**File name:** `logo.png`  
**Recommended dimensions:** 512x512 pixels (square) or 800x300 pixels (horizontal banner)

**Prompt:**
```
Create a modern, vibrant logo for "Sari-Saring Laro" - a digital platform for traditional Filipino games. The design should:

- Central Icon: Playful, stylized representation of traditional Filipino street games combined with modern gaming elements
- Color Palette: Use vibrant colors inspired by Filipino culture - deep reds (#D73027), royal blues (#2E5CFF), sunny yellows (#FFE066), and forest greens (#2D8659)
- Style: Modern and clean, combining traditional elements (like bamboo, street game tokens, or the sun symbol) with digital/gaming aesthetics
- Typography: Include the text "Sari-Saring Laro" in bold, playful font that's both modern and culturally respectful
- Mood: Energetic, fun, nostalgic yet innovative - celebrating Filipino heritage with contemporary flair
- Elements: Could incorporate subtle references to the three main games (cans from Tumbang Preso, grid patterns from Patintero, jumping figures from Luksong Baka)
- Background: Either transparent or gradient background in warm, inviting tones
- Overall: Professional enough for a gaming platform, but warm and approachable enough to appeal to all ages
```

### Logo Specifications

- **Format:** PNG with transparency
- **Dimensions:** Square (512x512px recommended) for app icons, or horizontal (800x300px) for website headers
- **Usage:** Suitable for website header, app icons, social media, and promotional materials
- **Variations:** Generate both square and horizontal versions for different use cases

### Where to Place the Logo

Save the generated logo in:
```
client/public/assets/images/logo.png
```

The logo will be automatically used in the application's navigation bar and branding.

## 🎮 Game Development

### Adding New Games

1. **Create game assets** in `client/public/assets/games/[game-name]/`
2. **Add game scenes** in `client/src/components/games/scenes/`
3. **Update game configuration** in the database
4. **Add game-specific logic** in the backend routes

### Phaser.js Integration

Games are built using Phaser.js scenes:
- **BootScene**: Asset loading and initialization
- **MenuScene**: Game menu and instructions
- **PlayScene**: Main gameplay logic
- **UIScene**: Overlay UI elements

## 🤖 AI Features

### Matchmaking Algorithm
The AI analyzes:
- Player skill level and win rate
- Game preferences and history
- Current match availability
- Skill gap compatibility

### Trivia Generation
AI creates culturally relevant questions about:
- Game rules and mechanics
- Historical significance
- Cultural context and traditions
- Regional variations

## 📱 Offline Functionality

### Service Worker Features
- **Asset Caching**: Game images, sounds, and data
- **Background Sync**: Match results and user data
- **Push Notifications**: Match invitations and updates
- **Offline Fallback**: Basic gameplay without internet

### IndexedDB Storage
- **Game Data**: Cached game configurations
- **User Progress**: Local match results and statistics
- **Trivia Cache**: Offline trivia questions
- **Asset Storage**: Game resources for offline play

## 🔧 Configuration

### Environment Variables

**Server (.env)**
```env
DATABASE_URL="mysql://user:password@localhost:3306/sari_laro_db"
JWT_ACCESS_SECRET="your_jwt_secret"
JWT_REFRESH_SECRET="your_refresh_secret"
OPENAI_API_KEY="your_openai_api_key"
PORT=5000
NODE_ENV=development
```

**Client (.env)**
```env
VITE_API_URL="http://localhost:5000/api"
VITE_SOCKET_URL="http://localhost:5000"
```

## 🧪 Testing

```bash
# Run client tests
cd client
npm test

# Run server tests
cd server
npm test
```

## 📦 Deployment

### Production Build
```bash
# Build client
cd client
npm run build

# Start production server
cd server
npm start
```

### Docker Deployment
```bash
# Build and run with Docker Compose
docker-compose up --build
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- Traditional Filipino game communities for preserving these cultural treasures
- OpenAI for providing AI capabilities
- Phaser.js community for the excellent game framework
- React and Node.js communities for the robust ecosystem

## 📞 Support

For support, email support@sari-laro.com or join our Discord community.

---

**Made with ❤️ in the Philippines** 🇵🇭

import Phaser from 'phaser';
import api from '../../../utils/api';

export class LuksongBakaLogic {
  constructor(scene) {
    this.scene = scene;
    this.state = {
      gamePhase: 'waiting', // waiting, running, jumping, result, gameOver
      currentLevel: 1,
      playerScore: 0,
      lives: 3,
      gameActive: false,
      bakaHeight: 50, // Starting height of baka obstacle (as per description)
      jumpStrength: 400, // Increased jump velocity for better gameplay
      gameMode: 'single', // single, ai, multiplayer
      aiDifficulty: 1, // 1-3 for AI opponent
      timeBonus: 0,
      levelStartTime: 0,
      canJump: true, // Prevent multiple jumps per obstacle
      currentObstacle: null,
      bestScore: 0, // Track best score for leaderboard
      isJumping: false,
      jumpPrepTime: 0,
      isRunning: false,
      runSpeed: 200,
      jumpZone: false, // Player is in the jump zone
      jumpTiming: 'perfect', // perfect, early, late
      isBuildingMomentum: false,
      momentumPower: 0, // 0-100 power level
      maxMomentumPower: 100,
      momentumBuildRate: 2, // Power increase per frame
      momentumDecayRate: 1, // Power decrease per frame when not building
      spaceKeyPressed: false,
      spaceKeyStartTime: 0,
      playerVelocity: 0, // Current player velocity
      maxVelocity: 300, // Maximum forward/backward velocity
      acceleration: 5, // Acceleration rate
      friction: 2, // Friction when not pressing keys
      
      // Multiplayer state
      isMultiplayer: false,
      matchId: null,
      playerId: null,
      opponentId: null,
      opponentScore: 0,
      opponentPosition: { x: 0, y: 0 },
      currentPlayers: 1,
      maxPlayers: 2,
      matchReady: false
    };
    
    // Game objects
    this.player = null;
    this.baka = null; // The cow obstacle
    this.ground = null;
    
    // UI elements
    this.scoreText = null;
    this.scoreBg = null;
    this.livesText = null;
    this.levelText = null;
    this.gameMessage = null;
    this.jumpIndicator = null;
    this.bakaIndicator = null;
    this.bakaHeightText = null;
    this.jumpZoneIndicator = null;
    this.jumpZoneText = null;
    this.jumpZoneTimer = null;
    this.powerMeter = null;
    this.powerMeterText = null;
    this.jumpMonitoringTimer = null;
    this.bakaCollisionBox = null;
    this.playerCollisionBox = null;
    this.showCollisionBoxes = false; // Disabled by default
    this.collisionIndicator = null;
    this.collisionToggleButton = null;
    this.collisionThresholdIndicator = null;
    this.restartButtons = null;
    this.isMobile = this.detectMobileDevice();
    this.deviceIndicator = null;
    
    // Game Over overlay elements
    this.gameOverOverlay = null;
    this.gameOverElements = [];
    
    // AI opponent (if in AI mode)
    this.aiOpponent = null;
    this.aiScore = 0;
    
    // Multiplayer objects
    this.opponent = null; // Opponent player sprite
    this.socket = null; // Socket connection for multiplayer
    this.lastSyncTime = 0; // Throttle sync updates
    this.syncInterval = 200; // Sync every 200ms
    this.matchReadinessTimer = null; // Timer for periodic match readiness checks
    
    // Multiplayer players management
    this.allPlayers = new Map(); // Map of playerId -> player sprite
    this.playerLabels = new Map(); // Map of playerId -> player name label
    this.playerColors = [0x00ff00, 0xff0000, 0x0000ff, 0xffff00, 0xff00ff, 0x00ffff]; // Different colors for each player
  }

  initialize(width, height, options = {}) {
    // Store field dimensions
    this.fieldWidth = width;
    this.fieldHeight = height;
    
    // Track game start time for duration calculation
    this.state.gameStartTime = this.scene.time.now;
    
    // Store user data for name display
    this.userData = options.userData || null;
    
    // Store game ID for API calls
    this.gameId = this.scene.game.gameData?.gameId || 'luksong-baka';
    
    // Initialize multiplayer if specified
    if (options.multiplayer) {
      console.log('LuksongBakaLogic: Initializing multiplayer mode with options:', options);
      this.initializeMultiplayer(options);
    } else {
      console.log('LuksongBakaLogic: Single player mode - no multiplayer options provided');
    }
    
    // Define fixed asset dimensions
    const playerWidth = 32;
    const playerHeight = 48;
    const groundHeight = 20;
    
    // Create ground
    this.ground = this.scene.physics.add.staticGroup();
    const groundSprite = this.ground.create(width / 2, height - 30, 'ground');
    groundSprite.setDisplaySize(width, groundHeight).refreshBody();
    
    // Create player starting from the left side (further left to avoid overlap)
    if (this.state.isMultiplayer) {
      this.createMultiplayerPlayers();
    } else {
      this.createSinglePlayer();
    }
    
    // Create the Baka (cow obstacle) in the center-right area as a static sprite
    // Position Baka so its bottom edge touches the ground
    const groundY = height - 30; // Ground is positioned at height - 30
    const bakaY = groundY - (this.state.bakaHeight / 2); // Position so bottom touches ground
    this.baka = this.scene.add.sprite(width * 0.7, bakaY, 'obstacle');
    this.baka.setDisplaySize(60, this.state.bakaHeight);
    // Make it a static physics body for collision detection only
    this.scene.physics.add.existing(this.baka, true); // true = static body
    this.scene.physics.add.collider(this.baka, this.ground);
    
    // Store screen dimensions for jump zone calculation
    this.screenWidth = width;
    this.screenHeight = height;
    
    // Set up collision with Baka
    this.scene.physics.add.overlap(this.player, this.baka, this.hitBaka.bind(this), null, this);
    
    // Create animations
    this.scene.anims.create({
      key: 'jump',
      frames: this.scene.anims.generateFrameNumbers('player-jump', { start: 0, end: 2 }),
      frameRate: 10,
      repeat: 0
    });
    
    // Store player dimensions for animation size preservation
    this.playerDimensions = { width: playerWidth, height: playerHeight };
    
    // Ensure player visibility at start
    this.ensurePlayerVisible();
    
    // Initialize bounds checking
    this.initializeBoundsChecking();
    
    // Collision boxes are disabled by default (showCollisionBoxes = false)
    
    // Initialize game phase
    this.waitingPhase();
  }
  
  // Initialize multiplayer mode
  initializeMultiplayer(options) {
    this.state.isMultiplayer = true;
    this.state.gameMode = 'multiplayer';
    this.state.matchId = options.matchId;
    this.state.playerId = options.playerId;
    this.state.currentPlayers = options.currentPlayers || 1;
    this.state.maxPlayers = options.maxPlayers || 2;
    this.state.matchReady = false; // Initialize as not ready
    this.socket = options.socket;
    
    // Set up socket event listeners
    this.setupSocketListeners();
    
    console.log('LuksongBakaLogic: === MULTIPLAYER GAME INITIALIZED ===');
    console.log('LuksongBakaLogic: Match ID:', this.state.matchId);
    console.log('LuksongBakaLogic: Current Player ID:', this.state.playerId);
    console.log('LuksongBakaLogic: Players in game:', this.state.currentPlayers, '/', this.state.maxPlayers);
    console.log('LuksongBakaLogic: Match Ready:', this.state.matchReady);
    console.log('LuksongBakaLogic: Socket connected:', this.socket ? this.socket.connected : 'No socket');
    console.log('LuksongBakaLogic: === END MULTIPLAYER INIT ===');
    
    // Immediate check: if we already have all players, set matchReady to true
    if (this.state.currentPlayers >= this.state.maxPlayers && !this.state.matchReady) {
      console.log('LuksongBakaLogic: IMMEDIATE CHECK - All players already present, setting matchReady to TRUE');
      this.state.matchReady = true;
    }
    
    // Fetch current match data to ensure we have the correct player count
    this.fetchCurrentMatchData();
  }
  
  // Fetch current match data to ensure we have the correct player count
  async fetchCurrentMatchData() {
    if (!this.state.matchId) return;
    
    try {
      console.log('LuksongBakaLogic: Fetching current match data for match:', this.state.matchId);
      const response = await api.get(`/matches/${this.state.matchId}`);
      const matchData = response.data;
      
      console.log('LuksongBakaLogic: Fetched match data:', matchData);
      console.log('LuksongBakaLogic: Current players from API:', matchData.match?.currentPlayers);
      console.log('LuksongBakaLogic: Max players from API:', matchData.match?.maxPlayers);
      
      // Update player count if it's different and match data is available
      if (matchData.match && matchData.match.currentPlayers !== undefined && matchData.match.currentPlayers !== this.state.currentPlayers) {
        console.log('LuksongBakaLogic: Updating player count from', this.state.currentPlayers, 'to', matchData.match.currentPlayers);
        this.state.currentPlayers = matchData.match.currentPlayers;
        this.state.maxPlayers = matchData.match.maxPlayers;
        
        // Check if match should be ready now
        if (this.state.currentPlayers >= this.state.maxPlayers && !this.state.matchReady) {
          console.log('LuksongBakaLogic: FETCH CHECK - All players present, setting matchReady to TRUE');
          this.state.matchReady = true;
          
          // If we're in waiting phase, start immediately
          if (this.state.gamePhase === 'waiting') {
            console.log('LuksongBakaLogic: FETCH CHECK - Currently in waiting phase, starting game immediately');
            
            // Clean up waiting timer
            if (this.waitingTimer) {
              this.waitingTimer.destroy();
              this.waitingTimer = null;
            }
            
            // Clean up match readiness timer
            if (this.matchReadinessTimer) {
              this.matchReadinessTimer.destroy();
              this.matchReadinessTimer = null;
            }
            
            this.showGameMessage('All players ready! Starting game...', 'success', 2000);
            this.scene.time.delayedCall(2000, () => {
              this.waitingPhase();
            });
          }
        }
      }
    } catch (error) {
      console.error('LuksongBakaLogic: Failed to fetch match data:', error);
    }
  }
  
  // Set up socket event listeners for multiplayer
  setupSocketListeners() {
    console.log('LuksongBakaLogic: === SETTING UP SOCKET LISTENERS ===');
    console.log('LuksongBakaLogic: Socket available:', !!this.socket);
    console.log('LuksongBakaLogic: Socket connected:', this.socket ? this.socket.connected : 'No socket');
    
    if (!this.socket) {
      console.log('LuksongBakaLogic: No socket available - cannot set up listeners');
      return;
    }
    
    console.log('LuksongBakaLogic: Setting up socket event listeners...');
    
    // Listen for player position updates from other players
    this.socket.on('luksong-baka-player-move', (data) => {
      this.updatePlayerPosition(data);
    });
    
    // Listen for new players joining
    this.socket.on('luksong-baka-player-joined', (data) => {
      this.addNewPlayer(data);
    });
    
    // Listen for players leaving
    this.socket.on('luksong-baka-player-left', (data) => {
      this.removePlayer(data.playerId);
    });
    
    // Listen for game state synchronization
    this.socket.on('luksong-baka-game-state', (data) => {
      this.syncGameState(data);
    });
    
    // Listen for game end
    this.socket.on('luksong-baka-game-end', (data) => {
      this.handleMultiplayerGameEnd(data);
    });
    
    // Listen for score updates
    this.socket.on('luksong-baka-score-update', (data) => {
      if (data.playerId !== this.state.playerId) {
        this.state.opponentScore = data.score;
        this.updateScore();
      }
    });
    
    // Listen for match start event
    console.log('LuksongBakaLogic: Setting up match-start event listener');
    this.socket.on('match-start', (data) => {
      
      // Verify this is for our match
      if (data.matchId !== this.state.matchId) {
        console.log('LuksongBakaLogic: Ignoring match-start event for different match:', data.matchId);
        return;
      }
      
      console.log('LuksongBakaLogic: Setting matchReady to TRUE via match-start event');
      console.log('LuksongBakaLogic: Previous matchReady state:', this.state.matchReady);
      this.state.matchReady = true;
      console.log('LuksongBakaLogic: New matchReady state:', this.state.matchReady);
      
      // Clean up waiting timer if it exists
      if (this.waitingTimer) {
        console.log('LuksongBakaLogic: Cleaning up waiting timer');
        this.waitingTimer.destroy();
        this.waitingTimer = null;
      }
      
      // Clean up match readiness timer
      if (this.matchReadinessTimer) {
        console.log('LuksongBakaLogic: Cleaning up match readiness timer');
        this.matchReadinessTimer.destroy();
        this.matchReadinessTimer = null;
      }
      
      // If we're currently in waiting phase, start immediately
      if (this.state.gamePhase === 'waiting') {
        console.log('LuksongBakaLogic: Currently in waiting phase - starting game immediately');
        this.showGameMessage('Match is ready! All players have joined.', 'success', 2000);
        this.scene.time.delayedCall(2000, () => {
          this.waitingPhase();
        });
      } else {
        this.showGameMessage('Match is ready! All players have joined.', 'success', 3000);
        // Start the game after a short delay
        this.scene.time.delayedCall(3000, () => {
          this.waitingPhase();
        });
      }
    });

    // Add a periodic check for match readiness (fallback mechanism)
    this.matchReadinessTimer = this.scene.time.addEvent({
      delay: 1000, // Check every 1 second for faster updates
      callback: () => {
        if (this.state.isMultiplayer && !this.state.matchReady) {
          console.log('LuksongBakaLogic: === PERIODIC MATCH READINESS CHECK ===');
          console.log('LuksongBakaLogic: Checking if match should be ready...');
          console.log('LuksongBakaLogic: currentPlayers:', this.state.currentPlayers);
          console.log('LuksongBakaLogic: maxPlayers:', this.state.maxPlayers);
          console.log('LuksongBakaLogic: matchReady:', this.state.matchReady);
          
          // Fetch current match data to ensure we have the latest player count
          this.fetchCurrentMatchData();
          
          // If we have all players but matchReady is still false, set it to true
          if (this.state.currentPlayers >= this.state.maxPlayers) {
            console.log('LuksongBakaLogic: PERIODIC CHECK - All players present, setting matchReady to TRUE');
            this.state.matchReady = true;
            
            // Clean up waiting timer
            if (this.waitingTimer) {
              this.waitingTimer.destroy();
              this.waitingTimer = null;
            }
            
            // Clean up this timer
            if (this.matchReadinessTimer) {
              this.matchReadinessTimer.destroy();
              this.matchReadinessTimer = null;
            }
            
            this.showGameMessage('Match is ready! All players have joined.', 'success', 3000);
            // Start the game after a short delay
            this.scene.time.delayedCall(3000, () => {
              this.waitingPhase();
            });
          }
        } else if (this.state.matchReady) {
          if (this.matchReadinessTimer) {
            this.matchReadinessTimer.destroy();
            this.matchReadinessTimer = null;
          }
        }
      },
      loop: true
    });

    // Listen for lobby player joined events to update player count in real-time
    this.socket.on('lobby-player-joined', (data) => {
      console.log('LuksongBakaLogic: === LOBBY PLAYER JOINED EVENT ===');
      console.log('LuksongBakaLogic: Player joined data:', data);
      console.log('LuksongBakaLogic: Our matchId:', this.state.matchId);
      console.log('LuksongBakaLogic: Event matchId:', data.match?.id);
      
      if (data.match && data.match.id === this.state.matchId) {
        this.state.currentPlayers = data.match.currentPlayers;
        this.state.maxPlayers = data.match.maxPlayers;
        
        // Update match data in game data
        if (this.scene.game.gameData && this.scene.game.gameData.matchData) {
          this.scene.game.gameData.matchData.currentPlayers = data.match.currentPlayers;
          this.scene.game.gameData.matchData.maxPlayers = data.match.maxPlayers;
          this.scene.game.gameData.matchData.participants = data.match.participants || this.scene.game.gameData.matchData.participants;
        }
        
        // Refresh multiplayer players to add new participants
        this.refreshMultiplayerPlayers();
        
        console.log('LuksongBakaLogic: Updated player count:', this.state.currentPlayers, '/', this.state.maxPlayers);
        console.log('LuksongBakaLogic: Current matchReady state:', this.state.matchReady);
        console.log('LuksongBakaLogic: Current game phase:', this.state.gamePhase);
        console.log('LuksongBakaLogic: Checking readiness conditions:');
        console.log('LuksongBakaLogic: - currentPlayers >= maxPlayers:', this.state.currentPlayers >= this.state.maxPlayers);
        console.log('LuksongBakaLogic: - !matchReady:', !this.state.matchReady);
        console.log('LuksongBakaLogic: - Both conditions met:', this.state.currentPlayers >= this.state.maxPlayers && !this.state.matchReady);
        
        // If we're in waiting phase and all players are present, immediately check readiness
        if (this.state.gamePhase === 'waiting' && this.state.currentPlayers >= this.state.maxPlayers) {
          console.log('LuksongBakaLogic: IMMEDIATE WAITING CHECK - All players present in waiting phase');
          this.state.matchReady = true;
          
          // Clean up waiting timer
          if (this.waitingTimer) {
            this.waitingTimer.destroy();
            this.waitingTimer = null;
          }
          
          this.showGameMessage('All players ready! Starting game...', 'success', 3000);
          // Start the game after a short delay
          this.scene.time.delayedCall(3000, () => {
            this.waitingPhase();
          });
          return;
        }
        
        // Check if match is ready to start
        if (this.state.currentPlayers >= this.state.maxPlayers && !this.state.matchReady) {
          console.log('LuksongBakaLogic: Match is now ready! Starting game...');
          console.log('LuksongBakaLogic: Setting matchReady to TRUE via player count check');
          console.log('LuksongBakaLogic: Previous matchReady state:', this.state.matchReady);
          this.state.matchReady = true;
          console.log('LuksongBakaLogic: New matchReady state:', this.state.matchReady);
          
          // Clean up waiting timer if it exists
          if (this.waitingTimer) {
            this.waitingTimer.destroy();
            this.waitingTimer = null;
          }
          
          this.showGameMessage('Match is ready! All players have joined.', 'success', 3000);
          // Start the game after a short delay
          this.scene.time.delayedCall(3000, () => {
            this.waitingPhase();
          });
        }
      }
      
      console.log('LuksongBakaLogic: === END LOBBY PLAYER JOINED ===');
    });
    
    console.log('LuksongBakaLogic: === SOCKET LISTENERS SETUP COMPLETE ===');
  }
  
  // Create single player for single player mode
  createSinglePlayer() {
    const playerWidth = 32;
    const playerHeight = 48;
    
    // Position player in start zone
    const startX = 30;
    const startY = this.fieldHeight - 80;
    
    // Create player - always use physics sprite for consistency
    if (this.scene.textures.exists('player')) {
      this.player = this.scene.physics.add.sprite(startX, startY, 'player');
    } else {
      // Create a physics sprite with a colored rectangle as fallback
      this.player = this.scene.physics.add.sprite(startX, startY, 'player');
      // If texture doesn't exist, Phaser will create a colored rectangle automatically
      this.player.setTint(0x00ff00); // Green tint for visibility
    }
    
    this.player.setDisplaySize(playerWidth, playerHeight);
    this.player.setCollideWorldBounds(false); // Allow player to move freely vertically
    this.player.body.setGravityY(300); // Ensure gravity is applied
    this.player.body.setBounce(0); // No bounce
    this.scene.physics.add.collider(this.player, this.ground);
    
    // Create player name label
    this.playerNameLabel = this.scene.add.text(startX, startY - 30, this.getPlayerName(), {
      fontSize: '14px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 2,
      align: 'center'
    }).setOrigin(0.5);
    
    // Store player dimensions
    this.playerDimensions = { width: playerWidth, height: playerHeight };
  }
  
  // Create all players for multiplayer mode
  createMultiplayerPlayers() {
    const playerWidth = 32;
    const playerHeight = 48;
    
    // Get all players from match data
    const allPlayerIds = this.getAllPlayerIds();
    console.log('Creating multiplayer players:', allPlayerIds);
    
    // If we only have our own player ID, wait for more participants
    if (allPlayerIds.length === 1 && allPlayerIds[0] === this.state.playerId) {
      console.log('LuksongBakaLogic: Only current player found, creating single player for now');
      this.createSinglePlayer();
      
      // Set up a timer to check for more participants
      this.scene.time.delayedCall(1000, () => {
        this.refreshMultiplayerPlayers();
      });
      return;
    }
    
    allPlayerIds.forEach((playerId, index) => {
      // Calculate position for each player (spread them out horizontally)
      const startX = 30 + (index * 60); // Space players 60px apart
      const startY = this.fieldHeight - 80;
      
      // Create player sprite
      let playerSprite;
      if (this.scene.textures.exists('player')) {
        playerSprite = this.scene.physics.add.sprite(startX, startY, 'player');
      } else {
        playerSprite = this.scene.physics.add.sprite(startX, startY, 'player');
        // Set different color for each player
        const colorIndex = index % this.playerColors.length;
        playerSprite.setTint(this.playerColors[colorIndex]);
      }
      
      playerSprite.setDisplaySize(playerWidth, playerHeight);
      playerSprite.setCollideWorldBounds(false); // Allow player to move freely vertically
      playerSprite.body.setGravityY(300); // Ensure gravity is applied
      playerSprite.body.setBounce(0); // No bounce
      this.scene.physics.add.collider(playerSprite, this.ground);
      
      // Create player name label
      const playerName = this.getPlayerNameById(playerId);
      const playerLabel = this.scene.add.text(startX, startY - 30, playerName, {
        fontSize: '14px',
        fill: '#ffffff',
        fontFamily: 'Arial',
        stroke: '#000000',
        strokeThickness: 2,
        align: 'center'
      }).setOrigin(0.5);
      
      // Store player sprite and label
      this.allPlayers.set(playerId, playerSprite);
      this.playerLabels.set(playerId, playerLabel);
      
      // Set the current player as the main player for controls
      if (playerId === this.state.playerId) {
        this.player = playerSprite;
        this.playerNameLabel = playerLabel;
      }
      
      console.log(`Created player ${playerId} at position:`, { x: startX, y: startY, name: playerName });
    });
    
    // Store player dimensions
    this.playerDimensions = { width: playerWidth, height: playerHeight };
  }
  
  // Refresh multiplayer players when match data is updated
  refreshMultiplayerPlayers() {
    const allPlayerIds = this.getAllPlayerIds();
    console.log('LuksongBakaLogic: Refreshing multiplayer players:', allPlayerIds);
    
    // Check if we have new players that weren't created yet
    allPlayerIds.forEach((playerId, index) => {
      if (!this.allPlayers.has(playerId)) {
        console.log(`LuksongBakaLogic: Adding new player ${playerId} to existing game`);
        this.addNewPlayer({
          playerId,
          playerName: this.getPlayerNameById(playerId),
          position: {
            x: 30 + (index * 60),
            y: this.fieldHeight - 80
          }
        });
      }
    });
  }
  
  // Add a new player to the game
  addNewPlayer(data) {
    const { playerId, playerName, position } = data;
    
    // Don't add ourselves
    if (playerId === this.state.playerId) return;
    
    // Don't add if player already exists
    if (this.allPlayers.has(playerId)) return;
    
    const playerWidth = 32;
    const playerHeight = 48;
    
    // Create player sprite
    let playerSprite;
    if (this.scene.textures.exists('player')) {
      playerSprite = this.scene.physics.add.sprite(position.x, position.y, 'player');
    } else {
      playerSprite = this.scene.physics.add.sprite(position.x, position.y, 'player');
      // Set different color for new player
      const colorIndex = this.allPlayers.size % this.playerColors.length;
      playerSprite.setTint(this.playerColors[colorIndex]);
    }
    
    playerSprite.setDisplaySize(playerWidth, playerHeight);
    playerSprite.setCollideWorldBounds(false); // Allow player to move freely vertically
    playerSprite.body.setGravityY(300); // Ensure gravity is applied
    playerSprite.body.setBounce(0); // No bounce
    this.scene.physics.add.collider(playerSprite, this.ground);
    
    // Create player name label
    const playerLabel = this.scene.add.text(position.x, position.y - 30, playerName, {
      fontSize: '14px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 2,
      align: 'center'
    }).setOrigin(0.5);
    
    // Store player sprite and label
    this.allPlayers.set(playerId, playerSprite);
    this.playerLabels.set(playerId, playerLabel);
    
    console.log(`Added new player ${playerId} (${playerName}) to the game`);
  }
  
  // Remove a player from the game
  removePlayer(playerId) {
    // Don't remove ourselves
    if (playerId === this.state.playerId) return;
    
    const playerSprite = this.allPlayers.get(playerId);
    const playerLabel = this.playerLabels.get(playerId);
    
    if (playerSprite) {
      playerSprite.destroy();
      this.allPlayers.delete(playerId);
    }
    
    if (playerLabel) {
      playerLabel.destroy();
      this.playerLabels.delete(playerId);
    }
    
    console.log(`Removed player ${playerId} from the game`);
  }
  
  // Update player position from network data
  updatePlayerPosition(data) {
    console.log('LuksongBakaLogic: === RECEIVED POSITION UPDATE ===');
    console.log('LuksongBakaLogic: Received position data:', data);
    
    const { playerId, position } = data;
    
    // Don't update our own position
    if (playerId === this.state.playerId) {
      console.log('LuksongBakaLogic: Ignoring position update for own player');
      return;
    }
    
    console.log('LuksongBakaLogic: Looking for player sprite for ID:', playerId);
    const playerSprite = this.allPlayers.get(playerId);
    const playerLabel = this.playerLabels.get(playerId);
    
    console.log('LuksongBakaLogic: Found player sprite:', !!playerSprite);
    console.log('LuksongBakaLogic: Found player label:', !!playerLabel);
    
    if (playerSprite) {
      console.log('LuksongBakaLogic: Updating sprite position from', { x: playerSprite.x, y: playerSprite.y }, 'to', position);
      playerSprite.setPosition(position.x, position.y);
    } else {
      console.log('LuksongBakaLogic: Player sprite not found for ID:', playerId);
      console.log('LuksongBakaLogic: Available players:', Array.from(this.allPlayers.keys()));
    }
    
    if (playerLabel) {
      playerLabel.setPosition(position.x, position.y - 30);
    }
    
    console.log('LuksongBakaLogic: Position update completed for player', playerId);
  }
  
  // Sync player position with other players
  syncPlayerPosition() {
    if (!this.socket || !this.socket.connected) {
      console.log('LuksongBakaLogic: syncPlayerPosition - Socket not connected');
      return;
    }
    
    const now = Date.now();
    if (now - this.lastSyncTime < this.syncInterval) return;
    
    this.lastSyncTime = now;
    
    // Send position update to other players
    const positionData = {
      matchId: this.state.matchId,
      playerId: this.state.playerId,
      position: {
        x: this.player.x,
        y: this.player.y
      }
    };
    
    console.log('LuksongBakaLogic: Sending position update:', positionData);
    this.socket.emit('luksong-baka-player-move', positionData);
  }
  
  // Sync game state with other players
  syncGameState(data) {
    // Sync game phase
    if (data.gamePhase && data.gamePhase !== this.state.gamePhase) {
      this.state.gamePhase = data.gamePhase;
    }
    
    // Sync baka height
    if (data.bakaHeight && data.bakaHeight !== this.state.bakaHeight) {
      this.state.bakaHeight = data.bakaHeight;
      this.updateBakaHeight();
    }
  }
  
  // Send game state to other players
  sendGameState() {
    if (!this.socket || !this.state.isMultiplayer) return;
    
    const gameState = {
      gamePhase: this.state.gamePhase,
      bakaHeight: this.state.bakaHeight,
      currentLevel: this.state.currentLevel,
      playerScore: this.state.playerScore
    };
    
    this.socket.emit('luksong-baka-game-state', {
      matchId: this.state.matchId,
      playerId: this.state.playerId,
      gameState
    });
  }
  
  // Send score update to other players
  sendScoreUpdate() {
    if (!this.socket || !this.state.isMultiplayer) return;
    
    this.socket.emit('luksong-baka-score-update', {
      matchId: this.state.matchId,
      playerId: this.state.playerId,
      score: this.state.playerScore
    });
  }
  
  // Handle multiplayer game end
  handleMultiplayerGameEnd() {
    this.state.gameActive = false;
    
    // Determine winner
    let winner = 'draw';
    if (this.state.playerScore > this.state.opponentScore) {
      winner = 'player';
    } else if (this.state.opponentScore > this.state.playerScore) {
      winner = 'opponent';
    }
    
    this.showGameMessage(
      `Game Over!\nYour Score: ${this.state.playerScore}\nOpponent Score: ${this.state.opponentScore}\nWinner: ${winner === 'player' ? 'You!' : winner === 'opponent' ? 'Opponent' : 'Draw!'}`,
      winner === 'player' ? 'success' : winner === 'opponent' ? 'error' : 'info',
      5000
    );
    
    // Show restart options after delay
    this.scene.time.delayedCall(5000, () => {
      this.showMultiplayerRestartOptions();
    });
  }
  
  // Get all player IDs in the current match
  getAllPlayerIds() {
    if (!this.state.isMultiplayer) {
      return [this.state.playerId];
    }
    
    // Get actual participant information from match data
    const matchData = this.scene.game.gameData?.matchData;
    console.log('LuksongBakaLogic: getAllPlayerIds - matchData:', matchData);
    
    if (matchData && matchData.participants) {
      const participantIds = matchData.participants.map(participant => participant.userId || participant.id);
      console.log('LuksongBakaLogic: getAllPlayerIds - participantIds:', participantIds);
      return participantIds;
    }
    
    // Fallback: if no participants data, create a simple array with current player
    console.log('LuksongBakaLogic: getAllPlayerIds - No participants data, using fallback');
    return [this.state.playerId];
  }
  
  // Get player name by ID
  getPlayerNameById(playerId) {
    if (playerId === this.state.playerId) {
      return this.getPlayerName();
    }
    
    // Get actual participant information from match data
    const matchData = this.scene.game.gameData?.matchData;
    if (matchData && matchData.participants) {
      const participant = matchData.participants.find(p => (p.userId || p.id) === playerId);
      if (participant && participant.user && participant.user.username) {
        return participant.user.username;
      }
    }
    
    // Fallback: use a generic name
    return `Player ${playerId}`;
  }
  
  // Get player name for display
  getPlayerName() {
    // Use stored user data first
    if (this.userData && this.userData.username) {
      return this.userData.username;
    }
    
    // Try to get user data from the scene or global context
    if (this.scene.game && this.scene.game.userData) {
      return this.scene.game.userData.username || 'Player';
    }
    
    // Fallback to checking localStorage or cookies
    try {
      const userData = localStorage.getItem('user');
      if (userData) {
        const user = JSON.parse(userData);
        return user.username || 'Player';
      }
    } catch {
      console.log('Could not get user data from localStorage');
    }
    
    return 'Player';
  }
  
  // Universal bounds checking system
  initializeBoundsChecking() {
    // Set up bounds checking for all assets
    this.constrainAllAssetsToBounds();
  }
  
  constrainAssetToBounds(asset, margin = 20) {
    if (!asset) return;
    
    // Get asset dimensions
    const assetWidth = asset.displayWidth || asset.width || 32;
    const assetHeight = asset.displayHeight || asset.height || 32;
    
    // Calculate bounds with margin
    const halfWidth = assetWidth / 2;
    const halfHeight = assetHeight / 2;
    const minX = margin + halfWidth;
    const maxX = this.screenWidth - margin - halfWidth;
    const minY = margin + halfHeight;
    const maxY = this.screenHeight - margin - halfHeight;
    
    // Clamp position
    const clampedX = Phaser.Math.Clamp(asset.x, minX, maxX);
    const clampedY = Phaser.Math.Clamp(asset.y, minY, maxY);
    
    // Apply clamped position
    asset.setPosition(clampedX, clampedY);
    
    // Log if asset was constrained
    if (asset.x !== clampedX || asset.y !== clampedY) {
      console.log('Asset constrained to bounds');
    }
    
    return { clampedX, clampedY };
  }
  
  constrainAllAssetsToBounds() {
    // Constrain player
    if (this.player) {
      this.constrainAssetToBounds(this.player, 30);
    }
    
    // Note: Baka is now a static obstacle and doesn't need bounds checking
    
    // Constrain obstacles
    if (this.obstacles && this.obstacles.children) {
      this.obstacles.children.entries.forEach(obstacle => {
        if (obstacle && obstacle.active) {
          this.constrainAssetToBounds(obstacle, 20);
        }
      });
    }
  }

  // Game Phase Methods
  waitingPhase() {
    console.log('LuksongBakaLogic: === WAITING PHASE CALLED ===');
    console.log('LuksongBakaLogic: isMultiplayer:', this.state.isMultiplayer);
    console.log('LuksongBakaLogic: matchReady:', this.state.matchReady);
    console.log('LuksongBakaLogic: currentPlayers:', this.state.currentPlayers);
    console.log('LuksongBakaLogic: maxPlayers:', this.state.maxPlayers);
    console.log('LuksongBakaLogic: matchId:', this.state.matchId);
    
    // Fallback check: if all players are present but matchReady is still false
    if (this.state.isMultiplayer && this.state.currentPlayers >= this.state.maxPlayers && !this.state.matchReady) {
      console.log('LuksongBakaLogic: FALLBACK WAITING CHECK - All players present, setting matchReady to TRUE');
      this.state.matchReady = true;
    }
    
    // Check if this is multiplayer and if match is ready
    if (this.state.isMultiplayer && !this.state.matchReady) {
      console.log('LuksongBakaLogic: Game NOT ready - showing waiting screen');
      console.log('LuksongBakaLogic: Reason: isMultiplayer=true AND matchReady=false');
      this.showWaitingForPlayers();
      return;
    }
    
    console.log('LuksongBakaLogic: Game IS ready - proceeding with waiting phase');
    console.log('LuksongBakaLogic: === STARTING GAME WAITING ===');
    
    this.state.gamePhase = 'waiting';
    this.state.gameActive = true;
    this.state.canJump = true;
    this.state.isJumping = false;
    this.state.isRunning = false;
    this.state.jumpZone = false;
    this.state.isBuildingMomentum = false;
    this.state.momentumPower = 0;
    this.state.spaceKeyPressed = false;
    this.state.playerVelocity = 0;
    this.state.levelStartTime = this.scene.time.now;
    

    
    // Reset player position to left side (further left to avoid overlap)
    this.player.setX(30);
    this.player.setY(this.scene.cameras.main.height - 80);
    this.player.setVelocityX(0);
    this.player.setVelocityY(0); // Reset velocity
    
    // Ensure player is visible and active
    this.ensurePlayerVisible();
    
    // Update Baka height for current level
    this.updateBakaHeight();
    
    // Show instruction overlay based on device type
    const instructionMessage = this.isMobile
      ? 'Use A/D to build momentum, tap screen or SPACE to jump!'
      : 'Use A/D to build momentum, SPACE to jump!';
    this.showGameMessage(instructionMessage, 'info', 5000);
    
    // Show power meter
    this.showPowerMeter();
    
    // Create enhanced score display
    this.createScoreDisplay();
    
    // Collision box toggle is disabled
    // this.showCollisionBoxToggle();
    
    // Show device indicator
    this.showDeviceIndicator();
    
    // Load best score from localStorage
    this.loadBestScore();
  }
  
  // Show waiting message for multiplayer games
  showWaitingForPlayers() {
    console.log('LuksongBakaLogic: === SHOW WAITING FOR PLAYERS ===');
    console.log('LuksongBakaLogic: Setting gamePhase to waiting');
    console.log('LuksongBakaLogic: Current state - isMultiplayer:', this.state.isMultiplayer);
    console.log('LuksongBakaLogic: Current state - matchReady:', this.state.matchReady);
    console.log('LuksongBakaLogic: Current state - currentPlayers:', this.state.currentPlayers);
    console.log('LuksongBakaLogic: Current state - maxPlayers:', this.state.maxPlayers);
    
    this.state.gamePhase = 'waiting';
    
    // Check if we already have all players (fallback mechanism)
    if (this.state.currentPlayers >= this.state.maxPlayers && !this.state.matchReady) {
      console.log('LuksongBakaLogic: FALLBACK CHECK - All players present but matchReady is false');
      console.log('LuksongBakaLogic: Setting matchReady to TRUE via fallback check');
      this.state.matchReady = true;
      
      // Clean up waiting timer if it exists
      if (this.waitingTimer) {
        this.waitingTimer.destroy();
        this.waitingTimer = null;
      }
      
      this.showGameMessage('All players ready! Starting game...', 'success', 3000);
      // Start the game after a short delay
      this.scene.time.delayedCall(3000, () => {
        this.waitingPhase();
      });
      return;
    }
    
    this.showGameMessage('Waiting for all players to join...', 'info', 5000);
    
    // Set up periodic check to show waiting message and check for readiness
    this.waitingTimer = this.scene.time.addEvent({
      delay: 5000,
      callback: () => {
        console.log('LuksongBakaLogic: === WAITING TIMER CALLBACK ===');
        console.log('LuksongBakaLogic: Timer fired - checking if still waiting');
        console.log('LuksongBakaLogic: isMultiplayer:', this.state.isMultiplayer);
        console.log('LuksongBakaLogic: matchReady:', this.state.matchReady);
        console.log('LuksongBakaLogic: currentPlayers:', this.state.currentPlayers);
        console.log('LuksongBakaLogic: maxPlayers:', this.state.maxPlayers);
        console.log('LuksongBakaLogic: Still waiting?', this.state.isMultiplayer && !this.state.matchReady);
        
        // Fallback check: if all players are present but matchReady is still false
        if (this.state.currentPlayers >= this.state.maxPlayers && !this.state.matchReady) {
          console.log('LuksongBakaLogic: FALLBACK TIMER CHECK - All players present, setting matchReady to TRUE');
          this.state.matchReady = true;
          
          // Clean up waiting timer
          if (this.waitingTimer) {
            this.waitingTimer.destroy();
            this.waitingTimer = null;
          }
          
          this.showGameMessage('All players ready! Starting game...', 'success', 3000);
          // Start the game after a short delay
          this.scene.time.delayedCall(3000, () => {
            this.waitingPhase();
          });
          return;
        }
        
        if (this.state.isMultiplayer && !this.state.matchReady) {
          console.log('LuksongBakaLogic: Still waiting - showing message');
          this.showGameMessage('Still waiting for players...', 'info', 5000);
        } else {
          console.log('LuksongBakaLogic: No longer waiting - timer will stop');
        }
      },
      loop: true
    });
    
    console.log('LuksongBakaLogic: === END SHOW WAITING FOR PLAYERS ===');
  }
  
  playPhase() {
    this.state.gamePhase = 'play';
    this.state.gameActive = true;
    this.state.canJump = true;
    
    this.showGameMessage('Jump over the Baka! Use SPACE or UP arrow.');
  }
  
  resultPhase(success = false) {

    
    // Prevent result phase if game is being restarted
    if (this.state.gamePhase === 'waiting' && this.state.gameActive) {

      return;
    }
    
    this.state.gamePhase = 'result';
    this.state.gameActive = false;
    this.state.canJump = false;
    this.state.isJumping = false;
    this.state.isRunning = false;
    this.state.jumpZone = false;
    
    // Clean up jump zone indicators
    if (this.jumpZoneIndicator) {
      this.jumpZoneIndicator.destroy();
      this.jumpZoneIndicator = null;
    }
    if (this.jumpZoneText) {
      this.jumpZoneText.destroy();
      this.jumpZoneText = null;
    }
    
    // Clean up jump monitoring timer
    if (this.jumpMonitoringTimer) {
      this.jumpMonitoringTimer.destroy();
      this.jumpMonitoringTimer = null;
    }
    
    if (success) {
      // Successful jump - increment score by 1 as per description
      this.state.playerScore += 1;
      
      // Bonus points for perfect timing
      let bonusPoints = 0;
      if (this.state.jumpTiming === 'perfect') {
        bonusPoints = 3;
        this.state.playerScore += bonusPoints;
      } else if (this.state.jumpTiming === 'good') {
        bonusPoints = 1;
        this.state.playerScore += bonusPoints;
      } else if (this.state.jumpTiming === 'weak') {
        bonusPoints = -1; // Penalty for weak momentum
        this.state.playerScore += bonusPoints;
      }
      
      // Display success message with timing info
      let message = 'Nice Jump!';
      if (bonusPoints > 0) {
        message += ` (+${bonusPoints} timing bonus!)`;
      }
      this.showGameMessage(message);
      
      // Increase Baka height by 15px as per description
      this.state.bakaHeight += 15;
      this.state.currentLevel++;
      
      // Update best score
      if (this.state.playerScore > this.state.bestScore) {
        this.state.bestScore = this.state.playerScore;
        this.saveBestScore();
      }
      
      // Send score update in multiplayer
      if (this.state.isMultiplayer) {
        this.sendScoreUpdate();
      }
      
      // Transition to next level after short delay
      this.scene.time.delayedCall(2000, () => {
        this.waitingPhase();
      });
    } else {
      // Player failed - show game over
      this.showGameOver();
    }
    
    this.updateScore();
  }
  
  // Helper method to update Baka height
  updateBakaHeight() {
    if (this.baka) {
      this.baka.setDisplaySize(60, this.state.bakaHeight);
      
      // Reposition Baka so its bottom edge stays on the ground
      const groundY = this.screenHeight - 30; // Ground is positioned at height - 30
      const bakaY = groundY - (this.state.bakaHeight / 2); // Position so bottom touches ground
      this.baka.setPosition(this.baka.x, bakaY);
      
      // Show baka height indicator
      this.showBakaHeightIndicator();
      
      // Update collision box
      this.updateBakaCollisionBox();
    }
  }
  
  // Create collision box for baka
  createBakaCollisionBox() {
    if (this.bakaCollisionBox) {
      this.bakaCollisionBox.destroy();
    }
    
    if (!this.showCollisionBoxes) return;
    
    this.bakaCollisionBox = this.scene.add.graphics();
    this.updateBakaCollisionBox();
  }
  
  // Update baka collision box
  updateBakaCollisionBox() {
    if (!this.bakaCollisionBox || !this.baka || !this.showCollisionBoxes) return;
    
    this.bakaCollisionBox.clear();
    
    // Get baka bounds with reduced collision area
    const bakaX = this.baka.x;
    const bakaY = this.baka.y;
    const bakaWidth = 60; // Fixed width from setDisplaySize
    const bakaHeight = this.state.bakaHeight; // Current baka height
    
    // Reduce collision box size by 20% to prevent false collisions
    const collisionWidth = bakaWidth * 0.8;
    const collisionHeight = bakaHeight * 0.8;
    
    // Draw collision box outline
    this.bakaCollisionBox.lineStyle(2, 0xff0000, 0.8);
    this.bakaCollisionBox.strokeRect(
      bakaX - collisionWidth / 2,
      bakaY - collisionHeight / 2,
      collisionWidth,
      collisionHeight
    );
    
    // Add semi-transparent fill
    this.bakaCollisionBox.fillStyle(0xff0000, 0.1);
    this.bakaCollisionBox.fillRect(
      bakaX - collisionWidth / 2,
      bakaY - collisionHeight / 2,
      collisionWidth,
      collisionHeight
    );
  }
  
  // Create collision box for player
  createPlayerCollisionBox() {
    if (this.playerCollisionBox) {
      this.playerCollisionBox.destroy();
    }
    
    if (!this.showCollisionBoxes) return;
    
    this.playerCollisionBox = this.scene.add.graphics();
    this.updatePlayerCollisionBox();
  }
  
  // Update player collision box
  updatePlayerCollisionBox() {
    if (!this.playerCollisionBox || !this.player || !this.showCollisionBoxes) return;
    
    this.playerCollisionBox.clear();
    
    // Get player bounds with reduced collision area
    const playerX = this.player.x;
    const playerY = this.player.y;
    const playerWidth = 32; // Fixed width from setDisplaySize
    const playerHeight = 48; // Fixed height from setDisplaySize
    
    // Reduce collision box size by 30% to prevent false collisions
    const collisionWidth = playerWidth * 0.7;
    const collisionHeight = playerHeight * 0.7;
    
    // Draw collision box outline
    this.playerCollisionBox.lineStyle(2, 0x00ff00, 0.8);
    this.playerCollisionBox.strokeRect(
      playerX - collisionWidth / 2,
      playerY - collisionHeight / 2,
      collisionWidth,
      collisionHeight
    );
    
    // Add semi-transparent fill
    this.playerCollisionBox.fillStyle(0x00ff00, 0.1);
    this.playerCollisionBox.fillRect(
      playerX - collisionWidth / 2,
      playerY - collisionHeight / 2,
      collisionWidth,
      collisionHeight
    );
  }
  
  // Update collision threshold indicator
  updateCollisionThresholdIndicator() {
    if (!this.showCollisionBoxes || !this.player || !this.baka) return;
    
    if (!this.collisionThresholdIndicator) {
      this.collisionThresholdIndicator = this.scene.add.graphics();
    }
    
    this.collisionThresholdIndicator.clear();
    
    // Calculate collision threshold
    const bakaX = this.baka.x;
    const bakaCollisionWidth = 60 * 0.8;
    const playerCollisionWidth = 32 * 0.7;
    const collisionThreshold = (bakaCollisionWidth + playerCollisionWidth) / 2 + 5;
    
    // Draw collision threshold lines
    this.collisionThresholdIndicator.lineStyle(1, 0xffff00, 0.5);
    
    // Left threshold line
    this.collisionThresholdIndicator.moveTo(bakaX - collisionThreshold, 0);
    this.collisionThresholdIndicator.lineTo(bakaX - collisionThreshold, this.screenHeight);
    
    // Right threshold line
    this.collisionThresholdIndicator.moveTo(bakaX + collisionThreshold, 0);
    this.collisionThresholdIndicator.lineTo(bakaX + collisionThreshold, this.screenHeight);
  }
  
  // Show collision box toggle button
  showCollisionBoxToggle() {
    if (this.collisionToggleButton) {
      this.collisionToggleButton.destroy();
    }
    
    // Create toggle button
    this.collisionToggleButton = this.scene.add.text(20, 60, 'Collision Boxes: ON', {
      fontSize: '14px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      backgroundColor: '#333333',
      padding: { x: 8, y: 4 }
    }).setInteractive();
    
    // Button click handler
    this.collisionToggleButton.on('pointerdown', () => {
      this.toggleCollisionBoxes();
    });
    
    // Button hover effects
    this.collisionToggleButton.on('pointerover', () => {
      this.collisionToggleButton.setStyle({ backgroundColor: '#555555' });
    });
    
    this.collisionToggleButton.on('pointerout', () => {
      this.collisionToggleButton.setStyle({ backgroundColor: '#333333' });
    });
  }
  
  // Toggle collision boxes visibility
  toggleCollisionBoxes() {
    this.showCollisionBoxes = !this.showCollisionBoxes;
    
    // Update button text
    this.collisionToggleButton.setText(`Collision Boxes: ${this.showCollisionBoxes ? 'ON' : 'OFF'}`);
    
    // Show/hide collision boxes
    if (this.showCollisionBoxes) {
      this.createBakaCollisionBox();
      this.createPlayerCollisionBox();
    } else {
      if (this.bakaCollisionBox) {
        this.bakaCollisionBox.destroy();
        this.bakaCollisionBox = null;
      }
      if (this.playerCollisionBox) {
        this.playerCollisionBox.destroy();
        this.playerCollisionBox = null;
      }
      if (this.collisionThresholdIndicator) {
        this.collisionThresholdIndicator.destroy();
        this.collisionThresholdIndicator = null;
      }
    }
  }
  
  // Show visual indicator of baka height
  showBakaHeightIndicator() {
    if (this.bakaIndicator) {
      this.bakaIndicator.destroy();
    }
    
    // Create a line showing the baka height
    const bakaX = this.baka.x;
    const bakaTop = this.baka.y - this.baka.height / 2;
    const bakaBottom = this.baka.y + this.baka.height / 2;
    
    this.bakaIndicator = this.scene.add.graphics();
    this.bakaIndicator.lineStyle(3, 0xff0000, 0.5);
    this.bakaIndicator.moveTo(bakaX - 30, bakaTop);
    this.bakaIndicator.lineTo(bakaX - 30, bakaBottom);
    
    // Add height text
    this.bakaHeightText = this.scene.add.text(bakaX - 50, bakaTop - 20, `${this.state.bakaHeight}px`, {
      fontSize: '12px',
      fill: '#ff0000',
      fontFamily: 'Arial'
    });
    
    // Remove indicator after 3 seconds
    this.scene.time.delayedCall(3000, () => {
      if (this.bakaIndicator) {
        this.bakaIndicator.destroy();
        this.bakaIndicator = null;
      }
      if (this.bakaHeightText) {
        this.bakaHeightText.destroy();
        this.bakaHeightText = null;
      }
    });
  }
  
  // Show power meter
  showPowerMeter() {
    if (this.powerMeter) {
      this.powerMeter.destroy();
    }
    if (this.powerMeterText) {
      this.powerMeterText.destroy();
    }
    if (this.powerMeterBg) {
      this.powerMeterBg.destroy();
    }
    
    // Create enhanced power meter background
    this.powerMeterBg = this.scene.add.graphics();
    this.powerMeterBg.fillStyle(0x000000, 0.6);
    this.powerMeterBg.fillRoundedRect(15, 15, 220, 40, 8);
    this.powerMeterBg.lineStyle(2, 0xffffff, 0.8);
    this.powerMeterBg.strokeRoundedRect(15, 15, 220, 40, 8);
    
    // Create power meter foreground
    this.powerMeter = this.scene.add.graphics();
    
    // Add enhanced power meter text
    this.powerMeterText = this.scene.add.text(25, 20, 'Speed: 0%', {
      fontSize: '14px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 1
    });
    
    this.updatePowerMeter();
  }
  
  // Update power meter with enhanced visuals
  updatePowerMeter() {
    if (!this.powerMeter || !this.powerMeterText) return;
    
    // Clear previous power bar
    this.powerMeter.clear();
    
    // Draw power bar with gradient effect
    const powerPercentage = this.state.momentumPower;
    const barWidth = (powerPercentage / 100) * 200;
    
    // Color based on power level
    let barColor = 0x00ff00; // Green for low power
    if (powerPercentage > 60) barColor = 0xffaa00; // Orange for medium power
    if (powerPercentage > 85) barColor = 0xff0000; // Red for high power
    
    // Draw power bar with rounded corners
    this.powerMeter.fillStyle(barColor, 0.8);
    this.powerMeter.fillRoundedRect(25, 25, barWidth, 20, 4);
    
    // Add glow effect for high power
    if (powerPercentage > 80) {
      this.powerMeter.lineStyle(2, barColor, 0.5);
      this.powerMeter.strokeRoundedRect(25, 25, barWidth, 20, 4);
    }
    
    // Update text with enhanced styling
    this.powerMeterText.setText(`Speed: ${Math.round(powerPercentage)}%`);
    
    // Add pulsing effect for high power
    if (powerPercentage > 90) {
      this.scene.tweens.add({
        targets: this.powerMeterText,
        alpha: 0.7,
        duration: 200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }
  }

  // Input Handling
  handleInput() {
    if (!this.state.gameActive) return;
    
    // Manual movement controls
    if (this.state.gamePhase === 'waiting') {
      // A key - move backward (left)
      if (this.scene.wasd.A.isDown) {
        this.state.playerVelocity = Math.max(
          this.state.playerVelocity - this.state.acceleration,
          -this.state.maxVelocity
        );
      }
      // D key - move forward (right)
      else if (this.scene.wasd.D.isDown) {
        this.state.playerVelocity = Math.min(
          this.state.playerVelocity + this.state.acceleration,
          this.state.maxVelocity
        );
      }
      // No keys pressed - apply friction
      else {
        if (this.state.playerVelocity > 0) {
          this.state.playerVelocity = Math.max(this.state.playerVelocity - this.state.friction, 0);
        } else if (this.state.playerVelocity < 0) {
          this.state.playerVelocity = Math.min(this.state.playerVelocity + this.state.friction, 0);
        }
      }
      
      // Apply velocity to player
      this.player.setVelocityX(this.state.playerVelocity);
      
      // Update momentum power based on velocity
      this.state.momentumPower = Math.abs(this.state.playerVelocity) / this.state.maxVelocity * 100;
      this.updatePowerMeter();
      
      // Check if player is in jump zone
      this.checkJumpZone();
      
      // Jump when SPACE is pressed (anywhere, but better results in jump zone)
      if ((Phaser.Input.Keyboard.JustDown(this.scene.spaceKey) || 
           Phaser.Input.Keyboard.JustDown(this.scene.cursors.up)) && 
          !this.state.isJumping) {
        this.startJumpSequence();
      }
      
      // Collision box toggle disabled
      // if (Phaser.Input.Keyboard.JustDown(this.scene.input.keyboard.addKey('C'))) {
      //   this.toggleCollisionBoxes();
      // }
    }
  }
  
  // Check if player is in jump zone
  checkJumpZone() {
    const playerX = this.player.x;
    const bakaX = this.baka.x;
    const jumpZoneStart = bakaX - 80; // 80px before baka
    const jumpZoneEnd = bakaX + 80;   // 80px after baka
    
    if (playerX >= jumpZoneStart && playerX <= jumpZoneEnd) {
      if (!this.state.jumpZone) {
        this.state.jumpZone = true;
        this.showGameMessage('JUMP ZONE! Press SPACE to jump!');
        this.showJumpZoneIndicator();
      }
    } else {
      if (this.state.jumpZone) {
        this.state.jumpZone = false;
        this.hideJumpZoneIndicator();
      }
    }
  }
  
  // Hide jump zone indicator
  hideJumpZoneIndicator() {
    if (this.jumpZoneIndicator) {
      this.jumpZoneIndicator.destroy();
      this.jumpZoneIndicator = null;
    }
    if (this.jumpZoneText) {
      this.jumpZoneText.destroy();
      this.jumpZoneText = null;
    }
  }
  
  // Start running phase
  startRunningPhase() {
    this.state.gamePhase = 'running';
    this.state.isRunning = true;
    
    // Hide instruction message
    if (this.gameMessage) {
      this.gameMessage.destroy();
      this.gameMessage = null;
    }
    
    // Calculate run speed based on momentum power
    const baseSpeed = 150;
    const powerMultiplier = 1 + (this.state.momentumPower / 100); // 1.0 to 2.0
    const finalSpeed = baseSpeed * powerMultiplier;
    
    // Start player running towards baka with calculated speed
    this.player.setVelocityX(finalSpeed);
    
    // Show running instruction with power info
    this.showGameMessage(`Running with ${Math.round(this.state.momentumPower)}% power! Press SPACE in jump zone!`);
    
    // Start checking for jump zone
    this.startJumpZoneDetection();
  }
  
  // Start jump zone detection
  startJumpZoneDetection() {
    // Jump zone starts when player is close to baka
    const jumpZoneStart = this.baka.x - 100; // 100px before baka
    const jumpZoneEnd = this.baka.x + 50;   // 50px after baka
    
    // Check every frame if player is in jump zone
    this.jumpZoneTimer = this.scene.time.addEvent({
      delay: 16, // ~60fps
      callback: () => {
        if (this.state.gamePhase !== 'running') return;
        
        const playerX = this.player.x;
        
        if (playerX >= jumpZoneStart && playerX <= jumpZoneEnd) {
          if (!this.state.jumpZone) {
            this.state.jumpZone = true;
            this.showGameMessage('JUMP ZONE! Press SPACE NOW!');
            this.showJumpZoneIndicator();
          }
        } else if (playerX > jumpZoneEnd) {
          // Player passed the jump zone without jumping
          this.showGameMessage('Too late! You missed the jump zone!');
          this.scene.time.delayedCall(1000, () => {
            this.resultPhase(false);
          });
          this.jumpZoneTimer.destroy();
        }
      },
      loop: true
    });
  }
  
  // Show jump zone indicator
  showJumpZoneIndicator() {
    if (this.jumpZoneIndicator) {
      this.jumpZoneIndicator.destroy();
    }
    if (this.jumpZoneText) {
      this.jumpZoneText.destroy();
    }
    
    // Create enhanced jump zone indicator with pulsing effect
    this.jumpZoneIndicator = this.scene.add.graphics();
    
    // Draw outer glow
    this.jumpZoneIndicator.fillStyle(0x00ff00, 0.2);
    this.jumpZoneIndicator.fillRoundedRect(
      this.baka.x - 120, 
      this.screenHeight - 170, 
      190, 
      140, 
      10
    );
    
    // Draw main zone
    this.jumpZoneIndicator.fillStyle(0x00ff00, 0.4);
    this.jumpZoneIndicator.fillRoundedRect(
      this.baka.x - 100, 
      this.screenHeight - 150, 
      150, 
      100, 
      8
    );
    
    // Draw border
    this.jumpZoneIndicator.lineStyle(3, 0x00ff00, 0.8);
    this.jumpZoneIndicator.strokeRoundedRect(
      this.baka.x - 100, 
      this.screenHeight - 150, 
      150, 
      100, 
      8
    );
    
    // Add enhanced "JUMP ZONE" text
    this.jumpZoneText = this.scene.add.text(
      this.baka.x - 25, 
      this.screenHeight - 100, 
      'JUMP ZONE!', 
      {
        fontSize: '18px',
        fill: '#ffffff',
        fontFamily: 'Arial',
        stroke: '#000000',
        strokeThickness: 2,
        fontWeight: 'bold'
      }
    ).setOrigin(0.5);
    
    // Add pulsing animation
    this.scene.tweens.add({
      targets: this.jumpZoneIndicator,
      alpha: 0.6,
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
    
    this.scene.tweens.add({
      targets: this.jumpZoneText,
      scaleX: 1.1,
      scaleY: 1.1,
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
  }
  
  // Start jump sequence with prep animation
  startJumpSequence() {
      this.state.canJump = false;
    this.state.isJumping = true;
    this.state.gamePhase = 'jumping';
    this.state.isRunning = false;
    
    // Hide instruction message
    if (this.gameMessage) {
      this.gameMessage.destroy();
      this.gameMessage = null;
    }
    
    // Hide jump zone indicator
    this.hideJumpZoneIndicator();
    
    // Calculate jump timing based on position and velocity
    const playerX = this.player.x;
    const bakaX = this.baka.x;
    const distanceFromBaka = Math.abs(playerX - bakaX);
    const velocityMagnitude = Math.abs(this.state.playerVelocity);
    
    // Determine jump timing based on position and momentum
    if (distanceFromBaka <= 30 && velocityMagnitude > 150) {
      this.state.jumpTiming = 'perfect';
      this.showGameMessage('Perfect timing and momentum!', 'success', 2000);
    } else if (distanceFromBaka <= 60 && velocityMagnitude > 100) {
      this.state.jumpTiming = 'good';
      this.showGameMessage('Good timing!', 'info', 2000);
    } else if (velocityMagnitude < 50) {
      this.state.jumpTiming = 'weak';
      this.showGameMessage('Weak momentum!', 'warning', 2000);
    } else {
      this.state.jumpTiming = 'early';
      this.showGameMessage('Early jump!', 'warning', 2000);
    }
    
    // Jump prep animation (crouch slightly)
    this.player.setDisplaySize(this.playerDimensions.width * 0.9, this.playerDimensions.height * 0.8);
    this.player.setY(this.player.y + 5); // Slight crouch
    
    // Play jump sound effect
    this.playJumpSound();
    
    // After prep animation, execute jump
    this.scene.time.delayedCall(200, () => {
      this.executeJump();
    });
  }
  
  // Execute the actual jump
  executeJump() {
    // Reset player size and position
      this.player.setDisplaySize(this.playerDimensions.width, this.playerDimensions.height);
    this.player.setY(this.player.y - 5); // Reset crouch
    
    // Calculate jump strength based on momentum power
    const baseJumpStrength = 300;
    const powerMultiplier = 1 + (this.state.momentumPower / 200); // 1.0 to 1.5
    const finalJumpStrength = baseJumpStrength * powerMultiplier;
    
    // Apply jump velocity
    this.player.setVelocityY(-finalJumpStrength);
    
    // Keep horizontal momentum during jump (reduced)
    const horizontalMomentum = this.state.playerVelocity * 0.3; // 30% of horizontal speed
    this.player.setVelocityX(horizontalMomentum);
    

    
    // Show jump height indicator
    this.showJumpHeightIndicator();
    
    // Start monitoring jump progress
    this.startJumpMonitoring();
  }
  
  // Show visual indicator of jump height
  showJumpHeightIndicator() {
    if (this.jumpIndicator) {
      this.jumpIndicator.destroy();
    }
    
    // Create a line showing the jump trajectory
    const startX = this.player.x;
    const startY = this.player.y;
    const endY = startY - 150; // Show expected jump height
    
    this.jumpIndicator = this.scene.add.graphics();
    this.jumpIndicator.lineStyle(3, 0x00ff00, 0.7);
    this.jumpIndicator.moveTo(startX, startY);
    this.jumpIndicator.lineTo(startX, endY);
    
    // Add arrow at the top
    this.jumpIndicator.lineStyle(2, 0x00ff00, 0.7);
    this.jumpIndicator.moveTo(startX - 5, endY + 10);
    this.jumpIndicator.lineTo(startX, endY);
    this.jumpIndicator.lineTo(startX + 5, endY + 10);
    
    // Remove indicator after 1 second
    this.scene.time.delayedCall(1000, () => {
      if (this.jumpIndicator) {
        this.jumpIndicator.destroy();
        this.jumpIndicator = null;
      }
    });
  }

  handleClick(pointer) {

    
    // Don't jump if restart buttons are visible
    if (this.restartButtons && this.restartButtons.length > 0) {

      return;
    }
    
    // Don't jump if game is not active
    if (!this.state.gameActive) {

      return;
    }
    
    // Don't jump if clicking on collision toggle button
    if (this.collisionToggleButton && this.collisionToggleButton.getBounds().contains(pointer.x, pointer.y)) {

      return; // Don't jump if clicking on collision toggle
    }
    
    // Check if click is on any interactive UI element
    const interactiveObjects = this.scene.children.list.filter(child => child.input && child.input.enabled);
    for (let obj of interactiveObjects) {
      if (obj.getBounds && obj.getBounds().contains(pointer.x, pointer.y)) {

        return;
      }
    }
    
    // Only allow click-to-jump on mobile devices
    if (!this.isMobile) {

      return;
    }
    
    // Jump anywhere (same as SPACE key) - mobile only
    if (this.state.gamePhase === 'waiting' && !this.state.isJumping) {
      this.startJumpSequence();
    } else {
      // Handle other game phases if needed
    }
  }
  
  // Start monitoring jump progress
  startJumpMonitoring() {
    this.jumpMonitoringTimer = this.scene.time.addEvent({
      delay: 50, // Check every 50ms
      callback: () => {
        if (!this.state.isJumping) {
          this.jumpMonitoringTimer.destroy();
          return;
        }
        
        // Check if player has landed (touching ground)
        if (this.player.body.touching.down) {

          this.jumpMonitoringTimer.destroy();
          this.checkJumpResult();
          return;
        }
        
        // Check if player reached peak height (velocity changes from negative to positive)
        if (this.player.body.velocity.y >= 0 && this.player.body.velocity.y < 50) {

          this.jumpMonitoringTimer.destroy();
          this.checkJumpResult();
          return;
        }
        
        // Safety timeout - check after 2 seconds regardless
        if (this.scene.time.now - this.state.levelStartTime > 2000) {

          this.jumpMonitoringTimer.destroy();
          this.checkJumpResult();
        }
      },
      loop: true
    });
  }
  
  // Check if the jump was successful
  checkJumpResult() {
    if (!this.player || !this.baka) return;
    
    // Ensure player doesn't go off-screen
    if (this.player.y < 0) {
      this.player.y = 0;
      this.player.setVelocityY(0);
    }
    
    // Get player and baka positions
    const playerY = this.player.y;
    const playerHeight = this.player.height;
    const bakaY = this.baka.y;
    const bakaHeight = this.baka.height;
    
    // Calculate player's top and bottom
    const playerTop = playerY - playerHeight / 2;
    const playerBottom = playerY + playerHeight / 2;
    
    // Calculate baka's top and bottom
    const bakaTop = bakaY - bakaHeight / 2;
    const bakaBottom = bakaY + bakaHeight / 2;
    
    // Debug logging
    console.log('Jump Detection:', {
      playerY: playerY.toFixed(1),
      playerTop: playerTop.toFixed(1),
      playerBottom: playerBottom.toFixed(1),
      bakaY: bakaY.toFixed(1),
      bakaTop: bakaTop.toFixed(1),
      bakaBottom: bakaBottom.toFixed(1),
      playerHeight: playerHeight.toFixed(1),
      bakaHeight: bakaHeight.toFixed(1)
    });
    
    // Check if player's bottom cleared baka's top (with tolerance)
    const clearanceMargin = 20; // Increased tolerance for easier gameplay
    const playerClearedBaka = playerBottom < (bakaTop - clearanceMargin);
    
    // Also check if player's top is above baka's bottom (alternative success condition)
    const playerJumpedOverBaka = playerTop > (bakaBottom + clearanceMargin);
    
    // Check if player is far enough from baka horizontally (didn't collide)
    const playerX = this.player.x;
    const bakaX = this.baka.x;
    const horizontalDistance = Math.abs(playerX - bakaX);
    
    // Use reduced collision box sizes (same as visual boxes)
    const bakaCollisionWidth = 60 * 0.8; // 80% of baka width
    const playerCollisionWidth = 32 * 0.7; // 70% of player width
    const collisionThreshold = (bakaCollisionWidth + playerCollisionWidth) / 2 + 5; // Extra margin
    
    const noHorizontalCollision = horizontalDistance > collisionThreshold;
    
    // Success if player cleared baka OR if there's no horizontal collision
    if (playerClearedBaka || playerJumpedOverBaka || noHorizontalCollision) {
      // Success - player cleared the Baka or didn't collide
      console.log('✅ Jump SUCCESS!', {
        clearedBaka: playerClearedBaka,
        jumpedOver: playerJumpedOverBaka,
        noCollision: noHorizontalCollision,
        horizontalDistance: horizontalDistance.toFixed(1),
        collisionThreshold: collisionThreshold.toFixed(1),
        bakaCollisionWidth: bakaCollisionWidth.toFixed(1),
        playerCollisionWidth: playerCollisionWidth.toFixed(1)
      });
      this.resultPhase(true);
    } else {
      // Failure - player didn't clear the Baka and collided
      console.log('❌ Jump FAILED!', {
        clearedBaka: playerClearedBaka,
        jumpedOver: playerJumpedOverBaka,
        noCollision: noHorizontalCollision,
        horizontalDistance: horizontalDistance.toFixed(1),
        collisionThreshold: collisionThreshold.toFixed(1),
        bakaCollisionWidth: bakaCollisionWidth.toFixed(1),
        playerCollisionWidth: playerCollisionWidth.toFixed(1)
      });
      this.resultPhase(false);
    }
    
    // Reset canJump flag after checking result
    this.state.canJump = true;
  }

  // Game Logic Methods
  update() {
    if (!this.state.gameActive) return;
    
    // Handle player input and movement
    this.handleInput();
    
    // Sync player position with other players in multiplayer
    if (this.state.isMultiplayer && this.player) {
      this.syncPlayerPosition();
    }
    
    // Update all player labels to follow their sprites
    this.updatePlayerLabels();
    
    // Handle player movement and momentum
    if (this.state.gamePhase === 'waiting') {
      // Update momentum power based on current velocity
      this.state.momentumPower = Math.abs(this.state.playerVelocity) / this.state.maxVelocity * 100;
      this.updatePowerMeter();
    }
    
    // Constrain all assets to bounds
    this.constrainAllAssetsToBounds();
    
    // Collision boxes are disabled by default
    // this.updatePlayerCollisionBox();
    // this.updateBakaCollisionBox();
    this.updateCollisionThresholdIndicator();
    
    // Ensure player physics work correctly
    if (this.player && this.player.body) {
      // Prevent player from getting stuck at top
      if (this.player.y < 0) {

        this.player.y = 0;
        this.player.setVelocityY(0);
      }
      
      // Ensure player falls back to ground if they're floating
      if (this.player.y > 0 && this.player.body.velocity.y === 0 && !this.player.body.touching.down) {

        this.player.setVelocityY(300); // Fall back down
      }
      
      // Reset canJump when player lands
      if (this.player.body.touching.down && !this.state.canJump && this.state.gameActive) {
        this.state.canJump = true;

      }
      
      // Debug physics every 60 frames
      if (this.scene.time.now % 1000 < 16) { // Roughly once per second
        console.log('Physics debug:', {
          y: this.player.y,
          velocityY: this.player.body.velocity.y,
          touchingDown: this.player.body.touching.down,
          gravityY: this.player.body.gravity.y,
          canJump: this.state.canJump,
          gameActive: this.state.gameActive,
          momentumPower: this.state.momentumPower
        });
      }
    }
    
    // Send multiplayer updates
    if (this.state.isMultiplayer) {
      this.sendGameState();
    }
  }
  
  updateLives() {
    if (this.livesText) {
      this.livesText.setText(`Lives: ${this.state.lives}`);
    }
  }
  
  // Update all player labels to follow their sprites
  updatePlayerLabels() {
    // Update current player's label
    if (this.player && this.playerNameLabel) {
      this.playerNameLabel.setPosition(this.player.x, this.player.y - 30);
    }
    
    // Update all multiplayer player labels
    if (this.state.isMultiplayer) {
      this.playerLabels.forEach((label, playerId) => {
        const playerSprite = this.allPlayers.get(playerId);
        if (playerSprite && label) {
          label.setPosition(playerSprite.x, playerSprite.y - 30);
        }
      });
    }
  }

  // Collision Handlers
  hitBaka() {
    // Only trigger collision if game is active and player is actually jumping
    if (this.state.gameActive && this.state.isJumping) {

      
      // Show collision indicator
      this.showCollisionIndicator();
      
      this.state.gameActive = false;
      this.state.canJump = false;
      this.showGameMessage('You hit the Baka!', 'error', 3000);
      
      // End attempt after 2 seconds
      this.scene.time.delayedCall(2000, () => {
        this.resultPhase(false);
      });
    } else {
      // Handle other collision scenarios if needed
    }
  }
  
  // Show collision indicator
  showCollisionIndicator() {
    if (this.collisionIndicator) {
      this.collisionIndicator.destroy();
    }
    
    // Create collision flash effect
    this.collisionIndicator = this.scene.add.graphics();
    
    // Flash red overlay
    this.collisionIndicator.fillStyle(0xff0000, 0.5);
    this.collisionIndicator.fillRect(0, 0, this.screenWidth, this.screenHeight);
    
    // Flash animation
    this.scene.tweens.add({
      targets: this.collisionIndicator,
      alpha: 0,
      duration: 300,
      ease: 'Power2',
      onComplete: () => {
        if (this.collisionIndicator) {
          this.collisionIndicator.destroy();
          this.collisionIndicator = null;
        }
      }
    });
  }

  // Sound Effects
  playJumpSound() {
    // Play jump sound effect
    try {
      // Create a simple beep sound for jump
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
      oscillator.type = 'sine';
      
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
      
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.2);
    } catch (error) {
      console.error('Error playing jump sound:', error);
    }
  }
  
  playGameOverSound() {
    // Play game over sound effect
    try {
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.frequency.setValueAtTime(400, audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(200, audioContext.currentTime + 0.5);
      oscillator.type = 'sawtooth';
      
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
      
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.5);
    } catch (error) {
      console.error('Error playing game over sound:', error);
    }
  }
  
  // Score Management
  loadBestScore() {
    try {
      const savedScore = localStorage.getItem('luksongBakaBestScore');
      if (savedScore) {
        this.state.bestScore = parseInt(savedScore);
      }
    } catch (error) {
      console.error('Error loading best score:', error);
    }
  }
  
  saveBestScore() {
    try {
      localStorage.setItem('luksongBakaBestScore', this.state.bestScore.toString());
    } catch (error) {
      console.error('Error saving best score:', error);
    }
  }
  
  // Game Over Screen
  showGameOver() {
    this.state.gamePhase = 'gameOver';
    this.state.gameActive = false;
    
    // Disable input to prevent jumps
    this.scene.input.enabled = false;
    
    // Play game over sound
    this.playGameOverSound();
    
    // Show enhanced game over message
    const message = `Game Over!\nFinal Score: ${this.state.playerScore}\nBest Score: ${this.state.bestScore}`;
    this.showGameMessage(message, 'error', 5000);
    
    // Show restart options after delay
    this.scene.time.delayedCall(5000, () => {
      this.showRestartOptions();
    });
  }
  
  showRestartOptions() {
    console.log('LuksongBakaLogic: Showing restart options');
    
    // Re-enable input for button interactions
    this.scene.input.enabled = true;
    
    // Clean up any existing UI elements first
    this.cleanupGameOverUI();
    
    // Clear previous message
    if (this.gameMessage) {
      this.gameMessage.destroy();
      this.gameMessage = null;
    }
    
    // Create restart buttons
    const centerX = this.scene.cameras.main.width / 2;
    const centerY = this.scene.cameras.main.height / 2;
    
    // Create enhanced background panel for buttons
    const backgroundPanel = this.scene.add.graphics();
    backgroundPanel.fillStyle(0x000000, 0.8);
    backgroundPanel.fillRoundedRect(centerX - 250, centerY - 80, 500, 160, 15);
    backgroundPanel.lineStyle(4, 0xff0000, 0.8);
    backgroundPanel.strokeRoundedRect(centerX - 250, centerY - 80, 500, 160, 15);
    
    // Add enhanced title text
    const titleText = this.scene.add.text(centerX, centerY - 40, 'Game Over', {
      fontSize: '32px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 3,
      fontWeight: 'bold'
    }).setOrigin(0.5);
    
    // Add score display
    const scoreText = this.scene.add.text(centerX, centerY - 10, 
      `Final Score: ${this.state.playerScore} | Best: ${this.state.bestScore}`, {
      fontSize: '16px',
      fill: '#ffaa00',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 1
    }).setOrigin(0.5);
    
    // Enhanced Play Again button
    const playAgainButton = this.scene.add.text(centerX - 120, centerY + 30, 'Play Again', {
      fontSize: '20px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 2,
      backgroundColor: '#00aa00',
      padding: { x: 20, y: 10 }
    }).setOrigin(0.5).setInteractive();
    
    // Enhanced Back to Menu button
    const menuButton = this.scene.add.text(centerX + 120, centerY + 30, 'Back to Menu', {
      fontSize: '20px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 2,
      backgroundColor: '#aa0000',
      padding: { x: 20, y: 10 }
    }).setOrigin(0.5).setInteractive();
    
    // Enhanced button hover effects
    playAgainButton.on('pointerover', () => {
      playAgainButton.setStyle({ backgroundColor: '#00cc00' });
      playAgainButton.setScale(1.05);
    });
    
    playAgainButton.on('pointerout', () => {
      playAgainButton.setStyle({ backgroundColor: '#00aa00' });
      playAgainButton.setScale(1.0);
    });
    
    menuButton.on('pointerover', () => {
      menuButton.setStyle({ backgroundColor: '#cc0000' });
      menuButton.setScale(1.05);
    });
    
    menuButton.on('pointerout', () => {
      menuButton.setStyle({ backgroundColor: '#aa0000' });
      menuButton.setScale(1.0);
    });
    
    // Button interactions
    playAgainButton.on('pointerdown', () => {

      this.restartGame();
    });
    
    playAgainButton.on('pointerover', () => {

    });
    
    menuButton.on('pointerdown', () => {

      this.scene.scene.start('MenuScene');
    });
    
    menuButton.on('pointerover', () => {

    });
    
    // Prevent clicks on background panel from triggering jumps
    backgroundPanel.on('pointerdown', () => {

    });
    
    // Store button references for cleanup
    this.restartButtons = [backgroundPanel, titleText, scoreText, playAgainButton, menuButton];
    
    // Add pulsing animation to title
    this.scene.tweens.add({
      targets: titleText,
      alpha: 0.7,
      duration: 1000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
    






  }
  
  restartGame() {

    
    // Re-enable input
    this.scene.input.enabled = true;
    
    // Clean up any active timers
    this.cleanupActiveTimers();
    
    // Reset game state
    this.state.playerScore = 0;
    this.state.currentLevel = 1;
    this.state.bakaHeight = 50;
    this.state.lives = 3;
    this.state.gameActive = true;
    this.state.isJumping = false;
    this.state.canJump = true;
    this.state.gamePhase = 'waiting';
    
    // Clean up all game over UI elements
    this.cleanupGameOverUI();
    
    // Start new game
    this.waitingPhase();
  }
  
  // Clean up active timers
  cleanupActiveTimers() {

    
    // Clean up jump monitoring timer
    if (this.jumpMonitoringTimer) {

      this.jumpMonitoringTimer.destroy();
      this.jumpMonitoringTimer = null;
    }
    
    // Clean up jump zone timer
    if (this.jumpZoneTimer) {

      this.jumpZoneTimer.destroy();
      this.jumpZoneTimer = null;
    }
    
    // Clear any delayed calls that might trigger resultPhase
    this.scene.time.removeAllEvents();
    

  }
  
  // Show device indicator
  showDeviceIndicator() {
    if (this.deviceIndicator) {
      this.deviceIndicator.destroy();
    }
    
    const deviceText = this.isMobile ? 'Mobile Mode' : 'Desktop Mode';
    const deviceColor = this.isMobile ? '#00ff00' : '#ffaa00';
    
    this.deviceIndicator = this.scene.add.text(20, 100, deviceText, {
      fontSize: '14px',
      fill: deviceColor,
      fontFamily: 'Arial',
      backgroundColor: '#333333',
      padding: { x: 8, y: 4 }
    });
    

  }
  
  // Detect if device is mobile
  detectMobileDevice() {
    // Check for touch capability
    const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    
    // Check screen size (mobile typically < 768px)
    const isSmallScreen = window.innerWidth <= 768;
    
    // Check user agent for mobile devices
    const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    
    // Consider it mobile if any of these conditions are true
    const isMobile = hasTouch || isSmallScreen || isMobileUA;
    
    console.log('Device detection:', {
      hasTouch,
      isSmallScreen,
      isMobileUA,
      screenWidth: window.innerWidth,
      userAgent: navigator.userAgent,
      isMobile
    });
    
    return isMobile;
  }
  
  // Clean up all game over UI elements
  cleanupGameOverUI() {
    console.log('LuksongBakaLogic: Cleaning up all game over UI elements');
    
    // Clean up the game over overlay (for multiplayer)
    this.cleanupGameOverOverlay();
    
    // Clean up restart buttons
    if (this.restartButtons) {
      this.restartButtons.forEach((button) => {
        if (button && button.destroy) {
          button.destroy();
        }
      });
      this.restartButtons = null;
    }
    
    // Clean up game message
    if (this.gameMessage) {
      this.gameMessage.destroy();
      this.gameMessage = null;
    }
    
    // Clean up game message background
    if (this.gameMessageBg) {
      this.gameMessageBg.destroy();
      this.gameMessageBg = null;
    }
    
    // Clean up any remaining UI elements
    const uiElements = this.scene.children.list.filter(child => 
      child.text && (
        child.text.includes('Game Over') || 
        child.text.includes('Play Again') || 
        child.text.includes('Back to Menu') ||
        child.text.includes('Final Score') ||
        child.text.includes('Match Complete')
      )
    );
    
    uiElements.forEach(element => {
      element.destroy();
    });
    
    // Clean up graphics objects that might be game over UI
    const graphicsObjects = this.scene.children.list.filter(child => 
      child.type === 'Graphics' && child.input && child.input.enabled
    );
    
    graphicsObjects.forEach(graphics => {
      graphics.destroy();
    });
    
    // Ensure game message timer is cleared
    if (this.gameMessageTimer) {
      this.scene.time.removeEvent(this.gameMessageTimer);
      this.gameMessageTimer = null;
    }
  }
  
  // Helper Methods
  safePlayAnimation(sprite, animationKey, ignoreIfMissing = false) {
    if (!sprite || !sprite.active) {
      return; // Sprite doesn't exist or is inactive
    }
    
    if (this.scene.anims.exists(animationKey)) {
      sprite.anims.play(animationKey, true);
      // Ensure visibility after animation
      sprite.setVisible(true);
      sprite.setAlpha(1);
    } else if (!ignoreIfMissing) {
      console.warn(`Animation '${animationKey}' does not exist`);
    }
  }

  // Ensure player stays visible
  ensurePlayerVisible() {
    if (!this.player) return;
    
    // Force visibility properties
    this.player.setVisible(true);
    this.player.setAlpha(1);
    this.player.setActive(true);
    
    // Ensure proper display size
    this.player.setDisplaySize(this.playerDimensions.width, this.playerDimensions.height);
    
    console.log('Player visibility ensured:', {
      x: this.player.x,
      y: this.player.y,
      visible: this.player.visible,
      alpha: this.player.alpha,
      active: this.player.active,
      texture: this.player.texture?.key
    });
  }

  // UI Methods
  showGameMessage(message, type = 'info', duration = 3000) {
    // Create or update message text
    if (this.gameMessage) {
      this.gameMessage.destroy();
    }
    if (this.gameMessageBg) {
      this.gameMessageBg.destroy();
    }
    
    const centerX = this.scene.cameras.main.width / 2;
    const centerY = this.scene.cameras.main.height / 2 - 100;
    
    // Create background panel for better visibility
    this.gameMessageBg = this.scene.add.graphics();
    this.gameMessageBg.fillStyle(0x000000, 0.7);
    this.gameMessageBg.fillRoundedRect(centerX - 200, centerY - 30, 400, 60, 10);
    this.gameMessageBg.lineStyle(3, this.getMessageColor(type), 0.8);
    this.gameMessageBg.strokeRoundedRect(centerX - 200, centerY - 30, 400, 60, 10);
    
    // Create message text with enhanced styling
    this.gameMessage = this.scene.add.text(
      centerX,
      centerY,
      message,
      {
        fontSize: '20px',
        fill: '#ffffff',
        fontFamily: 'Arial',
        stroke: '#000000',
        strokeThickness: 2,
        align: 'center',
        wordWrap: { width: 380 }
      }
    ).setOrigin(0.5);
    
    // Add pulsing animation for important messages
    if (type === 'success' || type === 'warning') {
      this.scene.tweens.add({
        targets: this.gameMessage,
        scaleX: 1.1,
        scaleY: 1.1,
        duration: 500,
        yoyo: true,
        repeat: 2,
        ease: 'Sine.easeInOut'
      });
    }
    
    // Auto-hide after specified duration
    this.scene.time.delayedCall(duration, () => {
      if (this.gameMessage) {
        this.gameMessage.destroy();
        this.gameMessage = null;
      }
      if (this.gameMessageBg) {
        this.gameMessageBg.destroy();
        this.gameMessageBg = null;
      }
    });
  }
  
  // Helper method to get message color based on type
  getMessageColor(type) {
    switch (type) {
      case 'success': return 0x00ff00; // Green
      case 'warning': return 0xffaa00; // Orange
      case 'error': return 0xff0000;   // Red
      case 'info': return 0x00aaff;   // Blue
      default: return 0x00aaff;       // Default blue
    }
  }
  
  // Create enhanced score display
  createScoreDisplay() {
    if (this.scoreText) {
      this.scoreText.destroy();
    }
    if (this.scoreBg) {
      this.scoreBg.destroy();
    }
    
    // Create score background panel
    this.scoreBg = this.scene.add.graphics();
    this.scoreBg.fillStyle(0x000000, 0.6);
    this.scoreBg.fillRoundedRect(10, 10, 300, 50, 8);
    this.scoreBg.lineStyle(2, 0x00aaff, 0.8);
    this.scoreBg.strokeRoundedRect(10, 10, 300, 50, 8);
    
    // Create score text
    this.scoreText = this.scene.add.text(20, 20, '', {
      fontSize: '14px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 1
    });
    
    this.updateScore();
  }
  
  updateScore() {
    if (this.scoreText) {
      if (this.state.isMultiplayer) {
        this.scoreText.setText(`Score: ${this.state.playerScore} | Level: ${this.state.currentLevel} | Opponent: ${this.state.opponentScore} | Best: ${this.state.bestScore}`);
      } else {
        this.scoreText.setText(`Score: ${this.state.playerScore} | Level: ${this.state.currentLevel} | Best: ${this.state.bestScore}`);
      }
    }
  }
  
  endGame() {
    let message = `Game Over! Final Score: ${this.state.playerScore} | Level Reached: ${this.state.currentLevel}`;
    
    if (this.state.playerScore >= 100) {
      message += ' - Excellent!';
    } else if (this.state.playerScore >= 60) {
      message += ' - Good job!';
    } else {
      message += ' - Try again!';
    }
    
    // Submit score to leaderboard
    this.submitScoreToLeaderboard();
    
    // Call the scene's endGame method
    if (this.scene.endGame) {
      this.scene.endGame(message);
    }
  }
  
  // Leaderboard Integration
  async submitScoreToLeaderboard() {
    try {
      const scoreData = {
        gameId: 'luksong-baka',
        score: this.state.playerScore,
        level: this.state.currentLevel,
        timeBonus: this.state.timeBonus,
        gameMode: this.state.gameMode,
        timestamp: new Date().toISOString()
      };
      
      // Submit to backend API
      const response = await fetch('/api/games/submit-score', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(scoreData)
      });
      
      if (response.ok) {
        const result = await response.json();
        console.log('Score submitted successfully:', result);
        
        // Update local leaderboard if offline
        this.updateOfflineLeaderboard(scoreData);
      } else {
        console.error('Failed to submit score:', response.statusText);
        // Store for later sync
        this.storeOfflineScore(scoreData);
      }
    } catch (error) {
      console.error('Error submitting score:', error);
      // Store for later sync
      this.storeOfflineScore({
        gameId: 'luksong-baka',
        score: this.state.playerScore,
        level: this.state.currentLevel,
        timeBonus: this.state.timeBonus,
        gameMode: this.state.gameMode,
        timestamp: new Date().toISOString()
      });
    }
  }
  
  updateOfflineLeaderboard(scoreData) {
    // Update local leaderboard using IndexedDB
    if (typeof window !== 'undefined' && window.indexedDB) {
      const request = indexedDB.open('SariLaroDB', 1);
      
      request.onsuccess = (event) => {
        const db = event.target.result;
        const transaction = db.transaction(['leaderboard'], 'readwrite');
        const store = transaction.objectStore('leaderboard');
        
        const leaderboardEntry = {
          id: Date.now(),
          gameId: scoreData.gameId,
          score: scoreData.score,
          level: scoreData.level,
          timeBonus: scoreData.timeBonus,
          gameMode: scoreData.gameMode,
          timestamp: scoreData.timestamp,
          synced: false
        };
        
        store.add(leaderboardEntry);
      };
    }
  }
  
  storeOfflineScore(scoreData) {
    // Store score for later sync when back online
    if (typeof window !== 'undefined' && window.indexedDB) {
      const request = indexedDB.open('SariLaroDB', 1);
      
      request.onsuccess = (event) => {
        const db = event.target.result;
        const transaction = db.transaction(['offlineScores'], 'readwrite');
        const store = transaction.objectStore('offlineScores');
        
        const offlineScore = {
          id: Date.now(),
          ...scoreData,
          synced: false
        };
        
        store.add(offlineScore);
      };
    }
  }
  
  // Sync offline scores when back online
  async syncOfflineScores() {
    if (typeof window !== 'undefined' && window.indexedDB) {
      const request = indexedDB.open('SariLaroDB', 1);
      
      request.onsuccess = (event) => {
        const db = event.target.result;
        const transaction = db.transaction(['offlineScores'], 'readonly');
        const store = transaction.objectStore('offlineScores');
        const getAllRequest = store.getAll();
        
        getAllRequest.onsuccess = async () => {
          const offlineScores = getAllRequest.result;
          
          for (const score of offlineScores) {
            try {
              const response = await fetch('/api/games/submit-score', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify(score)
              });
              
              if (response.ok) {
                // Remove from offline storage
                const deleteTransaction = db.transaction(['offlineScores'], 'readwrite');
                const deleteStore = deleteTransaction.objectStore('offlineScores');
                deleteStore.delete(score.id);
              }
            } catch (error) {
              console.error('Error syncing offline score:', error);
            }
          }
        };
      };
    }
  }

  // Show multiplayer restart options
  showMultiplayerRestartOptions() {
    console.log('LuksongBakaLogic: Showing multiplayer restart options');
    
    // Clean up any existing overlay first
    this.cleanupGameOverOverlay();
    
    const centerX = this.scene.cameras.main.width / 2;
    const centerY = this.scene.cameras.main.height / 2;
    
    // Create enhanced background panel for buttons
    const backgroundPanel = this.scene.add.graphics();
    backgroundPanel.fillStyle(0x000000, 0.8);
    backgroundPanel.fillRoundedRect(centerX - 250, centerY - 80, 500, 160, 15);
    backgroundPanel.lineStyle(4, 0x00aaff, 0.8);
    backgroundPanel.strokeRoundedRect(centerX - 250, centerY - 80, 500, 160, 15);
    
    // Store background panel reference
    this.gameOverOverlay = backgroundPanel;
    this.gameOverElements.push(backgroundPanel);
    
    // Add enhanced title text
    const titleText = this.scene.add.text(centerX, centerY - 40, 'Match Complete', {
      fontSize: '32px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 3,
      fontWeight: 'bold'
    }).setOrigin(0.5);
    this.gameOverElements.push(titleText);
    
    // Add score display
    const scoreText = this.scene.add.text(centerX, centerY - 10, 
      `Your Score: ${this.state.playerScore} | Opponent: ${this.state.opponentScore}`, {
      fontSize: '16px',
      fill: '#ffaa00',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 1
    }).setOrigin(0.5);
    this.gameOverElements.push(scoreText);
    
    // Enhanced Play Again button
    const playAgainButton = this.scene.add.text(centerX - 120, centerY + 30, 'Play Again', {
      fontSize: '20px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 2,
      backgroundColor: '#00aa00',
      padding: { x: 20, y: 10 }
    }).setOrigin(0.5).setInteractive();
    this.gameOverElements.push(playAgainButton);
    
    // Enhanced Back to Menu button
    const menuButton = this.scene.add.text(centerX + 120, centerY + 30, 'Back to Menu', {
      fontSize: '20px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 2,
      backgroundColor: '#aa0000',
      padding: { x: 20, y: 10 }
    }).setOrigin(0.5).setInteractive();
    this.gameOverElements.push(menuButton);
    
    // Button hover effects
    playAgainButton.on('pointerover', () => {
      playAgainButton.setStyle({ backgroundColor: '#00cc00' });
      playAgainButton.setScale(1.05);
    });
    
    playAgainButton.on('pointerout', () => {
      playAgainButton.setStyle({ backgroundColor: '#00aa00' });
      playAgainButton.setScale(1.0);
    });
    
    menuButton.on('pointerover', () => {
      menuButton.setStyle({ backgroundColor: '#cc0000' });
      menuButton.setScale(1.05);
    });
    
    menuButton.on('pointerout', () => {
      menuButton.setStyle({ backgroundColor: '#aa0000' });
      menuButton.setScale(1.0);
    });
    
    // Button click handlers
    playAgainButton.on('pointerdown', () => {
      this.restartMultiplayerGame();
    });
    
    menuButton.on('pointerdown', () => {
      this.scene.scene.start('MenuScene');
    });
  }
  
  // Restart multiplayer game
  restartMultiplayerGame() {
    console.log('LuksongBakaLogic: Restarting multiplayer game - cleaning up all UI');
    
    // Clean up all game over UI elements
    this.cleanupGameOverUI();
    
    // Reset game state
    this.state.currentLevel = 1;
    this.state.playerScore = 0;
    this.state.opponentScore = 0;
    this.state.bakaHeight = 50;
    this.state.lives = 3;
    this.state.gameActive = true;
    this.state.isJumping = false;
    this.state.canJump = true;
    this.state.gamePhase = 'waiting';
    
    // Update UI
    this.updateScore();
    
    // Start new game
    this.waitingPhase();
  }
  
  // Clean up Game Over overlay elements
  cleanupGameOverOverlay() {
    console.log('LuksongBakaLogic: Cleaning up Game Over overlay');
    
    // Remove all overlay elements
    this.gameOverElements.forEach(element => {
      if (element && element.destroy) {
        element.destroy();
      }
    });
    
    // Clear the array
    this.gameOverElements = [];
    this.gameOverOverlay = null;
    
    console.log('LuksongBakaLogic: Game Over overlay cleaned up');
  }

  // Stop defender movement (placeholder for compatibility)
  stopDefenderMovement() {
    // Luksong Baka doesn't have defenders, but keeping for compatibility
  }

  // Cleanup method
  destroy() {
    // Stop defender movement
    this.stopDefenderMovement();
    
    // Clean up waiting timer
    if (this.waitingTimer) {
      this.waitingTimer.destroy();
      this.waitingTimer = null;
    }
    
    // Clean up match readiness timer
    if (this.matchReadinessTimer) {
      this.matchReadinessTimer.destroy();
      this.matchReadinessTimer = null;
    }
    
    // Clean up Game Over overlay
    this.cleanupGameOverOverlay();
    
    // Clean up game objects
    if (this.player) {
      this.player.destroy();
    }
    
    // Clean up player name label
    if (this.playerNameLabel) {
      this.playerNameLabel.destroy();
    }
    
    // Clean up all multiplayer players
    this.allPlayers.forEach(playerSprite => {
      if (playerSprite) playerSprite.destroy();
    });
    this.allPlayers.clear();
    
    this.playerLabels.forEach(playerLabel => {
      if (playerLabel) playerLabel.destroy();
    });
    this.playerLabels.clear();
    
    // Clean up UI
    if (this.gameMessage) {
      this.gameMessage.destroy();
    }
    if (this.gameMessageBg) {
      this.gameMessageBg.destroy();
    }
    if (this.scoreText) {
      this.scoreText.destroy();
    }
    if (this.scoreBg) {
      this.scoreBg.destroy();
    }
    
    // Clean up socket listeners
    if (this.socket) {
      this.socket.off('luksong-baka-player-move');
      this.socket.off('luksong-baka-player-joined');
      this.socket.off('luksong-baka-player-left');
      this.socket.off('luksong-baka-game-state');
      this.socket.off('luksong-baka-game-end');
      this.socket.off('luksong-baka-score-update');
      this.socket.off('match-start');
      this.socket.off('lobby-player-joined');
    }
  }
  
  // Get current game state for multiplayer sync
  getGameState() {
    return {
      currentLevel: this.state.currentLevel,
      playerScore: this.state.playerScore,
      lives: this.state.lives,
      bakaHeight: this.state.bakaHeight,
      gamePhase: this.state.gamePhase,
      gameActive: this.state.gameActive,
      canJump: this.state.canJump,
      player: {
        x: this.player?.x || 0,
        y: this.player?.y || 0,
        velocityY: this.player?.body?.velocity?.y || 0
      }
    };
  }
  
  // Update game state from external source (for multiplayer)
  updateGameState(externalState) {
    if (externalState.player && this.player) {
      this.player.x = externalState.player.x;
      this.player.y = externalState.player.y;
      this.player.body.velocity.y = externalState.player.velocityY;
    }
    
    if (externalState.gamePhase) {
      this.state.gamePhase = externalState.gamePhase;
    }
    
    if (externalState.gameActive !== undefined) {
      this.state.gameActive = externalState.gameActive;
    }
    
    if (externalState.canJump !== undefined) {
      this.state.canJump = externalState.canJump;
    }
  }
  
  // AI Mode Methods
  setGameMode(mode) {
    this.state.gameMode = mode;
    
    if (mode === 'ai') {
      this.initializeAI();
    }
  }
  
  initializeAI() {
    // AI opponent logic
    this.aiOpponent = {
      score: 0,
      difficulty: this.state.aiDifficulty,
      successRate: this.calculateAISuccessRate()
    };
  }
  
  calculateAISuccessRate() {
    // AI success rate based on difficulty and current level
    const baseRate = 0.7; // 70% base success rate
    const difficultyModifier = (this.state.aiDifficulty - 1) * 0.1; // +10% per difficulty level
    const levelModifier = Math.max(0, (this.state.currentLevel - 1) * 0.05); // +5% per level
    
    return Math.min(0.95, baseRate + difficultyModifier - levelModifier);
  }
  
  simulateAIJump() {
    if (this.state.gameMode !== 'ai' || !this.aiOpponent) return;
    
    // Simulate AI jump attempt
    const success = Math.random() < this.aiOpponent.successRate;
    
    if (success) {
      this.aiOpponent.score += 10;
      this.showGameMessage(`AI cleared the Baka! AI Score: ${this.aiOpponent.score}`);
      
      // AI advances to next level
      this.state.bakaHeight += 10;
      this.state.currentLevel++;
      this.updateBakaHeight();
      
      // Check if AI wins (reaches level 10)
      if (this.state.currentLevel > 10) {
        this.showGameMessage(`AI Wins! Final Score: AI ${this.aiOpponent.score} vs Player ${this.state.playerScore}`);
        this.scene.time.delayedCall(3000, () => {
          this.endGame();
        });
        return;
      }
    } else {
      this.showGameMessage(`AI failed! Player's turn.`);
    }
    
    // Switch back to player
    this.state.gamePhase = 'setup';
    this.scene.time.delayedCall(2000, () => {
      this.setupPhase();
    });
  }
  
  // Call this when player fails in AI mode
  handlePlayerFailureInAIMode() {
    if (this.state.gameMode === 'ai') {
      this.state.lives--;
      this.updateLives();
      
      if (this.state.lives <= 0) {
        this.showGameMessage(`AI Wins! Final Score: AI ${this.aiOpponent.score} vs Player ${this.state.playerScore}`);
        this.scene.time.delayedCall(3000, () => {
          this.endGame();
        });
      } else {
        this.showGameMessage(`Player failed! AI's turn. Lives remaining: ${this.state.lives}`);
        this.scene.time.delayedCall(2000, () => {
          this.simulateAIJump();
        });
      }
    } else if (this.state.gameMode === 'multiplayer') {
      // Multiplayer mode - send failure to other players
      this.state.lives--;
      this.updateLives();
      
      if (this.state.lives <= 0) {
        this.showGameMessage('You lost! Waiting for other players...');
        this.sendMultiplayerUpdate('player_failed', { lives: this.state.lives });
      } else {
        this.showGameMessage(`Failed! Lives remaining: ${this.state.lives}. Other player's turn.`);
        this.sendMultiplayerUpdate('player_failed', { lives: this.state.lives });
        this.state.gamePhase = 'waiting';
      }
    } else {
      // Single player mode - continue to next attempt
      this.state.lives--;
      this.updateLives();
      
      if (this.state.lives <= 0) {
        this.showGameMessage(`Game Over! Final Score: ${this.state.playerScore} | Level Reached: ${this.state.currentLevel}`);
        this.scene.time.delayedCall(3000, () => {
          this.endGame();
        });
      } else {
        this.showGameMessage(`Failed! Lives remaining: ${this.state.lives}. Try again!`);
        this.scene.time.delayedCall(2000, () => {
          this.setupPhase();
        });
      }
    }
  }
}

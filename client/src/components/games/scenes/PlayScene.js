import Phaser from 'phaser';
import { TumbangPresoLogic } from '../logic/TumbangPresoLogic.js';
import { PatinteroLogic } from '../logic/PatinteroLogic.js';
import { LuksongBakaLogic } from '../logic/LuksongBakaLogic.js';

class PlayScene extends Phaser.Scene {
  constructor() {
    super({ key: 'PlayScene' });
    this.gameState = {
      players: [],
      score: 0,
      timeLeft: 300, // 5 minutes
      gameActive: false
    };
    
    // Game logic instance
    this.gameLogic = null;
  }

  init(data) {
    this.practiceMode = data?.practiceMode || false;
  }

  create() {
    const { width, height } = this.cameras.main;
    
    // Background
    this.add.image(width / 2, height / 2, 'background').setDisplaySize(width, height);
    
    // Initialize game based on game type
    this.initializeGame();
    
    // Create UI
    this.createUI();
    
    // Set up input
    this.setupInput();
    
    // Start game loop (only for games that don't have their own start logic)
    const gameData = this.game.gameData;
    const gameName = gameData?.gameName;
    
    // Don't auto-start games that have their own start logic
    if (gameName !== 'tumbang-preso') {
      this.startGame();
    }
  }

  initializeGame() {
    const gameData = this.game.gameData;
    const gameName = gameData?.gameName;
    const { width, height } = this.cameras.main;

    // Clean up existing game logic
    if (this.gameLogic) {
      this.gameLogic.destroy();
      this.gameLogic = null;
    }

    switch (gameName) {
      case 'tumbang-preso': {
        this.gameLogic = new TumbangPresoLogic(this, { 
          practiceMode: this.practiceMode,
          multiplayerMode: false // Will be set by multiplayer options
        });
        // Check if this is a multiplayer match
        const multiplayerOptions = this.getMultiplayerOptions();
        console.log('PlayScene: Tumbang Preso multiplayer options:', multiplayerOptions);
        // Add user data to options
        multiplayerOptions.userData = this.getUserData();
        console.log('PlayScene: Final options passed to TumbangPresoLogic:', multiplayerOptions);
        this.gameLogic.initialize(width, height, multiplayerOptions);
        break;
      }
      case 'patintero': {
        this.gameLogic = new PatinteroLogic(this);
        // Check if this is a multiplayer match
        const multiplayerOptions = this.getMultiplayerOptions();
        console.log('PlayScene: Multiplayer options:', multiplayerOptions);
        // Add user data to options
        multiplayerOptions.userData = this.getUserData();
        console.log('PlayScene: Final options passed to PatinteroLogic:', multiplayerOptions);
        this.gameLogic.initialize(width, height, multiplayerOptions);
        break;
      }
      case 'luksong-baka': {
        this.gameLogic = new LuksongBakaLogic(this);
        // Check if this is a multiplayer match
        const multiplayerOptions = this.getMultiplayerOptions();
        console.log('PlayScene: Luksong Baka multiplayer options:', multiplayerOptions);
        // Add user data to options
        multiplayerOptions.userData = this.getUserData();
        console.log('PlayScene: Final options passed to LuksongBakaLogic:', multiplayerOptions);
        this.gameLogic.initialize(width, height, multiplayerOptions);
        break;
      }
      default:
        this.initializeDefaultGame();
    }
  }
  
  // Get multiplayer options for Patintero
  getMultiplayerOptions() {
    // Check if we're in a multiplayer match
    const gameData = this.game.gameData;
    const matchData = gameData?.matchData;
    console.log('PlayScene: getMultiplayerOptions - gameData:', gameData);
    console.log('PlayScene: getMultiplayerOptions - matchData:', matchData);
    
    // For Patintero: All players are teammates against AI, so we only need matchId, playerId, and socket
    // No opponentId needed since all players are on the same team
    if (matchData) {
      console.log('PlayScene: Match data found, checking for multiplayer components...');
      console.log('PlayScene: matchData.matchId:', matchData.matchId);
      console.log('PlayScene: matchData.playerId:', matchData.playerId);
      console.log('PlayScene: matchData.socket:', !!matchData.socket);
      console.log('PlayScene: matchData.currentPlayers:', matchData.currentPlayers);
      console.log('PlayScene: matchData.maxPlayers:', matchData.maxPlayers);
      
      // Check if we have the required multiplayer data
      if (matchData.matchId && matchData.playerId) {
        // Get socket from the game data or global context
        const socket = matchData.socket || (window.socket && window.socket.connected ? window.socket : null);
        
        if (socket && socket.connected) {
          console.log('PlayScene: Detected multiplayer match (team-based)');
          return {
            multiplayer: true,
            matchId: matchData.matchId,
            playerId: matchData.playerId,
            socket: socket,
            currentPlayers: matchData.currentPlayers || 1,
            maxPlayers: matchData.maxPlayers || 2
          };
        } else {
          console.log('PlayScene: Socket not available or not connected, treating as single player');
        }
      } else {
        console.log('PlayScene: Missing required match data (matchId or playerId), treating as single player');
      }
    } else {
      console.log('PlayScene: No match data found, treating as single player');
    }
    
    return { multiplayer: false };
  }
  
  // Get user data for display
  getUserData() {
    // Try to get user data from various sources
    try {
      // Check if user data is stored in the scene
      if (this.game && this.game.userData) {
        return this.game.userData;
      }
      
      // Check localStorage
      const userData = localStorage.getItem('user');
      if (userData) {
        return JSON.parse(userData);
      }
      
      // Check cookies
      const cookies = document.cookie.split(';');
      for (let cookie of cookies) {
        const [name, value] = cookie.trim().split('=');
        if (name === 'user') {
          return JSON.parse(decodeURIComponent(value));
        }
      }
    } catch (error) {
      console.log('Could not get user data:', error);
    }
    
    return { username: 'Player' };
  }
  
  initializeTumbangPreso() {
    const { width, height } = this.cameras.main;
    
    // Define fixed asset dimensions
    const playerWidth = 32;
    const playerHeight = 48;
    const canWidth = 24;
    const canHeight = 32;
    const groundHeight = 20;
    
    // Game state for Tumbang Preso
    this.tumbangPresoState = {
      gamePhase: 'setup', // setup, throw, result, tagging, nextRound
      currentRound: 1,
      maxRounds: 5,
      playerScore: 0,
      aiScore: 0,
      difficulty: 1, // 1-3
      canKnockedDown: false,
      playerTagged: false,
      throwPower: 0,
      throwAngle: 0,
      isAiming: false,
      aiMode: 'patrol', // patrol, chase, reset
      specialMode: 'normal', // normal, night, challenge
      nightMode: false,
      challengeRounds: false
    };
    
    // Create ground
    this.ground = this.physics.add.staticGroup();
    const groundSprite = this.ground.create(width / 2, height - 50, 'ground');
    groundSprite.setDisplaySize(width, groundHeight).refreshBody();
    
    // Create player (thrower)
    this.player = this.physics.add.sprite(100, height - 100, 'player');
    this.player.setDisplaySize(playerWidth, playerHeight);
    this.player.setCollideWorldBounds(true);
    this.physics.add.collider(this.player, this.ground);
    
    // Create AI Preso (Guard)
    this.aiPreso = this.physics.add.sprite(width - 100, height - 100, 'player');
    this.aiPreso.setDisplaySize(playerWidth, playerHeight);
    this.aiPreso.setTint(0xff0000); // Red tint to distinguish AI
    this.aiPreso.setCollideWorldBounds(true);
    this.physics.add.collider(this.aiPreso, this.ground);
    
    // Create can (target)
    this.can = this.physics.add.sprite(width / 2, height - 80, 'can');
    this.can.setDisplaySize(canWidth, canHeight);
    this.can.setCollideWorldBounds(true);
    this.physics.add.collider(this.can, this.ground);
    
    // Create slippers group
    this.slippers = this.physics.add.group();
    
    // Set up collisions
    this.physics.add.overlap(this.slippers, this.can, this.hitCan, null, this);
    this.physics.add.overlap(this.player, this.aiPreso, this.playerTagged, null, this);
    
    // Create animations
    this.anims.create({
      key: 'walk',
      frames: this.anims.generateFrameNumbers('player-walk', { start: 0, end: 3 }),
      frameRate: 10,
      repeat: -1
    });
    
    // Store player dimensions for animation size preservation
    this.playerDimensions = { width: playerWidth, height: playerHeight };
    
    // Initialize game phase
    this.setupPhase();
  }

  initializePatintero() {
    const { width, height } = this.cameras.main;
    
    // Define fixed asset dimensions
    const playerWidth = 32;
    const playerHeight = 48;
    const goalWidth = 50;
    const goalHeight = 100;
    
    // Create grid
    this.grid = this.add.group();
    const gridSize = 8;
    const cellSize = width / gridSize;
    
    for (let i = 0; i < gridSize; i++) {
      for (let j = 0; j < gridSize; j++) {
        const cell = this.add.rectangle(
          i * cellSize + cellSize / 2,
          j * cellSize + cellSize / 2,
          cellSize - 2,
          cellSize - 2,
          0xffffff,
          0.1
        );
        this.grid.add(cell);
      }
    }
    
    // Create player
    this.player = this.physics.add.sprite(50, height / 2, 'player');
    this.player.setDisplaySize(playerWidth, playerHeight);
    this.player.setCollideWorldBounds(true);
    
    // Create goal
    this.goal = this.add.rectangle(width - 50, height / 2, goalWidth, goalHeight, 0x00ff00, 0.5);
    
    // Create animations
    this.anims.create({
      key: 'run',
      frames: this.anims.generateFrameNumbers('player-run', { start: 0, end: 3 }),
      frameRate: 10,
      repeat: -1
    });
    
    // Store player dimensions for animation size preservation
    this.playerDimensions = { width: playerWidth, height: playerHeight };
  }

  initializeLuksongBaka() {
    const { width, height } = this.cameras.main;
    
    // Define fixed asset dimensions
    const playerWidth = 32;
    const playerHeight = 48;
    const groundHeight = 20;
    
    // Create ground
    this.ground = this.physics.add.staticGroup();
    const groundSprite = this.ground.create(width / 2, height - 50, 'ground');
    groundSprite.setDisplaySize(width, groundHeight).refreshBody();
    
    // Create player
    this.player = this.physics.add.sprite(100, height - 100, 'player');
    this.player.setDisplaySize(playerWidth, playerHeight);
    this.player.setCollideWorldBounds(true);
    this.physics.add.collider(this.player, this.ground);
    
    // Create obstacles
    this.obstacles = this.physics.add.group();
    this.obstacleSpeed = 200;
    
    // Set up obstacle collision
    this.physics.add.overlap(this.player, this.obstacles, this.hitObstacle, null, this);
    
    // Create animations
    this.anims.create({
      key: 'jump',
      frames: this.anims.generateFrameNumbers('player-jump', { start: 0, end: 2 }),
      frameRate: 10,
      repeat: 0
    });
    
    // Store player dimensions for animation size preservation
    this.playerDimensions = { width: playerWidth, height: playerHeight };
    
    // Start obstacle spawning
    this.obstacleTimer = this.time.addEvent({
      delay: 2000,
      callback: this.spawnObstacle,
      callbackScope: this,
      loop: true
    });
  }

  initializeDefaultGame() {
    const { width, height } = this.cameras.main;
    
    // Define fixed asset dimensions
    const playerWidth = 32;
    const playerHeight = 48;
    
    // Create simple player
    this.player = this.physics.add.sprite(width / 2, height / 2, 'player');
    this.player.setDisplaySize(playerWidth, playerHeight);
    this.player.setCollideWorldBounds(true);
    
    // Store player dimensions for animation size preservation
    this.playerDimensions = { width: playerWidth, height: playerHeight };
  }

  createUI() {
    const { width } = this.cameras.main;
    const gameData = this.game.gameData;
    const gameName = gameData?.gameName;
    
    // Score text - different for different games
    if (gameName === 'tumbang-preso') {
      this.scoreText = this.add.text(20, 20, 'Score: 0 | Round: 1/5', {
        fontSize: '20px',
        fill: '#ffffff',
        fontFamily: 'Arial',
        stroke: '#000000',
        strokeThickness: 2
      });
    } else {
      this.scoreText = this.add.text(20, 20, 'Score: 0', {
        fontSize: '24px',
        fill: '#ffffff',
        fontFamily: 'Arial',
        stroke: '#000000',
        strokeThickness: 2
      });
    }
    
    // Timer text
    this.timerText = this.add.text(width - 200, 20, 'Time: 5:00', {
      fontSize: '24px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 2
    });
    
    // Game over text (initially hidden)
    this.gameOverText = this.add.text(width / 2, this.cameras.main.height / 2, '', {
      fontSize: '48px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 4
    }).setOrigin(0.5).setVisible(false);
    
    // Pass UI elements to game logic
    if (this.gameLogic) {
      this.gameLogic.scoreText = this.scoreText;
      this.gameLogic.timerText = this.timerText;
      
      // Add additional UI elements for Luksong Baka
      if (gameName === 'luksong-baka') {
        this.gameLogic.livesText = this.add.text(20, 60, 'Lives: 3', {
          fontSize: '20px',
          fill: '#ffffff',
          fontFamily: 'Arial',
          stroke: '#000000',
          strokeThickness: 2
        });
        
        this.gameLogic.levelText = this.add.text(20, 100, 'Level: 1', {
          fontSize: '20px',
          fill: '#ffffff',
          fontFamily: 'Arial',
          stroke: '#000000',
          strokeThickness: 2
        });
      }
    }
  }

  setupInput() {
    // Cursor keys
    this.cursors = this.input.keyboard.createCursorKeys();
    
    // WASD keys
    this.wasd = this.input.keyboard.addKeys('W,S,A,D');
    
    // Space key
    this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    
    // Mouse input
    this.input.on('pointerdown', this.handleClick, this);
  }

  startGame() {
    this.gameState.gameActive = true;
    
    // Start timer
    this.timer = this.time.addEvent({
      delay: 1000,
      callback: this.updateTimer,
      callbackScope: this,
      loop: true
    });
  }

  update() {
    if (!this.gameState.gameActive) return;
    
    this.handleInput();
    this.updateGameState();
    
    // Call game logic update if it exists
    if (this.gameLogic && this.gameLogic.update) {
      this.gameLogic.update();
    }
  }

  handleInput() {
    if (this.gameLogic) {
      this.gameLogic.handleInput();
    } else {
      this.handleDefaultInput();
    }
  }

  handleTumbangPresoInput() {
    const state = this.tumbangPresoState;
    
    // Only allow movement during certain phases
    if (state.gamePhase === 'throw' || state.gamePhase === 'tagging') {
      // Movement
      if (this.cursors.left.isDown || this.wasd.A.isDown) {
        this.player.setVelocityX(-200);
        this.safePlayAnimation(this.player, 'walk');
        this.player.setFlipX(true);
        this.player.setDisplaySize(this.playerDimensions.width, this.playerDimensions.height);
      } else if (this.cursors.right.isDown || this.wasd.D.isDown) {
        this.player.setVelocityX(200);
        this.safePlayAnimation(this.player, 'walk');
        this.player.setFlipX(false);
        this.player.setDisplaySize(this.playerDimensions.width, this.playerDimensions.height);
      } else {
        this.player.setVelocityX(0);
        this.player.anims.stop();
        this.player.setDisplaySize(this.playerDimensions.width, this.playerDimensions.height);
      }
    } else {
      // Stop movement in other phases
      this.player.setVelocityX(0);
      this.player.anims.stop();
      this.player.setDisplaySize(this.playerDimensions.width, this.playerDimensions.height);
    }
  }

  handlePatinteroInput() {
    // Movement
    if (this.cursors.left.isDown || this.wasd.A.isDown) {
      this.player.setVelocityX(-200);
      this.safePlayAnimation(this.player, 'run');
      this.player.setFlipX(true);
      // Ensure display size is maintained during animation
      this.player.setDisplaySize(this.playerDimensions.width, this.playerDimensions.height);
    } else if (this.cursors.right.isDown || this.wasd.D.isDown) {
      this.player.setVelocityX(200);
      this.safePlayAnimation(this.player, 'run');
      this.player.setFlipX(false);
      // Ensure display size is maintained during animation
      this.player.setDisplaySize(this.playerDimensions.width, this.playerDimensions.height);
    } else {
      this.player.setVelocityX(0);
      this.player.anims.stop();
      // Ensure display size is maintained when animation stops
      this.player.setDisplaySize(this.playerDimensions.width, this.playerDimensions.height);
    }
    
    if (this.cursors.up.isDown || this.wasd.W.isDown) {
      this.player.setVelocityY(-200);
    } else if (this.cursors.down.isDown || this.wasd.S.isDown) {
      this.player.setVelocityY(200);
    } else {
      this.player.setVelocityY(0);
    }
  }

  handleLuksongBakaInput() {
    // Jump
    if (Phaser.Input.Keyboard.JustDown(this.spaceKey) || Phaser.Input.Keyboard.JustDown(this.cursors.up)) {
      if (this.player.body.touching.down) {
        this.player.setVelocityY(-400);
        this.safePlayAnimation(this.player, 'jump');
        // Ensure display size is maintained during animation
        this.player.setDisplaySize(this.playerDimensions.width, this.playerDimensions.height);
      }
    }
  }

  handleDefaultInput() {
    // Basic movement
    if (this.cursors.left.isDown || this.wasd.A.isDown) {
      this.player.setVelocityX(-200);
    } else if (this.cursors.right.isDown || this.wasd.D.isDown) {
      this.player.setVelocityX(200);
    } else {
      this.player.setVelocityX(0);
    }
    
    if (this.cursors.up.isDown || this.wasd.W.isDown) {
      this.player.setVelocityY(-200);
    } else if (this.cursors.down.isDown || this.wasd.S.isDown) {
      this.player.setVelocityY(200);
    } else {
      this.player.setVelocityY(0);
    }
  }

  handleClick(pointer) {
    if (this.gameLogic) {
      this.gameLogic.handleClick(pointer);
    }
  }

  // Tumbang Preso Game Phase Methods
  setupPhase() {
    const state = this.tumbangPresoState;
    state.gamePhase = 'setup';
    state.canKnockedDown = false;
    state.playerTagged = false;
    
    // Reset can position
    this.can.setY(this.cameras.main.height - 80);
    this.can.setRotation(0);
    this.can.setVelocityY(0);
    this.can.setAngularVelocity(0);
    
    // Reset AI to patrol mode
    state.aiMode = 'patrol';
    
    // Show setup message
    this.showGameMessage(`Round ${state.currentRound} - Get Ready!`);
    
    // Transition to throw phase after 2 seconds
    this.time.delayedCall(2000, () => {
      this.throwPhase();
    });
  }
  
  throwPhase() {
    const state = this.tumbangPresoState;
    state.gamePhase = 'throw';
    state.isAiming = true;
    
    this.showGameMessage('Aim and throw your slipper!');
    
    // Start AI patrol
    this.startAIPatrol();
  }
  
  taggingPhase() {
    const state = this.tumbangPresoState;
    state.gamePhase = 'tagging';
    
    if (state.canKnockedDown) {
      this.showGameMessage('Retrieve your slipper before AI resets the can!');
    } else {
      this.showGameMessage('Avoid the AI! Run to safety!');
    }
    
    // Set timeout for tagging phase (10 seconds)
    this.time.delayedCall(10000, () => {
      this.nextRound();
    });
  }
  
  // Enhanced Click Handling
  handleTumbangPresoClick(pointer) {
    const state = this.tumbangPresoState;
    
    if (state.gamePhase === 'throw' && state.isAiming) {
      this.throwSlipperEnhanced(pointer.x, pointer.y);
    }
  }
  
  // Enhanced Throwing with Power and Angle
  throwSlipperEnhanced(targetX, targetY) {
    const state = this.tumbangPresoState;
    const slipper = this.slippers.create(this.player.x, this.player.y, 'slipper');
    slipper.setDisplaySize(16, 8);
    
    // Calculate distance and power
    const distance = Phaser.Math.Distance.Between(this.player.x, this.player.y, targetX, targetY);
    const maxDistance = 300;
    const power = Math.min(distance / maxDistance, 1);
    
    // Calculate angle
    const angle = Phaser.Math.Angle.Between(this.player.x, this.player.y, targetX, targetY);
    
    // Apply physics with power
    const speed = 300 + (power * 200); // Base speed + power bonus
    const velocityX = Math.cos(angle) * speed;
    const velocityY = Math.sin(angle) * speed;
    
    slipper.setVelocity(velocityX, velocityY);
    
    // Store throw data
    state.throwPower = power;
    state.throwAngle = angle;
    
    // Check if hit (simplified collision detection)
    this.time.delayedCall(500, () => {
      const slipperBounds = slipper.getBounds();
      const canBounds = this.can.getBounds();
      const hit = Phaser.Geom.Rectangle.Overlaps(slipperBounds, canBounds);
      this.resultPhase(hit);
    });
    
    // Remove slipper after 3 seconds
    this.time.delayedCall(3000, () => {
      if (slipper && slipper.active) {
        slipper.destroy();
      }
    });
  }
  
  // Helper method to safely play animations
  safePlayAnimation(sprite, animationKey, ignoreIfMissing = false) {
    if (!sprite || !sprite.active) {
      return; // Sprite doesn't exist or is inactive
    }
    
    if (this.anims.exists(animationKey)) {
      sprite.anims.play(animationKey, true);
    } else if (!ignoreIfMissing) {
      console.warn(`Animation '${animationKey}' does not exist`);
    }
  }
  
  // AI Behavior Methods
  startAIPatrol() {
    const state = this.tumbangPresoState;
    if (state.aiMode !== 'patrol' || !this.aiPreso || !this.aiPreso.active) return;
    
    // Simple patrol around the can
    const canX = this.can.x;
    const patrolRadius = 100;
    const angle = Math.random() * Math.PI * 2;
    const targetX = canX + Math.cos(angle) * patrolRadius;
    
    this.aiPreso.setVelocityX((targetX - this.aiPreso.x) * 0.01);
    this.safePlayAnimation(this.aiPreso, 'walk');
    
    // Continue patrol
    this.time.delayedCall(2000, () => {
      this.startAIPatrol();
    });
  }
  
  startAIChase() {
    const state = this.tumbangPresoState;
    if (state.aiMode !== 'chase' || !this.aiPreso || !this.aiPreso.active) return;
    
    const speed = this.getAISpeed();
    const direction = this.player.x - this.aiPreso.x;
    
    this.aiPreso.setVelocityX(direction > 0 ? speed : -speed);
    this.safePlayAnimation(this.aiPreso, 'walk');
    this.aiPreso.setFlipX(direction < 0);
    
    // Continue chase
    this.time.delayedCall(100, () => {
      this.startAIChase();
    });
  }
  
  startAIReset() {
    const state = this.tumbangPresoState;
    if (state.aiMode !== 'reset' || !this.aiPreso || !this.aiPreso.active) return;
    
    const speed = 200;
    const direction = this.can.x - this.aiPreso.x;
    
    this.aiPreso.setVelocityX(direction > 0 ? speed : -speed);
    this.safePlayAnimation(this.aiPreso, 'walk');
    this.aiPreso.setFlipX(direction < 0);
    
    // Check if AI reached the can
    const distance = Phaser.Math.Distance.Between(this.aiPreso.x, this.aiPreso.y, this.can.x, this.can.y);
    if (distance < 50) {
      // Reset the can
      this.can.setY(this.cameras.main.height - 80);
      this.can.setRotation(0);
      this.can.setVelocityY(0);
      this.can.setAngularVelocity(0);
      state.canKnockedDown = false;
      state.aiMode = 'patrol';
      this.startAIPatrol();
    } else {
      // Continue moving to can
      this.time.delayedCall(100, () => {
        this.startAIReset();
      });
    }
  }
  
  // Collision Handlers
  playerTagged() {
    const state = this.tumbangPresoState;
    if (state.gamePhase === 'tagging' && !state.playerTagged) {
      state.playerTagged = true;
      state.playerScore -= 5;
      this.updateScore();
      this.showGameMessage('You were tagged! -5 points');
      
      // End tagging phase early
      this.time.delayedCall(2000, () => {
        this.nextRound();
      });
    }
  }
  
  // UI Methods
  showGameMessage(message) {
    // Create or update message text
    if (this.gameMessage) {
      this.gameMessage.destroy();
    }
    
    this.gameMessage = this.add.text(
      this.cameras.main.width / 2,
      this.cameras.main.height / 2 - 100,
      message,
      {
        fontSize: '24px',
        fill: '#ffffff',
        fontFamily: 'Arial',
        stroke: '#000000',
        strokeThickness: 2
      }
    ).setOrigin(0.5);
    
    // Auto-hide after 3 seconds
    this.time.delayedCall(3000, () => {
      if (this.gameMessage) {
        this.gameMessage.destroy();
        this.gameMessage = null;
      }
    });
  }
  
  updateScore() {
    const state = this.tumbangPresoState;
    this.scoreText.setText(`Score: ${state.playerScore} | Round: ${state.currentRound}/${state.maxRounds}`);
  }
  
  endTumbangPresoGame() {
    const state = this.tumbangPresoState;
    let message = `Game Over! Final Score: ${state.playerScore}`;
    
    if (state.playerScore >= 50) {
      message += ' - Excellent!';
    } else if (state.playerScore >= 30) {
      message += ' - Good job!';
    } else {
      message += ' - Try again!';
    }
    
    this.endGame(message);
  }

  // Difficulty and Special Mode Methods
  setDifficulty(level) {
    const state = this.tumbangPresoState;
    state.difficulty = Math.max(1, Math.min(3, level));
    
    // Adjust game parameters based on difficulty
    switch (state.difficulty) {
      case 1: // Easy
        state.maxRounds = 3;
        break;
      case 2: // Medium
        state.maxRounds = 5;
        break;
      case 3: // Hard
        state.maxRounds = 7;
        // Make can smaller on hard difficulty
        this.can.setDisplaySize(20, 28);
        break;
    }
    
    this.showGameMessage(`Difficulty: ${['Easy', 'Medium', 'Hard'][state.difficulty - 1]}`);
  }
  
  enableNightMode() {
    const state = this.tumbangPresoState;
    state.specialMode = 'night';
    state.nightMode = true;
    
    // Darken the background
    this.cameras.main.setBackgroundColor('#1a1a2e');
    
    // Make AI faster and more aggressive
    this.showGameMessage('Night Mode: AI is more aggressive!');
  }
  
  enableChallengeMode() {
    const state = this.tumbangPresoState;
    state.specialMode = 'challenge';
    state.challengeRounds = true;
    state.maxRounds = 10;
    
    // Smaller can, faster AI
    this.can.setDisplaySize(18, 24);
    this.showGameMessage('Challenge Mode: 10 rounds, smaller target!');
  }
  
  // Enhanced AI behavior based on difficulty and mode
  getAISpeed() {
    const state = this.tumbangPresoState;
    let baseSpeed = 150;
    
    // Difficulty multiplier
    baseSpeed += state.difficulty * 50;
    
    // Special mode multipliers
    if (state.nightMode) {
      baseSpeed *= 1.5;
    }
    
    if (state.challengeRounds) {
      baseSpeed *= 1.3;
    }
    
    return baseSpeed;
  }
  
  // Enhanced scoring based on difficulty and mode
  calculateScore(basePoints, action) {
    const state = this.tumbangPresoState;
    let multiplier = 1;
    
    // Difficulty bonus
    multiplier += (state.difficulty - 1) * 0.2;
    
    // Special mode bonuses
    if (state.nightMode) {
      multiplier *= 1.5;
    }
    
    if (state.challengeRounds) {
      multiplier *= 2;
    }
    
    // Action-specific bonuses
    switch (action) {
      case 'hit':
        return Math.floor(basePoints * multiplier);
      case 'survive':
        return Math.floor(basePoints * multiplier);
      case 'win_round':
        return Math.floor(basePoints * multiplier);
      default:
        return Math.floor(basePoints * multiplier);
    }
  }
  
  // Update scoring methods to use new system
  updateScoreWithBonus(basePoints, action) {
    const state = this.tumbangPresoState;
    const bonusPoints = this.calculateScore(basePoints, action);
    state.playerScore += bonusPoints;
    this.updateScore();
    
    if (bonusPoints > basePoints) {
      this.showGameMessage(`+${bonusPoints} points (${action} bonus!)`);
    }
  }
  
  // Enhanced result phase with difficulty bonuses
  resultPhase(hit) {
    const state = this.tumbangPresoState;
    state.gamePhase = 'result';
    state.isAiming = false;
    
    if (hit) {
      state.canKnockedDown = true;
      this.updateScoreWithBonus(10, 'hit');
      
      // AI switches to reset mode
      state.aiMode = 'reset';
      this.startAIReset();
    } else {
      this.showGameMessage('Miss! AI is coming for you!');
      
      // AI switches to chase mode
      state.aiMode = 'chase';
      this.startAIChase();
    }
    
    // Transition to tagging phase
    this.time.delayedCall(1000, () => {
      this.taggingPhase();
    });
  }
  
  // Enhanced next round with difficulty progression
  nextRound() {
    const state = this.tumbangPresoState;
    state.currentRound++;
    
    // Increase difficulty every 2 rounds in challenge mode
    if (state.challengeRounds && state.currentRound % 2 === 0) {
      const newDifficulty = Math.min(3, state.difficulty + 1);
      if (newDifficulty > state.difficulty) {
        this.setDifficulty(newDifficulty);
        this.showGameMessage('Difficulty increased!');
      }
    }
    
    if (state.currentRound > state.maxRounds) {
      this.endTumbangPresoGame();
      return;
    }
    
    // Award points for surviving
    if (!state.playerTagged) {
      this.updateScoreWithBonus(5, 'survive');
    }
    
    this.showGameMessage(`Round ${state.currentRound} starting...`);
    
    // Reset for next round
    this.time.delayedCall(2000, () => {
      this.setupPhase();
    });
  }

  // Legacy method for compatibility
  throwSlipper(targetX, targetY) {
    this.throwSlipperEnhanced(targetX, targetY);
  }

  spawnObstacle() {
    const { width, height } = this.cameras.main;
    const obstacle = this.obstacles.create(width + 50, height - 100, 'obstacle');
    obstacle.setDisplaySize(40, 60);
    obstacle.setVelocityX(-this.obstacleSpeed);
    
    // Remove obstacle when it goes off screen
    this.time.delayedCall(5000, () => {
      if (obstacle && obstacle.active) {
        obstacle.destroy();
      }
    });
  }

  hitCan(slipper) {
    // This method is now handled by the enhanced throwing system
    // Keep for compatibility but the logic is in throwSlipperEnhanced
    slipper.destroy();
  }

  hitObstacle() {
    // Game over
    this.endGame('Game Over! You hit an obstacle!');
  }

  updateTimer() {
    this.gameState.timeLeft--;
    
    const minutes = Math.floor(this.gameState.timeLeft / 60);
    const seconds = this.gameState.timeLeft % 60;
    this.timerText.setText(`Time: ${minutes}:${seconds.toString().padStart(2, '0')}`);
    
    if (this.gameState.timeLeft <= 0) {
      this.endGame('Time\'s up!');
    }
  }

  updateGameState() {
    // Send game state to other players
    if (this.game.gameData?.onGameStateUpdate) {
      this.game.gameData.onGameStateUpdate(this.getGameState());
    }
  }

  getGameState() {
    if (this.gameLogic) {
      return this.gameLogic.getGameState ? this.gameLogic.getGameState() : this.gameLogic.state;
    }
    
    return {
      player: {
        x: this.player?.x || 0,
        y: this.player?.y || 0,
        velocityX: this.player?.body?.velocity?.x || 0,
        velocityY: this.player?.body?.velocity?.y || 0
      },
      score: this.gameState.score,
      timeLeft: this.gameState.timeLeft,
      gameActive: this.gameState.gameActive
    };
  }

  updateFromExternalState(externalState) {
    if (this.gameLogic && this.gameLogic.updateGameState) {
      this.gameLogic.updateGameState(externalState);
    } else if (externalState.player && this.player) {
      // Fallback for default game
      this.player.x = Phaser.Math.Linear(this.player.x, externalState.player.x, 0.1);
      this.player.y = Phaser.Math.Linear(this.player.y, externalState.player.y, 0.1);
    }
  }

  endGame(message) {
    this.gameState.gameActive = false;
    this.gameOverText.setText(message);
    this.gameOverText.setVisible(true);
    
    // Stop timer
    if (this.timer) {
      this.timer.destroy();
    }
    
    // Clean up game logic
    if (this.gameLogic) {
      this.gameLogic.destroy();
      this.gameLogic = null;
    }
    
    // Return to menu after 3 seconds
    this.time.delayedCall(3000, () => {
      this.scene.start('MenuScene');
    });
  }

  // Cleanup when scene is destroyed
  destroy() {
    if (this.gameLogic) {
      this.gameLogic.destroy();
      this.gameLogic = null;
    }
    super.destroy();
  }
}

export default PlayScene;

import Phaser from 'phaser';
import api from '../../../utils/api';

export class PatinteroLogic {
  constructor(scene) {
    this.scene = scene;
    this.state = {
      gamePhase: 'setup', // setup, play, result, gameOver
      currentRound: 1,
      playerScore: 0,
      gameActive: false,
      playerReachedEndZone: false,
      playerReturnedToStart: false,
      isPlayerTagged: false,
      targetScore: 3, // Win condition
      difficulty: 1, // Increases with each successful round
      
      // Multiplayer state
      isMultiplayer: false,
      matchId: null,
      playerId: null,
      opponentId: null,
      opponentScore: 0,
      opponentPosition: { x: 0, y: 0 },
      gameMode: 'single' // 'single' or 'multiplayer'
    };
    
    // Game objects
    this.player = null; // Attacker
    this.defenders = []; // Array of defender sprites
    this.gameField = null; // Graphics for field visualization
    this.startZone = null;
    this.endZone = null;
    this.lanes = []; // Array of lane graphics
    
    // Field dimensions
    this.fieldWidth = 0;
    this.fieldHeight = 0;
    this.laneCount = 4;
    this.laneHeight = 0;
    
    // UI elements
    this.scoreText = null;
    this.gameMessage = null;
    this.gameMessageBg = null;
    
    // Game Over overlay elements
    this.gameOverOverlay = null;
    this.gameOverElements = [];
    
    // Defender AI
    this.defenderSpeeds = [];
    this.defenderDirections = []; // 1 for right, -1 for left
    this.defenderBehaviors = []; // Different AI behaviors for each defender
    this.playerPath = []; // Track player movement for AI prediction
    this.maxPathLength = 50; // Maximum path points to track
    
    // Multiplayer objects
    this.opponent = null; // Opponent player sprite
    this.socket = null; // Socket connection for multiplayer
    this.lastSyncTime = 0; // Throttle sync updates
    this.syncInterval = 200; // Sync every 200ms (reduced from 100ms)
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
    this.laneHeight = height / (this.laneCount + 2); // +2 for start and end zones
    
    // Track game start time for duration calculation
    this.state.gameStartTime = this.scene.time.now;
    
    // Store user data for name display
    this.userData = options.userData || null;
    
    // Store game ID for API calls
    this.gameId = this.scene.game.gameData?.gameId || 'patintero';
    
    // Initialize multiplayer if specified
    if (options.multiplayer) {
      console.log('Initializing multiplayer mode with options:', options);
      this.initializeMultiplayer(options);
    } else {
      console.log('Single player mode - no multiplayer options provided');
    }
    
    // Create game field visualization
    this.createGameField();
    
    // Create zones
    this.createZones();
    
    // Create lanes
    this.createLanes();
    
    // Create player (attacker)
    this.createPlayer();
    
    // Create defenders
    this.createDefenders();
    
    // In team-based multiplayer, all players are teammates against AI
    // No opponent players needed - all human players are attackers
    if (this.state.isMultiplayer) {
      console.log('Team-based multiplayer: All players are teammates against AI');
    } else {
      console.log('Single player game');
    }
    
    // Create UI
    this.createUI();
    
    // Initialize game phase
    this.setupPhase();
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
    
    console.log('PatinteroLogic: === MULTIPLAYER GAME INITIALIZED ===');
    console.log('PatinteroLogic: Match ID:', this.state.matchId);
    console.log('PatinteroLogic: Current Player ID:', this.state.playerId);
    console.log('PatinteroLogic: Players in game:', this.state.currentPlayers, '/', this.state.maxPlayers);
    console.log('PatinteroLogic: Game Mode: Team-based (All players vs AI)');
    console.log('PatinteroLogic: Match Ready:', this.state.matchReady);
    console.log('PatinteroLogic: Socket connected:', this.socket ? this.socket.connected : 'No socket');
    console.log('PatinteroLogic: === END MULTIPLAYER INIT ===');
    
    // Immediate check: if we already have all players, set matchReady to true
    if (this.state.currentPlayers >= this.state.maxPlayers && !this.state.matchReady) {
      console.log('PatinteroLogic: IMMEDIATE CHECK - All players already present, setting matchReady to TRUE');
      this.state.matchReady = true;
    }
    
    // Fetch current match data to ensure we have the correct player count
    this.fetchCurrentMatchData();
  }
  
  // Fetch current match data to ensure we have the correct player count
  async fetchCurrentMatchData() {
    if (!this.state.matchId) return;
    
    try {
      console.log('PatinteroLogic: Fetching current match data for match:', this.state.matchId);
      const response = await api.get(`/matches/${this.state.matchId}`);
      const matchData = response.data;
      
      console.log('PatinteroLogic: Fetched match data:', matchData);
      console.log('PatinteroLogic: Current players from API:', matchData.match?.currentPlayers);
      console.log('PatinteroLogic: Max players from API:', matchData.match?.maxPlayers);
      
      // Update player count if it's different and match data is available
      if (matchData.match && matchData.match.currentPlayers !== undefined && matchData.match.currentPlayers !== this.state.currentPlayers) {
        console.log('PatinteroLogic: Updating player count from', this.state.currentPlayers, 'to', matchData.match.currentPlayers);
        this.state.currentPlayers = matchData.match.currentPlayers;
        this.state.maxPlayers = matchData.match.maxPlayers;
        
        // Check if match should be ready now
        if (this.state.currentPlayers >= this.state.maxPlayers && !this.state.matchReady) {
          console.log('PatinteroLogic: FETCH CHECK - All players present, setting matchReady to TRUE');
          this.state.matchReady = true;
          
          // If we're in waiting phase, start immediately
          if (this.state.gamePhase === 'waiting') {
            console.log('PatinteroLogic: FETCH CHECK - Currently in waiting phase, starting game immediately');
            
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
              this.setupPhase();
            });
          }
        }
      }
    } catch (error) {
      console.error('PatinteroLogic: Failed to fetch match data:', error);
    }
  }
  
  // Set up socket event listeners for multiplayer
  setupSocketListeners() {
    console.log('PatinteroLogic: === SETTING UP SOCKET LISTENERS ===');
    console.log('PatinteroLogic: Socket available:', !!this.socket);
    console.log('PatinteroLogic: Socket connected:', this.socket ? this.socket.connected : 'No socket');
    
    if (!this.socket) {
      console.log('PatinteroLogic: No socket available - cannot set up listeners');
      return;
    }
    
    console.log('PatinteroLogic: Setting up socket event listeners...');
    
    console.log('PatinteroLogic: Setting up socket listeners for match:', this.state.matchId);
    console.log('PatinteroLogic: Socket connected:', this.socket.connected);
    
    // Listen for opponent position updates
    this.socket.on('patintero-player-move', (data) => {
      if (data.playerId === this.state.opponentId) {
        this.updateOpponentPosition(data.position);
      }
    });
    
    // Listen for opponent score updates
    this.socket.on('patintero-score-update', (data) => {
      if (data.playerId === this.state.opponentId) {
        this.state.opponentScore = data.score;
        this.updateScore();
      }
    });
    
    // Listen for game state synchronization
    this.socket.on('patintero-game-state', (data) => {
      this.syncGameState(data);
    });
    
    // Listen for game end
    this.socket.on('patintero-game-end', (data) => {
      this.handleMultiplayerGameEnd(data);
    });
    
    // Listen for player position updates from other players
    this.socket.on('patintero-player-move', (data) => {
      this.updatePlayerPosition(data);
    });
    
    // Listen for new players joining
    this.socket.on('patintero-player-joined', (data) => {
      this.addNewPlayer(data);
    });
    
    // Listen for players leaving
    this.socket.on('patintero-player-left', (data) => {
      this.removePlayer(data.playerId);
    });
    
    // Listen for match start event
    console.log('PatinteroLogic: Setting up match-start event listener');
    this.socket.on('match-start', (data) => {
      console.log('PatinteroLogic: === MATCH STARTED EVENT RECEIVED ===');
      console.log('PatinteroLogic: Match start data:', data);
      console.log('PatinteroLogic: Socket connected:', this.socket.connected);
      console.log('PatinteroLogic: All players have joined - game is ready!');
      console.log('PatinteroLogic: Players in game:', this.state.currentPlayers, '/', this.state.maxPlayers);
      console.log('PatinteroLogic: Match ID from event:', data.matchId);
      console.log('PatinteroLogic: Current match ID:', this.state.matchId);
      console.log('PatinteroLogic: Current game phase:', this.state.gamePhase);
      console.log('PatinteroLogic: === END MATCH START ===');
      
      // Verify this is for our match
      if (data.matchId !== this.state.matchId) {
        console.log('PatinteroLogic: Ignoring match-start event for different match:', data.matchId);
        return;
      }
      
      console.log('PatinteroLogic: Setting matchReady to TRUE via match-start event');
      console.log('PatinteroLogic: Previous matchReady state:', this.state.matchReady);
      this.state.matchReady = true;
      console.log('PatinteroLogic: New matchReady state:', this.state.matchReady);
      
      // Clean up waiting timer if it exists
      if (this.waitingTimer) {
        console.log('PatinteroLogic: Cleaning up waiting timer');
        this.waitingTimer.destroy();
        this.waitingTimer = null;
      }
      
      // Clean up match readiness timer
      if (this.matchReadinessTimer) {
        console.log('PatinteroLogic: Cleaning up match readiness timer');
        this.matchReadinessTimer.destroy();
        this.matchReadinessTimer = null;
      }
      
      // If we're currently in waiting phase, start immediately
      if (this.state.gamePhase === 'waiting') {
        console.log('PatinteroLogic: Currently in waiting phase - starting game immediately');
        this.showGameMessage('Match is ready! All players have joined.', 'success', 2000);
        this.scene.time.delayedCall(2000, () => {
          this.setupPhase();
        });
      } else {
        this.showGameMessage('Match is ready! All players have joined.', 'success', 3000);
        // Start the game after a short delay
        this.scene.time.delayedCall(3000, () => {
          this.setupPhase();
        });
      }
    });

    // Add a periodic check for match readiness (fallback mechanism)
    this.matchReadinessTimer = this.scene.time.addEvent({
      delay: 1000, // Check every 1 second for faster updates
      callback: () => {
        if (this.state.isMultiplayer && !this.state.matchReady) {
          console.log('PatinteroLogic: === PERIODIC MATCH READINESS CHECK ===');
          console.log('PatinteroLogic: Checking if match should be ready...');
          console.log('PatinteroLogic: currentPlayers:', this.state.currentPlayers);
          console.log('PatinteroLogic: maxPlayers:', this.state.maxPlayers);
          console.log('PatinteroLogic: matchReady:', this.state.matchReady);
          
          // Fetch current match data to ensure we have the latest player count
          this.fetchCurrentMatchData();
          
          // If we have all players but matchReady is still false, set it to true
          if (this.state.currentPlayers >= this.state.maxPlayers) {
            console.log('PatinteroLogic: PERIODIC CHECK - All players present, setting matchReady to TRUE');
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
              this.setupPhase();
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
      console.log('PatinteroLogic: === LOBBY PLAYER JOINED EVENT ===');
      console.log('PatinteroLogic: Player joined data:', data);
      console.log('PatinteroLogic: Our matchId:', this.state.matchId);
      console.log('PatinteroLogic: Event matchId:', data.match?.id);
      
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
        
        console.log('PatinteroLogic: Updated player count:', this.state.currentPlayers, '/', this.state.maxPlayers);
        console.log('PatinteroLogic: Current matchReady state:', this.state.matchReady);
        console.log('PatinteroLogic: Current game phase:', this.state.gamePhase);
        console.log('PatinteroLogic: Checking readiness conditions:');
        console.log('PatinteroLogic: - currentPlayers >= maxPlayers:', this.state.currentPlayers >= this.state.maxPlayers);
        console.log('PatinteroLogic: - !matchReady:', !this.state.matchReady);
        console.log('PatinteroLogic: - Both conditions met:', this.state.currentPlayers >= this.state.maxPlayers && !this.state.matchReady);
        
        // If we're in waiting phase and all players are present, immediately check readiness
        if (this.state.gamePhase === 'waiting' && this.state.currentPlayers >= this.state.maxPlayers) {
          console.log('PatinteroLogic: IMMEDIATE WAITING CHECK - All players present in waiting phase');
          this.state.matchReady = true;
          
          // Clean up waiting timer
          if (this.waitingTimer) {
            this.waitingTimer.destroy();
            this.waitingTimer = null;
          }
          
          this.showGameMessage('All players ready! Starting game...', 'success', 3000);
          // Start the game after a short delay
          this.scene.time.delayedCall(3000, () => {
            this.setupPhase();
          });
          return;
        }
        
        // Check if match is ready to start
        if (this.state.currentPlayers >= this.state.maxPlayers && !this.state.matchReady) {
          console.log('PatinteroLogic: Match is now ready! Starting game...');
          console.log('PatinteroLogic: Setting matchReady to TRUE via player count check');
          console.log('PatinteroLogic: Previous matchReady state:', this.state.matchReady);
          this.state.matchReady = true;
          console.log('PatinteroLogic: New matchReady state:', this.state.matchReady);
          
          // Clean up waiting timer if it exists
          if (this.waitingTimer) {
            this.waitingTimer.destroy();
            this.waitingTimer = null;
          }
          
          this.showGameMessage('Match is ready! All players have joined.', 'success', 3000);
          // Start the game after a short delay
          this.scene.time.delayedCall(3000, () => {
            this.setupPhase();
          });
        }
      }
      
      console.log('PatinteroLogic: === END LOBBY PLAYER JOINED ===');
    });
    
    console.log('PatinteroLogic: === SOCKET LISTENERS SETUP COMPLETE ===');
  }
  
  // Create opponent player for multiplayer
  createOpponent() {
    const playerWidth = 32;
    const playerHeight = 48;
    
    // Position opponent in start zone (slightly offset from player)
    const startX = this.fieldWidth / 2 - 50; // Offset by 50 pixels to the left instead
    const startY = this.fieldHeight - this.laneHeight / 2;
    
    console.log('Creating opponent at position:', { startX, startY, fieldWidth: this.fieldWidth, fieldHeight: this.fieldHeight });
    
    // Create opponent sprite
    if (this.scene.textures.exists('player')) {
      this.opponent = this.scene.physics.add.sprite(startX, startY, 'player');
    } else {
      this.opponent = this.scene.add.rectangle(startX, startY, playerWidth, playerHeight, 0xff0000);
      this.scene.physics.add.existing(this.opponent);
    }
    
    this.opponent.setDisplaySize(playerWidth, playerHeight);
    
    // Only set collideWorldBounds if the opponent has a physics body
    if (this.opponent.body) {
      this.opponent.setCollideWorldBounds(true);
    }
    
    // Make opponent visually distinct
    this.opponent.setTint(0xff6666); // Light red tint
    this.opponent.setAlpha(0.8); // Slightly transparent
    
    // Ensure opponent is visible
    this.opponent.setVisible(true);
    this.opponent.setActive(true);
    
    console.log('Opponent created:', { 
      x: this.opponent.x, 
      y: this.opponent.y, 
      visible: this.opponent.visible,
      active: this.opponent.active,
      tint: this.opponent.tintTopLeft
    });
    
    // Add opponent name label
    this.opponentLabel = this.scene.add.text(startX, startY - 30, this.getOpponentName(), {
      fontSize: '14px',
      fill: '#ff6666',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 2,
      align: 'center'
    }).setOrigin(0.5);
    
    console.log('Opponent label created:', { 
      x: this.opponentLabel.x, 
      y: this.opponentLabel.y, 
      text: this.opponentLabel.text,
      visible: this.opponentLabel.visible
    });
  }
  
  // Update opponent position from network data
  updateOpponentPosition(position) {
    if (!this.opponent) return;
    
    this.opponent.setPosition(position.x, position.y);
    this.state.opponentPosition = position;
    
    // Update opponent name label position
    if (this.opponentLabel) {
      this.opponentLabel.setPosition(position.x, position.y - 30);
    }
  }
  
  // Update player position from network data
  updatePlayerPosition(data) {
    console.log('PatinteroLogic: === RECEIVED POSITION UPDATE ===');
    console.log('PatinteroLogic: Received position data:', data);
    
    const { playerId, position } = data;
    
    // Don't update our own position
    if (playerId === this.state.playerId) {
      console.log('PatinteroLogic: Ignoring position update for own player');
      return;
    }
    
    console.log('PatinteroLogic: Looking for player sprite for ID:', playerId);
    const playerSprite = this.allPlayers.get(playerId);
    const playerLabel = this.playerLabels.get(playerId);
    
    console.log('PatinteroLogic: Found player sprite:', !!playerSprite);
    console.log('PatinteroLogic: Found player label:', !!playerLabel);
    
    if (playerSprite) {
      console.log('PatinteroLogic: Updating sprite position from', { x: playerSprite.x, y: playerSprite.y }, 'to', position);
      playerSprite.setPosition(position.x, position.y);
    } else {
      console.log('PatinteroLogic: Player sprite not found for ID:', playerId);
      console.log('PatinteroLogic: Available players:', Array.from(this.allPlayers.keys()));
    }
    
    if (playerLabel) {
      playerLabel.setPosition(position.x, position.y - 30);
    }
    
    console.log('PatinteroLogic: Position update completed for player', playerId);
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
    playerSprite.setCollideWorldBounds(true);
    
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
  
  // Main update method called by PlayScene
  update() {
    if (!this.state.gameActive) return;
    
    // Handle player input and movement
    this.handlePlayerInput();
    
    // Sync player position with other players in multiplayer
    if (this.state.isMultiplayer && this.player) {
      this.syncPlayerPosition();
    }
    
    // Update defenders
    this.updateDefenders();
  }
  
  // Handle player input and movement
  handlePlayerInput() {
    if (!this.player || !this.state.gameActive) return;
    
    const cursors = this.scene.input.keyboard.createCursorKeys();
    const wasd = this.scene.input.keyboard.addKeys('W,S,A,D');
    
    let velocityX = 0;
    let velocityY = 0;
    const speed = 200;
    
    // Handle movement input
    if (cursors.left.isDown || wasd.A.isDown) {
      velocityX = -speed;
    } else if (cursors.right.isDown || wasd.D.isDown) {
      velocityX = speed;
    }
    
    if (cursors.up.isDown || wasd.W.isDown) {
      velocityY = -speed;
    } else if (cursors.down.isDown || wasd.S.isDown) {
      velocityY = speed;
    }
    
    // Apply velocity to player
    this.player.setVelocity(velocityX, velocityY);
    
    // Update player name label position
    if (this.playerNameLabel) {
      this.playerNameLabel.setPosition(this.player.x, this.player.y - 30);
    }
  }
  
  // Sync player position with other players
  syncPlayerPosition() {
    if (!this.socket || !this.socket.connected) {
      console.log('PatinteroLogic: syncPlayerPosition - Socket not connected');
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
    
    console.log('PatinteroLogic: Sending position update:', positionData);
    this.socket.emit('patintero-player-move', positionData);
  }
  
  // Update defenders AI
  updateDefenders() {
    if (!this.state.gameActive) return;
    
    this.defenders.forEach((defender, index) => {
      if (!defender || !defender.body) return;
      
      // Get defender behavior and speed
      const behavior = this.defenderBehaviors[index] || 'patrol';
      const speed = this.defenderSpeeds[index] || 100;
      const direction = this.defenderDirections[index] || 1;
      
      // Simple patrol behavior
      if (behavior === 'patrol') {
        defender.setVelocityX(speed * direction);
        
        // Reverse direction at boundaries
        if (defender.x <= 50 || defender.x >= this.fieldWidth - 50) {
          this.defenderDirections[index] = -this.defenderDirections[index];
        }
      }
    });
  }
  
  // Sync game state with opponent
  syncGameState(data) {
    // Sync defender positions
    if (data.defenders) {
      for (let i = 0; i < this.defenders.length && i < data.defenders.length; i++) {
        this.defenders[i].setPosition(data.defenders[i].x, data.defenders[i].y);
        this.defenderDirections[i] = data.defenders[i].direction;
      }
    }
    
    // Sync game phase
    if (data.gamePhase && data.gamePhase !== this.state.gamePhase) {
      this.state.gamePhase = data.gamePhase;
    }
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
  
  // Send player movement to opponent
  sendPlayerMovement() {
    if (!this.socket || !this.state.isMultiplayer || !this.player) return;
    
    const currentTime = this.scene.time.now;
    if (currentTime - this.lastSyncTime < this.syncInterval) return;
    
    this.socket.emit('patintero-player-move', {
      matchId: this.state.matchId,
      playerId: this.state.playerId,
      position: {
        x: this.player.x,
        y: this.player.y
      }
    });
    
    this.lastSyncTime = currentTime;
  }
  
  // Send score update to opponent
  sendScoreUpdate() {
    if (!this.socket || !this.state.isMultiplayer) return;
    
    this.socket.emit('patintero-score-update', {
      matchId: this.state.matchId,
      playerId: this.state.playerId,
      score: this.state.playerScore
    });
  }
  
  // Send game state to opponent
  sendGameState() {
    if (!this.socket || !this.state.isMultiplayer) return;
    
    const gameState = {
      gamePhase: this.state.gamePhase,
      defenders: this.defenders.map((defender, index) => ({
        x: defender.x,
        y: defender.y,
        direction: this.defenderDirections[index]
      }))
    };
    
    this.socket.emit('patintero-game-state', {
      matchId: this.state.matchId,
      playerId: this.state.playerId,
      gameState
    });
  }
  
  // Create the visual game field
  createGameField() {
    // Create graphics object first
    this.gameField = this.scene.add.graphics();
    
    // Draw field background
    this.gameField.fillStyle(0x2d5016, 0.8); // Dark green
    this.gameField.fillRect(0, 0, this.fieldWidth, this.fieldHeight);
    
    // Draw field border
    this.gameField.lineStyle(4, 0xffffff, 1);
    this.gameField.strokeRect(0, 0, this.fieldWidth, this.fieldHeight);
  }
  
  // Create start and end zones
  createZones() {
    const zoneHeight = this.laneHeight;
    
    // Start Zone (bottom)
    this.startZone = this.scene.add.graphics();
    this.startZone.fillStyle(0x00ff00, 0.3); // Green with transparency
    this.startZone.fillRect(0, this.fieldHeight - zoneHeight, this.fieldWidth, zoneHeight);
    this.startZone.lineStyle(3, 0x00ff00, 0.8);
    this.startZone.strokeRect(0, this.fieldHeight - zoneHeight, this.fieldWidth, zoneHeight);
    
    // Add "START" text
    this.scene.add.text(this.fieldWidth / 2, this.fieldHeight - zoneHeight / 2, 'START ZONE', {
      fontSize: '20px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 2
    }).setOrigin(0.5);
    
    // End Zone (top)
    this.endZone = this.scene.add.graphics();
    this.endZone.fillStyle(0xff0000, 0.3); // Red with transparency
    this.endZone.fillRect(0, 0, this.fieldWidth, zoneHeight);
    this.endZone.lineStyle(3, 0xff0000, 0.8);
    this.endZone.strokeRect(0, 0, this.fieldWidth, zoneHeight);
    
    // Add "END" text
    this.scene.add.text(this.fieldWidth / 2, zoneHeight / 2, 'END ZONE', {
      fontSize: '20px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 2
    }).setOrigin(0.5);
  }
  
  // Create horizontal lanes
  createLanes() {
    this.lanes = [];
    
    for (let i = 1; i <= this.laneCount; i++) {
      const laneY = this.laneHeight + (i - 1) * this.laneHeight;
      
      // Create lane graphics
      const lane = this.scene.add.graphics();
      lane.lineStyle(2, 0xffffff, 0.6);
      lane.lineBetween(0, laneY, this.fieldWidth, laneY);
      
      this.lanes.push(lane);
      
      // Add lane number
      this.scene.add.text(20, laneY - 10, `Lane ${i}`, {
        fontSize: '14px',
        fill: '#ffffff',
        fontFamily: 'Arial',
        stroke: '#000000',
        strokeThickness: 1
      });
    }
    
    // Create vertical center line
    const centerLine = this.scene.add.graphics();
    centerLine.lineStyle(3, 0xffaa00, 0.8); // Orange center line
    centerLine.lineBetween(this.fieldWidth / 2, this.laneHeight, this.fieldWidth / 2, this.fieldHeight - this.laneHeight);
  }
  
  // Create player (attacker)
  createPlayer() {
    if (this.state.isMultiplayer) {
      this.createMultiplayerPlayers();
    } else {
      this.createSinglePlayer();
    }
  }
  
  // Create single player for single player mode
  createSinglePlayer() {
    const playerWidth = 32;
    const playerHeight = 48;
    
    // Position player in start zone
    const startX = this.fieldWidth / 2;
    const startY = this.fieldHeight - this.laneHeight / 2;
    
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
    this.player.setCollideWorldBounds(true);
    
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
      console.log('PatinteroLogic: Only current player found, creating single player for now');
      this.createSinglePlayer();
      
      // Set up a timer to check for more participants
      this.scene.time.delayedCall(1000, () => {
        this.refreshMultiplayerPlayers();
      });
      return;
    }
    
    allPlayerIds.forEach((playerId, index) => {
      // Calculate position for each player (spread them out horizontally)
      const startX = this.fieldWidth / 2 + (index - (allPlayerIds.length - 1) / 2) * 60;
      const startY = this.fieldHeight - this.laneHeight / 2;
      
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
      playerSprite.setCollideWorldBounds(true);
      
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
    console.log('PatinteroLogic: Refreshing multiplayer players:', allPlayerIds);
    
    // Check if we have new players that weren't created yet
    allPlayerIds.forEach((playerId, index) => {
      if (!this.allPlayers.has(playerId)) {
        console.log(`PatinteroLogic: Adding new player ${playerId} to existing game`);
        this.addNewPlayer({
          playerId,
          playerName: this.getPlayerNameById(playerId),
          position: {
            x: this.fieldWidth / 2 + (index - (allPlayerIds.length - 1) / 2) * 60,
            y: this.fieldHeight - this.laneHeight / 2
          }
        });
      }
    });
  }
  
  // Create defenders
  createDefenders() {
    this.defenders = [];
    this.defenderSpeeds = [];
    this.defenderDirections = [];
    this.defenderBehaviors = [];
    
    // Define different AI behaviors for each defender
    const behaviors = [
      'aggressive',    // Lane 1: Fast, follows player closely
      'predictive',    // Lane 2: Predicts player movement
      'patrol',        // Lane 3: Standard patrol behavior
      'interceptor'    // Lane 4: Intercepts player at lane crossings
    ];
    
    for (let i = 0; i < this.laneCount; i++) {
      const laneY = this.laneHeight + i * this.laneHeight;
      
      // Create defender sprite - always use physics sprite for consistency
      let defender;
      if (this.scene.textures.exists('defender')) {
        defender = this.scene.physics.add.sprite(this.fieldWidth / 2, laneY, 'defender');
      } else if (this.scene.textures.exists('ai-guard')) {
        defender = this.scene.physics.add.sprite(this.fieldWidth / 2, laneY, 'ai-guard');
      } else {
        // Create a physics sprite with a colored rectangle as fallback
        defender = this.scene.physics.add.sprite(this.fieldWidth / 2, laneY, 'defender');
        // If texture doesn't exist, Phaser will create a colored rectangle automatically
        defender.setTint(0xff0000); // Red tint for visibility
      }
      
      defender.setDisplaySize(24, 32);
      
      // Remove tint if using actual defender asset
      if (this.scene.textures.exists('defender')) {
        defender.clearTint(); // Remove any fallback tinting
      }
      defender.setCollideWorldBounds(false); // We'll handle bounds manually
      
      // Disable physics for defenders - they should only move horizontally
      if (defender.body) {
        defender.body.setGravityY(0); // No gravity
        defender.body.setImmovable(true); // Don't be affected by collisions
        defender.body.setAllowGravity(false); // Disable gravity completely
      }
      
      this.defenders.push(defender);
      
      // Set behavior-specific properties
      const behavior = behaviors[i] || 'patrol';
      this.defenderBehaviors.push(behavior);
      
      // Set initial speed based on behavior
      let baseSpeed = 50 + (this.state.difficulty * 20);
      switch (behavior) {
        case 'aggressive':
          baseSpeed *= 1.3; // 30% faster
          break;
        case 'predictive':
          baseSpeed *= 1.1; // 10% faster
          break;
        case 'interceptor':
          baseSpeed *= 1.2; // 20% faster
          break;
        case 'patrol':
        default:
          // Standard speed
          break;
      }
      
      this.defenderSpeeds.push(baseSpeed);
      this.defenderDirections.push(1); // Start moving right
    }
  }
  
  // Create UI elements
  createUI() {
    // Create score display
    this.scoreText = this.scene.add.text(20, 20, 'Score: 0', {
      fontSize: '18px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 2
    });
    
    // Create round display
    this.roundText = this.scene.add.text(20, 50, 'Round: 1', {
      fontSize: '16px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 1
    });
  }

  // Game Phase Methods
  setupPhase() {
    console.log('PatinteroLogic: === SETUP PHASE CALLED ===');
    console.log('PatinteroLogic: isMultiplayer:', this.state.isMultiplayer);
    console.log('PatinteroLogic: matchReady:', this.state.matchReady);
    console.log('PatinteroLogic: currentPlayers:', this.state.currentPlayers);
    console.log('PatinteroLogic: maxPlayers:', this.state.maxPlayers);
    console.log('PatinteroLogic: matchId:', this.state.matchId);
    
    // Fallback check: if all players are present but matchReady is still false
    if (this.state.isMultiplayer && this.state.currentPlayers >= this.state.maxPlayers && !this.state.matchReady) {
      console.log('PatinteroLogic: FALLBACK SETUP CHECK - All players present, setting matchReady to TRUE');
      this.state.matchReady = true;
    }
    
    // Check if this is multiplayer and if match is ready
    if (this.state.isMultiplayer && !this.state.matchReady) {
      console.log('PatinteroLogic: Game NOT ready - showing waiting screen');
      console.log('PatinteroLogic: Reason: isMultiplayer=true AND matchReady=false');
      this.showWaitingForPlayers();
      return;
    }
    
    console.log('PatinteroLogic: Game IS ready - proceeding with setup');
    console.log('PatinteroLogic: === STARTING GAME SETUP ===');
    
    this.state.gamePhase = 'setup';
    this.state.playerReachedEndZone = false;
    this.state.playerReturnedToStart = false;
    this.state.isPlayerTagged = false;
    
    // Reset player position to start zone
    this.resetPlayerPosition();
    
    // Show instructions
    this.showGameMessage('Cross to the END ZONE and return to START ZONE!\nAvoid the defenders!', 'info', 4000);
    
    // Transition to play phase after 4 seconds
    this.scene.time.delayedCall(4000, () => {
      this.playPhase();
    });
  }
  
  playPhase() {
    this.state.gamePhase = 'play';
    this.state.gameActive = true;
    
    this.showGameMessage('GO! Cross the field and return safely!', 'success', 2000);
    
    // Start defender movement
    this.startDefenderMovement();
  }
  
  // Show waiting message for multiplayer games
  showWaitingForPlayers() {
    console.log('PatinteroLogic: === SHOW WAITING FOR PLAYERS ===');
    console.log('PatinteroLogic: Setting gamePhase to waiting');
    console.log('PatinteroLogic: Current state - isMultiplayer:', this.state.isMultiplayer);
    console.log('PatinteroLogic: Current state - matchReady:', this.state.matchReady);
    console.log('PatinteroLogic: Current state - currentPlayers:', this.state.currentPlayers);
    console.log('PatinteroLogic: Current state - maxPlayers:', this.state.maxPlayers);
    
    this.state.gamePhase = 'waiting';
    
    // Check if we already have all players (fallback mechanism)
    if (this.state.currentPlayers >= this.state.maxPlayers && !this.state.matchReady) {
      console.log('PatinteroLogic: FALLBACK CHECK - All players present but matchReady is false');
      console.log('PatinteroLogic: Setting matchReady to TRUE via fallback check');
      this.state.matchReady = true;
      
      // Clean up waiting timer if it exists
      if (this.waitingTimer) {
        this.waitingTimer.destroy();
        this.waitingTimer = null;
      }
      
      this.showGameMessage('All players ready! Starting game...', 'success', 3000);
      // Start the game after a short delay
      this.scene.time.delayedCall(3000, () => {
        this.setupPhase();
      });
      return;
    }
    
    this.showGameMessage('Waiting for all players to join...', 'info', 5000);
    
    // Set up periodic check to show waiting message and check for readiness
    this.waitingTimer = this.scene.time.addEvent({
      delay: 5000,
      callback: () => {
        console.log('PatinteroLogic: === WAITING TIMER CALLBACK ===');
        console.log('PatinteroLogic: Timer fired - checking if still waiting');
        console.log('PatinteroLogic: isMultiplayer:', this.state.isMultiplayer);
        console.log('PatinteroLogic: matchReady:', this.state.matchReady);
        console.log('PatinteroLogic: currentPlayers:', this.state.currentPlayers);
        console.log('PatinteroLogic: maxPlayers:', this.state.maxPlayers);
        console.log('PatinteroLogic: Still waiting?', this.state.isMultiplayer && !this.state.matchReady);
        
        // Fallback check: if all players are present but matchReady is still false
        if (this.state.currentPlayers >= this.state.maxPlayers && !this.state.matchReady) {
          console.log('PatinteroLogic: FALLBACK TIMER CHECK - All players present, setting matchReady to TRUE');
          this.state.matchReady = true;
          
          // Clean up waiting timer
          if (this.waitingTimer) {
            this.waitingTimer.destroy();
            this.waitingTimer = null;
          }
          
          this.showGameMessage('All players ready! Starting game...', 'success', 3000);
          // Start the game after a short delay
          this.scene.time.delayedCall(3000, () => {
            this.setupPhase();
          });
          return;
        }
        
        if (this.state.isMultiplayer && !this.state.matchReady) {
          console.log('PatinteroLogic: Still waiting - showing message');
          this.showGameMessage('Still waiting for players...', 'info', 5000);
        } else {
          console.log('PatinteroLogic: No longer waiting - timer will stop');
        }
      },
      loop: true
    });
    
    console.log('PatinteroLogic: === END SHOW WAITING FOR PLAYERS ===');
  }
  
  resultPhase() {
    this.state.gamePhase = 'result';
    this.state.gameActive = false;
    
    // Stop defender movement
    this.stopDefenderMovement();
    
    if (this.state.isPlayerTagged) {
      this.showGameMessage('You were tagged! Game Over!', 'error', 3000);
      this.scene.time.delayedCall(3000, () => {
        this.gameOver();
      });
    } else if (this.state.playerReturnedToStart) {
      this.state.playerScore += 1;
      this.state.difficulty += 0.5; // Increase difficulty
      this.updateScore();
      this.showGameMessage('Success! +1 Point!', 'success', 2000);
      
      // Send score update in multiplayer
      if (this.state.isMultiplayer) {
        this.sendScoreUpdate();
      }
      
      // Check win condition
      if (this.state.playerScore >= this.state.targetScore) {
        this.scene.time.delayedCall(2000, () => {
          this.victory();
        });
      } else {
        this.scene.time.delayedCall(2000, () => {
      this.nextRound();
    });
      }
    }
  }
  
  nextRound() {
    this.state.currentRound++;
    this.setupPhase();
  }
  
  gameOver() {
    this.state.gamePhase = 'gameOver';
    this.showGameMessage(`Game Over! Final Score: ${this.state.playerScore}`, 'error', 5000);
    
    // Save game result
    this.saveGameResult(false);
    
    // Show restart options after delay
    this.scene.time.delayedCall(5000, () => {
      this.showRestartOptions();
    });
  }
  
  victory() {
    this.state.gamePhase = 'victory';
    this.showGameMessage(`Victory! You scored ${this.state.playerScore} points!`, 'success', 5000);
    
    // Save game result
    this.saveGameResult(true);
    
    // Show restart options after delay
    this.scene.time.delayedCall(5000, () => {
      this.showRestartOptions();
    });
  }
  
  // Reset player to starting position
  resetPlayerPosition() {
    if (!this.player) return;
    
    const startX = this.fieldWidth / 2;
    const startY = this.fieldHeight - this.laneHeight / 2;
    
    this.player.setPosition(startX, startY);
    this.player.setVelocity(0, 0);
    this.player.setVisible(true);
    this.player.setAlpha(1);
    
    // Update player name label position
    if (this.playerNameLabel) {
      this.playerNameLabel.setPosition(startX, startY - 30);
    }
  }

  // Defender Movement Methods
  startDefenderMovement() {
    // Start moving defenders
    this.defenderMovementTimer = this.scene.time.addEvent({
      delay: 16, // ~60fps
      callback: this.updateDefenderMovement,
      callbackScope: this,
      loop: true
    });
  }
  
  stopDefenderMovement() {
    if (this.defenderMovementTimer) {
      this.defenderMovementTimer.destroy();
      this.defenderMovementTimer = null;
    }
  }
  
  // Track player movement for AI prediction
  trackPlayerPath() {
    if (!this.player) return;
    
    // Add current player position to path
    this.playerPath.push({
      x: this.player.x,
      y: this.player.y,
      timestamp: this.scene.time.now
    });
    
    // Keep only recent path points
    if (this.playerPath.length > this.maxPathLength) {
      this.playerPath.shift();
    }
    
    // Remove old path points (older than 2 seconds)
    const currentTime = this.scene.time.now;
    this.playerPath = this.playerPath.filter(point => 
      currentTime - point.timestamp < 2000
    );
  }
  
  // Get predicted player position based on movement pattern
  getPredictedPlayerPosition(defenderIndex) {
    if (this.playerPath.length < 3) return null;
    
    const behavior = this.defenderBehaviors[defenderIndex];
    const recentPoints = this.playerPath.slice(-5); // Last 5 points
    
    // Calculate average movement direction
    let avgDeltaX = 0;
    let avgDeltaY = 0;
    
    for (let i = 1; i < recentPoints.length; i++) {
      avgDeltaX += recentPoints[i].x - recentPoints[i-1].x;
      avgDeltaY += recentPoints[i].y - recentPoints[i-1].y;
    }
    
    avgDeltaX /= (recentPoints.length - 1);
    avgDeltaY /= (recentPoints.length - 1);
    
    // Predict future position based on behavior
    const currentPlayer = this.player;
    const predictionTime = behavior === 'aggressive' ? 0.5 : 
                          behavior === 'predictive' ? 1.0 : 
                          behavior === 'interceptor' ? 0.8 : 0.3;
    
    return {
      x: currentPlayer.x + (avgDeltaX * predictionTime * 60), // 60fps
      y: currentPlayer.y + (avgDeltaY * predictionTime * 60)
    };
  }
  
  updateDefenderMovement() {
    // Track player path for AI prediction
    this.trackPlayerPath();
    
    for (let i = 0; i < this.defenders.length; i++) {
      const defender = this.defenders[i];
      const speed = this.defenderSpeeds[i];
      const behavior = this.defenderBehaviors[i];
      
      // Calculate the correct lane Y position
      const laneY = this.laneHeight + i * this.laneHeight;
      
      // Apply behavior-specific movement
      this.applyDefenderBehavior(defender, i, behavior, speed);
      
      // Keep defender on their assigned lane (prevent vertical drift)
      defender.y = laneY;
      
      // Check bounds and reverse direction
      if (defender.x <= 12) { // Half defender width
        defender.x = 12;
        this.defenderDirections[i] = 1; // Move right
      } else if (defender.x >= this.fieldWidth - 12) {
        defender.x = this.fieldWidth - 12;
        this.defenderDirections[i] = -1; // Move left
      }
    }
  }
  
  // Apply different AI behaviors to defenders
  applyDefenderBehavior(defender, defenderIndex, behavior, speed) {
    const playerY = this.player.y;
    const defenderY = defender.y;
    const laneHeight = this.laneHeight;
    
    // Check if player is on or near this defender's lane
    const playerOnLane = Math.abs(playerY - defenderY) < laneHeight * 0.6;
    const playerNearLane = Math.abs(playerY - defenderY) < laneHeight * 1.2;
    
    switch (behavior) {
      case 'aggressive': {
        // Fast defender that follows player closely
        if (playerOnLane) {
          // Move towards player position
          const targetX = this.player.x;
          const deltaX = targetX - defender.x;
          
          if (Math.abs(deltaX) > 20) {
            defender.x += Math.sign(deltaX) * speed * (1/60) * 1.5; // 50% faster when chasing
          } else {
            // Standard patrol when close
            defender.x += speed * this.defenderDirections[defenderIndex] * (1/60);
          }
        } else {
          // Standard patrol when player not on lane
          defender.x += speed * this.defenderDirections[defenderIndex] * (1/60);
        }
        break;
      }
        
      case 'predictive': {
        // Predicts player movement and positions accordingly
        const prediction = this.getPredictedPlayerPosition(defenderIndex);
        if (prediction && playerNearLane) {
          // Move towards predicted position
          const targetX = prediction.x;
          const deltaX = targetX - defender.x;
          
          if (Math.abs(deltaX) > 30) {
            defender.x += Math.sign(deltaX) * speed * (1/60) * 1.2; // 20% faster when predicting
          } else {
            defender.x += speed * this.defenderDirections[defenderIndex] * (1/60);
          }
        } else {
          defender.x += speed * this.defenderDirections[defenderIndex] * (1/60);
        }
        break;
      }
        
      case 'interceptor': {
        // Intercepts player at lane crossings
        if (playerNearLane) {
          // Calculate interception point
          const playerSpeed = Math.sqrt(
            Math.pow(this.player.body.velocity.x, 2) + 
            Math.pow(this.player.body.velocity.y, 2)
          );
          
          if (playerSpeed > 50) { // Player is moving
            const timeToLane = Math.abs(playerY - defenderY) / Math.abs(this.player.body.velocity.y || 100);
            const interceptionX = this.player.x + (this.player.body.velocity.x * timeToLane);
            
            const deltaX = interceptionX - defender.x;
            if (Math.abs(deltaX) > 25) {
              defender.x += Math.sign(deltaX) * speed * (1/60) * 1.3; // 30% faster when intercepting
            } else {
              defender.x += speed * this.defenderDirections[defenderIndex] * (1/60);
            }
          } else {
            defender.x += speed * this.defenderDirections[defenderIndex] * (1/60);
          }
        } else {
          defender.x += speed * this.defenderDirections[defenderIndex] * (1/60);
        }
        break;
      }
        
      case 'patrol':
      default:
        // Standard patrol behavior
        defender.x += speed * this.defenderDirections[defenderIndex] * (1/60);
        break;
    }
  }
  
  // Input Handling
  handleInput() {
    if (!this.state.gameActive) return;
    
    const speed = 200;
    
    // Horizontal movement
    if (this.scene.cursors.left.isDown || this.scene.wasd.A.isDown) {
      if (this.player.x > this.playerDimensions.width / 2) {
        this.player.setVelocityX(-speed);
        this.player.setFlipX(true);
      } else {
        this.player.setVelocityX(0);
      }
    } else if (this.scene.cursors.right.isDown || this.scene.wasd.D.isDown) {
      if (this.player.x < this.fieldWidth - this.playerDimensions.width / 2) {
        this.player.setVelocityX(speed);
        this.player.setFlipX(false);
      } else {
        this.player.setVelocityX(0);
      }
    } else {
      this.player.setVelocityX(0);
    }
    
    // Vertical movement
    if (this.scene.cursors.up.isDown || this.scene.wasd.W.isDown) {
      if (this.player.y > this.playerDimensions.height / 2) {
        this.player.setVelocityY(-speed);
      } else {
        this.player.setVelocityY(0);
      }
    } else if (this.scene.cursors.down.isDown || this.scene.wasd.S.isDown) {
      if (this.player.y < this.fieldHeight - this.playerDimensions.height / 2) {
        this.player.setVelocityY(speed);
      } else {
        this.player.setVelocityY(0);
      }
    } else {
      this.player.setVelocityY(0);
    }
  }
  
  // Handle click/touch input for mobile devices
  handleClick(pointer) {
    if (!this.state.gameActive) return;
    
    // Don't handle clicks if game is not in play phase
    if (this.state.gamePhase !== 'play') return;
    
    // Check if click is on any interactive UI element
    const interactiveObjects = this.scene.children.list.filter(child => child.input && child.input.enabled);
    for (let obj of interactiveObjects) {
      if (obj.getBounds && obj.getBounds().contains(pointer.x, pointer.y)) {
        return; // Don't move if clicking on UI elements
      }
    }
    
    // Move player towards click position
    const targetX = pointer.x;
    const targetY = pointer.y;
    const speed = 200;
    
    // Calculate direction to target
    const deltaX = targetX - this.player.x;
    const deltaY = targetY - this.player.y;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    
    if (distance > 10) { // Only move if target is far enough
      // Normalize direction and apply speed
      const velocityX = (deltaX / distance) * speed;
      const velocityY = (deltaY / distance) * speed;
      
      // Apply movement with boundary checking
      if (this.player.x > this.playerDimensions.width / 2 && this.player.x < this.fieldWidth - this.playerDimensions.width / 2) {
        this.player.setVelocityX(velocityX);
      } else {
        this.player.setVelocityX(0);
      }
      
      if (this.player.y > this.playerDimensions.height / 2 && this.player.y < this.fieldHeight - this.playerDimensions.height / 2) {
        this.player.setVelocityY(velocityY);
      } else {
        this.player.setVelocityY(0);
      }
      
      // Set flip direction based on movement
      if (velocityX < 0) {
        this.player.setFlipX(true);
      } else if (velocityX > 0) {
        this.player.setFlipX(false);
      }
    }
  }
  
  // Update method
  update() {
    if (!this.state.gameActive) return;
    
    // Handle input
    this.handleInput();
    
    // Update player name label position to follow player
    if (this.playerNameLabel && this.player) {
      this.playerNameLabel.setPosition(this.player.x, this.player.y - 30);
    }
    
    // Check zone collisions
    this.checkZoneCollisions();
    
    // Check defender collisions
    this.checkDefenderCollisions();
    
    // Send multiplayer updates
    if (this.state.isMultiplayer) {
      this.sendPlayerMovement();
      this.sendGameState();
    }
  }
  
  // Check if player reaches zones
  checkZoneCollisions() {
    const playerY = this.player.y;
    const endZoneTop = this.laneHeight;
    const startZoneTop = this.fieldHeight - this.laneHeight;
    
    // Check if player reached end zone
    if (!this.state.playerReachedEndZone && playerY <= endZoneTop) {
      this.state.playerReachedEndZone = true;
      this.showGameMessage('End Zone reached! Now return to Start Zone!', 'success', 2000);
    }
    
    // Check if player returned to start zone
    if (this.state.playerReachedEndZone && !this.state.playerReturnedToStart && playerY >= startZoneTop) {
      this.state.playerReturnedToStart = true;
      this.resultPhase();
    }
  }

  // Check collisions with defenders
  checkDefenderCollisions() {
    for (let defender of this.defenders) {
      const distance = Phaser.Math.Distance.Between(
        this.player.x, this.player.y,
        defender.x, defender.y
      );
      
      // Collision detection (adjust threshold as needed)
      if (distance < 30) {
        this.state.isPlayerTagged = true;
        this.resultPhase();
        break;
      }
    }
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
        fontSize: '18px',
        fill: '#ffffff',
        fontFamily: 'Arial',
        stroke: '#000000',
        strokeThickness: 2,
        align: 'center',
        wordWrap: { width: 380 }
      }
    ).setOrigin(0.5);
    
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
  
  updateScore() {
    if (this.scoreText) {
      if (this.state.isMultiplayer) {
        this.scoreText.setText(`Your Score: ${this.state.playerScore} | Opponent: ${this.state.opponentScore}`);
      } else {
        this.scoreText.setText(`Score: ${this.state.playerScore}`);
      }
    }
    if (this.roundText) {
      this.roundText.setText(`Round: ${this.state.currentRound}`);
    }
  }
  
  showRestartOptions() {
    console.log('PatinteroLogic: Showing restart options');
    
    // Clean up any existing overlay first
    this.cleanupGameOverOverlay();
    
    const centerX = this.scene.cameras.main.width / 2;
    const centerY = this.scene.cameras.main.height / 2;
    
    // Create enhanced background panel for buttons
    const backgroundPanel = this.scene.add.graphics();
    backgroundPanel.fillStyle(0x000000, 0.8);
    backgroundPanel.fillRoundedRect(centerX - 250, centerY - 80, 500, 160, 15);
    backgroundPanel.lineStyle(4, 0xff0000, 0.8);
    backgroundPanel.strokeRoundedRect(centerX - 250, centerY - 80, 500, 160, 15);
    
    // Store background panel reference
    this.gameOverOverlay = backgroundPanel;
    this.gameOverElements.push(backgroundPanel);
    
    // Add enhanced title text
    const titleText = this.scene.add.text(centerX, centerY - 40, 'Game Over', {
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
      `Final Score: ${this.state.playerScore}`, {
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
      this.restartGame();
    });
    
    menuButton.on('pointerdown', () => {
      this.scene.scene.start('MenuScene');
    });
  }
  
  showMultiplayerRestartOptions() {
    console.log('PatinteroLogic: Showing multiplayer restart options');
    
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
  
  restartMultiplayerGame() {
    console.log('PatinteroLogic: Restarting multiplayer game - cleaning up overlay');
    
    // Clean up Game Over overlay first
    this.cleanupGameOverOverlay();
    
    // Reset game state
    this.state.currentRound = 1;
    this.state.playerScore = 0;
    this.state.opponentScore = 0;
    this.state.difficulty = 1;
    this.state.playerReachedEndZone = false;
    this.state.playerReturnedToStart = false;
    this.state.isPlayerTagged = false;
    
    // Update UI
    this.updateScore();
    
    // Start new game
    this.setupPhase();
  }
  
  // Clean up Game Over overlay elements
  cleanupGameOverOverlay() {
    console.log('PatinteroLogic: Cleaning up Game Over overlay');
    
    // Remove all overlay elements
    this.gameOverElements.forEach(element => {
      if (element && element.destroy) {
        element.destroy();
      }
    });
    
    // Clear the array
    this.gameOverElements = [];
    this.gameOverOverlay = null;
    
    console.log('PatinteroLogic: Game Over overlay cleaned up');
  }

  restartGame() {
    console.log('PatinteroLogic: Restarting game - cleaning up overlay');
    
    // Clean up Game Over overlay first
    this.cleanupGameOverOverlay();
    
    // Reset game state
    this.state.currentRound = 1;
    this.state.playerScore = 0;
    this.state.difficulty = 1;
    this.state.playerReachedEndZone = false;
    this.state.playerReturnedToStart = false;
    this.state.isPlayerTagged = false;
    
    // Update UI
    this.updateScore();
    
    // Start new game
    this.setupPhase();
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
  
  // Get all player IDs in the current match
  getAllPlayerIds() {
    if (!this.state.isMultiplayer) {
      return [this.state.playerId];
    }
    
    // Get actual participant information from match data
    const matchData = this.scene.game.gameData?.matchData;
    console.log('PatinteroLogic: getAllPlayerIds - matchData:', matchData);
    
    if (matchData && matchData.participants) {
      const participantIds = matchData.participants.map(participant => participant.userId || participant.id);
      console.log('PatinteroLogic: getAllPlayerIds - participantIds:', participantIds);
      return participantIds;
    }
    
    // Fallback: if no participants data, create a simple array with current player
    console.log('PatinteroLogic: getAllPlayerIds - No participants data, using fallback');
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
  
  // Get opponent name for display
  getOpponentName() {
    // In multiplayer, we might have opponent data
    if (this.state.isMultiplayer && this.state.opponentData) {
      return this.state.opponentData.username || 'Opponent';
    }
    
    return 'Opponent';
  }

  // Save game result to server
  async saveGameResult(isVictory) {
    try {
      console.log('=== SAVE GAME RESULT DEBUG ===');
      console.log('isVictory:', isVictory);
      console.log('isMultiplayer:', this.state.isMultiplayer);
      console.log('playerScore:', this.state.playerScore);
      console.log('gameStartTime:', this.state.gameStartTime);
      console.log('currentTime:', this.scene.time.now);
      console.log('matchId:', this.state.matchId);
      console.log('socket connected:', this.socket?.connected);
      
      // Only save for single-player games OR practice mode within matches
      // Check if this is actually a live multiplayer game vs practice mode
      const isLiveMultiplayer = this.state.isMultiplayer && 
                               this.socket && 
                               this.socket.connected && 
                               this.state.matchId;
      
      if (isLiveMultiplayer) {
        console.log('Skipping save for live multiplayer game - handled by match system');
        return;
      }

      const gameData = {
        score: Math.max(0, this.state.playerScore), // Ensure score is non-negative integer
        duration: Math.max(1, Math.floor((this.scene.time.now - (this.state.gameStartTime || 0)) / 1000)), // Ensure duration is at least 1
        difficulty: Math.floor(this.state.difficulty), // Ensure difficulty is an integer
        roundsCompleted: Math.max(0, this.state.currentRound - 1), // Ensure roundsCompleted is non-negative integer
        isVictory: isVictory
      };

      console.log('Saving game result with data:', gameData);
      console.log('API base URL:', api.defaults.baseURL);
      console.log('Game ID:', this.gameId);
      console.log('Making API call to:', `/games/${this.gameId}/save-result`);

      const response = await api.post(`/games/${this.gameId}/save-result`, gameData);
      
      console.log('API response received:', response);
      
      if (response.data) {
        const { xpAwarded, newLevel } = response.data;
        
        console.log('XP awarded:', xpAwarded);
        console.log('New level:', newLevel);
        
        // Show XP and level up notification
        if (xpAwarded > 0) {
          this.showGameMessage(
            `+${xpAwarded} XP earned!${newLevel > this.state.playerLevel ? ` Level up! Now level ${newLevel}` : ''}`,
            'success',
            3000
          );
        }

        // Update local state
        this.state.playerLevel = newLevel;
        this.state.totalXP = (this.state.totalXP || 0) + xpAwarded;

        console.log('Game result saved successfully:', response.data);
      }
    } catch (error) {
      console.error('Failed to save game result:', error);
      console.error('Error details:', error.response?.data);
      console.error('Error status:', error.response?.status);
      console.error('Error message:', error.message);
      
      // Show error message to user for debugging
      this.showGameMessage(
        `Failed to save game result: ${error.message}`,
        'error',
        5000
      );
    }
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
    
    this.defenders.forEach(defender => {
      if (defender) defender.destroy();
    });
    
    // Clean up opponent in multiplayer
    if (this.opponent) {
      this.opponent.destroy();
    }
    
    if (this.opponentLabel) {
      this.opponentLabel.destroy();
    }
    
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
    if (this.roundText) {
      this.roundText.destroy();
    }
    
    // Clean up socket listeners
    if (this.socket) {
      this.socket.off('patintero-player-move');
      this.socket.off('patintero-score-update');
      this.socket.off('patintero-game-state');
      this.socket.off('patintero-game-end');
    }
  }
}
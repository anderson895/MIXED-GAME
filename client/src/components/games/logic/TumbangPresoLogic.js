import Phaser from 'phaser';

export class TumbangPresoLogic {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.practiceMode = options.practiceMode || false;
    this.multiplayerMode = options.multiplayerMode || false;
    
    // Simplified game state - only essential properties
    this.state = {
      gamePhase: 'waiting', // waiting, throw, tagging, gameOver
      currentRound: 1,
      maxRounds: 5,
      playerScore: 0,
      lives: 3,
      canKnockedDown: false,
      playerTagged: false,
      gameActive: true,
      slipperRetrieved: false, // Track if player has retrieved slipper
      // Multiplayer state
      isMultiplayer: false,
      matchId: null,
      playerId: null,
      opponentId: null,
      opponentScore: 0,
      currentPlayers: 1,
      maxPlayers: 2,
      matchReady: false,
      gameMode: 'single' // 'single' or 'multiplayer'
    };
    
    // Simplified game objects - only essential ones
    this.player = null;
    this.aiPreso = null;
    this.can = null;
    this.slippers = null;
    this.ground = null;
    this.currentSlipper = null;
    
    // Simplified UI elements - only essential ones
    this.scoreText = null;
    this.livesText = null;
    this.roundText = null;
    this.gameMessage = null;
    this.playerNameLabel = null; // Player name label
    
    // Input tracking - simplified
    this.isDragging = false;
    this.dragStart = null;
    this.dragEnd = null;
    
    // Trajectory helper - visual aid for throwing
    this.trajectoryGraphics = null;
    this.trajectoryPoints = [];
    
    // Multiplayer objects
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
    // Clear any existing game objects first
    this.clearExistingGameObjects();
    
    // Store game dimensions
    this.gameWidth = width;
    this.gameHeight = height;
    
    // Store user data for name display
    this.userData = options.userData || null;
    
    // Store game ID for API calls
    this.gameId = this.scene.game.gameData?.gameId || 'tumbang-preso';
    
    // Initialize multiplayer if specified
    if (options.multiplayer) {
      console.log('TumbangPresoLogic: Initializing multiplayer mode with options:', options);
      this.initializeMultiplayer(options);
    } else {
      console.log('TumbangPresoLogic: Single player mode - no multiplayer options provided');
    }
    
    // Add physics body validation to prevent update errors
    this.validatePhysicsBodies();
    
    // Create ground
    this.ground = this.scene.physics.add.staticGroup();
    const groundSprite = this.ground.create(width / 2, height - 50, 'ground');
    groundSprite.setDisplaySize(width, 20).refreshBody();
    
    // Create player (thrower) - positioned at starting spot
    if (this.scene.textures.exists('player')) {
      this.player = this.scene.physics.add.sprite(150, height - 100, 'player');
      console.log('Player created with texture');
    } else {
      // Create fallback colored rectangle
      this.player = this.scene.add.rectangle(150, height - 100, 32, 48, 0x00ff00);
      this.scene.physics.add.existing(this.player);
      console.log('Player created as fallback rectangle');
    }
    
    // Ensure player has valid physics body
    if (!this.player.body) {
      console.log('🔧 Player missing physics body, adding...');
      this.scene.physics.add.existing(this.player);
    }
    
    this.player.setDisplaySize(32, 48);
    this.player.setCollideWorldBounds(false);
    this.scene.physics.add.collider(this.player, this.ground);
    
    // Create player name label
    this.playerNameLabel = this.scene.add.text(150, height - 130, this.getPlayerName(), {
      fontSize: '14px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 2,
      align: 'center'
    }).setOrigin(0.5);
    
    // Debug: Check player physics body and available methods
    console.log('Player created:', {
      exists: !!this.player,
      hasBody: !!this.player.body,
      position: { x: this.player.x, y: this.player.y },
      hasSetVelocityX: typeof this.player.setVelocityX === 'function',
      hasSetVelocityY: typeof this.player.setVelocityY === 'function',
      hasSetVelocity: typeof this.player.setVelocity === 'function',
      bodyHasSetVelocity: typeof this.player.body?.setVelocity === 'function'
    });
    
    // Create AI Preso (Guard) - positioned opposite side
    if (this.scene.textures.exists('ai-guard')) {
      this.aiPreso = this.scene.physics.add.sprite(width - 150, height - 100, 'ai-guard');
    } else {
      // Create fallback rectangle if texture doesn't exist
      this.aiPreso = this.scene.add.rectangle(width - 150, height - 100, 32, 64, 0x666666);
      this.scene.physics.add.existing(this.aiPreso);
    }
    
    // Ensure AI Preso has valid physics body
    if (!this.aiPreso.body) {
      console.log('🔧 AI Preso missing physics body, adding...');
      this.scene.physics.add.existing(this.aiPreso);
    }
    
    this.aiPreso.setDisplaySize(32, 64);
    this.aiPreso.setCollideWorldBounds(false);
    this.scene.physics.add.collider(this.aiPreso, this.ground);
    
    // Create can (target) - placed at center
    if (this.scene.textures.exists('can')) {
      this.can = this.scene.physics.add.sprite(width / 2, height - 80, 'can');
    } else {
      // Create a more visible fallback can
      this.createFallbackCan();
    }
    
    // Ensure can exists and has proper physics body
    if (!this.can) {
      console.error('❌ Failed to create can object');
      return;
    }
    
    this.can.setDisplaySize(24, 32);
    this.can.setCollideWorldBounds(true);
    
    // Ensure physics body exists
    if (!this.can.body) {
      console.log('🔧 Can missing physics body, adding...');
      this.scene.physics.add.existing(this.can);
    }
    
    this.scene.physics.add.collider(this.can, this.ground);
    
    // Ensure can is visible and properly configured
    this.can.setVisible(true);
    this.can.setActive(true);
    this.can.setAlpha(1.0);
    
    // Configure can physics with safety checks
    if (this.can.body) {
      this.can.body.setGravityY(300);
      this.can.body.setBounce(0.6, 0.6);
      this.can.body.setDrag(50, 50);
      this.can.body.setFriction(0.3);
      this.can.body.setCollideWorldBounds(true);
    } else {
      console.error('❌ Can physics body still missing after creation attempt');
    }
    
    console.log('🥫 Can created:', {
      position: { x: this.can.x, y: this.can.y },
      visible: this.can.visible,
      active: this.can.active,
      alpha: this.can.alpha,
      hasBody: !!this.can.body
    });
    
    // Create slippers group
    this.slippers = this.scene.physics.add.group();
    
    // Create visible throwing line
    this.throwingLine = this.scene.add.graphics();
    this.throwingLine.lineStyle(3, 0x00ff00, 0.8);
    this.throwingLine.moveTo(100, height - 125);
    this.throwingLine.lineTo(200, height - 125);
    this.throwingLine.strokePath();
    
    // Add throwing line label
    this.throwingLineText = this.scene.add.text(150, height - 140, 'THROWING LINE', {
      fontSize: '12px',
      fill: '#00ff00',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 1
    }).setOrigin(0.5);
    
    // Create trajectory graphics for throwing helper
    this.trajectoryGraphics = this.scene.add.graphics();
    this.trajectoryGraphics.setDepth(500); // Above most objects but below UI
    
    // Set up collisions
    this.scene.physics.add.overlap(this.slippers, this.can, this.hitCan.bind(this), null, this);
    this.scene.physics.add.overlap(this.player, this.aiPreso, this.playerTagged.bind(this), null, this);
    // Note: Slipper retrieval collision will be set up when slipper is thrown
    
    // Create UI elements
    this.createUI();
    
    // Initialize game phase
    this.waitingPhase();
    
    // CRITICAL FIX: Register the update method with the scene
    // This ensures the update method is called automatically by Phaser
    if (this.scene && typeof this.scene.events !== 'undefined') {
      this.scene.events.on('update', this.update, this);
    } else {
      console.log('❌ Could not register update method - scene events not available');
    }
    
  }
  
  
  
  
  
  
  
  
  // Simplified UI Creation
  createUI() {
    // Top-left: Essential game info only
    this.scoreText = this.scene.add.text(20, 20, `Score: ${this.state.playerScore}`, {
      fontSize: '16px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 2
    });
    
    this.livesText = this.scene.add.text(20, 50, `Lives: ${this.state.lives}`, {
      fontSize: '16px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 2
    });
    
    this.roundText = this.scene.add.text(20, 80, `Round: ${this.state.currentRound}/${this.state.maxRounds}`, {
      fontSize: '16px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 2
    });
  }
  
  // Simplified Game Phase Methods
  waitingPhase() {
    this.state.gamePhase = 'waiting';
    this.showGameMessage('Click to start! Throw pamato to knock down can.');
    
    // Wait for user input to start
    this.scene.input.once('pointerdown', () => {
      this.startGame();
    });
    
    // Auto-start after 3 seconds if no input
    this.scene.time.delayedCall(3000, () => {
      if (this.state.gamePhase === 'waiting') {
        this.startGame();
      }
    });
  }
  
  startGame() {
    this.state.gameActive = true;
    this.throwPhase();
  }
  
  throwPhase() {
    this.state.gamePhase = 'throw';
    this.showGameMessage('Drag to aim, release to throw!');
    
    // Set up drag input handling
    this.setupDragInput();
    
    // Start AI patrol
    this.startAIPatrol();
  }
  
  taggingPhase() {
    this.state.gamePhase = 'tagging';
    
    if (this.state.canKnockedDown) {
      this.showGameMessage('Can is down! Retrieve your pamato!');
      // AI stays in patrol mode when can is down
      this.startAIPatrol();
    } else {
      this.showGameMessage('Can is standing! Run to safety!');
      this.startAIChase();
    }
  }
  
  nextRound() {
    console.log('🎯 Starting next round transition...');
    
    this.state.currentRound++;
    
    // Check for game over conditions
    if (this.state.currentRound > this.state.maxRounds || this.state.lives <= 0) {
      this.endGame();
      return;
    }
    
    // Validate all objects exist before proceeding
    if (!this.can || !this.player || !this.aiPreso) {
      console.error('❌ Critical objects missing during nextRound transition!');
      console.error('Objects status:', {
        can: !!this.can,
        player: !!this.player,
        aiPreso: !!this.aiPreso
      });
      return;
    }
    
    // Reset for next round with comprehensive error handling
    try {
      this.resetRound();
    } catch (error) {
      console.error('❌ Error during resetRound:', error);
      return;
    }
    
    // Show round transition message
    try {
      this.showGameMessage(`Round ${this.state.currentRound}`);
    } catch (error) {
      console.error('❌ Error showing game message:', error);
    }
    
    // Force can visibility
    try {
      this.forceCanVisible();
    } catch (error) {
      console.error('❌ Error forcing can visibility:', error);
    }
    
    // Force can to be visible and on top with additional safety
    this.scene.time.delayedCall(100, () => {
      try {
        if (this.can) {
          // CRITICAL FIX: Comprehensive physics body validation
          if (!this.can.body || typeof this.can.body.update === 'undefined') {
            console.log('🔧 Can physics body missing or corrupted during nextRound, recreating...');
            this.can.body = null;
            this.scene.physics.add.existing(this.can);
            if (this.can.body) {
              this.can.body.setGravityY(300);
              this.can.body.setBounce(0.6, 0.6);
              this.can.body.setDrag(50, 50);
              this.can.body.setFriction(0.3);
              this.can.body.setCollideWorldBounds(true);
              console.log('✅ Can physics body recreated successfully');
            } else {
              console.error('❌ Failed to recreate can physics body');
              return;
            }
          }
          
          // Additional safety: Ensure can is properly configured
          try {
            // Bring can to front
            this.can.setDepth(1000);
            this.can.setVisible(true);
            this.can.setActive(true);
            this.can.setAlpha(1.0);
            
            // Force redraw
            this.can.setPosition(this.gameWidth / 2, this.gameHeight - 80);
            
            // Ensure physics body is properly configured
            if (this.can.body) {
              this.can.body.setVelocity(0, 0);
              this.can.body.setAngularVelocity(0);
              this.can.body.setGravityY(300);
              this.can.body.setBounce(0.6, 0.6);
              this.can.body.setDrag(50, 50);
              this.can.body.setFriction(0.3);
              this.can.body.setCollideWorldBounds(true);
            }
            
            // Debug: Check if can is in scene's display list
            this.debugCanRendering();
            
            console.log('🥫 Can forced to front and visible with validated physics body');
          } catch (configError) {
            console.error('❌ Error configuring can:', configError);
          }
        } else {
          console.error('❌ Can object missing during delayed call!');
        }
      } catch (error) {
        console.error('❌ Error in delayed can visibility call:', error);
      }
    });
    
    // Transition to throw phase after 2 seconds with safety check
    this.scene.time.delayedCall(2000, () => {
      try {
        if (this.can && this.player && this.aiPreso) {
          this.throwPhase();
        } else {
          console.error('❌ Objects missing during throwPhase transition!');
        }
      } catch (error) {
        console.error('❌ Error transitioning to throwPhase:', error);
      }
    });
    
    console.log('✅ Next round transition initiated successfully');
  }
  
  resetRound() {
    console.log('🔄 Starting round reset...');
    
    // Validate all objects exist before resetting
    if (!this.can) {
      console.error('❌ Can object missing during reset!');
      return;
    }
    if (!this.player) {
      console.error('❌ Player object missing during reset!');
      return;
    }
    if (!this.aiPreso) {
      console.error('❌ AI Preso object missing during reset!');
      return;
    }
    
    // Reset can position and state with safety checks
    try {
      this.can.setPosition(this.gameWidth / 2, this.gameHeight - 80);
      this.can.setRotation(0);
      
      // Ensure can is visible and active
      this.can.setVisible(true);
      this.can.setActive(true);
      this.can.setAlpha(1.0);
      
      // Ensure can has proper styling if it's a rectangle
      if (this.can.setStrokeStyle) {
        this.can.setStrokeStyle(2, 0x000000);
        this.can.setFillStyle(0xffff00);
      }
      
      // Reset can physics with comprehensive safety checks
      if (this.can.body) {
        // Check if physics body is corrupted
        if (typeof this.can.body.update === 'undefined') {
          console.log('🔧 Can physics body corrupted during reset, recreating...');
          this.can.body = null;
          this.scene.physics.add.existing(this.can);
        }
        
        if (this.can.body) {
          this.can.body.setVelocity(0, 0);
          this.can.body.setAngularVelocity(0);
          this.can.body.setGravityY(300); // Restore gravity for can
          this.can.body.setBounce(0.6, 0.6); // Restore bounce
          this.can.body.setDrag(50, 50); // Restore drag
          this.can.body.setFriction(0.3); // Restore friction
        }
      } else {
        console.log('🔧 Can missing physics body during reset, adding...');
        this.scene.physics.add.existing(this.can);
        if (this.can.body) {
          this.can.body.setGravityY(300);
          this.can.body.setBounce(0.6, 0.6);
          this.can.body.setDrag(50, 50);
          this.can.body.setFriction(0.3);
        }
      }
    } catch (error) {
      console.error('❌ Error resetting can:', error);
    }
    
    this.state.canKnockedDown = false;
    this.state.slipperRetrieved = false; // Reset slipper retrieval flag
    
    console.log('🥫 Can reset for new round:', {
      position: { x: this.can.x, y: this.can.y },
      visible: this.can.visible,
      active: this.can.active,
      alpha: this.can.alpha,
      hasBody: !!this.can.body,
      bodyValid: this.can.body ? typeof this.can.body.update !== 'undefined' : false
    });
    
    // Reset player position with safety checks
    try {
      this.player.setPosition(150, this.gameHeight - 100);
      if (this.player.body) {
        // Check if physics body is corrupted
        if (typeof this.player.body.update === 'undefined') {
          console.log('🔧 Player physics body corrupted during reset, recreating...');
          this.player.body = null;
          this.scene.physics.add.existing(this.player);
        }
        
        if (this.player.body) {
          this.player.body.setVelocity(0, 0);
        }
      } else {
        console.log('🔧 Player missing physics body during reset, adding...');
        this.scene.physics.add.existing(this.player);
      }
    } catch (error) {
      console.error('❌ Error resetting player:', error);
    }
    
    // Reset AI position with safety checks
    try {
      this.aiPreso.setPosition(this.gameWidth - 150, this.gameHeight - 100);
      if (this.aiPreso.body) {
        // Check if physics body is corrupted
        if (typeof this.aiPreso.body.update === 'undefined') {
          console.log('🔧 AI Preso physics body corrupted during reset, recreating...');
          this.aiPreso.body = null;
          this.scene.physics.add.existing(this.aiPreso);
        }
        
        if (this.aiPreso.body) {
          this.aiPreso.body.setVelocity(0, 0);
        }
      } else {
        console.log('🔧 AI Preso missing physics body during reset, adding...');
        this.scene.physics.add.existing(this.aiPreso);
      }
    } catch (error) {
      console.error('❌ Error resetting AI Preso:', error);
    }
    
    // Clear any existing slippers
    try {
      this.slippers.clear(true, true);
      this.currentSlipper = null;
    } catch (error) {
      console.error('❌ Error clearing slippers:', error);
    }
    
    // Update UI
    try {
      this.updateUI();
    } catch (error) {
      console.error('❌ Error updating UI:', error);
    }
    
    console.log('✅ Round reset completed successfully');
  }
  
  // Simplified Input Handling
  setupDragInput() {
    // Remove any existing listeners
    this.scene.input.removeAllListeners('pointerdown');
    this.scene.input.removeAllListeners('pointermove');
    this.scene.input.removeAllListeners('pointerup');
    
    // Set up drag input
    this.scene.input.on('pointerdown', (pointer) => {
      if (this.state.gamePhase === 'throw') {
        this.startDrag(pointer);
      }
    });
    
    this.scene.input.on('pointermove', (pointer) => {
      if (this.isDragging) {
        this.updateDrag(pointer);
      }
    });
    
    this.scene.input.on('pointerup', (pointer) => {
      if (this.isDragging) {
        this.endDrag(pointer);
      }
    });
  }
  
  startDrag(pointer) {
    this.isDragging = true;
    this.dragStart = { x: pointer.x, y: pointer.y };
    this.dragEnd = { x: pointer.x, y: pointer.y };
  }
  
  updateDrag(pointer) {
    if (!this.isDragging) return;
    this.dragEnd = { x: pointer.x, y: pointer.y };
    
    // Update trajectory visualization
    this.updateTrajectory();
  }
  
  endDrag() {
    if (!this.isDragging) return;
    
    this.isDragging = false;
    
    // Hide trajectory
    this.hideTrajectory();
    
    // Calculate final throw
    const distance = Phaser.Math.Distance.Between(
      this.dragStart.x, this.dragStart.y,
      this.dragEnd.x, this.dragEnd.y
    );
    
    // Only throw if minimum drag distance
    if (distance > 20) {
      this.throwSlipper(this.dragStart, this.dragEnd);
    }
  }
  
  // Trajectory Helper Methods
  updateTrajectory() {
    if (!this.trajectoryGraphics || !this.dragStart || !this.dragEnd) return;
    
    // Clear previous trajectory
    this.trajectoryGraphics.clear();
    
    // Calculate trajectory points
    const trajectoryPoints = this.calculateTrajectoryPoints();
    
    if (trajectoryPoints.length < 2) return;
    
    // Draw trajectory line
    this.trajectoryGraphics.lineStyle(2, 0xffff00, 0.8); // Yellow line
    this.trajectoryGraphics.moveTo(trajectoryPoints[0].x, trajectoryPoints[0].y);
    
    for (let i = 1; i < trajectoryPoints.length; i++) {
      this.trajectoryGraphics.lineTo(trajectoryPoints[i].x, trajectoryPoints[i].y);
    }
    this.trajectoryGraphics.strokePath();
    
    // Draw trajectory dots
    this.trajectoryGraphics.fillStyle(0xffff00, 0.6);
    for (let i = 0; i < trajectoryPoints.length; i += 3) { // Every 3rd point
      this.trajectoryGraphics.fillCircle(trajectoryPoints[i].x, trajectoryPoints[i].y, 2);
    }
    
    // Draw landing point
    const landingPoint = trajectoryPoints[trajectoryPoints.length - 1];
    this.trajectoryGraphics.fillStyle(0xff0000, 0.8); // Red landing point
    this.trajectoryGraphics.fillCircle(landingPoint.x, landingPoint.y, 4);
  }
  
  calculateTrajectoryPoints() {
    if (!this.dragStart || !this.dragEnd) return [];
    
    // Calculate throw parameters (same as in throwSlipper)
    const distance = Phaser.Math.Distance.Between(
      this.dragStart.x, this.dragStart.y,
      this.dragEnd.x, this.dragEnd.y
    );
    const maxDistance = 150;
    const power = Math.min(distance / maxDistance, 1);
    const angle = Phaser.Math.Angle.Between(this.dragStart.x, this.dragStart.y, this.dragEnd.x, this.dragEnd.y);
    
    // Calculate initial velocity (EXACT same as throwSlipper)
    const baseSpeed = 200;
    const speed = baseSpeed + (power * 300);
    const velocityX = Math.cos(angle) * speed;
    const velocityY = Math.sin(angle) * speed;
    
    console.log(`🎯 Trajectory calculation: power=${power.toFixed(2)}, speed=${speed.toFixed(1)}, angle=${angle.toFixed(2)}`);
    console.log(`🎯 Initial velocity: X=${velocityX.toFixed(1)}, Y=${velocityY.toFixed(1)}`);
    
    // Simulate trajectory with EXACT Phaser physics
    const points = [];
    const startX = this.player.x;
    const startY = this.player.y;
    
    // Phaser physics constants
    const gravity = 200; // Same as slipper.setGravityY(200)
    const dragX = 50; // Same as slipper.setDrag(50, 50)
    const dragY = 50;
    const timeStep = 1/60; // 60fps - same as Phaser's default
    
    let x = startX;
    let y = startY;
    let vx = velocityX;
    let vy = velocityY;
    
    // Simulate for 2 seconds or until hitting ground
    const maxTime = 2.0;
    
    for (let t = 0; t < maxTime; t += timeStep) {
      points.push({ x: x, y: y });
      
      // Apply gravity (Phaser applies this every frame)
      vy += gravity * timeStep;
      
      // Apply drag (Phaser's drag system)
      // Phaser applies drag as: velocity *= (1 - drag * delta / 1000)
      const dragFactorX = 1 - (dragX * timeStep / 1000);
      const dragFactorY = 1 - (dragY * timeStep / 1000);
      vx *= dragFactorX;
      vy *= dragFactorY;
      
      // Update position
      x += vx * timeStep;
      y += vy * timeStep;
      
      // Stop if hitting ground
      if (y >= this.gameHeight - 50) {
        points.push({ x: x, y: this.gameHeight - 50 });
        break;
      }
      
      // Stop if velocity is too low
      if (Math.abs(vx) < 10 && Math.abs(vy) < 10) {
        break;
      }
    }
    
    console.log(`🎯 Trajectory calculated with ${points.length} points`);
    return points;
  }
  
  hideTrajectory() {
    if (this.trajectoryGraphics) {
      this.trajectoryGraphics.clear();
    }
  }
  
  // Simplified Throwing
  throwSlipper(dragStart, dragEnd) {
    // Create slipper at player position
    let slipper;
    if (this.scene.textures.exists('slipper')) {
      slipper = this.slippers.create(this.player.x, this.player.y, 'slipper');
      slipper.setDisplaySize(16, 8);
    } else {
      slipper = this.scene.add.rectangle(this.player.x, this.player.y, 16, 8, 0x8B4513);
      this.scene.physics.add.existing(slipper);
      this.slippers.add(slipper);
    }
    this.currentSlipper = slipper;
    
    // Configure slipper physics with realistic gravity
    if (slipper.body) {
      slipper.body.setGravityY(200); // Add gravity for realistic curved trajectory
      slipper.body.setBounce(0.3, 0.3); // Slight bounce when hitting ground
      slipper.body.setDrag(50, 50); // Add drag to slow down over time
      slipper.body.setCollideWorldBounds(false); // Allow slipper to go off-screen
      
      // Add collision with ground to stop falling
      this.scene.physics.add.collider(slipper, this.ground, () => {
        console.log('🥿 Slipper hit the ground - stopping fall');
        // Stop vertical movement when hitting ground
        if (slipper.body) {
          slipper.body.setVelocityY(0);
          // Keep horizontal movement but reduce it
          const currentVelX = slipper.body.velocity.x;
          slipper.body.setVelocityX(currentVelX * 0.3);
          // Keep gravity for realistic physics
          slipper.body.setGravityY(200);
        }
        
        // If we're still in throw phase and can is not hit, transition to tagging phase
        if (this.state.gamePhase === 'throw' && !this.state.canKnockedDown) {
          console.log('🥿 Slipper missed - transitioning to tagging phase');
          this.scene.time.delayedCall(500, () => {
            this.taggingPhase();
          });
        }
      });
    }
    
    // Calculate distance and power
    const distance = Phaser.Math.Distance.Between(dragStart.x, dragStart.y, dragEnd.x, dragEnd.y);
    const maxDistance = 150;
    const power = Math.min(distance / maxDistance, 1);
    
    // Calculate angle
    const angle = Phaser.Math.Angle.Between(dragStart.x, dragStart.y, dragEnd.x, dragEnd.y);
    
    // Apply physics with power
    const baseSpeed = 200;
    const speed = baseSpeed + (power * 300);
    const velocityX = Math.cos(angle) * speed;
    const velocityY = Math.sin(angle) * speed;
    
    console.log(`🥿 Slipper thrown: power=${power.toFixed(2)}, speed=${speed.toFixed(1)}, angle=${angle.toFixed(2)}`);
    console.log(`🥿 Initial velocity: X=${velocityX.toFixed(1)}, Y=${velocityY.toFixed(1)}`);
    
    // Set velocity using physics body
    if (slipper.body) {
      slipper.body.setVelocity(velocityX, velocityY);
      console.log(`🥿 Slipper physics body velocity set: X=${slipper.body.velocity.x.toFixed(1)}, Y=${slipper.body.velocity.y.toFixed(1)}`);
    } else {
      // Fallback for sprites created with slippers.create()
      slipper.setVelocity(velocityX, velocityY);
      console.log(`🥿 Slipper fallback velocity set: X=${velocityX.toFixed(1)}, Y=${velocityY.toFixed(1)}`);
    }
    
    // Make slipper more visible
    slipper.setTint(0xffff00); // Yellow tint to make it more visible
    slipper.setAlpha(1.0); // Full opacity
    
    // Add pulsing effect to make slipper more noticeable
    this.scene.tweens.add({
      targets: slipper,
      alpha: 0.7,
      duration: 1000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
    
    // Set up retrieval collision only for this specific slipper
    this.scene.physics.add.overlap(this.player, slipper, this.retrieveSlipper.bind(this), null, this);
    
    // Set up off-screen detection and cleanup
    this.setupSlipperCleanup(slipper);
    
    // No auto-transition - let the game wait for proper conditions
    // The tagging phase will be triggered by:
    // 1. Slipper hitting the can (success)
    // 2. Slipper being retrieved (if can is down)
    // 3. Player being tagged by AI (if can is up)
  }
  
  // Setup slipper cleanup and off-screen detection
  setupSlipperCleanup(slipper) {
    // Remove slipper after 30 seconds (much longer lifetime for retrieval)
    const maxLifetime = this.scene.time.delayedCall(30000, () => {
      if (slipper && slipper.active) {
        console.log('🥿 Slipper removed: Maximum lifetime reached (30 seconds)');
        slipper.destroy();
        if (this.currentSlipper === slipper) {
          this.currentSlipper = null;
        }
      }
    });
    
    // Check if slipper goes off-screen every 500ms (less frequent)
    const offScreenCheck = this.scene.time.addEvent({
      delay: 500,
      callback: () => {
        if (slipper && slipper.active) {
          // Check if slipper is far off-screen (much more lenient)
          const marginX = 200; // Much larger margin for X-axis
          const marginY = 200; // Much larger margin for Y-axis
          
          // Debug slipper position occasionally
          if (Math.random() < 0.05) { // 5% chance to log
            console.log(`🥿 Slipper position: X=${slipper.x.toFixed(1)}, Y=${slipper.y.toFixed(1)}, velocity: X=${slipper.body?.velocity?.x?.toFixed(1) || 0}, Y=${slipper.body?.velocity?.y?.toFixed(1) || 0}`);
          }
          
          // Only remove if slipper is VERY far off-screen
          if (slipper.x < -marginX || 
              slipper.x > this.gameWidth + marginX || 
              slipper.y < -marginY || 
              slipper.y > this.gameHeight + marginY) {
            
            console.log(`🥿 Slipper removed: Far off-screen detected at (${slipper.x.toFixed(1)}, ${slipper.y.toFixed(1)})`);
            slipper.destroy();
            if (this.currentSlipper === slipper) {
              this.currentSlipper = null;
            }
            
            // Clean up timers
            maxLifetime.destroy();
            offScreenCheck.destroy();
          }
        } else {
          // Slipper was already destroyed, clean up timers
          maxLifetime.destroy();
          offScreenCheck.destroy();
        }
      },
      callbackScope: this,
      loop: true
    });
  }
  
  // Retrieve slipper when player touches it
  retrieveSlipper(player, slipper) {
    // Only retrieve if we're in tagging phase and slipper exists
    if (slipper && slipper.active && this.state.gamePhase === 'tagging') {
      console.log('🥿 Slipper retrieved by player!');
      
      // Remove the slipper
      slipper.destroy();
      if (this.currentSlipper === slipper) {
        this.currentSlipper = null;
      }
      
      // Show message
      this.showGameMessage('Slipper retrieved! Go back to throwing line to end round safely.');
      
      // Set flag that player has retrieved slipper
      this.state.slipperRetrieved = true;
      
      // If can is down, we can end the round immediately
      if (this.state.canKnockedDown) {
        this.scene.time.delayedCall(1000, () => {
          this.nextRound();
        });
      } else {
        // If can is still standing, wait for player to go back to throwing line
        this.setupThrowingLineCheck();
      }
    } else {
      console.log('🥿 Slipper retrieval blocked:', {
        slipperExists: !!slipper,
        slipperActive: slipper?.active,
        gamePhase: this.state.gamePhase
      });
    }
  }
  
  // Setup throwing line check to end round when player returns safely
  setupThrowingLineCheck() {
    console.log('🏠 Setting up throwing line check - player can return safely');
    
    // Check if player is at throwing line every 500ms
    this.throwingLineCheck = this.scene.time.addEvent({
      delay: 500,
      callback: () => {
        if (this.player && this.state.slipperRetrieved && this.state.gamePhase === 'tagging') {
          // Check if player is near the throwing line (left side of screen)
          const throwingLineX = 150; // Same as player starting position
          const throwingLineY = this.gameHeight - 100; // Same as player starting position
          const distance = Phaser.Math.Distance.Between(
            this.player.x, this.player.y,
            throwingLineX, throwingLineY
          );
          
          // If player is within 50 pixels of throwing line
          if (distance < 50) {
            console.log('🏠 Player returned to throwing line safely!');
            this.showGameMessage('Safe return! Round completed successfully!');
            
            // End the round successfully
            this.scene.time.delayedCall(1500, () => {
              this.nextRound();
            });
            
            // Clean up the throwing line check
            if (this.throwingLineCheck) {
              this.throwingLineCheck.destroy();
              this.throwingLineCheck = null;
            }
          }
        }
      },
      callbackScope: this,
      loop: true
    });
  }
  
  // Create fallback can method
  createFallbackCan() {
    // Try multiple approaches to create a visible can
    
    // Approach 1: Create a very visible rectangle with border
    this.can = this.scene.add.rectangle(this.gameWidth / 2, this.gameHeight - 80, 40, 50, 0xffff00);
    this.can.setStrokeStyle(5, 0xff0000); // Red border
    
    // Add physics body with proper configuration
    this.scene.physics.add.existing(this.can);
    if (this.can.body) {
      this.can.body.setGravityY(300);
      this.can.body.setBounce(0.6, 0.6);
      this.can.body.setDrag(50, 50);
      this.can.body.setFriction(0.3);
      this.can.body.setCollideWorldBounds(true);
    }
    
    // Approach 2: Also create a text label on top
    this.canLabel = this.scene.add.text(this.gameWidth / 2, this.gameHeight - 80, 'CAN', {
      fontSize: '20px',
      fill: '#ff0000',
      backgroundColor: '#ffffff',
      padding: { x: 4, y: 2 }
    }).setOrigin(0.5).setDepth(1001);
    
    console.log('🥫 Fallback can created as rectangle with text label');
  }
  
  // Force can visibility method
  forceCanVisible() {
    if (this.can) {
      this.can.setVisible(true);
      this.can.setActive(true);
      this.can.setAlpha(1.0);
      this.can.setPosition(this.gameWidth / 2, this.gameHeight - 80);
      this.can.setRotation(0);
      this.can.setDepth(1000); // Bring to front
      
      // Handle different can types
      if (this.can.setStrokeStyle) {
        // Rectangle can - make it very visible
        this.can.setStrokeStyle(5, 0xff0000); // Red border
        this.can.setFillStyle(0xffff00); // Yellow fill
      } else if (this.can.setText) {
        // Text can - ensure it's visible
        this.can.setStyle({
          fontSize: '24px',
          fill: '#ffff00',
          backgroundColor: '#000000',
          padding: { x: 8, y: 4 }
        });
      }
      
      if (this.can.body) {
        this.can.body.setVelocity(0, 0);
        this.can.body.setAngularVelocity(0);
        this.can.body.setGravityY(300);
        this.can.body.setBounce(0.6, 0.6);
        this.can.body.setDrag(50, 50);
        this.can.body.setFriction(0.3);
        this.can.body.setCollideWorldBounds(true);
      } else {
        // Recreate physics body if it's missing
        console.log('🔧 Can body missing, recreating physics body');
        this.scene.physics.add.existing(this.can);
        if (this.can.body) {
          this.can.body.setGravityY(300);
          this.can.body.setBounce(0.6, 0.6);
          this.can.body.setDrag(50, 50);
          this.can.body.setFriction(0.3);
          this.can.body.setCollideWorldBounds(true);
        }
      }
      
      // Also update the text label if it exists
      if (this.canLabel) {
        this.canLabel.setVisible(true);
        this.canLabel.setActive(true);
        this.canLabel.setAlpha(1.0);
        this.canLabel.setPosition(this.gameWidth / 2, this.gameHeight - 80);
        this.canLabel.setDepth(1001);
      }
      
      console.log('🥫 Can visibility forced:', {
        position: { x: this.can.x, y: this.can.y },
        visible: this.can.visible,
        active: this.can.active,
        alpha: this.can.alpha,
        depth: this.can.depth,
        hasLabel: !!this.canLabel
      });
    } else {
      console.log('❌ Can not found - cannot force visibility');
    }
  }
  
  // Validate all physics bodies to prevent update errors
  validatePhysicsBodies() {
    // Set up a periodic check for corrupted physics bodies
    this.scene.time.addEvent({
      delay: 1000, // Check every second
      callback: this.checkPhysicsBodies,
      callbackScope: this,
      loop: true
    });
  }
  
  // Check and fix corrupted physics bodies
  checkPhysicsBodies() {
    const objects = [
      { name: 'player', obj: this.player },
      { name: 'aiPreso', obj: this.aiPreso },
      { name: 'can', obj: this.can }
    ];
    
    objects.forEach(({ name, obj }) => {
      if (obj && obj.body) {
        // Check if physics body is corrupted
        if (typeof obj.body.update === 'undefined') {
          console.log(`🔧 ${name} physics body corrupted, recreating...`);
          // Remove corrupted body
          obj.body = null;
          // Recreate physics body
          this.scene.physics.add.existing(obj);
          if (obj.body) {
            // Reconfigure physics properties based on object type
            this.configurePhysicsBody(obj, name);
            console.log(`✅ ${name} physics body recreated successfully`);
          }
        }
      }
    });
  }
  
  // Configure physics body based on object type
  configurePhysicsBody(obj, type) {
    if (!obj.body) return;
    
    switch (type) {
      case 'player':
        obj.body.setCollideWorldBounds(false);
        break;
      case 'aiPreso':
        obj.body.setCollideWorldBounds(false);
        break;
      case 'can':
        obj.body.setGravityY(300);
        obj.body.setBounce(0.6, 0.6);
        obj.body.setDrag(50, 50);
        obj.body.setFriction(0.3);
        obj.body.setCollideWorldBounds(true);
        break;
    }
  }
  
  // Debug can rendering method
  debugCanRendering() {
    if (!this.can) {
      console.log('🔍 Debug: Can object does not exist');
      return;
    }
    
    console.log('🔍 Debug: Can rendering check:', {
      exists: !!this.can,
      visible: this.can.visible,
      active: this.can.active,
      alpha: this.can.alpha,
      depth: this.can.depth,
      position: { x: this.can.x, y: this.can.y },
      inScene: this.scene.children.list.includes(this.can),
      sceneChildrenCount: this.scene.children.list.length,
      canType: this.can.constructor.name,
      hasBody: !!this.can.body,
      bodyActive: this.can.body?.active
    });
    
    // Check if can is actually in the scene's display list
    const inDisplayList = this.scene.children.list.includes(this.can);
    console.log('🔍 Can in display list:', inDisplayList);
    
    if (!inDisplayList) {
      console.log('❌ Can is NOT in scene display list - recreating completely!');
      // CRITICAL FIX: Instead of trying to re-add a potentially corrupted can,
      // completely recreate it to ensure it's properly integrated with the scene
      this.recreateCan();
      console.log('🔧 Can completely recreated and added to scene');
      return; // Exit early since we've recreated the can
    }
    
    // Check if physics body is corrupted
    if (this.can.body && typeof this.can.body.update === 'undefined') {
      console.log('❌ Can physics body is corrupted - recreating');
      // Remove the corrupted body
      this.can.body = null;
      // Recreate physics body
      this.scene.physics.add.existing(this.can);
      if (this.can.body) {
        this.can.body.setGravityY(300);
        this.can.body.setBounce(0.6, 0.6);
        this.can.body.setDrag(50, 50);
        this.can.body.setFriction(0.3);
        this.can.body.setCollideWorldBounds(true);
        console.log('🔧 Physics body recreated successfully');
      }
    }
  }
  
  // Recreate can method
  recreateCan() {
    // Destroy existing can if it exists
    if (this.can) {
      this.can.destroy();
    }
    
    // Destroy existing label if it exists
    if (this.canLabel) {
      this.canLabel.destroy();
    }
    
    // Create new can
    if (this.scene.textures.exists('can')) {
      this.can = this.scene.physics.add.sprite(this.gameWidth / 2, this.gameHeight - 80, 'can');
    } else {
      this.createFallbackCan();
    }
    
    // Configure the new can
    this.can.setDisplaySize(24, 32);
    this.can.setCollideWorldBounds(true);
    this.scene.physics.add.collider(this.can, this.ground);
    
    // Ensure visibility
    this.can.setVisible(true);
    this.can.setActive(true);
    this.can.setAlpha(1.0);
    
    // Configure physics
    if (this.can.body) {
      this.can.body.setGravityY(300);
      this.can.body.setBounce(0.6, 0.6);
      this.can.body.setDrag(50, 50);
      this.can.body.setFriction(0.3);
    }
    
    // Re-add collision with slippers
    this.scene.physics.add.overlap(this.slippers, this.can, this.hitCan.bind(this), null, this);
    
    console.log('🥫 Can recreated successfully');
  }
  
  // Recreate player method
  recreatePlayer() {
    // Destroy existing player if it exists
    if (this.player) {
      this.player.destroy();
    }
    
    // Create new player
    if (this.scene.textures.exists('player')) {
      this.player = this.scene.physics.add.sprite(150, this.gameHeight - 100, 'player');
    } else {
      // Create fallback colored rectangle
      this.player = this.scene.add.rectangle(150, this.gameHeight - 100, 32, 48, 0x00ff00);
      this.scene.physics.add.existing(this.player);
    }
    
    // Configure the new player
    this.player.setDisplaySize(32, 48);
    this.player.setCollideWorldBounds(false);
    this.scene.physics.add.collider(this.player, this.ground);
    
    // Ensure physics body exists
    if (!this.player.body) {
      this.scene.physics.add.existing(this.player);
    }
    
    console.log('👤 Player recreated successfully');
  }
  
  // Recreate AI Preso method
  recreateAIPreso() {
    // Destroy existing AI Preso if it exists
    if (this.aiPreso) {
      this.aiPreso.destroy();
    }
    
    // Create new AI Preso
    if (this.scene.textures.exists('ai-guard')) {
      this.aiPreso = this.scene.physics.add.sprite(this.gameWidth - 150, this.gameHeight - 100, 'ai-guard');
    } else {
      // Create fallback rectangle if texture doesn't exist
      this.aiPreso = this.scene.add.rectangle(this.gameWidth - 150, this.gameHeight - 100, 32, 64, 0x666666);
      this.scene.physics.add.existing(this.aiPreso);
    }
    
    // Configure the new AI Preso
    this.aiPreso.setDisplaySize(32, 64);
    this.aiPreso.setCollideWorldBounds(false);
    this.scene.physics.add.collider(this.aiPreso, this.ground);
    
    // Ensure physics body exists
    if (!this.aiPreso.body) {
      this.scene.physics.add.existing(this.aiPreso);
    }
    
    console.log('🤖 AI Preso recreated successfully');
  }
  
  // Simplified AI Behavior
  startAIPatrol() {
    if (!this.aiPreso || !this.aiPreso.active) return;
    
    // Simple patrol around the can
    const canX = this.can.x;
    const patrolRadius = 80;
    const angle = Math.random() * Math.PI * 2;
    const targetX = canX + Math.cos(angle) * patrolRadius;
    
    // Ensure target is within bounds
    const clampedTargetX = Phaser.Math.Clamp(targetX, 100, this.gameWidth - 100);
    
    // Move towards target
    this.moveAIToTarget(clampedTargetX, this.aiPreso.y);
    
    // Continue patrol with varying intervals
    const patrolInterval = 1500 + Math.random() * 1000;
    this.scene.time.delayedCall(patrolInterval, () => {
      this.startAIPatrol();
    });
  }
  
  startAIChase() {
    if (!this.aiPreso || !this.aiPreso.active) return;
    
    // Chase the player directly
    if (this.player && this.player.active) {
      this.moveAIToTarget(this.player.x, this.player.y);
    }
    
    // Continue chasing with frequent updates
    const chaseInterval = 500 + Math.random() * 300; // More frequent than patrol
    this.scene.time.delayedCall(chaseInterval, () => {
      // Only continue chasing if we're still in tagging phase and can is not knocked down
      if (this.state.gamePhase === 'tagging' && !this.state.canKnockedDown) {
        this.startAIChase();
      } else {
        // Switch back to patrol if conditions change
        this.startAIPatrol();
      }
    });
  }
  
  moveAIToTarget(targetX, targetY) {
    if (!this.aiPreso || !this.aiPreso.active) return;
    
    const aiX = this.aiPreso.x;
    const aiY = this.aiPreso.y;
    const distance = Phaser.Math.Distance.Between(aiX, aiY, targetX, targetY);
    
    
    if (distance < 10) {
      // Already at target
      if (this.aiPreso.body) {
        this.aiPreso.body.setVelocity(0, 0);
      }
      return;
    }
    
    // Calculate direction
    const angle = Phaser.Math.Angle.Between(aiX, aiY, targetX, targetY);
    const speed = 120; // Increased speed for more aggressive chasing
    
    // Apply movement
    const velocityX = Math.cos(angle) * speed;
    const velocityY = Math.sin(angle) * speed;
    
    if (this.aiPreso.body) {
      this.aiPreso.body.setVelocity(velocityX, velocityY);
    }
    
    // Keep AI within bounds
    this.constrainAIToBounds();
  }
  
  constrainAIToBounds() {
    if (!this.aiPreso || !this.aiPreso.body) return;
    
    // Simple bounds checking
    const margin = 30;
    const minX = margin;
    const maxX = this.gameWidth - margin;
    const minY = margin;
    const maxY = this.gameHeight - margin;
    
    if (this.aiPreso.x <= minX || this.aiPreso.x >= maxX) {
      this.aiPreso.body.setVelocityX(0);
    }
    if (this.aiPreso.y <= minY || this.aiPreso.y >= maxY) {
      this.aiPreso.body.setVelocityY(0);
    }
  }
  
  // Simplified Collision Handlers
  hitCan(slipper, can) {
    if (this.state.canKnockedDown) {
      return; // Already hit
    }
    
    this.state.canKnockedDown = true;
    
    // Destroy the slipper
    slipper.destroy();
    this.currentSlipper = null;
    
    // Apply can falling physics
    this.playCanFallAnimation(can);
    
    // Update score
    this.state.playerScore += 10;
    this.updateUI();
    
    // Show success message
    this.showGameMessage('Hit! Can knocked down!');
    
    // Transition to tagging phase
    this.scene.time.delayedCall(1000, () => {
      this.taggingPhase();
    });
  }
  
  playCanFallAnimation(can) {
    if (!can) return;
    
    // Apply realistic physics to make can bounce and roll with comprehensive safety checks
    if (can.body) {
      // CRITICAL FIX: Validate physics body before using it
      if (typeof can.body.update === 'undefined') {
        console.log('🔧 Can physics body corrupted during fall animation, recreating...');
        can.body = null;
        this.scene.physics.add.existing(can);
        if (!can.body) {
          console.error('❌ Failed to recreate can physics body during fall animation');
          return;
        }
      }
      
      try {
        // Clear any existing velocity
        can.body.setVelocity(0, 0);
        
        // Apply bouncing physics
        const bounceForce = 200;
        const horizontalForce = Phaser.Math.Between(-bounceForce, bounceForce);
        const verticalForce = -bounceForce * 0.8;
        
        // Set velocity for bouncing
        can.body.setVelocity(horizontalForce, verticalForce);
        
        // Add spinning motion
        const spinForce = Phaser.Math.Between(-400, 400);
        can.body.setAngularVelocity(spinForce);
        
        // Set physics properties for realistic bouncing
        can.body.setBounce(0.6, 0.6);
        can.body.setDrag(50, 50);
        can.body.setFriction(0.3);
        
        console.log('🥫 Can fall animation applied successfully');
      } catch (error) {
        console.error('❌ Error applying can fall animation:', error);
        // If there's an error, try to recreate the physics body
        try {
          can.body = null;
          this.scene.physics.add.existing(can);
          if (can.body) {
            can.body.setGravityY(300);
            can.body.setBounce(0.6, 0.6);
            can.body.setDrag(50, 50);
            can.body.setFriction(0.3);
            console.log('🔧 Can physics body recreated after fall animation error');
          }
        } catch (recreateError) {
          console.error('❌ Failed to recreate can physics body:', recreateError);
        }
      }
    } else {
      console.log('🔧 Can missing physics body during fall animation, adding...');
      this.scene.physics.add.existing(can);
      if (can.body) {
        can.body.setGravityY(300);
        can.body.setBounce(0.6, 0.6);
        can.body.setDrag(50, 50);
        can.body.setFriction(0.3);
      }
    }
  }
  
  playerTagged() {
    // Prevent multiple tagging events
    if (this.state.playerTagged) {
      return;
    }
    
    // Traditional Tumbang Preso rule: Taya cannot tag when can is knocked down
    if (this.state.gamePhase === 'tagging' && !this.state.canKnockedDown) {
      this.state.playerTagged = true;
      this.state.playerScore -= 5;
      this.state.lives--;
      this.updateUI();
      
      this.showGameMessage('You were tagged! You lose a life!');
      
      // Clean up throwing line check if it exists
      if (this.throwingLineCheck) {
        this.throwingLineCheck.destroy();
        this.throwingLineCheck = null;
      }
      
      // Check for game over
      if (this.state.lives <= 0) {
        this.endGame();
        return;
      }
      
      // Reset for next round
      this.scene.time.delayedCall(2000, () => {
        this.nextRound();
      });
    }
  }
  
  // Handle click input (for compatibility with PlayScene)
  handleClick(pointer) {
    if (this.state.gamePhase === 'throw') {
      // Simple click-to-throw for compatibility
      const targetX = pointer.x;
      const targetY = pointer.y;
      const dragStart = { x: this.player.x, y: this.player.y };
      const dragEnd = { x: targetX, y: targetY };
      this.throwSlipper(dragStart, dragEnd);
    }
  }

  // Simplified Input Handling for Movement
  handleInput() {
    if (!this.state.gameActive) {
      return;
    }
    
    // Allow movement during throw and tagging phases
    if (this.state.gamePhase === 'throw' || this.state.gamePhase === 'tagging') {
      const speed = 200;
      let velocityX = 0;
      let velocityY = 0;
      
      // Check if WASD keys are available
      if (!this.scene.wasd) {
        this.scene.wasd = this.scene.input.keyboard.addKeys('W,A,S,D');
      }
      
      // Check if cursor keys are available
      if (!this.scene.cursors) {
        this.scene.cursors = this.scene.input.keyboard.createCursorKeys();
      }
      
      // Check if player exists and has physics body
      if (!this.player || !this.player.body) {
        return;
      }
      
      // Check each key individually
      const wPressed = this.scene.wasd.W.isDown;
      const aPressed = this.scene.wasd.A.isDown;
      const sPressed = this.scene.wasd.S.isDown;
      const dPressed = this.scene.wasd.D.isDown;
      
      const leftPressed = this.scene.cursors.left.isDown;
      const rightPressed = this.scene.cursors.right.isDown;
      const upPressed = this.scene.cursors.up.isDown;
      const downPressed = this.scene.cursors.down.isDown;
      
      // Horizontal movement
      if (leftPressed || aPressed) {
        velocityX = -speed;
      } else if (rightPressed || dPressed) {
        velocityX = speed;
      }
      
      // Vertical movement
      if (upPressed || wPressed) {
        velocityY = -speed;
      } else if (downPressed || sPressed) {
        velocityY = speed;
      }
      
      // Apply movement - use direct sprite methods like other games
      if (velocityX !== 0 || velocityY !== 0) {
        // Use direct sprite velocity methods like Patintero and Luksong Baka
        if (this.player.setVelocityX && this.player.setVelocityY) {
          this.player.setVelocityX(velocityX);
          this.player.setVelocityY(velocityY);
        } else if (this.player.body) {
          // Fallback to physics body method
          this.player.body.setVelocity(velocityX, velocityY);
        }
      } else {
        // Stop movement when no keys pressed
        if (this.player.setVelocityX && this.player.setVelocityY) {
          this.player.setVelocityX(0);
          this.player.setVelocityY(0);
        } else if (this.player.body) {
          this.player.body.setVelocity(0, 0);
        }
      }
      
      // Keep player within bounds
      this.constrainPlayerToBounds();
    }
  }
  
  constrainPlayerToBounds() {
    if (!this.player || !this.player.body) return;
    
    // Simple bounds checking
    const margin = 30;
    const minX = margin;
    const maxX = this.gameWidth - margin;
    const minY = margin;
    const maxY = this.gameHeight - margin;
    
    if (this.player.x <= minX || this.player.x >= maxX) {
      this.player.body.setVelocityX(0);
    }
    if (this.player.y <= minY || this.player.y >= maxY) {
      this.player.body.setVelocityY(0);
    }
  }
  
  // Simplified UI Methods
  showGameMessage(message) {
    // Create or update message text
    if (this.gameMessage) {
      this.gameMessage.destroy();
    }
    
    this.gameMessage = this.scene.add.text(
      this.gameWidth / 2,
      this.gameHeight / 2 - 100,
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
    this.scene.time.delayedCall(3000, () => {
      if (this.gameMessage) {
        this.gameMessage.destroy();
        this.gameMessage = null;
      }
    });
  }
  
  updateUI() {
    if (this.scoreText) {
      this.scoreText.setText(`Score: ${this.state.playerScore}`);
    }
    if (this.livesText) {
      this.livesText.setText(`Lives: ${this.state.lives}`);
    }
    if (this.roundText) {
      this.roundText.setText(`Round: ${this.state.currentRound}/${this.state.maxRounds}`);
    }
  }
  
  endGame() {
    this.state.gamePhase = 'gameOver';
    this.state.gameActive = false;
    
    // Show game over screen
    this.showGameOverScreen();
  }
  
  showGameOverScreen() {
    // Clear any existing UI
    this.clearGameUI();
    
    // Create game over background
    const gameOverBg = this.scene.add.rectangle(
      this.gameWidth / 2,
      this.gameHeight / 2,
      this.gameWidth,
      this.gameHeight,
      0x000000,
      0.8
    );
    
    // Game Over Title
    const gameOverTitle = this.scene.add.text(
      this.gameWidth / 2,
      this.gameHeight / 2 - 100,
      'GAME OVER',
      {
        fontSize: '48px',
        fill: '#ff0000',
        fontFamily: 'Arial',
        stroke: '#ffffff',
        strokeThickness: 3
      }
    ).setOrigin(0.5);
    
    // Final Score
    const finalScoreText = this.scene.add.text(
      this.gameWidth / 2,
      this.gameHeight / 2 - 20,
      `Final Score: ${this.state.playerScore}`,
      {
        fontSize: '32px',
        fill: '#ffff00',
        fontFamily: 'Arial',
        stroke: '#000000',
        strokeThickness: 2
      }
    ).setOrigin(0.5);
    
    // Restart button
    const restartButton = this.scene.add.text(
      this.gameWidth / 2,
      this.gameHeight / 2 + 60,
      'Click to Play Again',
      {
        fontSize: '24px',
        fill: '#00ff00',
        fontFamily: 'Arial',
        stroke: '#000000',
        strokeThickness: 2
      }
    ).setOrigin(0.5).setInteractive();
    
    // Button interaction
    restartButton.on('pointerdown', () => {
      this.restartGame();
    });
    
    // Store UI elements for cleanup
    this.gameOverUI = {
      bg: gameOverBg,
      title: gameOverTitle,
      score: finalScoreText,
      restart: restartButton
    };
  }
  
  restartGame() {
    // Clear game over UI
    this.clearGameOverUI();
    
    // Clear any existing game objects
    this.clearGameObjects();
    
    // Reset game state
    this.state = {
      gamePhase: 'waiting',
      currentRound: 1,
      maxRounds: 5,
      playerScore: 0,
      lives: 3,
      canKnockedDown: false,
      playerTagged: false,
      gameActive: true
    };
    
    // Reinitialize the game
    this.initialize(this.gameWidth, this.gameHeight);
  }
  
  clearGameObjects() {
    // Clear slippers
    if (this.slippers) {
      this.slippers.clear(true, true);
    }
    
    // Clear current slipper
    this.currentSlipper = null;
    
    // Clear UI elements
    this.clearGameUI();
    
    // Reset input state
    this.isDragging = false;
    this.dragStart = null;
    this.dragEnd = null;
  }
  
  clearExistingGameObjects() {
    // Destroy main game objects
    if (this.player) {
      this.player.destroy();
      this.player = null;
    }
    
    if (this.aiPreso) {
      this.aiPreso.destroy();
      this.aiPreso = null;
    }
    
    if (this.can) {
      this.can.destroy();
      this.can = null;
    }
    
    if (this.ground) {
      this.ground.clear(true, true);
      this.ground = null;
    }
    
    if (this.slippers) {
      this.slippers.clear(true, true);
      this.slippers = null;
    }
    
    // Clear trajectory graphics
    if (this.trajectoryGraphics) {
      this.trajectoryGraphics.destroy();
      this.trajectoryGraphics = null;
    }
    
    // Clear UI elements
    this.clearGameUI();
    
    // Reset input state
    this.isDragging = false;
    this.dragStart = null;
    this.dragEnd = null;
    this.currentSlipper = null;
  }
  
  clearGameUI() {
    // Clear existing UI elements
    if (this.gameMessage) {
      this.gameMessage.destroy();
      this.gameMessage = null;
    }
    
    if (this.playerNameLabel) {
      this.playerNameLabel.destroy();
      this.playerNameLabel = null;
    }
    
    if (this.scoreText) {
      this.scoreText.destroy();
      this.scoreText = null;
    }
    
    if (this.livesText) {
      this.livesText.destroy();
      this.livesText = null;
    }
    
    if (this.roundText) {
      this.roundText.destroy();
      this.roundText = null;
    }
  }
  
  clearGameOverUI() {
    if (this.gameOverUI) {
      Object.values(this.gameOverUI).forEach(element => {
        if (element && element.destroy) {
          element.destroy();
        }
      });
      this.gameOverUI = null;
    }
  }
  
  // Main update loop - simplified
  update() {
    if (!this.state.gameActive) {
      return;
    }
    
    // CRITICAL FIX: Check if objects are still in scene before processing
    this.validateObjectsInScene();
    
    // Safety check: Ensure all physics bodies are valid before processing
    this.validatePhysicsBodiesInUpdate();
    
    // Handle input
    this.handleInput();
    
    // Update player name label to follow player
    this.updatePlayerLabel();
    
    // Sync player position in multiplayer
    if (this.state.isMultiplayer) {
      this.syncPlayerPosition();
      this.sendGameState();
    }
    
    // Keep AI within bounds
    this.constrainAIToBounds();
    
    // Keep player within bounds
    this.constrainPlayerToBounds();
  }
  
  // Update player label to follow player sprite
  updatePlayerLabel() {
    if (this.player && this.playerNameLabel) {
      this.playerNameLabel.setPosition(this.player.x, this.player.y - 30);
    }
  }
  
  // Get player name for display
  getPlayerName() {
    // Get name from user data or default
    const gameData = this.scene.game?.gameData;
    const userData = gameData?.userData;
    
    if (userData && userData.username) {
      return userData.username;
    }
    
    // Fallback names
    return 'Player';
  }
  
  // Initialize multiplayer mode
  initializeMultiplayer(options) {
    this.state.isMultiplayer = true;
    this.state.matchId = options.matchId;
    this.state.playerId = options.playerId;
    this.state.currentPlayers = options.currentPlayers || 1;
    this.state.maxPlayers = options.maxPlayers || 2;
    this.socket = options.socket;
    
    console.log('TumbangPresoLogic: Multiplayer initialized:', {
      matchId: this.state.matchId,
      playerId: this.state.playerId,
      currentPlayers: this.state.currentPlayers,
      maxPlayers: this.state.maxPlayers
    });
    
    // Join socket room
    if (this.socket && this.state.matchId) {
      this.socket.emit('join-room', { matchId: this.state.matchId });
      console.log('TumbangPresoLogic: Joined socket room for match:', this.state.matchId);
    }
    
    // Set up socket listeners
    this.setupSocketListeners();
    
    // Fetch match data
    this.fetchCurrentMatchData();
  }
  
  // Fetch current match data from API
  async fetchCurrentMatchData() {
    if (!this.state.matchId) return;
    
    try {
      const response = await fetch(`/api/matches/${this.state.matchId}`);
      const data = await response.json();
      
      if (data.match) {
        this.state.currentPlayers = data.match.currentPlayers;
        this.state.maxPlayers = data.match.maxPlayers;
        this.state.matchReady = this.state.currentPlayers >= this.state.maxPlayers;
        
        console.log('TumbangPresoLogic: Match data updated:', {
          currentPlayers: this.state.currentPlayers,
          maxPlayers: this.state.maxPlayers,
          matchReady: this.state.matchReady
        });
      }
    } catch (error) {
      console.error('TumbangPresoLogic: Error fetching match data:', error);
    }
  }
  
  // Set up socket listeners for multiplayer events
  setupSocketListeners() {
    if (!this.socket) return;
    
    // Player movement
    this.socket.on('tumbang-preso-player-move', (data) => {
      this.updatePlayerPosition(data);
    });
    
    // Slipper thrown
    this.socket.on('tumbang-preso-slipper-thrown', (data) => {
      console.log('TumbangPresoLogic: Slipper thrown by', data.playerId);
    });
    
    // Game state sync
    this.socket.on('tumbang-preso-game-state', (data) => {
      this.syncGameState(data);
    });
    
    // Game end
    this.socket.on('tumbang-preso-game-end', (data) => {
      this.handleMultiplayerGameEnd(data);
    });
    
    // Match start
    this.socket.on('match-start', () => {
      console.log('TumbangPresoLogic: Match started');
      this.state.matchReady = true;
    });
    
    // Player joined/left
    this.socket.on('lobby-player-joined', (data) => {
      console.log('TumbangPresoLogic: Player joined:', data);
      this.fetchCurrentMatchData();
    });
  }
  
  // Update player position based on network data
  updatePlayerPosition(data) {
    const { playerId, position } = data;
    
    if (playerId === this.state.playerId) return;
    
    const playerSprite = this.allPlayers.get(playerId);
    const playerLabel = this.playerLabels.get(playerId);
    
    if (playerSprite) {
      playerSprite.setPosition(position.x, position.y);
    }
    
    if (playerLabel) {
      playerLabel.setPosition(position.x, position.y - 30);
    }
  }
  
  // Sync player position with other players
  syncPlayerPosition() {
    if (!this.socket || !this.state.matchId || !this.player) return;
    
    const now = Date.now();
    if (now - this.lastSyncTime < this.syncInterval) return;
    
    this.lastSyncTime = now;
    
    this.socket.emit('tumbang-preso-player-move', {
      matchId: this.state.matchId,
      position: { x: this.player.x, y: this.player.y }
    });
  }
  
  // Sync game state with other players
  syncGameState(data) {
    const { playerId, gameState } = data;
    
    if (playerId === this.state.playerId) return;
    
    // Apply game state from other player
    if (gameState.score !== undefined) {
      this.state.opponentScore = gameState.score;
    }
  }
  
  // Send game state to other players
  sendGameState() {
    if (!this.socket || !this.state.matchId) return;
    
    this.socket.emit('tumbang-preso-game-state', {
      matchId: this.state.matchId,
      gameState: {
        score: this.state.playerScore,
        round: this.state.currentRound,
        phase: this.state.gamePhase
      }
    });
  }
  
  // Handle multiplayer game end
  handleMultiplayerGameEnd(data) {
    console.log('TumbangPresoLogic: Game ended by player', data.playerId);
  }
  
  // Get all player IDs from match data
  getAllPlayerIds() {
    if (!this.scene.game || !this.scene.game.gameData) return [this.state.playerId];
    
    const matchData = this.scene.game.gameData.matchData;
    if (!matchData || !matchData.participants) {
      return [this.state.playerId];
    }
    
    return matchData.participants.map(p => p.userId);
  }
  
  // Get player name by ID
  getPlayerNameById(playerId) {
    if (!this.scene.game || !this.scene.game.gameData) return 'Player';
    
    const matchData = this.scene.game.gameData.matchData;
    if (!matchData || !matchData.participants) {
      return playerId === this.state.playerId ? this.getPlayerName() : 'Player';
    }
    
    const participant = matchData.participants.find(p => p.userId === playerId);
    if (participant && participant.user) {
      return participant.user.username || 'Player';
    }
    
    return playerId === this.state.playerId ? this.getPlayerName() : 'Player';
  }
  
  // CRITICAL FIX: Validate objects are still in scene before processing
  validateObjectsInScene() {
    const objects = [
      { name: 'player', obj: this.player },
      { name: 'aiPreso', obj: this.aiPreso },
      { name: 'can', obj: this.can }
    ];
    
    objects.forEach(({ name, obj }) => {
      if (obj && !this.scene.children.list.includes(obj)) {
        console.log(`⚠️ ${name} is not in scene display list - recreating!`);
        try {
          switch (name) {
            case 'player':
              this.recreatePlayer();
              break;
            case 'aiPreso':
              this.recreateAIPreso();
              break;
            case 'can':
              this.recreateCan();
              break;
          }
          console.log(`✅ ${name} recreated successfully`);
        } catch (error) {
          console.error(`❌ Error recreating ${name}:`, error);
        }
      }
    });
  }
  
  // Validate physics bodies during update to prevent errors
  validatePhysicsBodiesInUpdate() {
    const objects = [
      { name: 'player', obj: this.player },
      { name: 'aiPreso', obj: this.aiPreso },
      { name: 'can', obj: this.can }
    ];
    
    objects.forEach(({ name, obj }) => {
      if (obj && obj.body) {
        // CRITICAL FIX: Check for corrupted physics body
        if (typeof obj.body.update === 'undefined') {
          console.log(`⚠️ ${name} physics body corrupted during update, fixing...`);
          try {
            // Remove corrupted body
            obj.body = null;
            // Recreate physics body
            this.scene.physics.add.existing(obj);
            if (obj.body) {
              this.configurePhysicsBody(obj, name);
              console.log(`✅ ${name} physics body recreated successfully`);
            } else {
              console.error(`❌ Failed to recreate ${name} physics body`);
            }
          } catch (error) {
            console.error(`❌ Error recreating ${name} physics body:`, error);
          }
        }
      } else if (obj && !obj.body) {
        // Object exists but has no physics body
        console.log(`⚠️ ${name} missing physics body during update, adding...`);
        try {
          this.scene.physics.add.existing(obj);
          if (obj.body) {
            this.configurePhysicsBody(obj, name);
            console.log(`✅ ${name} physics body added successfully`);
          }
        } catch (error) {
          console.error(`❌ Error adding ${name} physics body:`, error);
        }
      }
    });
  }
  
  
  // Cleanup method
  destroy() {
    // Clear all UI elements
    this.clearGameUI();
    this.clearGameOverUI();
    
    // Clear game objects
    if (this.slippers) {
      this.slippers.clear(true, true);
    }
    
    // Remove update event listener
    if (this.scene && this.scene.events) {
      this.scene.events.off('update', this.update, this);
      console.log('✅ Update event listener removed');
    }
    
    // Remove input listeners
    this.scene.input.removeAllListeners('pointerdown');
    this.scene.input.removeAllListeners('pointermove');
    this.scene.input.removeAllListeners('pointerup');
  }
}
import Phaser from 'phaser';

class UIScene extends Phaser.Scene {
  constructor() {
    super({ key: 'UIScene' });
  }

  create() {
    // This scene will handle UI elements that need to be on top of the game
    // It will be created after the PlayScene and will overlay on top
    
    // Create UI container
    this.uiContainer = this.add.container(0, 0);
    
    // Create pause button
    this.createPauseButton();
    
    // Create chat panel (if needed)
    this.createChatPanel();
    
    // Create notification system
    this.createNotificationSystem();
  }

  createPauseButton() {
    const { width } = this.cameras.main;
    
    // Define fixed button dimensions for UI buttons
    const uiButtonSize = 40;
    
    // Pause button
    this.pauseButton = this.add.image(width - 50, 50, 'button')
      .setInteractive()
      .setDisplaySize(uiButtonSize, uiButtonSize)
      .setTint(0x666666);

    const pauseIcon = this.add.text(width - 50, 50, '⏸', {
      fontSize: '24px',
      fill: '#ffffff',
      fontFamily: 'Arial'
    }).setOrigin(0.5);

    this.pauseButton.on('pointerdown', () => {
      this.togglePause();
    });

    this.pauseButton.on('pointerover', () => {
      this.pauseButton.setTint(0x888888);
    });

    this.pauseButton.on('pointerout', () => {
      this.pauseButton.setTint(0x666666);
    });

    this.uiContainer.add([this.pauseButton, pauseIcon]);
  }

  createChatPanel() {
    const { width, height } = this.cameras.main;
    
    // Chat panel (initially hidden)
    this.chatPanel = this.add.container(width - 200, height - 150);
    this.chatPanel.setVisible(false);
    
    // Chat background
    const chatBg = this.add.rectangle(0, 0, 180, 100, 0x000000, 0.7);
    chatBg.setStrokeStyle(2, 0xffffff);
    
    // Chat messages container
    this.chatMessages = this.add.container(0, -30);
    
    // Chat input
    this.chatInput = this.add.dom(0, 30).createFromHTML(`
      <input type="text" placeholder="Type message..." style="
        width: 160px;
        padding: 5px;
        border: 1px solid #ccc;
        border-radius: 3px;
        background: rgba(255,255,255,0.9);
        color: #000;
        font-size: 12px;
      ">
    `);
    
    this.chatPanel.add([chatBg, this.chatMessages, this.chatInput]);
    this.uiContainer.add(this.chatPanel);
    
    // Chat toggle button
    this.chatToggle = this.add.image(width - 50, height - 50, 'button')
      .setInteractive()
      .setDisplaySize(uiButtonSize, uiButtonSize)
      .setTint(0x444444);

    const chatIcon = this.add.text(width - 50, height - 50, '💬', {
      fontSize: '16px',
      fill: '#ffffff',
      fontFamily: 'Arial'
    }).setOrigin(0.5);

    this.chatToggle.on('pointerdown', () => {
      this.toggleChat();
    });

    this.uiContainer.add([this.chatToggle, chatIcon]);
  }

  createNotificationSystem() {
    const { width } = this.cameras.main;
    
    // Notification container
    this.notifications = this.add.container(width / 2, 100);
    this.uiContainer.add(this.notifications);
  }

  togglePause() {
    const playScene = this.scene.get('PlayScene');
    if (playScene) {
      if (playScene.scene.isPaused()) {
        playScene.scene.resume();
        this.pauseButton.setTint(0x666666);
      } else {
        playScene.scene.pause();
        this.pauseButton.setTint(0xff0000);
        this.showPauseMenu();
      }
    }
  }

  showPauseMenu() {
    const { width, height } = this.cameras.main;
    
    // Pause overlay
    const pauseOverlay = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.5);
    
    // Pause menu
    const pauseMenu = this.add.container(width / 2, height / 2);
    
    // Define fixed button dimensions for pause menu
    const pauseButtonWidth = 180;
    const pauseButtonHeight = 45;
    
    // Resume button
    const resumeButton = this.add.image(0, -50, 'button')
      .setInteractive()
      .setDisplaySize(pauseButtonWidth, pauseButtonHeight);

    const resumeText = this.add.text(0, -50, 'RESUME', {
      fontSize: '24px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      fontStyle: 'bold'
    }).setOrigin(0.5);

    // Settings button
    const settingsButton = this.add.image(0, 0, 'button')
      .setInteractive()
      .setDisplaySize(pauseButtonWidth, pauseButtonHeight);

    const settingsText = this.add.text(0, 0, 'SETTINGS', {
      fontSize: '20px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      fontStyle: 'bold'
    }).setOrigin(0.5);

    // Quit button
    const quitButton = this.add.image(0, 50, 'button')
      .setInteractive()
      .setDisplaySize(pauseButtonWidth, pauseButtonHeight);

    const quitText = this.add.text(0, 50, 'QUIT GAME', {
      fontSize: '20px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      fontStyle: 'bold'
    }).setOrigin(0.5);

    pauseMenu.add([resumeButton, resumeText, settingsButton, settingsText, quitButton, quitText]);
    
    // Button interactions
    resumeButton.on('pointerdown', () => {
      this.togglePause();
      pauseOverlay.destroy();
      pauseMenu.destroy();
    });

    settingsButton.on('pointerdown', () => {
      this.showSettings();
      pauseOverlay.destroy();
      pauseMenu.destroy();
    });

    quitButton.on('pointerdown', () => {
      this.scene.start('MenuScene');
    });

    this.addButtonHoverEffect(resumeButton, resumeText);
    this.addButtonHoverEffect(settingsButton, settingsText);
    this.addButtonHoverEffect(quitButton, quitText);
  }

  addButtonHoverEffect(button, text) {
    button.on('pointerover', () => {
      button.setTint(0xcccccc);
      text.setScale(1.1);
    });

    button.on('pointerout', () => {
      button.clearTint();
      text.setScale(1);
    });
  }

  toggleChat() {
    this.chatPanel.setVisible(!this.chatPanel.visible);
  }

  addChatMessage(message, playerName = 'Player') {
    const messageText = this.add.text(0, this.chatMessages.list.length * 15, 
      `${playerName}: ${message}`, {
      fontSize: '12px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      wordWrap: { width: 160 }
    }).setOrigin(0, 0.5);

    this.chatMessages.add(messageText);
    
    // Limit chat messages
    if (this.chatMessages.list.length > 5) {
      const oldestMessage = this.chatMessages.list[0];
      oldestMessage.destroy();
    }
    
    // Auto-hide chat after 5 seconds
    this.time.delayedCall(5000, () => {
      this.chatPanel.setVisible(false);
    });
  }

  showNotification(message, type = 'info') {
    const colors = {
      info: 0x3498db,
      success: 0x2ecc71,
      warning: 0xf39c12,
      error: 0xe74c3c
    };

    const notification = this.add.container(0, this.notifications.list.length * 40);
    
    const bg = this.add.rectangle(0, 0, 300, 30, colors[type], 0.9);
    bg.setStrokeStyle(2, 0xffffff);
    
    const text = this.add.text(0, 0, message, {
      fontSize: '14px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      fontStyle: 'bold'
    }).setOrigin(0.5);

    notification.add([bg, text]);
    this.notifications.add(notification);
    
    // Animate notification
    notification.setScale(0);
    this.tweens.add({
      targets: notification,
      scaleX: 1,
      scaleY: 1,
      duration: 200,
      ease: 'Back.easeOut'
    });
    
    // Remove notification after 3 seconds
    this.time.delayedCall(3000, () => {
      this.tweens.add({
        targets: notification,
        scaleX: 0,
        scaleY: 0,
        duration: 200,
        ease: 'Back.easeIn',
        onComplete: () => {
          notification.destroy();
        }
      });
    });
  }

  showSettings() {
    const { width, height } = this.cameras.main;
    
    // Settings overlay
    const settingsOverlay = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.7);
    
    // Settings menu
    const settingsMenu = this.add.container(width / 2, height / 2);
    
    const settingsBg = this.add.rectangle(0, 0, 400, 300, 0x2c3e50, 0.9);
    settingsBg.setStrokeStyle(2, 0xffffff);
    
    const settingsTitle = this.add.text(0, -120, 'SETTINGS', {
      fontSize: '32px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      fontStyle: 'bold'
    }).setOrigin(0.5);
    
    // Volume slider
    const volumeLabel = this.add.text(-150, -60, 'Volume:', {
      fontSize: '18px',
      fill: '#ffffff',
      fontFamily: 'Arial'
    }).setOrigin(0, 0.5);
    
    const volumeSlider = this.add.rectangle(0, -60, 200, 20, 0x34495e);
    volumeSlider.setStrokeStyle(2, 0xffffff);
    volumeSlider.setInteractive();
    
    const volumeHandle = this.add.circle(0, -60, 10, 0x3498db);
    volumeHandle.setInteractive();
    
    // Close button
    const closeButton = this.add.image(150, -120, 'button')
      .setInteractive()
      .setDisplaySize(30, 30);

    const closeText = this.add.text(150, -120, '✕', {
      fontSize: '20px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      fontStyle: 'bold'
    }).setOrigin(0.5);

    settingsMenu.add([
      settingsBg, settingsTitle, volumeLabel, volumeSlider, volumeHandle, closeButton, closeText
    ]);
    
    closeButton.on('pointerdown', () => {
      settingsOverlay.destroy();
      settingsMenu.destroy();
    });
    
    this.addButtonHoverEffect(closeButton, closeText);
  }

  update() {
    // Update UI elements as needed
  }
}

export default UIScene;

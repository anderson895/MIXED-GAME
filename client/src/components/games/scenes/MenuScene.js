import Phaser from 'phaser';

class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
  }

  create() {
    const { width, height } = this.cameras.main;
    
    // Background
    this.add.image(width / 2, height / 2, 'background').setDisplaySize(width, height);
    
    // Game title
    const gameData = this.game.gameData;
    this.add.text(width / 2, height / 4, gameData?.gameName?.toUpperCase() || 'GAME', {
      fontSize: '48px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      stroke: '#000000',
      strokeThickness: 4
    }).setOrigin(0.5);

    // Match info
    if (gameData?.matchData) {
      this.add.text(width / 2, height / 3, `Match #${gameData.matchData.id.slice(-6)}`, {
        fontSize: '24px',
        fill: '#ffffff',
        fontFamily: 'Arial'
      }).setOrigin(0.5);

      this.add.text(width / 2, height / 3 + 40, 
        `Players: ${gameData.matchData.currentPlayers}/${gameData.matchData.maxPlayers}`, {
        fontSize: '18px',
        fill: '#ffffff',
        fontFamily: 'Arial'
      }).setOrigin(0.5);
    }

    // Menu buttons
    this.createMenuButtons(width, height);
    
    // Instructions
    this.createInstructions(width, height);
  }

  createMenuButtons(width, height) {
    const buttonY = height / 2;
    const buttonSpacing = 80;
    
    // Define fixed button dimensions
    const buttonWidth = 200;
    const buttonHeight = 50;

    // Start Game button
    const startButton = this.add.image(width / 2, buttonY, 'button')
      .setInteractive()
      .setDisplaySize(buttonWidth, buttonHeight);

    const startText = this.add.text(width / 2, buttonY, 'START GAME', {
      fontSize: '24px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      fontStyle: 'bold'
    }).setOrigin(0.5);

    // Practice Mode button
    const practiceButton = this.add.image(width / 2, buttonY + buttonSpacing, 'button')
      .setInteractive()
      .setDisplaySize(buttonWidth, buttonHeight);

    const practiceText = this.add.text(width / 2, buttonY + buttonSpacing, 'PRACTICE MODE', {
      fontSize: '20px',
      fill: '#ffffff',
      fontFamily: 'Arial',
      fontStyle: 'bold'
    }).setOrigin(0.5);

    // Button interactions
    this.addButtonHoverEffect(startButton, startText);
    this.addButtonHoverEffect(practiceButton, practiceText);

    // Button click handlers
    startButton.on('pointerdown', () => {
      this.scene.start('PlayScene');
    });

    practiceButton.on('pointerdown', () => {
      // Start practice mode
      this.scene.start('PlayScene', { practiceMode: true });
    });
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

    button.on('pointerdown', () => {
      button.setTint(0x999999);
    });

    button.on('pointerup', () => {
      button.clearTint();
    });
  }

  createInstructions(width, height) {
    const gameData = this.game.gameData;
    const gameName = gameData?.gameName;

    let instructions = [];
    
    switch (gameName) {
      case 'tumbang-preso':
        instructions = [
          'Use WASD or Arrow Keys to move',
          'Click to throw your slipper',
          'Knock down the can to score points',
          'Avoid being tagged by the "it" player'
        ];
        break;
      case 'patintero':
        instructions = [
          'Use WASD or Arrow Keys to move',
          'Cross the grid without being tagged',
          'Reach the other side to score',
          'Work with your team to win'
        ];
        break;
      case 'luksong-baka':
        instructions = [
          'Use SPACE or UP Arrow to jump',
          'Time your jumps to avoid obstacles',
          'Jump higher as the game progresses',
          'Last player standing wins'
        ];
        break;
      default:
        instructions = [
          'Use WASD or Arrow Keys to move',
          'Follow the on-screen instructions',
          'Have fun playing!'
        ];
    }

    const instructionY = height * 0.8;
    instructions.forEach((instruction, index) => {
      this.add.text(width / 2, instructionY + (index * 25), instruction, {
        fontSize: '16px',
        fill: '#ffffff',
        fontFamily: 'Arial',
        align: 'center'
      }).setOrigin(0.5);
    });
  }
}

export default MenuScene;

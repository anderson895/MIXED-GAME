import Phaser from 'phaser';

class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    // Create loading bar
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;
    
    // Loading bar background
    const progressBar = this.add.graphics();
    const progressBox = this.add.graphics();
    progressBox.fillStyle(0x222222, 0.8);
    progressBox.fillRoundedRect(width / 2 - 160, height / 2 - 25, 320, 50, 5);

    // Loading text
    const loadingText = this.make.text({
      x: width / 2,
      y: height / 2 - 50,
      text: 'Loading...',
      style: {
        font: '20px monospace',
        fill: '#ffffff'
      }
    });
    loadingText.setOrigin(0.5, 0.5);

    const percentText = this.make.text({
      x: width / 2,
      y: height / 2,
      text: '0%',
      style: {
        font: '18px monospace',
        fill: '#ffffff'
      }
    });
    percentText.setOrigin(0.5, 0.5);

    const assetText = this.make.text({
      x: width / 2,
      y: height / 2 + 50,
      text: '',
      style: {
        font: '18px monospace',
        fill: '#ffffff'
      }
    });
    assetText.setOrigin(0.5, 0.5);

    // Update loading bar
    this.load.on('progress', (value) => {
      percentText.setText(parseInt(value * 100) + '%');
      progressBar.clear();
      progressBar.fillStyle(0xffffff, 1);
      progressBar.fillRoundedRect(width / 2 - 150, height / 2 - 15, 300 * value, 30, 5);
    });

    this.load.on('fileprogress', (file) => {
      assetText.setText('Loading asset: ' + file.key);
    });

    this.load.on('complete', () => {
      progressBar.destroy();
      progressBox.destroy();
      loadingText.destroy();
      percentText.destroy();
      assetText.destroy();
    });

    // Load game assets based on game type
    this.loadGameAssets();
  }

  loadGameAssets() {
    const gameName = this.game.gameData?.gameName;
    
    // Common assets
    this.load.image('logo', '/assets/images/logo.png');
    this.load.image('button', '/assets/images/button.png');
    this.load.image('button-hover', '/assets/images/button-hover.png');
    
    // Load game-specific background and assets
    switch (gameName) {
      case 'tumbang-preso':
        this.load.image('background', '/assets/images/background-tumbang-preso.png');
        this.loadTumbangPresoAssets();
        break;
      case 'patintero':
        this.load.image('background', '/assets/images/background-patintero.png');
        this.loadPatinteroAssets();
        break;
      case 'luksong-baka':
        this.load.image('background', '/assets/images/background-luksong-baka.png');
        this.loadLuksongBakaAssets();
        break;
      default:
        this.load.image('background', '/assets/images/background.png');
        this.loadDefaultAssets();
    }
  }

  loadTumbangPresoAssets() {
    // Tumbang Preso specific assets
    this.load.image('player', '/assets/games/tumbang-preso/player.png');
    this.load.image('slipper', '/assets/games/tumbang-preso/slipper.png');
    this.load.image('can', '/assets/games/tumbang-preso/can.png');
    this.load.image('ground', '/assets/games/tumbang-preso/ground.png');
    this.load.spritesheet('player-walk', '/assets/games/tumbang-preso/player-walk.png', {
      frameWidth: 32,
      frameHeight: 32
    });
    this.load.spritesheet('player-throw', '/assets/games/tumbang-preso/player-throw.png', {
      frameWidth: 32,
      frameHeight: 32
    });
    this.load.spritesheet('can-fall', '/assets/games/tumbang-preso/can-fall.png', {
      frameWidth: 24,
      frameHeight: 32
    });
    this.load.image('particle', '/assets/games/tumbang-preso/particle.png');
    
    // AI Guard assets
    this.load.image('ai-guard', '/assets/games/tumbang-preso/ai-guard.png');
    // Load ai-guard-walk as single image first, then try spritesheet
    this.load.image('ai-guard-walk-single', '/assets/games/tumbang-preso/ai-guard-walk.png');
    // Try loading as spritesheet with different dimensions
    this.load.spritesheet('ai-guard-walk', '/assets/games/tumbang-preso/ai-guard-walk.png', {
      frameWidth: 32,
      frameHeight: 48
    });
    
  }

  loadPatinteroAssets() {
    // Patintero specific assets
    this.load.image('player', '/assets/games/patintero/player.png');
    this.load.image('defender', '/assets/games/patintero/defender.png');
    this.load.image('grid', '/assets/games/patintero/grid.png');
    this.load.image('line', '/assets/games/patintero/line.png');
    this.load.spritesheet('player-run', '/assets/games/patintero/player-run.png', {
      frameWidth: 32,
      frameHeight: 32
    });
  }

  loadLuksongBakaAssets() {
    // Luksong Baka specific assets
    this.load.image('player', '/assets/games/luksong-baka/player.png');
    this.load.image('obstacle', '/assets/games/luksong-baka/obstacle.png');
    this.load.image('ground', '/assets/games/luksong-baka/ground.png');
    this.load.spritesheet('player-jump', '/assets/games/luksong-baka/player-jump.png', {
      frameWidth: 32,
      frameHeight: 32
    });
  }

  loadDefaultAssets() {
    // Default game assets
    this.load.image('player', '/assets/games/default/player.png');
    this.load.image('ground', '/assets/games/default/ground.png');
  }

  create() {
    // Create animations
    this.createAnimations();
    
    // Start the menu scene
    this.scene.start('MenuScene');
  }

  createAnimations() {
    // Common animations that might be used across games
    // These will be created in each specific game scene as needed
  }
}

export default BootScene;

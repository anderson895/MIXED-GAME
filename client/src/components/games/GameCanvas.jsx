/* eslint-disable no-unused-vars */
import { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import Phaser from 'phaser';
import { motion } from 'framer-motion';

// Game scenes
import BootScene from './scenes/BootScene';
import MenuScene from './scenes/MenuScene';
import PlayScene from './scenes/PlayScene';
import UIScene from './scenes/UIScene';

const GameCanvas = forwardRef(({ gameId, gameName, matchData, onGameStateUpdate, socket }, ref) => {
  const gameRef = useRef(null);
  const phaserGameRef = useRef(null);

  useImperativeHandle(ref, () => ({
    updateGameState: (gameState) => {
      if (phaserGameRef.current) {
        const playScene = phaserGameRef.current.scene.getScene('PlayScene');
        if (playScene && playScene.updateGameState) {
          playScene.updateGameState(gameState);
        }
      }
    },
    getGameState: () => {
      if (phaserGameRef.current) {
        const playScene = phaserGameRef.current.scene.getScene('PlayScene');
        if (playScene && playScene.getGameState) {
          return playScene.getGameState();
        }
      }
      return null;
    }
  }));

  useEffect(() => {
    if (!gameRef.current) return;

    const config = {
      type: Phaser.AUTO,
      width: 800,
      height: 600,
      parent: gameRef.current,
      backgroundColor: '#2c3e50',
      physics: {
        default: 'arcade',
        arcade: {
          gravity: { y: 300 },
          debug: false
        }
      },
      scene: [BootScene, MenuScene, PlayScene, UIScene],
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        min: {
          width: 400,
          height: 300
        },
        max: {
          width: 1200,
          height: 900
        }
      },
      input: {
        activePointers: 3
      }
    };

    // Initialize Phaser game
    phaserGameRef.current = new Phaser.Game(config);

    // Pass game data to scenes
    phaserGameRef.current.gameData = {
      gameId,
      gameName,
      matchData: {
        ...matchData,
        socket: socket
      },
      onGameStateUpdate
    };

    return () => {
      if (phaserGameRef.current) {
        phaserGameRef.current.destroy(true);
        phaserGameRef.current = null;
      }
    };
  }, [gameId, gameName, matchData, onGameStateUpdate, socket]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5 }}
      className="relative"
    >
      <div
        ref={gameRef}
        className="w-full bg-gray-900 rounded-lg overflow-hidden"
        style={{ aspectRatio: '4/3' }}
        onMouseDown={(e) => {
          // Ensure mouse events reach the Phaser game
          if (gameRef.current && gameRef.current.children[0]) {
            gameRef.current.children[0].focus();
          }
        }}
      />
      
      {/* Game Overlay */}
      <div className="absolute top-4 left-4 right-4 flex justify-between items-start pointer-events-none">
        {/* Removed match ID and player count display */}
      </div>
    </motion.div>
  );
});

GameCanvas.displayName = 'GameCanvas';

export default GameCanvas;

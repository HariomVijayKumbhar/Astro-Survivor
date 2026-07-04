import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Pressable, StatusBar, Dimensions, Animated } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import Svg, { Defs, LinearGradient, RadialGradient, Stop, Path, Ellipse, Rect } from 'react-native-svg';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Game object sizes
const SHIP_SIZE = 60;
const ASTEROID_SIZE = 50;
const BULLET_WIDTH = 6;
const BULLET_HEIGHT = 20;

// Ship rendering boundaries
const MIN_X = 10;
const MAX_X = SCREEN_WIDTH - SHIP_SIZE - 10;
const SHIP_BOTTOM = 90; // Distance from bottom of screen
const MOVE_SPEED = 6; // px per tick while holding a side
const GAME_TICK_MS = 20; // single fixed tick driving asteroids + bullets

// Bullets
const BULLET_SPEED = 14; // px per tick
const FIRE_COOLDOWN_MS = 200;
const DESTROY_SCORE = 5; // bonus points for shooting down an asteroid
const PASS_SCORE = 1; // points for an asteroid that flies past uncaught

// Calculate the ship's Y coordinate (from top) to use for precise collision
const SHIP_Y = SCREEN_HEIGHT - SHIP_BOTTOM - SHIP_SIZE;

const DIFFICULTY_SETTINGS = {
  easy: { speed: 3, maxAsteroids: 2 },
  medium: { speed: 5, maxAsteroids: 4 },
  hard: { speed: 8, maxAsteroids: 6 },
};

const SpaceshipSVG = ({ width = 56, height = 56, thrusting = true }) => (
  <Svg width={width} height={height} viewBox="0 0 64 64">
    <Defs>
      <LinearGradient id="hullGrad" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0%" stopColor="#eef3ff" />
        <Stop offset="55%" stopColor="#aebdf5" />
        <Stop offset="100%" stopColor="#6b7bd6" />
      </LinearGradient>
      <LinearGradient id="stripeGrad" x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0%" stopColor="#00e5ff" />
        <Stop offset="100%" stopColor="#7c4dff" />
      </LinearGradient>
      <RadialGradient id="cockpitGrad" cx="35%" cy="30%" r="70%" fx="35%" fy="30%">
        <Stop offset="0%" stopColor="#e0feff" />
        <Stop offset="60%" stopColor="#3ee0ff" />
        <Stop offset="100%" stopColor="#0091b3" />
      </RadialGradient>
      <LinearGradient id="flameGrad" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0%" stopColor="#ffffff" />
        <Stop offset="30%" stopColor="#7cf0ff" />
        <Stop offset="100%" stopColor="#2b7fff" stopOpacity="0" />
      </LinearGradient>
    </Defs>

    <Path d="M20,42 L4,60 L18,54 L26,40 Z" fill="#2b2f4a" stroke="#00e5ff" strokeWidth="1" />
    <Path d="M44,42 L60,60 L46,54 L38,40 Z" fill="#2b2f4a" stroke="#00e5ff" strokeWidth="1" />

    <Path d="M32,2 C38,10 41,20 40,32 C40,40 37,48 32,54 C27,48 24,40 24,32 C23,20 26,10 32,2 Z" fill="url(#hullGrad)" stroke="#4a56a8" strokeWidth="1.2" />

    <Path d="M32,6 C34,16 34,40 32,52 C30,40 30,16 32,6 Z" fill="url(#stripeGrad)" opacity="0.85" />

    <Ellipse cx="32" cy="20" rx="6.5" ry="8.5" fill="url(#cockpitGrad)" stroke="#083a4a" strokeWidth="1" />
    <Ellipse cx="30" cy="16" rx="2" ry="2.6" fill="#ffffff" opacity="0.65" />

    <Rect x="22" y="46" width="4" height="8" rx="1.5" fill="#1a1e33" stroke="#00e5ff" strokeWidth="0.8" />
    <Rect x="38" y="46" width="4" height="8" rx="1.5" fill="#1a1e33" stroke="#00e5ff" strokeWidth="0.8" />

    {thrusting && (
      <>
        <Ellipse cx="24" cy="58" rx="2.2" ry="7" fill="url(#flameGrad)" />
        <Ellipse cx="40" cy="58" rx="2.2" ry="7" fill="url(#flameGrad)" />
        <Ellipse cx="32" cy="56" rx="3" ry="10" fill="url(#flameGrad)" />
      </>
    )}
  </Svg>
);

// Rocky asteroid, styled to match the ship's gradient/glow aesthetic
const AsteroidSVG = ({ size = 50 }) => (
  <Svg width={size} height={size} viewBox="0 0 64 64">
    <Defs>
      <RadialGradient id="astGrad" cx="35%" cy="30%" r="70%" fx="35%" fy="30%">
        <Stop offset="0%" stopColor="#9a9aa8" />
        <Stop offset="55%" stopColor="#5f5f6e" />
        <Stop offset="100%" stopColor="#2b2b35" />
      </RadialGradient>
    </Defs>

    <Path
      d="M32,4 C42,3 54,10 59,20 C63,29 60,40 53,48
         C46,56 34,62 23,59 C12,56 4,45 4,33
         C4,21 13,7 24,5 C27,4.5 29.5,4.2 32,4 Z"
      fill="url(#astGrad)"
      stroke="#17171c"
      strokeWidth="1.5"
    />

    <Ellipse cx="22" cy="20" rx="5.5" ry="4.5" fill="#17171c" opacity="0.45" />
    <Ellipse cx="42" cy="30" rx="6.5" ry="5.5" fill="#17171c" opacity="0.4" />
    <Ellipse cx="28" cy="45" rx="4.5" ry="3.5" fill="#17171c" opacity="0.35" />
    <Ellipse cx="46" cy="16" rx="3" ry="2.5" fill="#17171c" opacity="0.3" />
    <Ellipse cx="20" cy="16" rx="3" ry="2.2" fill="#ffffff" opacity="0.15" />
  </Svg>
);

// Glowing laser bolt fired from the ship
const BulletSVG = () => (
  <Svg width={BULLET_WIDTH} height={BULLET_HEIGHT} viewBox="0 0 12 40">
    <Defs>
      <LinearGradient id="bulletGrad" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0%" stopColor="#ffffff" />
        <Stop offset="40%" stopColor="#7cf0ff" />
        <Stop offset="100%" stopColor="#00b3d9" />
      </LinearGradient>
    </Defs>
    <Rect x="3" y="0" width="6" height="40" rx="3" fill="url(#bulletGrad)" />
  </Svg>
);

// Twinkling starfield background, pure Animated API — no extra deps
const StarField = ({ count = 45 }) => {
  const stars = useRef(
    Array.from({ length: count }, () => ({
      x: Math.random() * SCREEN_WIDTH,
      y: Math.random() * SCREEN_HEIGHT,
      r: Math.random() * 1.8 + 0.6,
      opacity: new Animated.Value(Math.random()),
      delay: Math.random() * 3000,
      duration: 1500 + Math.random() * 2000,
    }))
  ).current;

  useEffect(() => {
    const loops = stars.map(s =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(s.opacity, {
            toValue: 1,
            duration: s.duration,
            delay: s.delay,
            useNativeDriver: true,
          }),
          Animated.timing(s.opacity, {
            toValue: 0.15,
            duration: s.duration,
            useNativeDriver: true,
          }),
        ])
      )
    );
    loops.forEach(l => l.start());
    return () => loops.forEach(l => l.stop());
  }, [stars]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {stars.map((s, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: s.x,
            top: s.y,
            width: s.r * 2,
            height: s.r * 2,
            borderRadius: s.r,
            backgroundColor: '#ffffff',
            opacity: s.opacity,
          }}
        />
      ))}
    </View>
  );
};

// Soft ambient glow blobs for a modern nebula backdrop
const NebulaGlow = () => (
  <View style={StyleSheet.absoluteFill} pointerEvents="none">
    <View style={[styles.glowBlob, { backgroundColor: '#7c4dff', top: -80, left: -60, opacity: 0.18 }]} />
    <View style={[styles.glowBlob, { backgroundColor: '#00e5ff', bottom: -100, right: -70, opacity: 0.14 }]} />
  </View>
);

export default function App() {
  const [score, setScore] = useState(0);
  const [gameStarted, setGameStarted] = useState(false);
  const [shipX, setShipX] = useState((SCREEN_WIDTH - SHIP_SIZE) / 2);
  const [gameObjects, setGameObjects] = useState({ asteroids: [], bullets: [] });
  const [gameOver, setGameOver] = useState(false);
  const [highScore, setHighScore] = useState(0);
  const [difficulty, setDifficulty] = useState('medium');
  const [movingDirection, setMovingDirection] = useState(null); // 'left', 'right', or null

  const [asteroidSpeed, setAsteroidSpeed] = useState(DIFFICULTY_SETTINGS['medium'].speed);
  const [maxAsteroids, setMaxAsteroids] = useState(DIFFICULTY_SETTINGS['medium'].maxAsteroids);

  const gameLoopRef = useRef(null);
  const moveIntervalRef = useRef(null);
  const fireIntervalRef = useRef(null);
  const shipXRef = useRef(shipX);
  const lastFireRef = useRef(0);

  // Keep the ref in sync without forcing the game loop below to restart
  useEffect(() => {
    shipXRef.current = shipX;
  }, [shipX]);

  useEffect(() => {
    const loadHighScore = async () => {
      try {
        const stored = await SecureStore.getItemAsync('HIGH_SCORE');
        if (stored !== null) setHighScore(parseInt(stored, 10));
      } catch (e) {
        console.warn('Failed to load high score', e);
      }
    };
    loadHighScore();
  }, []);

  useEffect(() => {
    if (gameOver) {
      const saveHighScore = async () => {
        if (score > highScore) {
          try {
            await SecureStore.setItemAsync('HIGH_SCORE', String(score));
            setHighScore(score);
          } catch (e) {
            console.warn('Failed to save high score', e);
          }
        }
      };
      saveHighScore();
    }
  }, [gameOver, score, highScore]);

  const generateAsteroid = (yOffset = 0) => {
    const id = Date.now() + Math.random();
    const x = Math.random() * (SCREEN_WIDTH - ASTEROID_SIZE - 20) + 10;
    return { id, x, y: -ASTEROID_SIZE - yOffset };
  };

  const handleStartGame = () => {
    const settings = DIFFICULTY_SETTINGS[difficulty];
    setAsteroidSpeed(settings.speed);
    setMaxAsteroids(settings.maxAsteroids);
    setGameStarted(true);
    setScore(0);
    setShipX((SCREEN_WIDTH - SHIP_SIZE) / 2);
    setGameOver(false);

    // Stagger the initial batch vertically so they don't all appear stacked
    const initialAsteroids = Array.from({ length: settings.maxAsteroids }, (_, i) =>
      generateAsteroid(i * 140)
    );
    setGameObjects({ asteroids: initialAsteroids, bullets: [] });
  };

  const moveLeft = () => setShipX(prev => Math.max(MIN_X, prev - MOVE_SPEED));
  const moveRight = () => setShipX(prev => Math.min(MAX_X, prev + MOVE_SPEED));

  // Continuous movement while a side of the screen is held down
  useEffect(() => {
    if (!gameStarted || gameOver || !movingDirection) {
      clearInterval(moveIntervalRef.current);
      return;
    }
    moveIntervalRef.current = setInterval(() => {
      if (movingDirection === 'left') moveLeft();
      else if (movingDirection === 'right') moveRight();
    }, 16);

    return () => clearInterval(moveIntervalRef.current);
  }, [movingDirection, gameStarted, gameOver]);

  const fireBullet = () => {
    if (!gameStarted || gameOver) return;
    const now = Date.now();
    if (now - lastFireRef.current < FIRE_COOLDOWN_MS) return;
    lastFireRef.current = now;

    setGameObjects(prev => ({
      ...prev,
      bullets: [
        ...prev.bullets,
        {
          id: now + Math.random(),
          x: shipXRef.current + SHIP_SIZE / 2 - BULLET_WIDTH / 2,
          y: SHIP_Y,
        },
      ],
    }));
  };

  const handleFireIn = () => {
    fireBullet(); // fire immediately on tap
    fireIntervalRef.current = setInterval(fireBullet, FIRE_COOLDOWN_MS);
  };
  const handleFireOut = () => clearInterval(fireIntervalRef.current);

  const handleBackToMenu = async () => {
    clearInterval(gameLoopRef.current);
    clearInterval(moveIntervalRef.current);
    clearInterval(fireIntervalRef.current);

    if (score > highScore) {
      try {
        await SecureStore.setItemAsync('HIGH_SCORE', String(score));
        setHighScore(score);
      } catch (e) {
        console.warn('Failed to save high score', e);
      }
    }

    setMovingDirection(null);
    setGameObjects({ asteroids: [], bullets: [] });
    setGameOver(false);
    setGameStarted(false);
    setScore(0);
  };

  const checkShipCollision = asteroid => {
    const margin = 10;
    const shipRect = {
      x: shipXRef.current + margin,
      y: SHIP_Y + margin,
      width: SHIP_SIZE - 2 * margin,
      height: SHIP_SIZE - 2 * margin,
    };
    const astRect = {
      x: asteroid.x + margin,
      y: asteroid.y + margin,
      width: ASTEROID_SIZE - 2 * margin,
      height: ASTEROID_SIZE - 2 * margin,
    };
    return !(
      shipRect.x + shipRect.width < astRect.x ||
      shipRect.x > astRect.x + astRect.width ||
      shipRect.y + shipRect.height < astRect.y ||
      shipRect.y > astRect.y + astRect.height
    );
  };

  const checkBulletCollision = (bullet, asteroid) => {
    const margin = 8; // slightly forgiving asteroid hitbox
    const bulletRect = { x: bullet.x, y: bullet.y, width: BULLET_WIDTH, height: BULLET_HEIGHT };
    const astRect = {
      x: asteroid.x + margin,
      y: asteroid.y + margin,
      width: ASTEROID_SIZE - 2 * margin,
      height: ASTEROID_SIZE - 2 * margin,
    };
    return !(
      bulletRect.x + bulletRect.width < astRect.x ||
      bulletRect.x > astRect.x + astRect.width ||
      bulletRect.y + bulletRect.height < astRect.y ||
      bulletRect.y > astRect.y + astRect.height
    );
  };

  // Single fixed-tick loop: moves asteroids + bullets, handles all collisions and respawns
  useEffect(() => {
    if (!gameStarted || gameOver) return;

    gameLoopRef.current = setInterval(() => {
      setGameObjects(prev => {
        let bullets = prev.bullets
          .map(b => ({ ...b, y: b.y - BULLET_SPEED }))
          .filter(b => b.y + BULLET_HEIGHT > 0);

        let asteroids = prev.asteroids.map(a => ({ ...a, y: a.y + asteroidSpeed }));

        // Ship collision ends the game immediately
        const shipHit = asteroids.some(a => checkShipCollision(a));
        if (shipHit) {
          setGameOver(true);
          setGameStarted(false);
          clearInterval(gameLoopRef.current);
          return prev; // freeze state at moment of impact
        }

        // Bullet vs asteroid collisions
        const destroyedAsteroidIds = new Set();
        const destroyedBulletIds = new Set();
        for (const b of bullets) {
          if (destroyedBulletIds.has(b.id)) continue;
          for (const a of asteroids) {
            if (destroyedAsteroidIds.has(a.id)) continue;
            if (checkBulletCollision(b, a)) {
              destroyedAsteroidIds.add(a.id);
              destroyedBulletIds.add(b.id);
              break;
            }
          }
        }

        if (destroyedBulletIds.size > 0) {
          bullets = bullets.filter(b => !destroyedBulletIds.has(b.id));
        }

        // Remove destroyed + off-screen asteroids, tally scores, respawn to keep count topped up
        let passedCount = 0;
        const survivors = [];
        for (const a of asteroids) {
          if (destroyedAsteroidIds.has(a.id)) continue;
          if (a.y > SCREEN_HEIGHT) {
            passedCount += 1;
            continue;
          }
          survivors.push(a);
        }

        while (survivors.length < maxAsteroids) {
          survivors.push(generateAsteroid());
        }

        const scoreGain = destroyedAsteroidIds.size * DESTROY_SCORE + passedCount * PASS_SCORE;
        if (scoreGain > 0) setScore(s => s + scoreGain);

        return { asteroids: survivors, bullets };
      });
    }, GAME_TICK_MS);

    return () => clearInterval(gameLoopRef.current);
  }, [gameStarted, gameOver, asteroidSpeed, maxAsteroids]);

  const rotationAngle = movingDirection === 'left' ? '-18deg' : movingDirection === 'right' ? '18deg' : '0deg';

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <NebulaGlow />
      <StarField />

      {/* Top Header Section */}
      <View style={styles.header}>
        <Text style={styles.title}>SPACE ESCAPE</Text>
        <Text style={styles.subtitle}>RUNNER</Text>

        <View style={styles.scoreBoard}>
          <Text style={styles.scoreLabel}>CURRENT SCORE</Text>
          <Text style={styles.scoreNumber}>{score}</Text>
          <View style={styles.divider} />
          <Text style={styles.highScore}>★ HIGH SCORE  {highScore}</Text>
        </View>
      </View>

      {/* Main Game Area */}
      <View style={styles.gameArea}>
        {gameStarted && (
          <View style={[styles.spaceship, { left: shipX, bottom: SHIP_BOTTOM, transform: [{ rotate: rotationAngle }] }]}>
            <SpaceshipSVG width={SHIP_SIZE} height={SHIP_SIZE} thrusting={true} />
          </View>
        )}

        {gameStarted && gameObjects.asteroids.map(a => (
          <View key={a.id} style={[styles.asteroid, { left: a.x, top: a.y }]}>
            <AsteroidSVG size={ASTEROID_SIZE} />
          </View>
        ))}

        {gameStarted && gameObjects.bullets.map(b => (
          <View key={b.id} style={[styles.bullet, { left: b.x, top: b.y }]}>
            <BulletSVG />
          </View>
        ))}

        {/* Tap-and-hold zones: touch left half to move left, right half to move right */}
        {gameStarted && !gameOver && (
          <>
            <Pressable
              style={({ pressed }) => [styles.touchZone, styles.touchZoneLeft, pressed && styles.touchZoneActive]}
              onPressIn={() => setMovingDirection('left')}
              onPressOut={() => setMovingDirection(prev => (prev === 'left' ? null : prev))}
            >
              <Text style={styles.touchZoneArrow}>‹</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.touchZone, styles.touchZoneRight, pressed && styles.touchZoneActive]}
              onPressIn={() => setMovingDirection('right')}
              onPressOut={() => setMovingDirection(prev => (prev === 'right' ? null : prev))}
            >
              <Text style={styles.touchZoneArrow}>›</Text>
            </Pressable>
            <View style={styles.centerDivider} />

            {/* Fire button — sits above the touch zones, hold to auto-fire */}
            <Pressable
              style={({ pressed }) => [styles.fireButton, pressed && styles.fireButtonActive]}
              onPressIn={handleFireIn}
              onPressOut={handleFireOut}
              hitSlop={10}
            >
              <Text style={styles.fireButtonText}>FIRE</Text>
            </Pressable>

            {/* Back button — exits the run and returns to the menu */}
            <Pressable
              style={({ pressed }) => [styles.backButton, pressed && styles.backButtonActive]}
              onPress={handleBackToMenu}
              hitSlop={10}
            >
              <Text style={styles.backButtonText}>‹ MENU</Text>
            </Pressable>
          </>
        )}
      </View>

      {/* Start / Difficulty Screen Overlay */}
      {!gameStarted && !gameOver && (
        <View style={styles.menuOverlay}>
          <View style={styles.spaceshipDemo}>
            <SpaceshipSVG width={84} height={84} thrusting={true} />
          </View>
          <Text style={styles.difficultyLabel}>SELECT DIFFICULTY</Text>
          <View style={styles.difficultyContainer}>
            {['easy', 'medium', 'hard'].map(level => (
              <TouchableOpacity
                key={level}
                style={[styles.difficultyButton, difficulty === level && styles.difficultyButtonActive]}
                onPress={() => setDifficulty(level)}
                activeOpacity={0.8}
              >
                <Text style={[styles.difficultyButtonText, difficulty === level && styles.difficultyButtonTextActive]}>
                  {level.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={styles.startButton} onPress={handleStartGame} activeOpacity={0.85}>
            <Text style={styles.startButtonText}>START MISSION</Text>
          </TouchableOpacity>
          <Text style={styles.instructionHint}>Hold left / right to move · hold FIRE to shoot</Text>
        </View>
      )}

      {/* Game Over Overlay */}
      {gameOver && (
        <View style={styles.menuOverlay}>
          <Text style={{ fontSize: 72, marginBottom: 16 }}>💥</Text>
          <Text style={styles.gameOverText}>GAME OVER</Text>
          <Text style={styles.finalScore}>Final Score: {score}</Text>
          <TouchableOpacity style={styles.startButton} onPress={handleStartGame} activeOpacity={0.85}>
            <Text style={styles.startButtonText}>PLAY AGAIN</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.backToMenuLink} onPress={handleBackToMenu} activeOpacity={0.7}>
            <Text style={styles.backToMenuLinkText}>‹ Back to Menu</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050414',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 50,
  },
  glowBlob: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
  },
  header: {
    width: '100%',
    alignItems: 'center',
    zIndex: 10,
  },
  title: {
    fontSize: 30,
    fontWeight: '900',
    color: '#00E5FF',
    letterSpacing: 4,
    textShadowColor: 'rgba(0,229,255,0.6)',
    textShadowRadius: 12,
    textShadowOffset: { width: 0, height: 0 },
  },
  subtitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#7C4DFF',
    letterSpacing: 8,
    marginBottom: 18,
  },
  scoreBoard: {
    alignItems: 'center',
    backgroundColor: 'rgba(124,77,255,0.08)',
    paddingVertical: 18,
    paddingHorizontal: 24,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(0,229,255,0.35)',
    width: '85%',
  },
  scoreLabel: {
    fontSize: 12,
    color: '#8E8EA8',
    letterSpacing: 3,
    fontWeight: '600',
  },
  scoreNumber: {
    fontSize: 46,
    fontWeight: '900',
    color: '#FFFFFF',
    marginTop: 4,
  },
  divider: {
    width: '60%',
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.12)',
    marginVertical: 10,
  },
  highScore: {
    fontSize: 14,
    color: '#FFD700',
    fontWeight: '700',
    letterSpacing: 1,
  },
  gameArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1,
  },
  spaceship: {
    position: 'absolute',
    width: SHIP_SIZE,
    height: SHIP_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
  },
  asteroid: {
    position: 'absolute',
    width: ASTEROID_SIZE,
    height: ASTEROID_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 4,
  },
  bullet: {
    position: 'absolute',
    width: BULLET_WIDTH,
    height: BULLET_HEIGHT,
    zIndex: 4,
  },
  touchZone: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: SCREEN_WIDTH / 2,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 40,
    zIndex: 3,
  },
  touchZoneLeft: {
    left: 0,
  },
  touchZoneRight: {
    right: 0,
  },
  touchZoneActive: {
    backgroundColor: 'rgba(0,229,255,0.06)',
  },
  touchZoneArrow: {
    fontSize: 30,
    color: 'rgba(0,229,255,0.35)',
    fontWeight: '900',
  },
  centerDivider: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    zIndex: 2,
  },
  fireButton: {
    position: 'absolute',
    bottom: 30,
    right: 24,
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255,59,107,0.18)',
    borderWidth: 2,
    borderColor: '#FF3B6B',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 6,
    shadowColor: '#FF3B6B',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 10,
  },
  fireButtonActive: {
    backgroundColor: 'rgba(255,59,107,0.4)',
    transform: [{ scale: 0.94 }],
  },
  fireButtonText: {
    color: '#FF3B6B',
    fontWeight: '900',
    fontSize: 13,
    letterSpacing: 1,
  },
  backButton: {
    position: 'absolute',
    top: 16,
    left: 16,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    zIndex: 6,
  },
  backButtonActive: {
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  backButtonText: {
    color: '#E0E0F0',
    fontWeight: '800',
    fontSize: 12,
    letterSpacing: 1,
  },
  menuOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(5,4,20,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  spaceshipDemo: {
    marginBottom: 36,
  },
  difficultyLabel: {
    color: '#FFF',
    fontSize: 15,
    marginBottom: 16,
    fontWeight: '700',
    letterSpacing: 3,
  },
  difficultyContainer: {
    flexDirection: 'row',
    marginBottom: 36,
  },
  difficultyButton: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 24,
    marginHorizontal: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  difficultyButtonActive: {
    backgroundColor: 'rgba(0,229,255,0.15)',
    borderColor: '#00E5FF',
    shadowColor: '#00E5FF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
  },
  difficultyButtonText: {
    color: '#8E8EA8',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
  },
  difficultyButtonTextActive: {
    color: '#00E5FF',
  },
  startButton: {
    backgroundColor: '#00E5FF',
    paddingVertical: 18,
    paddingHorizontal: 54,
    borderRadius: 32,
    shadowColor: '#00E5FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 14,
    elevation: 8,
  },
  startButtonText: {
    color: '#050414',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  instructionHint: {
    marginTop: 22,
    color: 'rgba(255,255,255,0.4)',
    fontSize: 12,
    letterSpacing: 0.5,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  gameOverText: {
    fontSize: 42,
    color: '#FF3B6B',
    fontWeight: '900',
    marginBottom: 10,
    letterSpacing: 3,
    textShadowColor: 'rgba(255,59,107,0.6)',
    textShadowRadius: 12,
    textShadowOffset: { width: 0, height: 0 },
  },
  finalScore: {
    fontSize: 24,
    color: '#FFF',
    marginBottom: 36,
    fontWeight: '600',
  },
  backToMenuLink: {
    marginTop: 18,
  },
  backToMenuLinkText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
    letterSpacing: 0.5,
  },
});
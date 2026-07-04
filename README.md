# Space Escape Runner 🚀

A fast-paced, 2D arcade shooter and dodging game built with React Native and Expo. Pilot a sleek spaceship, dodge incoming asteroids, shoot them down for extra points, and compete for the highest score!

## ✨ Features
- **Smooth 2D Gameplay**: Single fixed-tick game loop for consistent physics and bullet rendering.
- **Custom SVG Graphics**: Visually striking Spaceship, Asteroids, and Bullets built natively using `react-native-svg`.
- **Shooting Mechanics**: Shoot down incoming asteroids to earn bonus points.
- **Responsive Controls**: Intuitive touch-and-hold control zones on the left/right screen edges for easy mobile play.
- **Dynamic Difficulty**: Easy, Medium, and Hard settings adjust asteroid density and speed.
- **High Score Persistence**: Locally saves your best score via `expo-secure-store`.

## 🛠️ Technologies
- [React Native](https://reactnative.dev/)
- [Expo](https://expo.dev/) (SDK 57)
- [react-native-svg](https://github.com/software-mansion/react-native-svg)

---

## 🚀 Getting Started

### Prerequisites
Before you begin, ensure you have the following installed on your machine:
- **[Node.js](https://nodejs.org/en/)**: version 18.0.0 or newer.
- **[Git](https://git-scm.com/)**

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/HariomVijayKumbhar/SpaceEscapeRunner.git
   cd SpaceEscapeRunner
   ```

2. **Install dependencies:**
   Run the following command in the project directory to install all the required packages:
   ```bash
   npm install
   ```

### Running the Game

Start the Expo development server:
```bash
npx expo start
```

Once the server is running, you can open the app in several ways:
- **On a physical device**: Download the **Expo Go** app on your iOS or Android device, and scan the QR code that appears in your terminal.
- **On an Android Emulator**: Press `a` in the terminal (requires Android Studio to be installed and running).
- **On an iOS Simulator**: Press `i` in the terminal (requires Xcode, Mac only).

---

## 🎮 How to Play
1. Tap **Select Difficulty** to choose your challenge (Easy, Medium, or Hard).
2. Tap **START MISSION**.
3. **Move**: Press and hold the left or right edges of the screen to steer the ship.
4. **Shoot**: Press and hold the **FIRE** button to shoot lasers at asteroids.
   - Shooting an asteroid: +5 Points
   - Dodging an asteroid: +1 Point
5. **Survive**: Don't let your ship hit any asteroids, or the game ends!

## 📜 License
This project is open-source and available under the [MIT License](LICENSE).

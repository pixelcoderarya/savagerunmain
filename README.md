# Savage Run

**Savage Run** is an immersive, high-stakes 3D Endless Runner game built with HTML5, Javascript, and Three.js. Navigate thrilling environments, dodge procedurally generated obstacles, outrun the predatory threat that stalks your every move, and swing seamlessly across deadly pits.
 
## Features

- **Dynamic Environments**: Explore varying terrains such as Jungles, Ruins, and Urban landscapes. 
- **Intelligent AI Predator**: An adaptive predator hunts you down—its speed scales with the game's duration. 
- **Tunnel & Gap Navigation**: Dive through intricate tunnels and swing over gaps with hanging ropes.
- **Pulse-Pounding Audio**: Immersive proximity-based predator heartbeats, growls, and player breathing effects using the Web Audio API.
- **Cinematic Camera**: Smooth follow camera perfectly adapts to tunnels, drops dynamically, and reacts to predator proximity with cinematic shakes.
- **Powerups & Stamina Management**: Use speed boosts and invisibility while heavily managing your stamina over the course of the run.

## Controls

- **Move Left/Right**: `A` / `D` or `Left Arrow` / `Right Arrow`
- **Jump**: `Space`, `W`, or `Up Arrow`
- **Slide**: `S` or `Down Arrow`
- **Sprint**: Hold `Shift`
- **Use Powerup**: `E` or `Enter`

## Running Locally

To run the game locally on your machine, simply download the repository and serve it using a local development server to bypass CORS issues for audio/textures. 

If you have Node.js installed, you can simply run:
```bash
npm install
npm run dev
```
Then navigate to the URL provided by the development server to start your run!

## Tech Stack
- Frontend: HTML5 & Vanilla CSS
- Scripting: Vanilla Javascript (ES6+)
- Rendering: Three.js
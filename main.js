// ===== SAVAGE RUN — Main Game Engine =====

class SavageRun {
    constructor() {
        this.state = 'loading'; // loading, menu, intro, playing, gameover
        this.selectedMap = 'jungle';
        this.goalDistance = 400;

        // Three.js core
        this.canvas = document.getElementById('gameCanvas');
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: false
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;
        this.renderer.outputEncoding = THREE.sRGBEncoding;

        this.scene = new THREE.Scene();

        this.camera = new THREE.PerspectiveCamera(
            65,
            window.innerWidth / window.innerHeight,
            0.1,
            200
        );

        // Systems
        this.cameraCtrl = new CameraController(this.camera);
        this.world = new WorldGenerator(this.scene);
        this.obstacles = new ObstacleManager(this.scene);
        this.particles = new ParticleSystem(this.scene);
        this.powerups = new PowerupManager(this.scene);
        this.player = new Player(this.scene);
        this.predator = new Predator(this.scene);
        this.ui = new UIManager();
        this.pathGrid = null;

        // Particle sub-systems
        this.speedTrail = null;
        this.pathGlow = null;
        this.dangerAura = null;

        // Timing
        this.clock = new THREE.Clock();
        this.elapsed = 0;
        this.pathRecalcTimer = 0;
        this.pathRecalcInterval = 0.5;
        this.currentPath = [];

        // Audio timing
        this.heartbeatTimer = 0;
        this.breathTimer = 0;
        this.growlTimer = 0;

        // Difficulty
        this.difficulty = 1;
        this.hitCount = 0;
        this.maxHits = 3;

        // Setup
        Input.init();
        AudioManager.init();
        this._setupEventListeners();
        this._setupUICallbacks();
        this._load();
    }

    _setupEventListeners() {
        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });

        // Resume audio on click (browser policy)
        window.addEventListener('click', () => AudioManager.resume(), { once: true });
        window.addEventListener('keydown', () => AudioManager.resume(), { once: true });
    }

    _setupUICallbacks() {
        this.ui.onStart = (map) => {
            this.selectedMap = map;
            this._startGame();
        };
        this.ui.onRetry = () => {
            this._startGame();
        };
        this.ui.onMenu = () => {
            this._showMenu();
        };
    }

    async _load() {
        const steps = [
            ['Preparing renderer...', 0.1],
            ['Loading environments...', 0.3],
            ['Initializing pathfinding...', 0.5],
            ['Setting up AI...', 0.7],
            ['Preparing audio...', 0.85],
            ['Ready!', 1.0]
        ];

        for (const [text, progress] of steps) {
            this.ui.setLoadingProgress(progress, text);
            await this._delay(300);
        }

        await this._delay(400);
        this.ui.hideLoading();
        this._showMenu();
        this._animate();
    }

    _delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    _showMenu() {
        this.state = 'menu';
        this.scene.background = new THREE.Color(0x0a0a0f);
        this.scene.fog = null;
        this.ui.showMenu();

        // Clean up any previous game
        this._cleanup();
    }

    _startGame() {
        AudioManager.resume();
        this.state = 'intro';
        this.hitCount = 0;
        this.difficulty = 1;

        // Cleanup previous
        this._cleanup();

        // Setup world
        this.world.setMap(this.selectedMap);
        this.world.setupEnvironment();
        this.world.createGoal(-this.goalDistance);

        // Setup pathfinding grid
        const gridWidth = 12; // Match track width
        const gridDepth = this.goalDistance + 100;
        this.pathGrid = new PathfindingGrid(gridWidth, gridDepth, 1.5);
        this.world.setPathGrid(this.pathGrid);

        // Setup player
        this.player.reset(new THREE.Vector3(0, 0, 0));

        // Setup predator (starts close behind for immediate tension)
        this.predator.reset(new THREE.Vector3(0, 0, 10));

        // Generate initial world chunks and obstacles
        this.world.update(0);
        this.obstacles.generateAhead(0, this.selectedMap, this.difficulty);

        // Setup particle systems
        this.speedTrail = this.particles.createSpeedTrail();
        this.pathGlow = this.particles.createPathGlow();
        this.dangerAura = this.particles.createDangerAura();
        this.particles.createEnvironmentParticles(this.selectedMap);

        // Initial path calculation
        this._recalcPath();

        // Start audio
        AudioManager.startAmbient(this.selectedMap);

        // Show intro
        this.ui.showIntro();
        this.cameraCtrl.startIntro(
            this.player.getWorldPosition(),
            this.predator.getPosition()
        );

        // Transition to playing after intro
        setTimeout(() => {
            if (this.state === 'intro') {
                this.state = 'playing';
                this.ui.showHUD();
                this.clock.start();
            }
        }, 5000);
    }

    _cleanup() {
        this.world.clear();
        this.obstacles.clear();
        this.particles.dispose();
        this.powerups.clear();
        AudioManager.stopAmbient();
        this.currentPath = [];
        this.speedTrail = null;
        this.pathGlow = null;
        this.dangerAura = null;
    }

    _recalcPath() {
        if (!this.pathGrid) return;

        const pp = this.player.getWorldPosition();
        const predPos = this.predator.getPosition();

        // Update danger zones
        this.pathGrid.updateDangerZones(predPos.x, predPos.z, 10);

        // Update obstacle walkability
        this.pathGrid.nodes.forEach(row =>
            row.forEach(node => { if (!node.walkable) node.walkable = true; })
        );
        this.obstacles.updatePathGrid(this.pathGrid);

        // Update gap walkability from world chunks
        this.world.chunks.forEach(chunk => {
            if (chunk.userData.hasGap && chunk.userData.gapZRange) {
                const [zStart, zEnd] = chunk.userData.gapZRange;
                // Mark all nodes in this Z range as non-walkable across the whole width
                const gStart = this.pathGrid.worldToGrid(0, zStart);
                const gEnd = this.pathGrid.worldToGrid(0, zEnd);
                for (let gz = gEnd.z; gz <= gStart.z; gz++) {
                    for (let gx = 0; gx < this.pathGrid.cols; gx++) {
                        const node = this.pathGrid.getNode(gx, gz);
                        if (node) node.walkable = false;
                    }
                }
            }
        });

        // Find optimal path to goal
        this.currentPath = this.pathGrid.findPath(
            pp.x, pp.z,
            0, this.world.goalZ
        );
    }

    _update(dt) {
        if (this.state !== 'playing' && this.state !== 'intro') return;

        const time = performance.now() / 1000;
        Input.update();

        if (this.state === 'intro') {
            this.cameraCtrl.update(dt);
            this.renderer.render(this.scene, this.camera);
            return;
        }

        // === PLAYER UPDATE ===
        const prevLane = this.player.currentLane;

        // Handle power-up speed boost
        if (this.powerups.isActive('speed')) {
            this.player.applySpeedBoost(true);
        }

        // Check for rope swing grab
        if (this.player.isJumping && !this.player.isSwinging) {
            const swingAnchor = this.obstacles.checkSwing(playerPos.x, playerPos.y, playerPos.z);
            if (swingAnchor) {
                this.player.startSwing(swingAnchor);
                AudioManager.playSlide(); // Use slide sound for rope grab
            }
        }

        this.player.update(dt);

        // Record lane changes for predator adaptation
        if (this.player.currentLane !== prevLane) {
            const dir = this.player.currentLane > prevLane ? 'right' : 'left';
            this.predator.recordPlayerDodge(dir);
        }

        const playerPos = this.player.getWorldPosition();

        // === HANDLE POWER-UP USE ===
        if (Input.isUsePowerup()) {
            const activated = this.powerups.activate();
            if (activated === 'invisibility') {
                this.predator.loseTrack(this.powerups.types.invisibility.duration);
            }
        }

        // === PREDATOR UPDATE ===
        if (!this.powerups.isActive('fakePath')) {
            this.predator.update(dt, playerPos, this.pathGrid, this.world.goalZ);
        } else {
            // Feed fake position to predator
            const fakeTarget = this.powerups.createFakePathTarget(
                playerPos.x, playerPos.z, this.world.goalZ
            );
            const fakePos = new THREE.Vector3(fakeTarget.x, 0, fakeTarget.z);
            this.predator.update(dt, fakePos, this.pathGrid, this.world.goalZ);
        }

        const predatorPos = this.predator.getPosition();

        // === PATHFINDING UPDATE ===
        this.pathRecalcTimer += dt;
        if (this.pathRecalcTimer >= this.pathRecalcInterval) {
            this.pathRecalcTimer = 0;
            this._recalcPath();
        }

        // Path strategy switching (auto-adapt)
        const distToPred = this.predator.distToPlayer;
        if (distToPred < 10) {
            this.pathGrid.setStrategy('safe');
        } else if (distToPred > 25) {
            this.pathGrid.setStrategy('risky');
        } else {
            this.pathGrid.setStrategy('balanced');
        }

        // === WORLD UPDATE ===
        this.world.update(playerPos.z);
        
        // Synchronize Ropes with Gaps
        this.world.chunks.forEach(chunk => {
            if (chunk.userData.hasGap && !chunk.userData.ropeSpawned) {
                // Spawn rope just before the gap starts to allow grabbing
                const [zStart, zEnd] = chunk.userData.gapZRange;
                this.obstacles.spawnObstacle(zStart + 3, this.selectedMap, 'rope');
                chunk.userData.ropeSpawned = true;
            }
        });

        this.obstacles.generateAhead(playerPos.z, this.selectedMap, this.difficulty);
        this.obstacles.cleanup(playerPos.z);

        // Find current chunk exactly
        let inTunnel = false;
        let activeChunk = null;
        this.world.chunks.forEach(chunk => {
            const z = chunk.userData.chunkIndex * this.world.chunkSize;
            if (playerPos.z <= z && playerPos.z > z - this.world.chunkSize) {
                activeChunk = chunk;
                if (chunk.userData.isTunnel) inTunnel = true;
            }
        });

        // === GAP / PIT FALL CHECK ===
        // If player is on ground but in a gap Z-range, they fall
        if (!this.player.isJumping) {
            if (activeChunk && activeChunk.userData.hasGap && activeChunk.userData.gapZRange) {
                const [zStart, zEnd] = activeChunk.userData.gapZRange;
                if (playerPos.z < zStart && playerPos.z > zEnd) {
                    this.player.falling = true; // New player state
                    this._gameOver(false);
                    return;
                }
            }
        }

        // === COLLISION CHECK ===
        const hitObs = this.obstacles.checkCollision(
            playerPos.x, playerPos.y, playerPos.z,
            this.player.height, this.player.isSliding
        );

        if (hitObs) {
            if (this.player.hit()) {
                this.hitCount++;
                this.cameraCtrl.shake(0.8);
                this.particles.createDustBurst(playerPos.x, playerPos.y, playerPos.z);

                if (this.hitCount >= this.maxHits) {
                    this._gameOver(false);
                    return;
                }
            }
        }

        // === PREDATOR CATCH CHECK ===
        if (this.predator.hasCaughtPlayer(playerPos)) {
            this._gameOver(false);
            return;
        }

        // === GOAL CHECK ===
        if (this.world.isAtGoal(playerPos.z)) {
            this._gameOver(true);
            return;
        }

        // === POWER-UP PICKUP ===
        this.powerups.generateAhead(playerPos.z, this.player.lanes);
        this.powerups.checkPickup(playerPos.x, playerPos.y, playerPos.z);
        this.powerups.update(dt, time, playerPos.z);

        // === PARTICLES ===
        // Speed trail
        if (this.speedTrail && (this.player.isSprinting || this.player.forwardSpeed > 14)) {
            const intensity = this.player.isSprinting ? 1.5 : 1;
            this.particles.emitSpeedTrail(
                this.speedTrail,
                playerPos.x, playerPos.y + 0.5, playerPos.z + 0.5,
                intensity
            );
        }

        // Path glow
        if (this.pathGlow) {
            this.particles.updatePathGlow(this.pathGlow, this.currentPath, time);
        }

        // Danger aura
        if (this.dangerAura) {
            this.particles.updateDangerAura(
                this.dangerAura,
                predatorPos.x, predatorPos.y, predatorPos.z,
                time,
                this.predator.chaseIntensity
            );
        }

        this.particles.update(dt, time, playerPos);

        // === CAMERA ===
        this.cameraCtrl.setTarget(playerPos);
        this.cameraCtrl.setTunnelMode(inTunnel);
        this.cameraCtrl.setSprintFov(this.player.isSprinting);
        this.cameraCtrl.setDangerFov(this.predator.chaseIntensity);
        if (this.predator.chaseIntensity > 0.8) {
            this.cameraCtrl.shake(this.predator.chaseIntensity * 0.15);
        }
        this.cameraCtrl.update(dt);

        // === AUDIO ===
        this.heartbeatTimer += dt;
        this.breathTimer += dt;
        this.growlTimer += dt;

        // Heartbeat (intensifies with proximity)
        if (this.predator.chaseIntensity > 0.3) {
            const beatInterval = Utils.lerp(1.2, 0.4, this.predator.chaseIntensity);
            if (this.heartbeatTimer >= beatInterval) {
                this.heartbeatTimer = 0;
                AudioManager.playHeartbeat(this.predator.chaseIntensity);
            }
        }

        // Breathing (when stamina low)
        if (this.player.stamina < 30 && this.breathTimer > 0.6) {
            this.breathTimer = 0;
            AudioManager.playBreathing(1 - this.player.stamina / 30);
        }

        // Growls
        if (this.predator.chaseIntensity > 0.5 && this.growlTimer > Utils.randFloat(3, 6)) {
            this.growlTimer = 0;
            const pan = (predatorPos.x - playerPos.x) / 10;
            AudioManager.playGrowl(pan);
        }

        // === UI UPDATE ===
        this.ui.updateScore(this.player.distanceTraveled);
        this.ui.updateTime(this.player.timePlayed);
        this.ui.updateStamina(this.player.stamina);
        this.ui.updateDanger(this.predator.chaseIntensity);
        this.ui.updateStrategy(this.pathGrid.pathStrategy);

        // Power-up HUD
        if (this.powerups.heldPowerup) {
            this.ui.updatePowerupSlot(
                this.powerups.heldPowerup,
                this.powerups.types[this.powerups.heldPowerup]
            );
        } else {
            this.ui.updatePowerupSlot(null);
        }

        if (this.powerups.activePowerup) {
            this.ui.updateActivePowerup(
                this.powerups.types[this.powerups.activePowerup].name,
                this.powerups.getActiveProgress()
            );
        } else {
            this.ui.updateActivePowerup(null, 0);
        }

        // Minimap
        this.ui.drawMinimap(
            playerPos, predatorPos,
            this.world.goalZ,
            this.currentPath,
            20, this.goalDistance
        );

        // Dynamic difficulty
        this.difficulty = 1 + Math.floor(this.player.timePlayed / 30) * 0.5;
    }

    _gameOver(victory) {
        this.state = 'gameover';

        if (victory) {
            AudioManager.playVictory();
        } else {
            AudioManager.playDefeat();
            this.player.die();
        }

        AudioManager.stopAmbient();

        // Delay to show the moment
        setTimeout(() => {
            this.ui.showGameOver(
                victory,
                this.player.distanceTraveled,
                this.player.timePlayed,
                this.obstacles.getDodgedCount(this.player.position.z)
            );
        }, victory ? 500 : 1000);
    }

    _animate() {
        requestAnimationFrame(() => this._animate());

        const dt = Math.min(this.clock.getDelta(), 0.05); // Cap delta time

        this._update(dt);
        this.renderer.render(this.scene, this.camera);
    }
}

// === LAUNCH ===
window.addEventListener('DOMContentLoaded', () => {
    window.game = new SavageRun();
});

// ===== SAVAGE RUN — UI Manager =====

class UIManager {
    constructor() {
        // Cached DOM elements
        this.mainMenu = document.getElementById('mainMenu');
        this.introOverlay = document.getElementById('introOverlay');
        this.gameHUD = document.getElementById('gameHUD');
        this.gameOverOverlay = document.getElementById('gameOverOverlay');
        this.loadingScreen = document.getElementById('loadingScreen');
        this.dangerVignette = document.getElementById('dangerVignette');

        // HUD elements
        this.scoreValue = document.getElementById('scoreValue');
        this.timeValue = document.getElementById('timeValue');
        this.staminaBar = document.getElementById('staminaBar');
        this.dangerIndicator = document.getElementById('dangerIndicator');
        this.dangerText = document.getElementById('dangerText');
        this.powerupSlot = document.getElementById('powerupSlot');
        this.powerupIcon = document.getElementById('powerupIcon');
        this.powerupName = document.getElementById('powerupName');
        this.activePowerup = document.getElementById('activePowerup');
        this.activePowerupName = document.getElementById('activePowerupName');
        this.activePowerupTimer = document.getElementById('activePowerupTimer');
        this.strategyValue = document.getElementById('strategyValue');

        // Game over elements
        this.gameOverTitle = document.getElementById('gameOverTitle');
        this.gameOverSubtitle = document.getElementById('gameOverSubtitle');
        this.finalDistance = document.getElementById('finalDistance');
        this.finalTime = document.getElementById('finalTime');
        this.finalObstacles = document.getElementById('finalObstacles');

        // Loading
        this.loadingBar = document.getElementById('loadingBar');
        this.loadingText = document.getElementById('loadingText');

        // Minimap
        this.minimapCanvas = document.getElementById('minimapCanvas');
        this.minimapCtx = this.minimapCanvas.getContext('2d');

        // Map selection
        this.selectedMap = 'jungle';
        this._setupMapSelection();
        this._setupButtons();

        // Callbacks
        this.onStart = null;
        this.onRetry = null;
        this.onMenu = null;
    }

    _setupMapSelection() {
        const cards = document.querySelectorAll('.map-card');
        cards.forEach(card => {
            card.addEventListener('click', () => {
                cards.forEach(c => c.classList.remove('selected'));
                card.classList.add('selected');
                this.selectedMap = card.dataset.map;
            });
        });
    }

    _setupButtons() {
        document.getElementById('startBtn').addEventListener('click', () => {
            if (this.onStart) this.onStart(this.selectedMap);
        });
        document.getElementById('retryBtn').addEventListener('click', () => {
            if (this.onRetry) this.onRetry();
        });
        document.getElementById('menuBtn').addEventListener('click', () => {
            if (this.onMenu) this.onMenu();
        });

        // How to Play modal
        const htpModal = document.getElementById('howToPlayModal');
        document.getElementById('howToPlayBtn').addEventListener('click', () => {
            this.mainMenu.classList.remove('active');
            htpModal.classList.add('active');
        });
        document.getElementById('htpCloseBtn').addEventListener('click', () => {
            htpModal.classList.remove('active');
            this.mainMenu.classList.add('active');
        });
        document.getElementById('htpGotItBtn').addEventListener('click', () => {
            htpModal.classList.remove('active');
            this.mainMenu.classList.add('active');
        });
    }

    // Show/hide overlays
    showMenu() {
        this._hideAll();
        this.mainMenu.classList.add('active');
    }

    showIntro() {
        this._hideAll();
        this.introOverlay.classList.add('active');

        // Animate intro lines
        const lines = this.introOverlay.querySelectorAll('.intro-line');
        lines.forEach(l => l.classList.remove('visible'));

        setTimeout(() => lines[0].classList.add('visible'), 500);
        setTimeout(() => lines[1].classList.add('visible'), 2000);
        setTimeout(() => lines[2].classList.add('visible'), 3500);
    }

    showHUD() {
        this._hideAll();
        this.gameHUD.classList.remove('hidden');
    }

    showGameOver(victory, distance, time, obstacles) {
        this.gameHUD.classList.add('hidden');
        this.gameOverOverlay.classList.add('active');

        if (victory) {
            this.gameOverTitle.textContent = 'ESCAPED!';
            this.gameOverTitle.classList.add('victory');
            this.gameOverSubtitle.textContent = 'You outran the predator!';
        } else {
            this.gameOverTitle.textContent = 'CAUGHT';
            this.gameOverTitle.classList.remove('victory');
            this.gameOverSubtitle.textContent = 'The predator was faster...';
        }

        this.finalDistance.textContent = `${Math.floor(distance)}m`;
        this.finalTime.textContent = Utils.formatTime(time);
        this.finalObstacles.textContent = obstacles.toString();
    }

    showLoading() {
        this.loadingScreen.classList.add('active');
    }

    hideLoading() {
        this.loadingScreen.classList.remove('active');
    }

    setLoadingProgress(progress, text) {
        this.loadingBar.style.width = `${progress * 100}%`;
        this.loadingText.textContent = text;
    }

    _hideAll() {
        this.mainMenu.classList.remove('active');
        this.introOverlay.classList.remove('active');
        this.gameOverOverlay.classList.remove('active');
        document.getElementById('howToPlayModal').classList.remove('active');
        this.gameHUD.classList.add('hidden');
    }

    // Update HUD values
    updateScore(distance) {
        this.scoreValue.textContent = `${Math.floor(distance)}m`;
    }

    updateTime(seconds) {
        this.timeValue.textContent = Utils.formatTime(seconds);
    }

    updateStamina(percent) {
        this.staminaBar.style.width = `${percent}%`;
        if (percent < 20) {
            this.staminaBar.style.background = 'linear-gradient(90deg, #ff4444, #ff6644)';
        } else {
            this.staminaBar.style.background = 'linear-gradient(90deg, #ffaa00, #00ffaa)';
        }
    }

    updateDanger(level) {
        // level: 0 = safe, 1 = critical
        this.dangerIndicator.classList.remove('warning', 'critical');
        if (level > 0.7) {
            this.dangerIndicator.classList.add('critical');
            this.dangerText.textContent = 'CRITICAL';
            this.dangerVignette.style.opacity = (level - 0.5) * 1.5;
        } else if (level > 0.3) {
            this.dangerIndicator.classList.add('warning');
            this.dangerText.textContent = 'WARNING';
            this.dangerVignette.style.opacity = (level - 0.3) * 0.3;
        } else {
            this.dangerText.textContent = 'SAFE';
            this.dangerVignette.style.opacity = 0;
        }
    }

    updatePowerupSlot(type, info) {
        if (type) {
            this.powerupSlot.classList.remove('hidden');
            this.powerupIcon.textContent = info.icon;
            this.powerupName.textContent = info.name;
        } else {
            this.powerupSlot.classList.add('hidden');
        }
    }

    updateActivePowerup(name, progress) {
        if (name && progress > 0) {
            this.activePowerup.classList.remove('hidden');
            this.activePowerupName.textContent = name;
            this.activePowerupTimer.style.width = `${progress * 100}%`;
        } else {
            this.activePowerup.classList.add('hidden');
        }
    }

    updateStrategy(strategy) {
        this.strategyValue.textContent = strategy.toUpperCase();
    }

    // Draw mini-map
    drawMinimap(playerPos, predatorPos, goalZ, path, gridWidth, gridDepth) {
        const ctx = this.minimapCtx;
        const w = this.minimapCanvas.width;
        const h = this.minimapCanvas.height;

        // Clear
        ctx.fillStyle = 'rgba(10, 10, 20, 0.85)';
        ctx.fillRect(0, 0, w, h);

        // Map scale
        const viewRange = 60;
        const centerX = w / 2;
        const centerY = h * 0.7;

        const toMapX = (wx) => centerX + (wx - playerPos.x) * (w / viewRange);
        const toMapY = (wz) => centerY + (wz - playerPos.z) * (h / viewRange);

        // Draw terrain bounds
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1;
        ctx.strokeRect(toMapX(-6), toMapY(playerPos.z - viewRange / 2), (12 / viewRange) * w, h);

        // Draw A* path
        if (path && path.length > 1) {
            ctx.beginPath();
            ctx.strokeStyle = 'rgba(100, 150, 255, 0.6)';
            ctx.lineWidth = 2;
            for (let i = 0; i < path.length; i++) {
                const mx = toMapX(path[i].x);
                const my = toMapY(path[i].z);
                if (i === 0) ctx.moveTo(mx, my);
                else ctx.lineTo(mx, my);
            }
            ctx.stroke();

            // Path danger coloring
            for (let i = 0; i < path.length; i++) {
                const danger = path[i].danger || 0;
                if (danger > 2) {
                    const mx = toMapX(path[i].x);
                    const my = toMapY(path[i].z);
                    ctx.beginPath();
                    ctx.fillStyle = `rgba(255, ${Math.floor(100 - danger * 10)}, 0, 0.3)`;
                    ctx.arc(mx, my, 3, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        // Draw goal
        const goalY = toMapY(goalZ);
        if (goalY > 0 && goalY < h) {
            ctx.beginPath();
            ctx.fillStyle = 'gold';
            ctx.arc(centerX, goalY, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 215, 0, 0.2)';
            ctx.arc(centerX, goalY, 10, 0, Math.PI * 2);
            ctx.fill();
        }

        // Draw goal direction arrow if off-screen
        if (goalY < 0) {
            ctx.beginPath();
            ctx.fillStyle = 'gold';
            ctx.moveTo(centerX, 5);
            ctx.lineTo(centerX - 6, 15);
            ctx.lineTo(centerX + 6, 15);
            ctx.fill();
        }

        // Draw predator
        const predX = toMapX(predatorPos.x);
        const predY = toMapY(predatorPos.z);
        ctx.beginPath();
        ctx.fillStyle = '#ff4444';
        ctx.arc(predX, predY, 5, 0, Math.PI * 2);
        ctx.fill();
        // Predator danger radius
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(255, 68, 68, 0.2)';
        ctx.arc(predX, predY, 20, 0, Math.PI * 2);
        ctx.stroke();

        // Draw player (always centered)
        ctx.beginPath();
        ctx.fillStyle = '#00ffaa';
        ctx.arc(centerX, centerY, 5, 0, Math.PI * 2);
        ctx.fill();
        // Player pulse
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(0, 255, 170, 0.3)';
        const pulse = 5 + Math.sin(performance.now() / 300) * 3;
        ctx.arc(centerX, centerY, pulse, 0, Math.PI * 2);
        ctx.stroke();

        // Distance to goal
        const distToGoal = Math.abs(playerPos.z - goalZ);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.font = '10px Orbitron';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.floor(distToGoal)}m to goal`, w / 2, h - 5);
    }
}

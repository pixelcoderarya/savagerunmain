// ===== SAVAGE RUN — Predator AI =====

class Predator {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.position = new THREE.Vector3(0, 0, 20);

        // Movement — Aggressive scaling (BUFFED)
        this.speed = 13;
        this.baseSpeed = 13;
        this.maxSpeed = 30;
        this.acceleration = 0.6; // Much faster increase

        // AI
        this.mode = 'greedy'; // 'greedy' or 'intercept'
        this.modeTimer = 0;
        this.modeSwitchInterval = 8;
        this.path = [];
        this.pathIndex = 0;
        this.pathRecalcTimer = 0;
        this.pathRecalcInterval = 1.0;
        this.interceptAhead = 15; // How far ahead to predict player

        // Behavior adaptation
        this.playerDodgeHistory = [];
        this.preferredSide = 0;

        // Aggression
        this.aggression = 0;
        this.maxAggression = 1;
        this.aggressionRate = 0.01;

        // State
        this.distToPlayer = 50;
        this.chaseIntensity = 0;
        this.lostTrack = false;
        this.lostTrackTimer = 0;
        this.timeAlive = 0;

        // Animation & State
        this.animTime = 0;
        this.bodyBob = 0;
        this.hasRoared = false;
        this.snapTimer = 0;
        this.pantTimer = 0;

        this._buildModel();
        scene.add(this.group);
    }

    _buildModel() {
        // Wolf-like predator — bright and menacing
        const bodyMat = new THREE.MeshStandardMaterial({
            color: 0x4a2020,
            roughness: 0.5,
            metalness: 0.2,
            emissive: 0x330000,
            emissiveIntensity: 0.4
        });
        const eyeMat = new THREE.MeshStandardMaterial({
            color: 0xff2200,
            emissive: 0xff0000,
            emissiveIntensity: 2.0
        });

        // Scale up the whole predator for visibility
        this.group.scale.set(1.5, 1.5, 1.5);

        // Body
        this.body = new THREE.Mesh(
            new THREE.BoxGeometry(0.9, 0.7, 1.6),
            bodyMat
        );
        this.body.position.y = 0.8;
        this.body.castShadow = true;
        this.group.add(this.body);

        // Head (faces +z toward player, since predator chases from behind)
        this.head = new THREE.Mesh(
            new THREE.BoxGeometry(0.5, 0.45, 0.6),
            bodyMat
        );
        this.head.position.set(0, 1.0, -0.9);
        this.head.castShadow = true;
        this.group.add(this.head);

        // Snout
        const snout = new THREE.Mesh(
            new THREE.BoxGeometry(0.3, 0.2, 0.4),
            bodyMat
        );
        snout.position.set(0, 0.9, -1.2);
        this.group.add(snout);

        // Eyes (large, glowing bright red)
        const leftEye = new THREE.Mesh(
            new THREE.SphereGeometry(0.1, 8, 6),
            eyeMat
        );
        leftEye.position.set(-0.18, 1.08, -1.15);
        this.group.add(leftEye);

        const rightEye = new THREE.Mesh(
            new THREE.SphereGeometry(0.1, 8, 6),
            eyeMat
        );
        rightEye.position.set(0.18, 1.08, -1.15);
        this.group.add(rightEye);

        // Strong eye glow — visible from far away
        this.eyeLight = new THREE.PointLight(0xff2200, 2.0, 15);
        this.eyeLight.position.set(0, 1.1, -1.2);
        this.group.add(this.eyeLight);

        // Additional body glow light so it stands out
        const bodyGlow = new THREE.PointLight(0xff4400, 1.0, 10);
        bodyGlow.position.set(0, 0.8, 0);
        this.group.add(bodyGlow);

        // Ears
        [-0.2, 0.2].forEach(x => {
            const ear = new THREE.Mesh(
                new THREE.ConeGeometry(0.1, 0.25, 4),
                bodyMat
            );
            ear.position.set(x, 1.3, -0.8);
            ear.rotation.x = -0.2;
            this.group.add(ear);
        });

        // Legs
        this.legs = [];
        const legPositions = [
            [-0.35, 0, -0.5],
            [0.35, 0, -0.5],
            [-0.35, 0, 0.5],
            [0.35, 0, 0.5]
        ];
        legPositions.forEach(([x, y, z]) => {
            const leg = new THREE.Mesh(
                new THREE.BoxGeometry(0.15, 0.7, 0.15),
                bodyMat
            );
            leg.position.set(x, 0.35, z);
            leg.castShadow = true;
            this.group.add(leg);
            this.legs.push(leg);
        });

        // Tail
        this.tail = new THREE.Mesh(
            new THREE.CylinderGeometry(0.04, 0.08, 0.8, 4),
            bodyMat
        );
        this.tail.position.set(0, 1.0, 0.9);
        this.tail.rotation.x = 0.5;
        this.group.add(this.tail);
    }

    reset(startPos) {
        this.position.copy(startPos);
        this.speed = this.baseSpeed;
        this.mode = 'greedy';
        this.modeTimer = 0;
        this.path = [];
        this.aggression = 0;
        this.lostTrack = false;
        this.timeAlive = 0;
        this.distToPlayer = 50;
        this.chaseIntensity = 0;
        this.playerDodgeHistory = [];
        this.hasRoared = false;
        this.group.position.copy(startPos);
    }

    update(dt, playerPos, pathGrid, goalZ) {
        this.timeAlive += dt;
        this.animTime += dt;

        // Increase speed over time
        this.speed = Math.min(
            this.maxSpeed,
            this.baseSpeed + Math.floor(this.timeAlive / 30) * this.acceleration * 10
        );

        // Increase aggression
        this.aggression = Math.min(this.maxAggression, this.aggression + this.aggressionRate * dt);

        // Calculate distance to player
        this.distToPlayer = Utils.dist2D(
            this.position.x, this.position.z,
            playerPos.x, playerPos.z
        );

        // Chase intensity (0-1)
        this.chaseIntensity = Utils.clamp(1 - (this.distToPlayer - 4) / 25, 0, 1);

        // --- NEW AUDIO TRIGGERS ---
        const pan = (this.position.x - playerPos.x) / 10;
        
        // Initial Roar when getting close
        if (this.chaseIntensity > 0.5 && !this.hasRoared) {
            this.hasRoared = true;
            AudioManager.playRoar();
        }

        // Snapping jaws when very close
        if (this.chaseIntensity > 0.85) {
            this.snapTimer += dt;
            if (this.snapTimer > 1.2) {
                this.snapTimer = 0;
                AudioManager.playSnapping(pan);
            }
        }

        // Heavy panting
        if (this.chaseIntensity > 0.6) {
            this.pantTimer += dt;
            if (this.pantTimer > 0.8) {
                this.pantTimer = 0;
                AudioManager.playPanting(this.chaseIntensity);
            }
        }

        // Handle lost track (invisibility power-up)
        if (this.lostTrack) {
            this.lostTrackTimer -= dt;
            if (this.lostTrackTimer <= 0) {
                this.lostTrack = false;
            }
            // Wander when lost
            this.position.x += (Math.random() - 0.5) * dt * 3;
            this.position.z -= dt * 3; // Slow forward movement
            this._updateVisual(dt);
            return;
        }

        // Mode switching
        this.modeTimer += dt;
        if (this.modeTimer > this.modeSwitchInterval) {
            this.modeTimer = 0;
            this.mode = this.mode === 'greedy' ? 'intercept' : 'greedy';
            // More intercept mode as aggression rises
            if (this.aggression > 0.5 && Math.random() < 0.7) {
                this.mode = 'intercept';
            }
        }

        // Pathfinding recalculation
        this.pathRecalcTimer += dt;

        if (this.mode === 'greedy') {
            this._greedyChase(dt, playerPos);
        } else {
            this._interceptChase(dt, playerPos, pathGrid, goalZ);
        }

        // Keep predator behind player (can't get too far ahead)
        if (this.position.z < playerPos.z - 3) {
            this.position.z = playerPos.z - 3;
        }

        // Keep on track
        this.position.x = Utils.clamp(this.position.x, -5, 5);

        // Maintain minimum chase distance (don't fall too far behind)
        const maxDist = 20 - this.aggression * 8;
        if (this.distToPlayer > maxDist) {
            const catchUpSpeed = this.speed * 2.0;
            const dx = playerPos.x - this.position.x;
            const dz = playerPos.z - this.position.z;
            const dist = Math.sqrt(dx * dx + dz * dz);
            if (dist > 0.1) {
                this.position.x += (dx / dist) * catchUpSpeed * dt;
                this.position.z += (dz / dist) * catchUpSpeed * dt;
            }
        }

        this._updateVisual(dt);
    }

    _greedyChase(dt, playerPos) {
        const dx = playerPos.x - this.position.x;
        const dz = playerPos.z - this.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);

        if (dist > 0.5) {
            const moveSpeed = this.speed * (1 + this.aggression * 0.5);
            this.position.x += (dx / dist) * moveSpeed * dt * 0.7;
            this.position.z += (dz / dist) * moveSpeed * dt;
        }
    }

    _interceptChase(dt, playerPos, pathGrid, goalZ) {
        // Predict where player will be
        const predictedZ = playerPos.z - this.interceptAhead * (1 + this.aggression);

        // Use A* to find intercept path
        if (this.pathRecalcTimer >= this.pathRecalcInterval) {
            this.pathRecalcTimer = 0;

            // Adapt to player dodge patterns
            const biasX = this.preferredSide * 2;
            const targetX = playerPos.x + biasX;
            const targetZ = predictedZ;

            this.path = pathGrid.findPathSimple(
                this.position.x, this.position.z,
                targetX, targetZ
            );
            this.pathIndex = 0;
        }

        // Follow path
        if (this.path.length > 0 && this.pathIndex < this.path.length) {
            const target = this.path[this.pathIndex];
            const dx = target.x - this.position.x;
            const dz = target.z - this.position.z;
            const dist = Math.sqrt(dx * dx + dz * dz);

            if (dist < 1) {
                this.pathIndex++;
            } else {
                const moveSpeed = this.speed * (1 + this.aggression * 0.4);
                this.position.x += (dx / dist) * moveSpeed * dt * 0.5;
                this.position.z += (dz / dist) * moveSpeed * dt;
            }
        } else {
            // Fallback to greedy if no path
            this._greedyChase(dt, playerPos);
        }
    }

    // Record player dodge direction for behavior adaptation
    recordPlayerDodge(direction) {
        this.playerDodgeHistory.push(direction);
        if (this.playerDodgeHistory.length > 10) {
            this.playerDodgeHistory.shift();
        }
        // Calculate preferred interception side
        const left = this.playerDodgeHistory.filter(d => d === 'left').length;
        const right = this.playerDodgeHistory.filter(d => d === 'right').length;
        this.preferredSide = left > right ? -1 : right > left ? 1 : 0;
    }

    loseTrack(duration) {
        this.lostTrack = true;
        this.lostTrackTimer = duration;
    }

    _updateVisual(dt) {
        this.group.position.copy(this.position);

        // Look toward player direction
        const speed = this.speed;
        this.bodyBob = Math.sin(this.animTime * speed * 0.5);

        // Leg animation (gallop)
        const gallop = this.animTime * speed * 0.8;
        this.legs[0].rotation.x = Math.sin(gallop) * 0.6;
        this.legs[1].rotation.x = Math.sin(gallop + Math.PI) * 0.6;
        this.legs[2].rotation.x = Math.sin(gallop + Math.PI) * 0.5;
        this.legs[3].rotation.x = Math.sin(gallop) * 0.5;

        // Body bob
        this.body.position.y = 0.8 + Math.abs(Math.sin(gallop)) * 0.1;
        this.head.position.y = 1.0 + Math.abs(Math.sin(gallop)) * 0.08;

        // Tail wag (faster when closer)
        this.tail.rotation.z = Math.sin(this.animTime * 8) * 0.3 * (1 + this.chaseIntensity);

        // Eye glow intensity based on distance
        this.eyeLight.intensity = 0.5 + this.chaseIntensity * 1.5;

        // Chase intensity visual
        if (this.chaseIntensity > 0.7) {
            this.group.children.forEach(child => {
                if (child.material && child.material.emissive) {
                    child.material.emissiveIntensity = 0.5 + Math.sin(this.animTime * 10) * 0.3;
                }
            });
        }
    }

    // Check if predator caught player
    hasCaughtPlayer(playerPos) {
        return this.distToPlayer < 1.5 && !this.lostTrack;
    }

    getPosition() {
        return this.position.clone();
    }

    dispose() {
        this.scene.remove(this.group);
    }
}

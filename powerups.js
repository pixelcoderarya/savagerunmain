// ===== SAVAGE RUN — Power-up System =====

class PowerupManager {
    constructor(scene) {
        this.scene = scene;
        this.powerups = [];
        this.heldPowerup = null;
        this.activePowerup = null;
        this.activeTimer = 0;

        this.types = {
            invisibility: {
                name: 'INVISIBILITY',
                icon: '👻',
                duration: 5,
                color: 0x8844ff,
                description: 'Predator loses track'
            },
            speed: {
                name: 'SPEED BOOST',
                icon: '⚡',
                duration: 4,
                color: 0xffaa00,
                description: '2x movement speed'
            },
            fakePath: {
                name: 'FAKE PATH',
                icon: '🌀',
                duration: 6,
                color: 0x44aaff,
                description: 'Creates decoy trail'
            }
        };
    }

    // Create pickup mesh
    createPickupMesh(type) {
        const info = this.types[type];
        const group = new THREE.Group();

        // Floating gem shape
        const gem = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.5, 0),
            new THREE.MeshStandardMaterial({
                color: info.color,
                emissive: info.color,
                emissiveIntensity: 0.5,
                transparent: true,
                opacity: 0.85,
                roughness: 0.2,
                metalness: 0.5
            })
        );
        gem.castShadow = true;
        group.add(gem);

        // Glow ring
        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.7, 0.05, 8, 24),
            new THREE.MeshBasicMaterial({
                color: info.color,
                transparent: true,
                opacity: 0.4
            })
        );
        ring.rotation.x = Math.PI / 2;
        group.add(ring);

        // Point light
        const light = new THREE.PointLight(info.color, 0.8, 5);
        light.position.y = 0.5;
        group.add(light);

        group.position.y = 1.2;
        return group;
    }

    // Spawn power-up at position
    spawn(x, z) {
        const typeKeys = Object.keys(this.types);
        const type = Utils.randPick(typeKeys);
        const mesh = this.createPickupMesh(type);
        mesh.position.x = x;
        mesh.position.z = z;
        this.scene.add(mesh);

        this.powerups.push({
            type,
            mesh,
            x, z,
            collected: false,
            spawnTime: performance.now() / 1000
        });
    }

    // Spawn powerups ahead of player
    generateAhead(playerZ, lanes) {
        const lastZ = this.powerups.length > 0
            ? Math.min(...this.powerups.map(p => p.z))
            : playerZ - 30;

        // Spawn every ~40-70 units
        if (lastZ > playerZ - 80) {
            const z = lastZ - Utils.randFloat(40, 70);
            const x = Utils.randPick(lanes || [0]);
            this.spawn(x, z);
        }
    }

    // Check pickup collision
    checkPickup(playerX, playerY, playerZ) {
        for (const pu of this.powerups) {
            if (pu.collected) continue;
            const dx = Math.abs(playerX - pu.x);
            const dz = Math.abs(playerZ - pu.z);
            if (dx < 1.5 && dz < 1.5) {
                pu.collected = true;
                this.scene.remove(pu.mesh);
                this.heldPowerup = pu.type;
                AudioManager.playPowerup();
                return pu.type;
            }
        }
        return null;
    }

    // Activate held power-up
    activate() {
        if (!this.heldPowerup || this.activePowerup) return null;
        const type = this.heldPowerup;
        const info = this.types[type];
        this.activePowerup = type;
        this.activeTimer = info.duration;
        this.heldPowerup = null;
        return type;
    }

    // Get active state
    isActive(type) {
        return this.activePowerup === type && this.activeTimer > 0;
    }

    getActiveProgress() {
        if (!this.activePowerup) return 0;
        const info = this.types[this.activePowerup];
        return this.activeTimer / info.duration;
    }

    // Animate and update
    update(dt, time, playerZ) {
        // Animate floating pickups
        for (const pu of this.powerups) {
            if (pu.collected) continue;
            const t = time - pu.spawnTime;
            pu.mesh.position.y = 1.2 + Math.sin(t * 2) * 0.3;
            pu.mesh.children[0].rotation.y = t * 2;
            pu.mesh.children[1].rotation.z = t;
        }

        // Update active timer
        if (this.activePowerup) {
            this.activeTimer -= dt;
            if (this.activeTimer <= 0) {
                this.activePowerup = null;
                this.activeTimer = 0;
            }
        }

        // Cleanup far away pickups
        for (let i = this.powerups.length - 1; i >= 0; i--) {
            if (this.powerups[i].z > playerZ + 30) {
                if (!this.powerups[i].collected) {
                    this.scene.remove(this.powerups[i].mesh);
                }
                this.powerups.splice(i, 1);
            }
        }
    }

    // Create fake path decoy (used when fake path power-up is active)
    createFakePathTarget(playerX, playerZ, goalZ) {
        // Return a fake goal position to mislead predator
        const fakeX = playerX + (Math.random() > 0.5 ? 1 : -1) * Utils.randFloat(8, 15);
        const fakeZ = playerZ - Utils.randFloat(20, 40);
        return { x: fakeX, z: fakeZ };
    }

    clear() {
        for (const pu of this.powerups) {
            if (!pu.collected) this.scene.remove(pu.mesh);
        }
        this.powerups = [];
        this.heldPowerup = null;
        this.activePowerup = null;
        this.activeTimer = 0;
    }
}

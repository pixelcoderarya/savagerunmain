// ===== SAVAGE RUN — Dynamic Obstacles System =====

class ObstacleManager {
    constructor(scene) {
        this.scene = scene;
        this.obstacles = [];
        this.hazards = [];
        this.spawnDistance = 80;
        this.despawnDistance = 20;
        this.laneWidth = 3;
        this.lanes = [-this.laneWidth, 0, this.laneWidth];
    }

    // Create obstacle mesh based on type
    createObstacleMesh(type, mapType) {
        let mesh;
        const materials = {
            jungle: {
                log: new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: 0.9 }),
                rock: new THREE.MeshStandardMaterial({ color: 0x6a6a6a, roughness: 0.8 }),
                vine: new THREE.MeshStandardMaterial({ color: 0x2d5a1e, roughness: 0.7 }),
                rope: new THREE.MeshStandardMaterial({ color: 0x8b4513, roughness: 0.9 })
            },
            ruins: {
                pillar: new THREE.MeshStandardMaterial({ color: 0xb8a88a, roughness: 0.7 }),
                fire: new THREE.MeshStandardMaterial({ color: 0xff4400, emissive: 0xff2200, emissiveIntensity: 0.5 }),
                rubble: new THREE.MeshStandardMaterial({ color: 0x8a7a6a, roughness: 0.9 })
            },
            urban: {
                car: new THREE.MeshStandardMaterial({ color: 0x3a3a4a, roughness: 0.3, metalness: 0.8 }),
                barrier: new THREE.MeshStandardMaterial({ color: 0xff8800, roughness: 0.6 }),
                debris: new THREE.MeshStandardMaterial({ color: 0x5a5a5a, roughness: 0.8 })
            }
        };

        const mats = materials[mapType] || materials.jungle;

        switch (type) {
            case 'jumpOver':
                // Low obstacle to jump over
                if (mapType === 'jungle') {
                    mesh = new THREE.Mesh(
                        new THREE.CylinderGeometry(0.3, 0.35, 3.5, 8),
                        mats.log
                    );
                    mesh.rotation.z = Math.PI / 2;
                    mesh.position.y = 0.4;
                } else if (mapType === 'ruins') {
                    mesh = new THREE.Mesh(
                        new THREE.BoxGeometry(3.5, 0.8, 0.6),
                        mats.rubble
                    );
                    mesh.position.y = 0.4;
                } else {
                    mesh = new THREE.Mesh(
                        new THREE.BoxGeometry(3.5, 0.7, 1.2),
                        mats.barrier
                    );
                    mesh.position.y = 0.35;
                }
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                break;

            case 'slideUnder':
                // Overhead barrier to slide under
                const group = new THREE.Group();
                if (mapType === 'jungle') {
                    // Vine/branch overhead
                    const branch = new THREE.Mesh(
                        new THREE.CylinderGeometry(0.2, 0.15, 4, 6),
                        mats.vine
                    );
                    branch.rotation.z = Math.PI / 2;
                    branch.position.y = 1.8;
                    group.add(branch);
                    // Hanging vines
                    for (let i = -1.5; i <= 1.5; i += 0.5) {
                        const vine = new THREE.Mesh(
                            new THREE.CylinderGeometry(0.03, 0.02, 1.2, 4),
                            mats.vine
                        );
                        vine.position.set(i, 1.2, 0);
                        group.add(vine);
                    }
                } else if (mapType === 'ruins') {
                    const beam = new THREE.Mesh(
                        new THREE.BoxGeometry(4, 0.5, 0.5),
                        mats.pillar
                    );
                    beam.position.y = 1.8;
                    group.add(beam);
                    // Support pillars
                    [-1.8, 1.8].forEach(x => {
                        const pillar = new THREE.Mesh(
                            new THREE.CylinderGeometry(0.2, 0.25, 1.8, 6),
                            mats.pillar
                        );
                        pillar.position.set(x, 0.9, 0);
                        group.add(pillar);
                    });
                } else {
                    const girder = new THREE.Mesh(
                        new THREE.BoxGeometry(4, 0.3, 0.4),
                        mats.car
                    );
                    girder.position.y = 1.7;
                    group.add(girder);
                }
                mesh = group;
                break;

            case 'sideBlock':
                // Side obstacle (blocks one or two lanes)
                if (mapType === 'jungle') {
                    mesh = new THREE.Mesh(
                        new THREE.DodecahedronGeometry(1.2),
                        mats.rock
                    );
                    mesh.position.y = 1.2;
                } else if (mapType === 'ruins') {
                    mesh = new THREE.Mesh(
                        new THREE.CylinderGeometry(0.5, 0.6, 3, 8),
                        mats.pillar
                    );
                    mesh.position.y = 1.5;
                } else {
                    mesh = new THREE.Mesh(
                        new THREE.BoxGeometry(1.8, 1.5, 2),
                        mats.car
                    );
                    mesh.position.y = 0.75;
                }
                if (mesh.castShadow !== undefined) {
                    mesh.castShadow = true;
                    mesh.receiveShadow = true;
                }
                break;

            case 'rope':
                const ropeGroup = new THREE.Group();
                const anchorHeight = 7;
                const beam = new THREE.Mesh(
                    new THREE.BoxGeometry(4, 0.4, 0.4),
                    new THREE.MeshStandardMaterial({ color: 0x4a3a2a })
                );
                beam.position.y = anchorHeight;
                ropeGroup.add(beam);
                const ropeGeo = new THREE.CylinderGeometry(0.04, 0.05, 5, 4);
                const ropeMat = mats.rope || new THREE.MeshStandardMaterial({ color: 0x8b4513 });
                const rope = new THREE.Mesh(ropeGeo, ropeMat);
                rope.position.set(0, anchorHeight - 2.5, 0);
                rope.userData.isRope = true;
                ropeGroup.add(rope);
                mesh = ropeGroup;
                break;

            default:
                mesh = new THREE.Mesh(
                    new THREE.BoxGeometry(1, 1, 1),
                    new THREE.MeshStandardMaterial({ color: 0xff0000 })
                );
                mesh.position.y = 0.5;
        }

        return mesh;
    }

    // Spawn obstacle at position
    spawnObstacle(z, mapType, favoredType = null) {
        const types = ['jumpOver', 'slideUnder', 'sideBlock', 'sideBlock', 'rope'];
        const type = favoredType || Utils.randPick(types);
        const mesh = this.createObstacleMesh(type, mapType);

        let laneIndex;
        if (type === 'sideBlock') {
            laneIndex = Utils.randInt(0, 2);
            mesh.position.x = this.lanes[laneIndex];
        } else {
            mesh.position.x = 0;
            laneIndex = -1;
        }

        mesh.position.z = z;
        this.scene.add(mesh);

        const hitbox = {
            type,
            laneIndex,
            mesh,
            z: z,
            active: true
        };

        // Define collision boxes
        if (type === 'jumpOver') {
            hitbox.collider = { minY: 0, maxY: 1.0, width: 3.5 };
        } else if (type === 'slideUnder') {
            hitbox.collider = { minY: 1.2, maxY: 3.0, width: 3.5 };
        } else if (type === 'rope') {
            hitbox.collider = { minY: 4, maxY: 7, width: 1.5 };
        } else {
            hitbox.collider = { minY: 0, maxY: 2.5, width: 2.0 };
        }

        this.obstacles.push(hitbox);
        return hitbox;
    }

    // Check collision with player
    checkCollision(playerX, playerY, playerZ, playerHeight, isSliding) {
        const playerWidth = 0.5;
        const pMinY = playerY;
        const pMaxY = playerY + (isSliding ? 0.8 : playerHeight);

        for (const obs of this.obstacles) {
            if (!obs.active) continue;
            if (obs.type === 'rope') continue; // Handled separately by checkSwing
            
            const dz = Math.abs(playerZ - obs.z);
            if (dz > 1.5) continue;
            
            // ... (rest of method remains identical)
            const dx = Math.abs(playerX - obs.mesh.position.x);
            if (dx < obs.collider.width / 2 + playerWidth) {
                if (obs.type === 'jumpOver') {
                    if (pMinY < obs.collider.maxY) return obs;
                } else if (obs.type === 'slideUnder') {
                    if (pMaxY > obs.collider.minY) return obs;
                } else if (obs.type === 'sideBlock') {
                    if (pMinY < obs.collider.maxY) return obs;
                }
            }
        }
        return null;
    }

    // Check if player can grab a rope
    checkSwing(playerX, playerY, playerZ) {
        for (const obs of this.obstacles) {
            if (obs.type === 'rope' && obs.active) {
                const dz = Math.abs(playerZ - obs.z);
                const dx = Math.abs(playerX - obs.mesh.position.x);
                // Can grab rope if jumping and close
                if (dz < 2.0 && dx < 1.0) {
                    return { x: obs.mesh.position.x, y: 7, z: obs.z }; // Anchor point
                }
            }
        }
        return null;
    }

    // Spawn a batch of obstacles ahead of player
    generateAhead(playerZ, mapType, difficulty = 1) {
        const spacing = Math.max(7, 11 - difficulty * 1.5);
        const furthestZ = playerZ - this.spawnDistance;

        // Find the furthest existing obstacle
        let lastZ = playerZ - 15;
        for (const obs of this.obstacles) {
            if (obs.z < lastZ) lastZ = obs.z;
        }

        // Spawn new obstacles
        let z = lastZ - spacing;
        while (z > furthestZ) {
            // Random spacing variation
            this.spawnObstacle(z, mapType);
            z -= spacing + Utils.randFloat(-2, 4);
        }
    }

    // Remove obstacles behind player
    cleanup(playerZ) {
        for (let i = this.obstacles.length - 1; i >= 0; i--) {
            if (this.obstacles[i].z > playerZ + this.despawnDistance) {
                this.scene.remove(this.obstacles[i].mesh);
                if (this.obstacles[i].mesh.geometry) this.obstacles[i].mesh.geometry.dispose();
                this.obstacles.splice(i, 1);
            }
        }
    }

    // Update obstacles for pathfinding grid
    updatePathGrid(grid) {
        for (const obs of this.obstacles) {
            if (!obs.active) continue;
            grid.setWalkable(obs.mesh.position.x, obs.z, false, 1);
        }
    }

    // Clear all
    clear() {
        for (const obs of this.obstacles) {
            this.scene.remove(obs.mesh);
        }
        this.obstacles = [];
    }

    // Get count of dodged obstacles (passed behind player)
    getDodgedCount(playerZ) {
        let count = 0;
        for (const obs of this.obstacles) {
            if (obs.z > playerZ + 3) count++;
        }
        return count;
    }
}

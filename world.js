// ===== SAVAGE RUN — World / Environment Generator =====

class WorldGenerator {
    constructor(scene) {
        this.scene = scene;
        this.chunks = [];
        this.chunkSize = 40;
        this.trackWidth = 12;
        this.laneWidth = 3;
        this.lanes = [-this.laneWidth, 0, this.laneWidth];
        this.renderDistance = 5;
        this.loadedChunks = new Set();
        this.mapType = 'jungle';
        this.goalZ = -400;
        this.goalMarker = null;
        this.wallMeshes = [];
        this.pathGrid = null; // Reference to update for gaps
        this.tunnelSequenceRemaining = 0;
    }

    setPathGrid(grid) {
        this.pathGrid = grid;
    }

    setMap(mapType) {
        this.mapType = mapType;
    }

    getMapConfig() {
        const configs = {
            jungle: {
                groundColor: 0x2a4a1a,
                groundColor2: 0x1a3a12,
                wallColor: 0x3a5a2a,
                fogColor: 0x1a2a0e,
                fogDensity: 0.015,
                ambientColor: 0x334422,
                ambientIntensity: 0.4,
                dirLightColor: 0xffcc88,
                dirLightIntensity: 0.8,
                skyColor: 0x1a2a0e
            },
            ruins: {
                groundColor: 0x6a5a4a,
                groundColor2: 0x5a4a3a,
                wallColor: 0x8a7a6a,
                fogColor: 0x3a2a1a,
                fogDensity: 0.012,
                ambientColor: 0x443322,
                ambientIntensity: 0.35,
                dirLightColor: 0xffaa66,
                dirLightIntensity: 0.9,
                skyColor: 0x2a1a0e
            },
            urban: {
                groundColor: 0x2a2a3a,
                groundColor2: 0x1a1a2a,
                wallColor: 0x3a3a4a,
                fogColor: 0x0a0a1a,
                fogDensity: 0.01,
                ambientColor: 0x222233,
                ambientIntensity: 0.3,
                dirLightColor: 0xaabbff,
                dirLightIntensity: 0.7,
                skyColor: 0x0a0a1a
            }
        };
        return configs[this.mapType] || configs.jungle;
    }

    // Setup lighting and fog for the map
    setupEnvironment() {
        const config = this.getMapConfig();

        // Clear existing lights (except default)
        this.scene.fog = new THREE.FogExp2(config.fogColor, config.fogDensity);
        this.scene.background = new THREE.Color(config.skyColor);

        // Ambient light
        const ambient = new THREE.AmbientLight(config.ambientColor, config.ambientIntensity);
        ambient.name = 'ambientLight';
        this.scene.add(ambient);

        // Directional light (sun/moon)
        const dirLight = new THREE.DirectionalLight(config.dirLightColor, config.dirLightIntensity);
        dirLight.position.set(10, 20, 10);
        dirLight.castShadow = true;
        dirLight.shadow.mapSize.width = 2048;
        dirLight.shadow.mapSize.height = 2048;
        dirLight.shadow.camera.near = 0.5;
        dirLight.shadow.camera.far = 100;
        dirLight.shadow.camera.left = -30;
        dirLight.shadow.camera.right = 30;
        dirLight.shadow.camera.top = 30;
        dirLight.shadow.camera.bottom = -30;
        dirLight.name = 'dirLight';
        this.scene.add(dirLight);

        // Hemisphere light for natural look
        const hemiLight = new THREE.HemisphereLight(config.dirLightColor, config.groundColor, 0.3);
        hemiLight.name = 'hemiLight';
        this.scene.add(hemiLight);

        // Map-specific extra lights
        if (this.mapType === 'ruins') {
            const pointLight = new THREE.PointLight(0xff4400, 0.5, 30);
            pointLight.position.set(0, 5, -20);
            pointLight.name = 'extraLight';
            this.scene.add(pointLight);
        } else if (this.mapType === 'urban') {
            const pointLight1 = new THREE.PointLight(0x4466ff, 0.4, 25);
            pointLight1.position.set(-5, 6, -15);
            pointLight1.name = 'extraLight';
            this.scene.add(pointLight1);
            const pointLight2 = new THREE.PointLight(0xff4466, 0.3, 25);
            pointLight2.position.set(5, 6, -30);
            pointLight2.name = 'extraLight2';
            this.scene.add(pointLight2);
        }
    }

    // Generate a ground chunk
    generateChunk(chunkIndex) {
        if (this.loadedChunks.has(chunkIndex)) return;
        this.loadedChunks.add(chunkIndex);

        const config = this.getMapConfig();
        const z = chunkIndex * this.chunkSize;
        const group = new THREE.Group();
        group.userData.chunkIndex = chunkIndex;

        // Decide if this chunk is a Tunnel or has Gaps
        // IMPROVED: Tunnel sequences (3-5 chunks in a row)
        let isTunnel = false;
        if (this.tunnelSequenceRemaining > 0) {
            isTunnel = true;
            this.tunnelSequenceRemaining--;
        } else if (chunkIndex < -2 && Math.random() < 0.2) {
            isTunnel = true;
            this.tunnelSequenceRemaining = Utils.randInt(2, 4); // Total 3-5 chunks
        }

        const hasGap = chunkIndex < -4 && !isTunnel && Math.random() < 0.25;
        group.userData.isTunnel = isTunnel;
        group.userData.hasGap = hasGap;

        // Ground plane
        if (!hasGap) {
            const groundGeo = new THREE.PlaneGeometry(this.trackWidth + 8, this.chunkSize, 4, 4);
            const groundMat = new THREE.MeshStandardMaterial({
                color: chunkIndex % 2 === 0 ? config.groundColor : config.groundColor2,
                roughness: 0.9,
                metalness: 0.1 // Slight dampness in tunnels
            });
            const ground = new THREE.Mesh(groundGeo, groundMat);
            ground.rotation.x = -Math.PI / 2;
            ground.position.set(0, 0, z - this.chunkSize / 2);
            ground.receiveShadow = true;
            group.add(ground);
        } else {
            // Create ground segments with a gap in the middle
            const gapSize = Utils.randFloat(6, 10);
            const gapPos = Utils.randFloat(this.chunkSize * 0.3, this.chunkSize * 0.7);
            const seg1Len = gapPos - gapSize / 2;
            const seg2Len = this.chunkSize - (gapPos + gapSize / 2);

            const groundMat = new THREE.MeshStandardMaterial({
                color: chunkIndex % 2 === 0 ? config.groundColor : config.groundColor2,
                roughness: 0.9
            });

            if (seg1Len > 1) {
                const g1 = new THREE.Mesh(new THREE.PlaneGeometry(this.trackWidth + 8, seg1Len), groundMat);
                g1.rotation.x = -Math.PI / 2;
                g1.position.set(0, 0, z - seg1Len / 2);
                g1.receiveShadow = true;
                group.add(g1);
            }
            if (seg2Len > 1) {
                const g2 = new THREE.Mesh(new THREE.PlaneGeometry(this.trackWidth + 8, seg2Len), groundMat);
                g2.rotation.x = -Math.PI / 2;
                g2.position.set(0, 0, z - this.chunkSize + seg2Len / 2);
                g2.receiveShadow = true;
                group.add(g2);
            }

            // Update pathfinding grid for the gap
            if (this.pathGrid) {
                const gapZStart = z - gapPos - gapSize / 2;
                const gapZEnd = z - gapPos + gapSize / 2;
                // Since our grid is absolute Z based on goalDistance, we calculate the offset
                // This will be handled in main.js _recalcPath for simplicity
                group.userData.gapZRange = [z - gapPos - gapSize/2, z - gapPos + gapSize/2];
            }
        }

        // Lane markings (subtle)
        for (let lane = -1; lane <= 1; lane++) {
            for (let seg = 0; seg < 4; seg++) {
                const markGeo = new THREE.PlaneGeometry(0.08, this.chunkSize / 6);
                const markMat = new THREE.MeshBasicMaterial({
                    color: 0xffffff,
                    transparent: true,
                    opacity: 0.06
                });
                const mark = new THREE.Mesh(markGeo, markMat);
                mark.rotation.x = -Math.PI / 2;
                mark.position.set(
                    lane * this.laneWidth + this.laneWidth / 2,
                    0.01,
                    z - this.chunkSize / 2 + seg * (this.chunkSize / 4) + this.chunkSize / 8
                );
                group.add(mark);
            }
        }

        // Side walls/decorations
        this._generateSideDecor(group, z, config, isTunnel);

        // Tunnel Roof
        if (isTunnel) {
            const roofGeo = new THREE.PlaneGeometry(this.trackWidth + 8, this.chunkSize);
            const roofMat = new THREE.MeshStandardMaterial({
                color: config.wallColor,
                roughness: 0.8,
                side: THREE.DoubleSide
            });
            const roof = new THREE.Mesh(roofGeo, roofMat);
            roof.rotation.x = Math.PI / 2;
            roof.position.set(0, 6, z - this.chunkSize / 2);
            group.add(roof);

            // Tunnel lighting (dim torches or neon)
            const torchColor = this.mapType === 'urban' ? 0x00ffff : 0xffaa44;
            const torch = new THREE.PointLight(torchColor, 0.8, 15);
            torch.position.set(0, 5, z - this.chunkSize / 2);
            group.add(torch);
        }

        this.scene.add(group);
        this.chunks.push(group);
    }

    _generateSideDecor(group, chunkZ, config, isTunnel) {
        const halfTrack = this.trackWidth / 2 + 1;

        if (isTunnel) {
            // Tunnel walls
            for (let side = -1; side <= 1; side += 2) {
                const wallGeo = new THREE.BoxGeometry(1, 6, this.chunkSize);
                const wallMat = new THREE.MeshStandardMaterial({ color: config.wallColor, roughness: 0.9 });
                const wall = new THREE.Mesh(wallGeo, wallMat);
                wall.position.set(side * (halfTrack + 1), 3, chunkZ - this.chunkSize / 2);
                group.add(wall);
            }
            // Interior decor (stalactites/stalagmites) - Denser
            for (let i = 0; i < 8; i++) {
                const z = chunkZ - Utils.randFloat(0, this.chunkSize);
                const x = Utils.randFloat(-this.trackWidth / 2 - 1, this.trackWidth / 2 + 1);
                if (Math.random() > 0.4) this._createStalactite(group, x, z);
                if (Math.random() > 0.7) this._createCaveDecor(group, x, z);
            }
            return;
        }

        for (let side = -1; side <= 1; side += 2) {
            for (let i = 0; i < 6; i++) {
                const z = chunkZ - (i / 6) * this.chunkSize - Utils.randFloat(0, 4);
                const x = side * (halfTrack + Utils.randFloat(1, 4));

                if (this.mapType === 'jungle') {
                    this._createTree(group, x, z);
                } else if (this.mapType === 'ruins') {
                    this._createRuinDecor(group, x, z);
                } else {
                    this._createUrbanDecor(group, x, z);
                }
            }
        }

        // Walls to bound the path
        for (let side = -1; side <= 1; side += 2) {
            const wallGeo = new THREE.BoxGeometry(1, 4, this.chunkSize);
            const wallMat = new THREE.MeshStandardMaterial({
                color: config.wallColor,
                roughness: 0.8,
                transparent: true,
                opacity: 0.4
            });
            const wall = new THREE.Mesh(wallGeo, wallMat);
            wall.position.set(side * (halfTrack + 4), 2, chunkZ - this.chunkSize / 2);
            wall.receiveShadow = true;
            group.add(wall);
        }
    }

    _createTree(group, x, z) {
        // Trunk
        const trunkH = Utils.randFloat(3, 6);
        const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.2, 0.35, trunkH, 6),
            new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: 0.9 })
        );
        trunk.position.set(x, trunkH / 2, z);
        trunk.castShadow = true;
        group.add(trunk);

        // Foliage
        const foliage = new THREE.Mesh(
            new THREE.SphereGeometry(Utils.randFloat(1.5, 2.5), 6, 5),
            new THREE.MeshStandardMaterial({ color: Utils.randPick([0x2a6a1a, 0x3a7a2a, 0x1a5a15]), roughness: 0.8 })
        );
        foliage.position.set(x, trunkH + 0.5, z);
        foliage.castShadow = true;
        group.add(foliage);
    }

    _createRuinDecor(group, x, z) {
        const type = Utils.randInt(0, 2);
        if (type === 0) {
            // Broken column
            const h = Utils.randFloat(2, 5);
            const col = new THREE.Mesh(
                new THREE.CylinderGeometry(0.4, 0.5, h, 8),
                new THREE.MeshStandardMaterial({ color: 0xb8a88a, roughness: 0.7 })
            );
            col.position.set(x, h / 2, z);
            col.rotation.z = Utils.randFloat(-0.1, 0.1);
            col.castShadow = true;
            group.add(col);
        } else if (type === 1) {
            // Stone block
            const block = new THREE.Mesh(
                new THREE.BoxGeometry(Utils.randFloat(1, 2), Utils.randFloat(0.8, 2), Utils.randFloat(1, 2)),
                new THREE.MeshStandardMaterial({ color: 0x9a8a7a, roughness: 0.85 })
            );
            block.position.set(x, 0.5, z);
            block.rotation.y = Utils.randFloat(0, Math.PI);
            block.castShadow = true;
            group.add(block);
        } else {
            // Fire brazier
            const brazier = new THREE.Mesh(
                new THREE.CylinderGeometry(0.3, 0.5, 1.5, 6),
                new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.6, metalness: 0.3 })
            );
            brazier.position.set(x, 0.75, z);
            group.add(brazier);
            const fireLight = new THREE.PointLight(0xff4400, 0.6, 8);
            fireLight.position.set(x, 2, z);
            group.add(fireLight);
        }
    }

    _createStalactite(group, x, z) {
        const h = Utils.randFloat(1.5, 3.5);
        const geo = new THREE.ConeGeometry(0.35, h, 6);
        const mat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.95 });
        const stal = new THREE.Mesh(geo, mat);
        
        const fromTop = Math.random() > 0.5;
        stal.position.set(x, fromTop ? 6 - h / 2 : h / 2, z);
        if (fromTop) stal.rotation.x = Math.PI;
        
        stal.castShadow = true;
        group.add(stal);
    }

    _createCaveDecor(group, x, z) {
        // Glowing fungi or crystals
        const crystal = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.2),
            new THREE.MeshStandardMaterial({ 
                color: 0x00ffff, 
                emissive: 0x00ffff, 
                emissiveIntensity: 1 
            })
        );
        crystal.position.set(x, Utils.randFloat(0.5, 5.5), z);
        group.add(crystal);
        
        const light = new THREE.PointLight(0x00ffff, 0.4, 4);
        light.position.copy(crystal.position);
        group.add(light);
    }

    _createUrbanDecor(group, x, z) {
        const type = Utils.randInt(0, 2);
        if (type === 0) {
            // Building segment
            const h = Utils.randFloat(5, 12);
            const building = new THREE.Mesh(
                new THREE.BoxGeometry(Utils.randFloat(2, 4), h, Utils.randFloat(2, 4)),
                new THREE.MeshStandardMaterial({
                    color: Utils.randPick([0x3a3a4a, 0x4a4a5a, 0x2a2a3a]),
                    roughness: 0.6,
                    metalness: 0.2
                })
            );
            building.position.set(x, h / 2, z);
            building.castShadow = true;
            group.add(building);

            // Windows (emissive spots)
            for (let wy = 2; wy < h - 1; wy += 2) {
                if (Math.random() > 0.4) {
                    const win = new THREE.Mesh(
                        new THREE.PlaneGeometry(0.5, 0.6),
                        new THREE.MeshBasicMaterial({
                            color: Utils.randPick([0xffdd88, 0x88ccff, 0xff8844]),
                            transparent: true,
                            opacity: 0.7
                        })
                    );
                    win.position.set(Math.abs(x) < x ? x - 1 : x + 1, wy, z);
                    win.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2;
                    group.add(win);
                }
            }
        } else if (type === 1) {
            // Street lamp
            const pole = new THREE.Mesh(
                new THREE.CylinderGeometry(0.05, 0.08, 4, 6),
                new THREE.MeshStandardMaterial({ color: 0x5a5a5a, metalness: 0.5 })
            );
            pole.position.set(x, 2, z);
            group.add(pole);
            const lampLight = new THREE.PointLight(0xffee88, 0.5, 10);
            lampLight.position.set(x, 4, z);
            group.add(lampLight);
        } else {
            // Debris pile
            for (let d = 0; d < 3; d++) {
                const debris = new THREE.Mesh(
                    new THREE.BoxGeometry(
                        Utils.randFloat(0.3, 1),
                        Utils.randFloat(0.2, 0.6),
                        Utils.randFloat(0.3, 1)
                    ),
                    new THREE.MeshStandardMaterial({ color: 0x5a5a5a, roughness: 0.9 })
                );
                debris.position.set(
                    x + Utils.randFloat(-0.5, 0.5),
                    Utils.randFloat(0.1, 0.3),
                    z + Utils.randFloat(-0.5, 0.5)
                );
                debris.rotation.set(
                    Utils.randFloat(0, 0.3),
                    Utils.randFloat(0, Math.PI),
                    Utils.randFloat(0, 0.3)
                );
                group.add(debris);
            }
        }
    }

    // Create goal marker
    createGoal(z) {
        this.goalZ = z;
        const group = new THREE.Group();

        // Goal arch
        const archMat = new THREE.MeshStandardMaterial({
            color: 0x00ffaa,
            emissive: 0x00ff88,
            emissiveIntensity: 0.5,
            transparent: true,
            opacity: 0.7,
            metalness: 0.3
        });

        // Left pillar
        const leftPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 5, 8), archMat);
        leftPillar.position.set(-3, 2.5, z);
        group.add(leftPillar);

        // Right pillar
        const rightPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 5, 8), archMat);
        rightPillar.position.set(3, 2.5, z);
        group.add(rightPillar);

        // Top beam
        const topBeam = new THREE.Mesh(new THREE.BoxGeometry(7, 0.5, 0.5), archMat);
        topBeam.position.set(0, 5, z);
        group.add(topBeam);

        // Goal light
        const goalLight = new THREE.PointLight(0x00ffaa, 1.5, 20);
        goalLight.position.set(0, 3, z);
        group.add(goalLight);

        // "FINISH" indicator on ground
        const finishGeo = new THREE.PlaneGeometry(8, 3);
        const finishMat = new THREE.MeshBasicMaterial({
            color: 0x00ffaa,
            transparent: true,
            opacity: 0.2
        });
        const finish = new THREE.Mesh(finishGeo, finishMat);
        finish.rotation.x = -Math.PI / 2;
        finish.position.set(0, 0.02, z);
        group.add(finish);

        this.goalMarker = group;
        this.scene.add(group);
    }

    // Update: generate chunks around player, cleanup distant ones
    update(playerZ) {
        const currentChunk = Math.floor(-playerZ / this.chunkSize);

        // Generate ahead
        for (let i = currentChunk - 1; i <= currentChunk + this.renderDistance; i++) {
            this.generateChunk(-i);
        }

        // Cleanup behind
        for (let i = this.chunks.length - 1; i >= 0; i--) {
            const ci = this.chunks[i].userData.chunkIndex;
            if (ci > -currentChunk + 3) {
                this.scene.remove(this.chunks[i]);
                this.chunks[i].traverse(child => {
                    if (child.geometry) child.geometry.dispose();
                    if (child.material) {
                        if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
                        else child.material.dispose();
                    }
                });
                this.loadedChunks.delete(ci);
                this.chunks.splice(i, 1);
            }
        }

        // Animate goal if visible
        if (this.goalMarker) {
            const t = performance.now() / 1000;
            this.goalMarker.children.forEach((child, i) => {
                if (child.isPointLight) {
                    child.intensity = 1.2 + Math.sin(t * 3) * 0.5;
                }
            });
        }

        // Move directional light shadow with player
        const dirLight = this.scene.getObjectByName('dirLight');
        if (dirLight) {
            dirLight.position.set(10, 20, playerZ - 10);
            dirLight.target.position.set(0, 0, playerZ - 15);
            dirLight.target.updateMatrixWorld();
        }
    }

    // Check if player reached goal
    isAtGoal(playerZ) {
        return playerZ <= this.goalZ + 2;
    }

    // Clear all
    clear() {
        for (const chunk of this.chunks) {
            this.scene.remove(chunk);
            chunk.traverse(child => {
                if (child.geometry) child.geometry.dispose();
                if (child.material) {
                    if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
                    else child.material.dispose();
                }
            });
        }
        this.chunks = [];
        this.loadedChunks.clear();
        if (this.goalMarker) {
            this.scene.remove(this.goalMarker);
            this.goalMarker = null;
        }
        // Remove lights
        ['ambientLight', 'dirLight', 'hemiLight', 'extraLight', 'extraLight2'].forEach(name => {
            const obj = this.scene.getObjectByName(name);
            if (obj) this.scene.remove(obj);
        });
    }
}

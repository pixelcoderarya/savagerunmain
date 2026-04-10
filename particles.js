// ===== SAVAGE RUN — Particle Effects System =====

class ParticleSystem {
    constructor(scene) {
        this.scene = scene;
        this.systems = [];
    }

    // Create speed trail behind player
    createSpeedTrail() {
        const count = 80;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);
        const sizes = new Float32Array(count);

        for (let i = 0; i < count; i++) {
            positions[i * 3] = 0;
            positions[i * 3 + 1] = -999;
            positions[i * 3 + 2] = 0;
            colors[i * 3] = 0;
            colors[i * 3 + 1] = 1;
            colors[i * 3 + 2] = 0.7;
            sizes[i] = 0.15;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

        const material = new THREE.PointsMaterial({
            size: 0.2,
            vertexColors: true,
            transparent: true,
            opacity: 0.6,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const points = new THREE.Points(geometry, material);
        this.scene.add(points);

        const sys = {
            type: 'speedTrail',
            points,
            geometry,
            lifetimes: new Float32Array(count).fill(0),
            currentIndex: 0,
            count
        };
        this.systems.push(sys);
        return sys;
    }

    // Emit speed trail particle at position
    emitSpeedTrail(sys, x, y, z, intensity = 1) {
        const positions = sys.geometry.attributes.position.array;
        const colors = sys.geometry.attributes.color.array;
        const idx = sys.currentIndex;
        const i3 = idx * 3;

        positions[i3] = x + (Math.random() - 0.5) * 0.3;
        positions[i3 + 1] = y + Math.random() * 0.5;
        positions[i3 + 2] = z + (Math.random() - 0.5) * 0.3;

        colors[i3] = 0.2 * intensity;
        colors[i3 + 1] = 0.8 + 0.2 * intensity;
        colors[i3 + 2] = 0.6;

        sys.lifetimes[idx] = 1.0;
        sys.currentIndex = (sys.currentIndex + 1) % sys.count;
        sys.geometry.attributes.position.needsUpdate = true;
        sys.geometry.attributes.color.needsUpdate = true;
    }

    // Create A* path glow particles
    createPathGlow() {
        const count = 300;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);

        for (let i = 0; i < count; i++) {
            positions[i * 3] = 0;
            positions[i * 3 + 1] = -999;
            positions[i * 3 + 2] = 0;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        const material = new THREE.PointsMaterial({
            size: 0.25,
            vertexColors: true,
            transparent: true,
            opacity: 0.5,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const points = new THREE.Points(geometry, material);
        this.scene.add(points);

        const sys = { type: 'pathGlow', points, geometry, count };
        this.systems.push(sys);
        return sys;
    }

    // Update path glow to show A* computed path
    updatePathGlow(sys, path, time) {
        const positions = sys.geometry.attributes.position.array;
        const colors = sys.geometry.attributes.color.array;
        let idx = 0;

        if (path && path.length > 1) {
            const step = Math.max(1, Math.floor(path.length / (sys.count / 2)));
            for (let p = 0; p < path.length && idx < sys.count; p += step) {
                const wp = path[p];
                const i3 = idx * 3;
                const wave = Math.sin(time * 3 + p * 0.3) * 0.15;

                positions[i3] = wp.x + (Math.random() - 0.5) * 0.2;
                positions[i3 + 1] = 0.3 + wave + Math.random() * 0.2;
                positions[i3 + 2] = wp.z + (Math.random() - 0.5) * 0.2;

                // Color: blue-ish safe, red-ish dangerous
                const danger = wp.danger || 0;
                colors[i3] = 0.3 + danger * 0.07;
                colors[i3 + 1] = 0.5 - danger * 0.03;
                colors[i3 + 2] = 1.0 - danger * 0.05;
                idx++;
            }
        }

        // Hide unused particles
        for (; idx < sys.count; idx++) {
            positions[idx * 3 + 1] = -999;
        }

        sys.geometry.attributes.position.needsUpdate = true;
        sys.geometry.attributes.color.needsUpdate = true;
    }

    // Create predator danger aura
    createDangerAura() {
        const count = 60;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);

        for (let i = 0; i < count; i++) {
            positions[i * 3 + 1] = -999;
            colors[i * 3] = 1;
            colors[i * 3 + 1] = 0.1;
            colors[i * 3 + 2] = 0;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        const material = new THREE.PointsMaterial({
            size: 0.4,
            vertexColors: true,
            transparent: true,
            opacity: 0.5,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const points = new THREE.Points(geometry, material);
        this.scene.add(points);

        const sys = { type: 'dangerAura', points, geometry, count };
        this.systems.push(sys);
        return sys;
    }

    // Update danger aura around predator
    updateDangerAura(sys, px, py, pz, time, intensity) {
        const positions = sys.geometry.attributes.position.array;
        const colors = sys.geometry.attributes.color.array;
        for (let i = 0; i < sys.count; i++) {
            const i3 = i * 3;
            const angle = (i / sys.count) * Math.PI * 2 + time * 2;
            const radius = 1.5 + Math.sin(time * 3 + i) * 0.5;
            const heightOffset = Math.sin(time * 4 + i * 0.5) * 0.5 + 0.5;

            positions[i3] = px + Math.cos(angle) * radius;
            positions[i3 + 1] = py + heightOffset;
            positions[i3 + 2] = pz + Math.sin(angle) * radius;

            colors[i3] = 1;
            colors[i3 + 1] = 0.1 + Math.sin(time * 5 + i) * 0.1;
            colors[i3 + 2] = 0;
        }
        sys.geometry.attributes.position.needsUpdate = true;
        sys.geometry.attributes.color.needsUpdate = true;
        sys.points.material.opacity = 0.3 + intensity * 0.4;
    }

    // Create dust burst effect
    createDustBurst(x, y, z, color = 0xaa8855) {
        const count = 20;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const velocities = [];

        for (let i = 0; i < count; i++) {
            positions[i * 3] = x;
            positions[i * 3 + 1] = y;
            positions[i * 3 + 2] = z;
            velocities.push({
                x: (Math.random() - 0.5) * 3,
                y: Math.random() * 2 + 1,
                z: (Math.random() - 0.5) * 3
            });
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const c = new THREE.Color(color);
        const material = new THREE.PointsMaterial({
            size: 0.2,
            color: c,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const points = new THREE.Points(geometry, material);
        this.scene.add(points);

        const sys = {
            type: 'burst',
            points,
            geometry,
            velocities,
            count,
            life: 1.0,
            maxLife: 1.0
        };
        this.systems.push(sys);
        return sys;
    }

    // Create environmental particles
    createEnvironmentParticles(mapType) {
        const count = 150;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);
        const velocities = [];

        let color;
        if (mapType === 'jungle') color = new THREE.Color(0x88ff44);
        else if (mapType === 'ruins') color = new THREE.Color(0xff8844);
        else color = new THREE.Color(0x4488ff);

        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 80;
            positions[i * 3 + 1] = Math.random() * 10;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 80;

            const variation = 0.3;
            colors[i * 3] = color.r + (Math.random() - 0.5) * variation;
            colors[i * 3 + 1] = color.g + (Math.random() - 0.5) * variation;
            colors[i * 3 + 2] = color.b + (Math.random() - 0.5) * variation;

            velocities.push({
                x: (Math.random() - 0.5) * 0.3,
                y: -Math.random() * 0.5 - 0.1,
                z: (Math.random() - 0.5) * 0.3
            });
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        const material = new THREE.PointsMaterial({
            size: mapType === 'jungle' ? 0.12 : 0.15,
            vertexColors: true,
            transparent: true,
            opacity: 0.6,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const points = new THREE.Points(geometry, material);
        this.scene.add(points);

        const sys = { type: 'environment', points, geometry, velocities, count, mapType };
        this.systems.push(sys);
        return sys;
    }

    // Update all particle systems
    update(dt, time, playerPos) {
        for (let s = this.systems.length - 1; s >= 0; s--) {
            const sys = this.systems[s];

            if (sys.type === 'speedTrail') {
                const positions = sys.geometry.attributes.position.array;
                const colors = sys.geometry.attributes.color.array;
                for (let i = 0; i < sys.count; i++) {
                    if (sys.lifetimes[i] > 0) {
                        sys.lifetimes[i] -= dt * 2;
                        positions[i * 3 + 1] += dt * 0.5;
                        colors[i * 3 + 1] *= 0.98;
                        if (sys.lifetimes[i] <= 0) {
                            positions[i * 3 + 1] = -999;
                        }
                    }
                }
                sys.geometry.attributes.position.needsUpdate = true;
                sys.geometry.attributes.color.needsUpdate = true;
            }

            if (sys.type === 'burst') {
                sys.life -= dt * 2;
                if (sys.life <= 0) {
                    this.scene.remove(sys.points);
                    sys.geometry.dispose();
                    sys.points.material.dispose();
                    this.systems.splice(s, 1);
                    continue;
                }
                const positions = sys.geometry.attributes.position.array;
                for (let i = 0; i < sys.count; i++) {
                    const v = sys.velocities[i];
                    v.y -= 5 * dt;
                    positions[i * 3] += v.x * dt;
                    positions[i * 3 + 1] += v.y * dt;
                    positions[i * 3 + 2] += v.z * dt;
                }
                sys.points.material.opacity = sys.life / sys.maxLife * 0.8;
                sys.geometry.attributes.position.needsUpdate = true;
            }

            if (sys.type === 'environment' && playerPos) {
                const positions = sys.geometry.attributes.position.array;
                for (let i = 0; i < sys.count; i++) {
                    const i3 = i * 3;
                    const v = sys.velocities[i];
                    positions[i3] += v.x * dt;
                    positions[i3 + 1] += v.y * dt;
                    positions[i3 + 2] += v.z * dt;

                    // Wrap around player
                    if (positions[i3 + 1] < 0) {
                        positions[i3 + 1] = 10;
                        positions[i3] = playerPos.x + (Math.random() - 0.5) * 60;
                        positions[i3 + 2] = playerPos.z + (Math.random() - 0.5) * 60;
                    }
                    // Keep near player
                    if (Math.abs(positions[i3] - playerPos.x) > 40) {
                        positions[i3] = playerPos.x + (Math.random() - 0.5) * 40;
                    }
                    if (Math.abs(positions[i3 + 2] - playerPos.z) > 40) {
                        positions[i3 + 2] = playerPos.z + (Math.random() - 0.5) * 40;
                    }
                }
                sys.geometry.attributes.position.needsUpdate = true;
            }
        }
    }

    // Cleanup all systems
    dispose() {
        for (const sys of this.systems) {
            this.scene.remove(sys.points);
            sys.geometry.dispose();
            sys.points.material.dispose();
        }
        this.systems = [];
    }
}

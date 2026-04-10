// ===== SAVAGE RUN — Cinematic Camera System =====

class CameraController {
    constructor(camera) {
        this.camera = camera;
        this.target = new THREE.Vector3();
        this.baseOffset = new THREE.Vector3(0, 8, 12);
        this.tunnelOffset = new THREE.Vector3(0, 4, 8);
        this.currentOffset = new THREE.Vector3(0, 8, 12);
        this.lookAhead = new THREE.Vector3(0, 2, -8);
        this.inTunnel = false;
        this.smoothSpeed = 5;
        this.baseFov = 65;
        this.currentFov = 65;
        this.targetFov = 65;
        this.shakeIntensity = 0;
        this.shakeDecay = 5;
        this.shakeOffset = new THREE.Vector3();
        this.introMode = false;
        this.introTime = 0;
        this.velocity = new THREE.Vector3();
    }

    setTarget(pos) {
        this.target.copy(pos);
    }

    shake(intensity) {
        this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    }

    setSprintFov(isSprinting) {
        this.targetFov = isSprinting ? 78 : this.baseFov;
    }

    setDangerFov(dangerLevel) {
        if (dangerLevel > 0.7) {
            this.targetFov = Math.max(this.targetFov, 72);
        }
    }

    setTunnelMode(inTunnel) {
        this.inTunnel = inTunnel;
    }

    startIntro(playerPos, predatorPos) {
        this.introMode = true;
        this.introTime = 0;
        this._introPlayerPos = playerPos.clone();
        this._introPredatorPos = predatorPos.clone();
    }

    update(dt, playerForward) {
        if (this.introMode) {
            this._updateIntro(dt);
            return;
        }

        // Smooth offset transition
        const targetOffset = this.inTunnel ? this.tunnelOffset : this.baseOffset;
        this.currentOffset.lerp(targetOffset, dt * 5);

        // Smooth follow
        const desiredPos = new THREE.Vector3(
            this.target.x + this.currentOffset.x,
            this.target.y + this.currentOffset.y,
            this.target.z + this.currentOffset.z
        );

        this.camera.position.lerp(desiredPos, this.smoothSpeed * dt);

        // Look at point ahead of player
        const lookAt = new THREE.Vector3(
            this.target.x + this.lookAhead.x,
            this.target.y + this.lookAhead.y,
            this.target.z + this.lookAhead.z
        );
        this.camera.lookAt(lookAt);

        // FOV lerp
        this.currentFov = Utils.lerp(this.currentFov, this.targetFov, dt * 4);
        this.camera.fov = this.currentFov;
        this.camera.updateProjectionMatrix();

        // Camera shake
        if (this.shakeIntensity > 0.01) {
            this.shakeOffset.set(
                (Math.random() - 0.5) * this.shakeIntensity,
                (Math.random() - 0.5) * this.shakeIntensity * 0.5,
                (Math.random() - 0.5) * this.shakeIntensity * 0.3
            );
            this.camera.position.add(this.shakeOffset);
            this.shakeIntensity *= Math.pow(0.1, dt * this.shakeDecay);
        }
    }

    _updateIntro(dt) {
        this.introTime += dt;
        const t = this.introTime;

        if (t < 2) {
            // Dramatic zoom on predator
            const f = Utils.easeInOutCubic(Math.min(t / 2, 1));
            this.camera.position.set(
                this._introPredatorPos.x + 5,
                this._introPredatorPos.y + 3 + (1 - f) * 5,
                this._introPredatorPos.z + 5
            );
            this.camera.lookAt(this._introPredatorPos);
        } else if (t < 4) {
            // Sweep to player
            const f = Utils.easeInOutCubic((t - 2) / 2);
            this.camera.position.set(
                Utils.lerp(this._introPredatorPos.x + 5, this._introPlayerPos.x, f),
                Utils.lerp(this._introPredatorPos.y + 3, this._introPlayerPos.y + 10, f),
                Utils.lerp(this._introPredatorPos.z + 5, this._introPlayerPos.z + 15, f)
            );
            const lookTarget = new THREE.Vector3(
                Utils.lerp(this._introPredatorPos.x, this._introPlayerPos.x, f),
                Utils.lerp(this._introPredatorPos.y, this._introPlayerPos.y + 2, f),
                Utils.lerp(this._introPredatorPos.z, this._introPlayerPos.z, f)
            );
            this.camera.lookAt(lookTarget);
        } else {
            // Settle into gameplay position
            const f = Utils.easeInOutCubic(Math.min((t - 4) / 1, 1));
            const gamePos = new THREE.Vector3(
                this._introPlayerPos.x + this.baseOffset.x,
                this._introPlayerPos.y + this.baseOffset.y,
                this._introPlayerPos.z + this.baseOffset.z
            );
            this.camera.position.lerp(gamePos, f);
            this.camera.lookAt(
                this._introPlayerPos.x,
                this._introPlayerPos.y + 2,
                this._introPlayerPos.z - 5
            );
            if (t > 5) {
                this.introMode = false;
            }
        }
    }
}

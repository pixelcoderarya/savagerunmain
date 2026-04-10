// ===== SAVAGE RUN — Player Controller =====

class Player {
    constructor(scene) {
        this.scene = scene;
        this.mesh = null;
        this.group = new THREE.Group();

        // Position & movement
        this.position = new THREE.Vector3(0, 0, 0);
        this.velocity = new THREE.Vector3(0, 0, 0);
        this.forwardSpeed = 12;
        this.baseForwardSpeed = 12;
        this.lateralSpeed = 15;
        this.height = 1.8;

        // Lane system
        this.laneWidth = 3;
        this.lanes = [-this.laneWidth, 0, this.laneWidth];
        this.currentLane = 1;
        this.targetX = 0;

        // Jump
        this.isGrounded = true;
        this.jumpForce = 10;
        this.gravity = 25;
        this.jumpHeight = 0;

        // Slide
        this.isSliding = false;
        this.slideTimer = 0;
        this.slideDuration = 0.8;

        // Sprint
        this.isSprinting = false;
        this.stamina = 100;
        this.maxStamina = 100;
        this.staminaUseRate = 30;
        this.staminaRegenRate = 8; // Nerfed from 12
        this.sprintMultiplier = 1.7;

        // Swing & Fall
        this.isSwinging = false;
        this.swingAnchor = null;
        this.swingTime = 0;
        this.swingDuration = 1.2;
        this.falling = false;

        // State
        this.alive = true;
        this.invincible = false;
        this.invincibleTimer = 0;
        this.distanceTraveled = 0;
        this.obstaclesDodged = 0;
        this.timePlayed = 0;

        // Animation
        this.animState = 'run';
        this.bobTime = 0;
        this.limbSwing = 0;

        this._buildModel();
        scene.add(this.group);
    }

    _buildModel() {
        // Procedural humanoid character
        const bodyMat = new THREE.MeshStandardMaterial({
            color: 0x2288aa,
            roughness: 0.5,
            metalness: 0.2
        });
        const skinMat = new THREE.MeshStandardMaterial({
            color: 0xddaa88,
            roughness: 0.6
        });
        const shoesMat = new THREE.MeshStandardMaterial({
            color: 0x333333,
            roughness: 0.4,
            metalness: 0.3
        });

        // Torso
        this.torso = new THREE.Mesh(
            new THREE.BoxGeometry(0.7, 0.9, 0.4),
            bodyMat
        );
        this.torso.position.y = 1.2;
        this.torso.castShadow = true;
        this.group.add(this.torso);

        // Head
        this.head = new THREE.Mesh(
            new THREE.SphereGeometry(0.22, 8, 6),
            skinMat
        );
        this.head.position.y = 1.85;
        this.head.castShadow = true;
        this.group.add(this.head);

        // Hair
        const hair = new THREE.Mesh(
            new THREE.SphereGeometry(0.24, 8, 6),
            new THREE.MeshStandardMaterial({ color: 0x2a1a0a })
        );
        hair.position.y = 1.92;
        hair.scale.set(1, 0.7, 1);
        this.group.add(hair);

        // Arms
        this.leftArm = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 0.7, 0.18),
            bodyMat
        );
        this.leftArm.position.set(-0.5, 1.15, 0);
        this.leftArm.castShadow = true;
        this.group.add(this.leftArm);

        this.rightArm = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 0.7, 0.18),
            bodyMat
        );
        this.rightArm.position.set(0.5, 1.15, 0);
        this.rightArm.castShadow = true;
        this.group.add(this.rightArm);

        // Legs
        this.leftLeg = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.7, 0.22),
            new THREE.MeshStandardMaterial({ color: 0x334455, roughness: 0.7 })
        );
        this.leftLeg.position.set(-0.18, 0.4, 0);
        this.leftLeg.castShadow = true;
        this.group.add(this.leftLeg);

        this.rightLeg = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.7, 0.22),
            new THREE.MeshStandardMaterial({ color: 0x334455, roughness: 0.7 })
        );
        this.rightLeg.position.set(0.18, 0.4, 0);
        this.rightLeg.castShadow = true;
        this.group.add(this.rightLeg);

        // Shoes
        this.leftShoe = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.12, 0.35),
            shoesMat
        );
        this.leftShoe.position.set(-0.18, 0.06, 0.05);
        this.group.add(this.leftShoe);

        this.rightShoe = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.12, 0.35),
            shoesMat
        );
        this.rightShoe.position.set(0.18, 0.06, 0.05);
        this.group.add(this.rightShoe);
    }

    reset(startPos) {
        this.position.copy(startPos);
        this.velocity.set(0, 0, 0);
        this.currentLane = 1;
        this.targetX = 0;
        this.isGrounded = true;
        this.isSliding = false;
        this.slideTimer = 0;
        this.isSprinting = false;
        this.stamina = this.maxStamina;
        this.alive = true;
        this.invincible = false;
        this.distanceTraveled = 0;
        this.obstaclesDodged = 0;
        this.timePlayed = 0;
        this.forwardSpeed = this.baseForwardSpeed;
        this.isSwinging = false;
        this.falling = false;
        this.group.position.copy(startPos);
        this.group.scale.set(1, 1, 1);
        this.group.rotation.set(0, 0, 0);
    }

    update(dt) {
        if (!this.alive) return;
        this.timePlayed += dt;

        // Handle input
        this._handleMovement(dt);
        this._handleJump(dt);
        this._handleSlide(dt);
        this._handleSprint(dt);

        // Apply forward movement
        const speed = this.isSprinting ? this.forwardSpeed * this.sprintMultiplier : this.forwardSpeed;
        this.position.z -= speed * dt;
        this.distanceTraveled += speed * dt;

        // Lateral movement (lane-based)
        this.targetX = this.lanes[this.currentLane];
        const lerpSpeed = this.lateralSpeed * dt;
        this.position.x = Utils.lerp(this.position.x, this.targetX, Math.min(lerpSpeed, 1));

        // Gravity & Falling
        if (this.falling) {
            this.velocity.y -= this.gravity * dt;
            this.position.y += this.velocity.y * dt * 0.5;
            this.position.z -= speed * dt * 0.2; // Slow down forward
            if (this.position.y < -15) {
                this.alive = false;
            }
        } else if (this.isSwinging) {
            this._handleSwinging(dt);
        } else if (!this.isGrounded) {
            this.velocity.y -= this.gravity * dt;
            this.position.y += this.velocity.y * dt;
            if (this.position.y <= 0) {
                this.position.y = 0;
                this.velocity.y = 0;
                this.isGrounded = true;
            }
        }

        // Invincibility timer
        if (this.invincible) {
            this.invincibleTimer -= dt;
            if (this.invincibleTimer <= 0) {
                this.invincible = false;
            }
        }

        // Update visual position
        this.group.position.copy(this.position);

        // Animate
        this._animate(dt, speed);

        // Gradually increase speed over time (difficulty)
        this.forwardSpeed = this.baseForwardSpeed + this.timePlayed * 0.12;
    }

    _handleSwinging(dt) {
        this.swingTime += dt;
        const t = this.swingTime / this.swingDuration;
        
        // Pendulum arc (parametric)
        // From zStart to zEnd, with a dip in Y
        const angle = Utils.lerp(Math.PI * 1.3, Math.PI * 1.7, t);
        const radius = 6;
        
        this.position.z = this.swingAnchor.z + Math.cos(angle) * radius;
        this.position.y = this.swingAnchor.y + Math.sin(angle) * radius;
        
        if (t >= 1) {
            this.isSwinging = false;
            this.velocity.y = 5; // Small hop off
            this.isGrounded = false;
            this.animState = 'jump';
        }
    }

    startSwing(anchor) {
        if (this.isSwinging || !this.alive) return;
        this.isSwinging = true;
        this.swingAnchor = anchor;
        this.swingTime = 0;
        this.animState = 'swing';
    }

    _handleMovement(dt) {
        if (Input.isJustPressed('ArrowLeft') || Input.isJustPressed('KeyA')) {
            if (this.currentLane > 0) {
                this.currentLane--;
            }
        }
        if (Input.isJustPressed('ArrowRight') || Input.isJustPressed('KeyD')) {
            if (this.currentLane < 2) {
                this.currentLane++;
            }
        }
    }

    _handleJump(dt) {
        if (Input.isJump() && this.isGrounded && !this.isSliding) {
            this.velocity.y = this.jumpForce;
            this.isGrounded = false;
            this.animState = 'jump';
            AudioManager.playJump();
        }
    }

    _handleSlide(dt) {
        if (Input.isSlide() && this.isGrounded && !this.isSliding) {
            this.isSliding = true;
            this.slideTimer = this.slideDuration;
            this.animState = 'slide';
            AudioManager.playSlide();
        }

        if (this.isSliding) {
            this.slideTimer -= dt;
            if (this.slideTimer <= 0) {
                this.isSliding = false;
                this.animState = 'run';
            }
        }
    }

    _handleSprint(dt) {
        if (Input.isSprint() && this.stamina > 0) {
            this.isSprinting = true;
            this.stamina -= this.staminaUseRate * dt;
            this.stamina = Math.max(0, this.stamina);
            if (this.stamina <= 0) {
                this.isSprinting = false;
            }
        } else {
            this.isSprinting = false;
            this.stamina += this.staminaRegenRate * dt;
            this.stamina = Math.min(this.maxStamina, this.stamina);
        }
    }

    _animate(dt, speed) {
        this.bobTime += dt * speed * 0.7;
        this.limbSwing = Math.sin(this.bobTime * 1.2);

        if (this.falling) {
            this.group.rotation.x += dt * 5;
            this.group.rotation.y += dt * 3;
        } else if (this.isSwinging) {
            // Swinging pose
            this.group.scale.y = 1;
            this.leftArm.rotation.x = -2.5;
            this.rightArm.rotation.x = -2.5;
            this.leftLeg.rotation.x = 0.5;
            this.rightLeg.rotation.x = 0.5;
            this.torso.rotation.x = -0.2;
        } else if (this.isSliding) {
            // Slide pose
            const t = 1 - this.slideTimer / this.slideDuration;
            this.group.scale.y = 0.5;
            this.group.position.y = this.position.y;
            this.torso.rotation.x = 0.3;
        } else if (!this.isGrounded) {
            // Jump pose
            this.group.scale.y = 1;
            this.leftArm.rotation.x = -0.5;
            this.rightArm.rotation.x = -0.5;
            this.leftLeg.rotation.x = 0.3;
            this.rightLeg.rotation.x = -0.3;
            this.torso.rotation.x = 0;
        } else {
            // Run animation
            this.group.scale.y = 1;
            const swing = this.limbSwing * 0.8;
            this.leftArm.rotation.x = swing;
            this.rightArm.rotation.x = -swing;
            this.leftLeg.rotation.x = -swing * 0.7;
            this.rightLeg.rotation.x = swing * 0.7;
            this.leftShoe.position.z = 0.05 + Math.sin(this.bobTime * 1.2) * 0.05;
            this.rightShoe.position.z = 0.05 - Math.sin(this.bobTime * 1.2) * 0.05;

            // Body bob
            this.torso.position.y = 1.2 + Math.abs(Math.sin(this.bobTime * 1.2)) * 0.05;
            this.head.position.y = 1.85 + Math.abs(Math.sin(this.bobTime * 1.2)) * 0.03;
            this.torso.rotation.x = 0;

            // Sprint lean
            if (this.isSprinting) {
                this.torso.rotation.x = 0.15;
            }
        }

        // Invincibility flash
        if (this.invincible) {
            this.group.visible = Math.sin(this.invincibleTimer * 20) > 0;
        } else {
            this.group.visible = true;
        }
    }

    // Apply speed boost power-up
    applySpeedBoost(active) {
        if (active) {
            this.forwardSpeed = this.baseForwardSpeed * 2;
        }
    }

    // Hit obstacle
    hit() {
        if (this.invincible) return false;
        this.invincible = true;
        this.invincibleTimer = 1.5;
        AudioManager.playImpact();
        return true;
    }

    die() {
        this.alive = false;
        this.forwardSpeed = 0;
    }

    getWorldPosition() {
        return this.position.clone();
    }

    dispose() {
        this.scene.remove(this.group);
    }
}

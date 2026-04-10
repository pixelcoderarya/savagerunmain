// ===== SAVAGE RUN — Utility Functions =====

const Utils = {
    // Clamp value between min and max
    clamp(val, min, max) {
        return Math.max(min, Math.min(max, val));
    },

    // Linear interpolation
    lerp(a, b, t) {
        return a + (b - a) * t;
    },

    // Smooth damp (for camera-like smoothing)
    smoothDamp(current, target, velocity, smoothTime, dt) {
        smoothTime = Math.max(0.0001, smoothTime);
        const omega = 2 / smoothTime;
        const x = omega * dt;
        const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
        let change = current - target;
        const maxChange = Infinity;
        change = Utils.clamp(change, -maxChange, maxChange);
        const temp = (velocity + omega * change) * dt;
        velocity = (velocity - omega * temp) * exp;
        let output = target + (change + temp) * exp;
        return { value: output, velocity: velocity };
    },

    // Distance 2D
    dist2D(x1, z1, x2, z2) {
        const dx = x2 - x1;
        const dz = z2 - z1;
        return Math.sqrt(dx * dx + dz * dz);
    },

    // Random float in range
    randFloat(min, max) {
        return min + Math.random() * (max - min);
    },

    // Random int in range (inclusive)
    randInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    },

    // Random pick from array
    randPick(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
    },

    // Ease in-out cubic
    easeInOutCubic(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    },

    // Ease out elastic
    easeOutElastic(t) {
        const c4 = (2 * Math.PI) / 3;
        return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
    },

    // Create 3D color from hex
    hexColor(hex) {
        return new THREE.Color(hex);
    },

    // Format time as M:SS
    formatTime(seconds) {
        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60);
        return `${m}:${s.toString().padStart(2, '0')}`;
    },

    // Debounce function
    debounce(fn, delay) {
        let timeout;
        return (...args) => {
            clearTimeout(timeout);
            timeout = setTimeout(() => fn(...args), delay);
        };
    },

    // Object pool for performance
    createPool(factory, initialSize = 20) {
        const pool = [];
        const active = [];
        for (let i = 0; i < initialSize; i++) {
            pool.push(factory());
        }
        return {
            get() {
                const obj = pool.length > 0 ? pool.pop() : factory();
                active.push(obj);
                return obj;
            },
            release(obj) {
                const idx = active.indexOf(obj);
                if (idx !== -1) {
                    active.splice(idx, 1);
                    pool.push(obj);
                }
            },
            getActive() { return active; },
            releaseAll() {
                while (active.length > 0) {
                    pool.push(active.pop());
                }
            }
        };
    },

    // Simple AABB collision check
    checkAABB(a, b) {
        return (
            a.min.x <= b.max.x && a.max.x >= b.min.x &&
            a.min.y <= b.max.y && a.max.y >= b.min.y &&
            a.min.z <= b.max.z && a.max.z >= b.min.z
        );
    },

    // Box3 from position and size
    makeBox(pos, size) {
        return {
            min: { x: pos.x - size.x / 2, y: pos.y, z: pos.z - size.z / 2 },
            max: { x: pos.x + size.x / 2, y: pos.y + size.y, z: pos.z + size.z / 2 }
        };
    }
};

// Input manager
const Input = {
    keys: {},
    justPressed: {},
    _prevKeys: {},

    init() {
        window.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;
            e.preventDefault();
        });
        window.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
            e.preventDefault();
        });
        // Prevent context menu
        window.addEventListener('contextmenu', (e) => e.preventDefault());
    },

    update() {
        for (const key in this.keys) {
            this.justPressed[key] = this.keys[key] && !this._prevKeys[key];
        }
        this._prevKeys = { ...this.keys };
    },

    isDown(code) { return !!this.keys[code]; },
    isJustPressed(code) { return !!this.justPressed[code]; },

    isLeft() { return this.isDown('ArrowLeft') || this.isDown('KeyA'); },
    isRight() { return this.isDown('ArrowRight') || this.isDown('KeyD'); },
    isUp() { return this.isDown('ArrowUp') || this.isDown('KeyW'); },
    isDown2() { return this.isDown('ArrowDown') || this.isDown('KeyS'); },
    isJump() { return this.isJustPressed('Space'); },
    isSlide() { return this.isJustPressed('ShiftLeft') || this.isJustPressed('ShiftRight'); },
    isSprint() { return this.isDown('KeyZ'); },
    isUsePowerup() { return this.isJustPressed('KeyE'); }
};

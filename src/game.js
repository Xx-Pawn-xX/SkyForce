import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

export class Game {
  constructor({ container, onGameOver }) {
    this.container = container;
    this.onGameOver = onGameOver;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050817);
    this.scene.fog = new THREE.FogExp2(0x050817, 0.012);

    this.camera = new THREE.PerspectiveCamera(
      55,
      window.innerWidth / window.innerHeight,
      0.1,
      150
    );
    this.camera.position.set(0, 0, 18);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;

    this.container.appendChild(this.renderer.domElement);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(
      new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.8,
        0.55,
        0.12
      )
    );

    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerWorld = new THREE.Vector3();
    this.pointerPlane = new THREE.Plane(
      new THREE.Vector3(0, 0, 1),
      0
    );

    this.keys = {};
    this.enemies = [];
    this.playerBullets = [];
    this.enemyBullets = [];
    this.particles = [];
    this.stars = [];

    this.score = 0;
    this.health = 100;
    this.wave = 1;
    this.running = false;
    this.destroyed = false;
    this.elapsed = 0;
    this.spawnTimer = 0;
    this.fireTimer = 0;
    this.damageTimer = 0;
    this.shake = 0;
    this.pointerActive = false;
    this.pointerDown = false;
    this.spaceDown = false;
    this.playerTarget = new THREE.Vector3(0, -5.2, 0);

    this.createLights();
    this.createBackground();
    this.createPlanet();
    this.createPlayer();
    this.bindEvents();
    this.resize();

    this.animate();
  }

  createLights() {
    this.scene.add(new THREE.AmbientLight(0x7895bd, 1.5));

    const blueLight = new THREE.PointLight(0x168cff, 90, 45);
    blueLight.position.set(-7, 3, 8);
    this.scene.add(blueLight);

    const cyanLight = new THREE.PointLight(0x20eaff, 65, 35);
    cyanLight.position.set(7, -4, 6);
    this.scene.add(cyanLight);
  }

  createBackground() {
    const starGeometry = new THREE.BufferGeometry();
    const positions = [];
    const colors = [];

    for (let i = 0; i < 1800; i++) {
      positions.push(
        (Math.random() - 0.5) * 55,
        (Math.random() - 0.5) * 75,
        -Math.random() * 35 - 4
      );

      const tint = Math.random();
      colors.push(
        0.45 + tint * 0.45,
        0.62 + tint * 0.35,
        0.85 + tint * 0.15
      );
    }

    starGeometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3)
    );
    starGeometry.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(colors, 3)
    );

    const starMaterial = new THREE.PointsMaterial({
      size: 0.075,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      sizeAttenuation: true
    });

    this.starField = new THREE.Points(starGeometry, starMaterial);
    this.scene.add(this.starField);

    const nebulaMaterial = new THREE.MeshBasicMaterial({
      color: 0x112b68,
      transparent: true,
      opacity: 0.15,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    for (let i = 0; i < 7; i++) {
      const nebula = new THREE.Mesh(
        new THREE.CircleGeometry(3 + Math.random() * 4, 48),
        nebulaMaterial.clone()
      );

      nebula.position.set(
        (Math.random() - 0.5) * 25,
        (Math.random() - 0.5) * 28,
        -12 - Math.random() * 8
      );
      nebula.scale.set(
        1.3 + Math.random(),
        0.5 + Math.random(),
        1
      );
      this.scene.add(nebula);
    }
  }

  createPlanet() {
    const planet = new THREE.Group();

    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 48, 48),
      new THREE.MeshStandardMaterial({
        color: 0x142d62,
        roughness: 0.85,
        metalness: 0.15,
        emissive: 0x071a48,
        emissiveIntensity: 0.7
      })
    );

    planet.add(sphere);

    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(3.32, 48, 48),
      new THREE.MeshBasicMaterial({
        color: 0x258cff,
        transparent: true,
        opacity: 0.16,
        side: THREE.BackSide
      })
    );

    planet.add(atmosphere);
    planet.position.set(8.5, 6.5, -8);
    planet.rotation.set(0.3, 0.4, 0.2);
    this.scene.add(planet);
    this.planet = planet;
  }

  createPlayer() {
    this.player = new THREE.Group();

    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: 0xb9e8ff,
      metalness: 0.85,
      roughness: 0.2,
      emissive: 0x0b4e83,
      emissiveIntensity: 0.65
    });

    const darkMaterial = new THREE.MeshStandardMaterial({
      color: 0x152b49,
      metalness: 0.8,
      roughness: 0.3
    });

    const glowMaterial = new THREE.MeshBasicMaterial({
      color: 0x35eaff
    });

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 1.55);
    wingShape.lineTo(0.48, 0.15);
    wingShape.lineTo(1.35, -0.75);
    wingShape.lineTo(0.95, -0.92);
    wingShape.lineTo(0, -0.45);
    wingShape.lineTo(-0.95, -0.92);
    wingShape.lineTo(-1.35, -0.75);
    wingShape.lineTo(-0.48, 0.15);
    wingShape.closePath();

    const wingGeometry = new THREE.ShapeGeometry(wingShape);
    const wings = new THREE.Mesh(wingGeometry, bodyMaterial);
    wings.position.z = 0;
    this.player.add(wings);

    const cockpit = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 20, 20),
      new THREE.MeshStandardMaterial({
        color: 0x31dfff,
        metalness: 0.8,
        roughness: 0.1,
        emissive: 0x0788ff,
        emissiveIntensity: 1.5
      })
    );
    cockpit.scale.set(0.65, 1.5, 0.45);
    cockpit.position.set(0, 0.45, 0.18);
    this.player.add(cockpit);

    const engineGeometry = new THREE.BoxGeometry(0.22, 0.6, 0.2);

    for (const x of [-0.75, 0.75]) {
      const engine = new THREE.Mesh(engineGeometry, darkMaterial);
      engine.position.set(x, -0.55, 0.1);
      this.player.add(engine);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.15, 0.85, 12),
        glowMaterial
      );
      flame.rotation.x = Math.PI;
      flame.position.set(x, -1.05, 0.1);
      this.player.add(flame);
    }

    this.player.position.set(0, -5.2, 0);
    this.scene.add(this.player);
  }

  createEnemy() {
    const enemy = new THREE.Group();

    const material = new THREE.MeshStandardMaterial({
      color: 0x9d345d,
      metalness: 0.7,
      roughness: 0.3,
      emissive: 0x7d123d,
      emissiveIntensity: 0.7
    });

    const shape = new THREE.Shape();
    shape.moveTo(0, -1.15);
    shape.lineTo(0.9, 0.65);
    shape.lineTo(0.3, 0.42);
    shape.lineTo(0, 0.8);
    shape.lineTo(-0.3, 0.42);
    shape.lineTo(-0.9, 0.65);
    shape.closePath();

    enemy.add(new THREE.Mesh(new THREE.ShapeGeometry(shape), material));

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xff547f })
    );
    core.position.set(0, 0.05, 0.12);
    enemy.add(core);

    const scale = 0.75 + Math.random() * 0.45;
    enemy.scale.setScalar(scale);

    enemy.position.set(
      (Math.random() - 0.5) * 13,
      9,
      0
    );

    enemy.userData = {
      speed: 2.0 + Math.random() * 1.5,
      health: scale > 1 ? 2 : 1,
      shootTimer: 2 + Math.random() * 2,
      phase: Math.random() * Math.PI * 2,
      points: scale > 1 ? 200 : 100
    };

    this.scene.add(enemy);
    this.enemies.push(enemy);
  }

  createBullet(x, y, direction = 1, hostile = false) {
    const color = hostile ? 0xff557d : 0x43f4ff;

    const bullet = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.075, 0.35, 4, 8),
      new THREE.MeshBasicMaterial({
        color,
        toneMapped: false
      })
    );

    bullet.position.set(x, y, 0.3);
    bullet.rotation.z = hostile ? Math.PI : 0;

    this.scene.add(bullet);

    const list = hostile ? this.enemyBullets : this.playerBullets;
    list.push({
      mesh: bullet,
      speed: hostile ? -5 : 17 * direction,
      hostile
    });
  }

  createExplosion(position, color = 0x36dfff, amount = 16) {
    for (let i = 0; i < amount; i++) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.045 + Math.random() * 0.07, 6, 6),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 1
        })
      );

      mesh.position.copy(position);
      this.scene.add(mesh);

      this.particles.push({
        mesh,
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * 7,
          (Math.random() - 0.5) * 7,
          (Math.random() - 0.5) * 2
        ),
        life: 0.45 + Math.random() * 0.5,
        maxLife: 0.95
      });
    }
  }

  bindEvents() {
    this.onKeyDown = (event) => {
      this.keys[event.code] = true;

      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']
          .includes(event.code)
      ) {
        event.preventDefault();
      }

      if (event.code === 'Space') {
        this.spaceDown = true;
      }
    };

    this.onKeyUp = (event) => {
      this.keys[event.code] = false;

      if (event.code === 'Space') {
        this.spaceDown = false;
      }
    };

    this.onPointerMove = (event) => {
      const rect = this.renderer.domElement.getBoundingClientRect();

      this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);

      const hit = new THREE.Vector3();

      if (this.raycaster.ray.intersectPlane(this.pointerPlane, hit)) {
        this.pointerWorld.copy(hit);
        this.pointerActive = true;
      }

      const crosshair = document.querySelector('#crosshair');
      if (crosshair) {
        crosshair.style.left = `${event.clientX}px`;
        crosshair.style.top = `${event.clientY}px`;
        crosshair.style.opacity = '0.8';
      }
    };

    this.onPointerDown = (event) => {
      if (event.button !== 0) return;
      this.pointerDown = true;
    };

    this.onPointerUp = () => {
      this.pointerDown = false;
    };

    this.onBlur = () => {
      this.keys = {};
      this.spaceDown = false;
      this.pointerDown = false;
    };

    this.onResize = () => this.resize();

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);

    this.renderer.domElement.addEventListener(
      'pointermove',
      this.onPointerMove
    );
    this.renderer.domElement.addEventListener(
      'pointerdown',
      this.onPointerDown
    );

    window.addEventListener('pointerup', this.onPointerUp);
  }

  resize() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
  }

  start() {
    this.reset();
    this.running = true;
    this.clock.getDelta();
  }

  reset() {
    this.clearObjects(this.enemies);
    this.clearObjects(this.playerBullets);
    this.clearObjects(this.enemyBullets);

    for (const particle of this.particles) {
      this.scene.remove(particle.mesh);
      particle.mesh.geometry.dispose();
      particle.mesh.material.dispose();
    }
    this.particles.length = 0;

    this.score = 0;
    this.health = 100;
    this.wave = 1;
    this.elapsed = 0;
    this.spawnTimer = 0.8;
    this.fireTimer = 0;
    this.damageTimer = 0;
    this.shake = 0;
    this.player.position.set(0, -5.2, 0);
    this.playerTarget.set(0, -5.2, 0);
    this.player.visible = true;

    this.updateHUD();
  }

  clearObjects(list) {
    for (const item of list) {
      const object = item.mesh || item;
      this.scene.remove(object);

      object.traverse?.((child) => {
        child.geometry?.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((material) => material.dispose());
        } else {
          child.material?.dispose();
        }
      });
    }

    list.length = 0;
  }

  updateHUD() {
    const scoreElement = document.querySelector('#score');
    const waveElement = document.querySelector('#wave');
    const healthFill = document.querySelector('#health-fill');
    const healthText = document.querySelector('#health-text');
    const mission = document.querySelector('#mission');

    if (scoreElement) {
      scoreElement.textContent = String(this.score).padStart(6, '0');
    }

    if (waveElement) {
      waveElement.textContent = String(this.wave).padStart(2, '0');
    }

    if (healthFill) {
      healthFill.style.width = `${this.health}%`;
    }

    if (healthText) {
      healthText.textContent = `${this.health}%`;
    }

    if (mission) {
      mission.textContent = String(this.wave).padStart(2, '0');
    }
  }

  updatePlayer(delta) {
    const keyboardActive =
      this.keys.KeyW ||
      this.keys.KeyA ||
      this.keys.KeyS ||
      this.keys.KeyD ||
      this.keys.ArrowUp ||
      this.keys.ArrowDown ||
      this.keys.ArrowLeft ||
      this.keys.ArrowRight;

    if (keyboardActive) {
      let x = 0;
      let y = 0;

      if (this.keys.KeyA || this.keys.ArrowLeft) x -= 1;
      if (this.keys.KeyD || this.keys.ArrowRight) x += 1;
      if (this.keys.KeyW || this.keys.ArrowUp) y += 1;
      if (this.keys.KeyS || this.keys.ArrowDown) y -= 1;

      const length = Math.hypot(x, y) || 1;
      this.player.position.x += (x / length) * 8 * delta;
      this.player.position.y += (y / length) * 8 * delta;
    } else if (this.pointerActive) {
      this.playerTarget.copy(this.pointerWorld);
      this.playerTarget.x = THREE.MathUtils.clamp(
        this.playerTarget.x,
        -7.5,
        7.5
      );
      this.playerTarget.y = THREE.MathUtils.clamp(
        this.playerTarget.y,
        -7.5,
        7.5
      );

      this.player.position.lerp(this.playerTarget, 1 - Math.exp(-9 * delta));
    }

    this.player.position.x = THREE.MathUtils.clamp(
      this.player.position.x,
      -7.5,
      7.5
    );
    this.player.position.y = THREE.MathUtils.clamp(
      this.player.position.y,
      -7.5,
      7.5
    );

    this.player.rotation.z = THREE.MathUtils.lerp(
      this.player.rotation.z,
      -this.player.position.x * 0.035,
      delta * 5
    );

    this.fireTimer -= delta;

    if ((this.spaceDown || this.pointerDown) && this.fireTimer <= 0) {
      this.createBullet(
        this.player.position.x - 0.45,
        this.player.position.y + 0.7
      );
      this.createBullet(
        this.player.position.x + 0.45,
        this.player.position.y + 0.7
      );
      this.fireTimer = 0.16;
    }
  }

  updateEnemies(delta) {
    this.spawnTimer -= delta;

    if (this.spawnTimer <= 0) {
      this.createEnemy();
      this.spawnTimer = Math.max(0.38, 1.15 - this.wave * 0.045);
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      const data = enemy.userData;

      enemy.position.y -= data.speed * delta;
      enemy.position.x += Math.sin(this.elapsed * 1.7 + data.phase) * delta * 1.2;
      enemy.rotation.z = Math.sin(this.elapsed * 2 + data.phase) * 0.12;

      data.shootTimer -= delta;

      if (data.shootTimer <= 0 && enemy.position.y < 6) {
        this.createBullet(
          enemy.position.x,
          enemy.position.y - 0.6,
          -1,
          true
        );
        data.shootTimer = 2.5 + Math.random() * 2;
      }

      if (enemy.position.y < -10) {
        this.scene.remove(enemy);
        this.enemies.splice(i, 1);
      }
    }
  }

  updateBullets(delta) {
    for (const list of [this.playerBullets, this.enemyBullets]) {
      for (let i = list.length - 1; i >= 0; i--) {
        const bullet = list[i];

        bullet.mesh.position.y += bullet.speed * delta;

        if (
          bullet.mesh.position.y > 11 ||
          bullet.mesh.position.y < -11
        ) {
          this.scene.remove(bullet.mesh);
          bullet.mesh.geometry.dispose();
          bullet.mesh.material.dispose();
          list.splice(i, 1);
        }
      }
    }
  }

  updateCollisions() {
    for (let i = this.playerBullets.length - 1; i >= 0; i--) {
      const bullet = this.playerBullets[i];
      let hit = false;

      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const enemy = this.enemies[j];

        if (bullet.mesh.position.distanceTo(enemy.position) < 1.0) {
          enemy.userData.health -= 1;
          hit = true;

          this.createExplosion(
            bullet.mesh.position,
            0x45eaff,
            4
          );

          if (enemy.userData.health <= 0) {
            this.score += enemy.userData.points;
            this.createExplosion(enemy.position, 0xff5785, 22);
            this.scene.remove(enemy);
            this.enemies.splice(j, 1);
            this.updateHUD();
          }

          break;
        }
      }

      if (hit) {
        this.scene.remove(bullet.mesh);
        bullet.mesh.geometry.dispose();
        bullet.mesh.material.dispose();
        this.playerBullets.splice(i, 1);
      }
    }

    if (this.damageTimer > 0) return;

    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const bullet = this.enemyBullets[i];

      if (bullet.mesh.position.distanceTo(this.player.position) < 0.8) {
        this.scene.remove(bullet.mesh);
        bullet.mesh.geometry.dispose();
        bullet.mesh.material.dispose();
        this.enemyBullets.splice(i, 1);
        this.damagePlayer(10);
        break;
      }
    }

    if (this.damageTimer > 0) return;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];

      if (enemy.position.distanceTo(this.player.position) < 1.0) {
        this.createExplosion(enemy.position, 0xff557d, 15);
        this.scene.remove(enemy);
        this.enemies.splice(i, 1);
        this.damagePlayer(20);
        break;
      }
    }
  }

  damagePlayer(amount) {
    this.health = Math.max(0, this.health - amount);
    this.damageTimer = 0.65;
    this.shake = 0.35;

    this.createExplosion(this.player.position, 0x43eaff, 12);
    this.updateHUD();

    if (this.health <= 0) {
      this.endGame();
    }
  }

  updateParticles(delta) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const particle = this.particles[i];

      particle.life -= delta;
      particle.mesh.position.addScaledVector(particle.velocity, delta);
      particle.velocity.multiplyScalar(0.97);

      const alpha = Math.max(0, particle.life / particle.maxLife);
      particle.mesh.material.opacity = alpha;
      particle.mesh.scale.setScalar(alpha);

      if (particle.life <= 0) {
        this.scene.remove(particle.mesh);
        particle.mesh.geometry.dispose();
        particle.mesh.material.dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  update(delta) {
    this.elapsed += delta;
    this.damageTimer = Math.max(0, this.damageTimer - delta);
    this.shake = Math.max(0, this.shake - delta);

    this.updatePlayer(delta);
    this.updateEnemies(delta);
    this.updateBullets(delta);
    this.updateCollisions();
    this.updateParticles(delta);

    if (this.starField) {
      this.starField.rotation.z += delta * 0.003;
    }

    if (this.planet) {
      this.planet.rotation.y += delta * 0.035;
    }

    if (this.elapsed > this.wave * 18) {
      this.wave += 1;
      this.updateHUD();
    }

    const baseX = 0;
    const baseY = 0;

    this.camera.position.x = baseX + (Math.random() - 0.5) * this.shake;
    this.camera.position.y = baseY + (Math.random() - 0.5) * this.shake;
  }

  endGame() {
    if (!this.running) return;

    this.running = false;
    this.player.visible = false;
    this.createExplosion(this.player.position, 0x4deaff, 45);

    this.onGameOver?.(this.score);
  }

  animate() {
    if (this.destroyed) return;

    requestAnimationFrame(() => this.animate());

    const delta = Math.min(this.clock.getDelta(), 0.04);

    if (this.running) {
      this.update(delta);
    } else {
      this.updateParticles(delta);
      this.camera.position.x *= 0.9;
      this.camera.position.y *= 0.9;
    }

    this.composer.render();
  }

  destroy() {
    this.destroyed = true;
    this.running = false;

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointerup', this.onPointerUp);

    this.renderer.domElement.removeEventListener(
      'pointermove',
      this.onPointerMove
    );
    this.renderer.domElement.removeEventListener(
      'pointerdown',
      this.onPointerDown
    );

    this.renderer.dispose();
    this.composer.dispose();
    this.scene.clear();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

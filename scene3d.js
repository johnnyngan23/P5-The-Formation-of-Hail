// 5A8 雹的形成 — 3D 宏觀環境與視角控制模組 (Three.js UMD + 內建觸控友善軌道控制器)
// 支援直接雙擊 index.html (file://) 與線上託管 (https://)，在 iPad Safari 與電腦皆流暢運作。
(function (global) {
  const HailLab = (global.HailLab = global.HailLab || {});

  /**
   * 輕量級觸控＋滑鼠軌道鏡頭控制器（單指旋轉、雙指捏合縮放、滑鼠拖曳旋轉與滾輪縮放、阻尼平滑）
   */
  class SimpleOrbitController {
    constructor(camera, domElement) {
      this.camera = camera;
      this.domElement = domElement;
      this.target = new THREE.Vector3(0, 7.2, 0);

      this.spherical = new THREE.Spherical();
      this.targetSpherical = new THREE.Spherical();
      this.targetFocus = this.target.clone();

      this.minDistance = 10;
      this.maxDistance = 58;
      this.minPolar = 0.16;
      this.maxPolar = Math.PI * 0.47;

      this.pointers = new Map();
      this.prevPinchDist = null;
      this.lastPointer = null;
      this.onUserInteract = null;

      this.syncFromCamera();
      this._bindEvents();
    }

    syncFromCamera() {
      const offset = this.camera.position.clone().sub(this.target);
      this.spherical.setFromVector3(offset);
      this.targetSpherical.copy(this.spherical);
      this.targetFocus.copy(this.target);
    }

    setLookAt(posVec, targetVec) {
      this.targetFocus.copy(targetVec);
      const offset = posVec.clone().sub(targetVec);
      this.targetSpherical.setFromVector3(offset);
      this._clampTarget();
    }

    _clampTarget() {
      this.targetSpherical.radius = Math.max(this.minDistance, Math.min(this.maxDistance, this.targetSpherical.radius));
      this.targetSpherical.phi = Math.max(this.minPolar, Math.min(this.maxPolar, this.targetSpherical.phi));
    }

    _bindEvents() {
      const el = this.domElement;

      this._onPointerDown = (e) => {
        el.setPointerCapture && el.setPointerCapture(e.pointerId);
        this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.pointers.size === 1) {
          this.lastPointer = { x: e.clientX, y: e.clientY };
        } else if (this.pointers.size === 2) {
          this.prevPinchDist = this._getPinchDistance();
        }
        if (this.onUserInteract) this.onUserInteract();
      };

      this._onPointerMove = (e) => {
        if (!this.pointers.has(e.pointerId)) return;
        this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (this.pointers.size === 1 && this.lastPointer) {
          const dx = e.clientX - this.lastPointer.x;
          const dy = e.clientY - this.lastPointer.y;
          this.lastPointer = { x: e.clientX, y: e.clientY };

          this.targetSpherical.theta -= dx * 0.0065;
          this.targetSpherical.phi -= dy * 0.0055;
          this._clampTarget();
        } else if (this.pointers.size === 2) {
          const dist = this._getPinchDistance();
          if (this.prevPinchDist && dist > 0) {
            const scale = this.prevPinchDist / dist;
            this.targetSpherical.radius *= scale;
            this._clampTarget();
          }
          this.prevPinchDist = dist;
        }
      };

      this._onPointerUp = (e) => {
        this.pointers.delete(e.pointerId);
        if (this.pointers.size < 2) this.prevPinchDist = null;
        if (this.pointers.size === 1) {
          const remaining = Array.from(this.pointers.values())[0];
          this.lastPointer = { x: remaining.x, y: remaining.y };
        } else {
          this.lastPointer = null;
        }
      };

      this._onWheel = (e) => {
        e.preventDefault();
        const factor = e.deltaY > 0 ? 1.07 : 0.93;
        this.targetSpherical.radius *= factor;
        this._clampTarget();
        if (this.onUserInteract) this.onUserInteract();
      };

      el.addEventListener('pointerdown', this._onPointerDown);
      el.addEventListener('pointermove', this._onPointerMove);
      el.addEventListener('pointerup', this._onPointerUp);
      el.addEventListener('pointercancel', this._onPointerUp);
      el.addEventListener('wheel', this._onWheel, { passive: false });
    }

    _getPinchDistance() {
      const pts = Array.from(this.pointers.values());
      if (pts.length < 2) return 0;
      return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }

    update(dt) {
      const damp = 1 - Math.exp(-8.5 * dt);
      this.spherical.radius += (this.targetSpherical.radius - this.spherical.radius) * damp;
      this.spherical.phi += (this.targetSpherical.phi - this.spherical.phi) * damp;
      this.spherical.theta += (this.targetSpherical.theta - this.spherical.theta) * damp;
      this.target.lerp(this.targetFocus, damp);

      const pos = new THREE.Vector3().setFromSpherical(this.spherical).add(this.target);
      this.camera.position.copy(pos);
      this.camera.lookAt(this.target);
    }

    dispose() {
      const el = this.domElement;
      el.removeEventListener('pointerdown', this._onPointerDown);
      el.removeEventListener('pointermove', this._onPointerMove);
      el.removeEventListener('pointerup', this._onPointerUp);
      el.removeEventListener('pointercancel', this._onPointerUp);
      el.removeEventListener('wheel', this._onWheel);
    }
  }

  class HailMacroScene {
    constructor(container) {
      this.container = container;
      this.physics = null;
      this.clock = new THREE.Clock();
      this.elapsed = 0;
      this.isDisposed = false;

      this.trees = [];
      this.passingClouds = [];
      this.stormClouds = [];
      this.updraftArrows = [];
      this.updraftParticles = null;
      this.hailstones = [];
      this.ripples = [];
      this.puddles = [];
      this.anemometerRotor = null;
      this.beaconLight = null;
      this.freezingPlaneGroup = null;
      this.freezingLabelSprite = null;
      this.lightningLight = null;
      this.lightningTimer = 0;

      this._initRenderer();
      this._initSceneAndLights();
      this._initCameraAndControls();
      this._buildTerrain();
      this._buildPuddles();
      this._buildTrees();
      this._buildWeatherStation();
      this._buildFreezingLayerIndicator();
      this._buildStormCloudSystem();
      this._buildPassingClouds();
      this._buildUpdraftVisuals();
      this._buildHailSystem();
      this._bindResize();

      this._animate = this._animate.bind(this);
      requestAnimationFrame(this._animate);
    }

    _initRenderer() {
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(
        this.container.clientWidth || window.innerWidth,
        this.container.clientHeight || window.innerHeight
      );
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;
      this.container.appendChild(this.renderer.domElement);
    }

    _initSceneAndLights() {
      this.scene = new THREE.Scene();
      this.skyColorLight = new THREE.Color(0x8bc6ec);
      this.skyColorStorm = new THREE.Color(0x2c3e55);
      this.currentSkyColor = this.skyColorLight.clone();

      this.scene.background = this.currentSkyColor.clone();
      this.scene.fog = new THREE.FogExp2(this.currentSkyColor.getHex(), 0.0112);

      this.hemiLight = new THREE.HemisphereLight(0xdff3ff, 0x3b5c3b, 0.88);
      this.scene.add(this.hemiLight);

      this.sunLight = new THREE.DirectionalLight(0xfff6e0, 1.35);
      this.sunLight.position.set(18, 32, 16);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.width = 1024;
      this.sunLight.shadow.mapSize.height = 1024;
      this.sunLight.shadow.camera.near = 5;
      this.sunLight.shadow.camera.far = 85;
      const d = 28;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.001;
      this.scene.add(this.sunLight);

      this.lightningLight = new THREE.PointLight(0xd8f3ff, 0, 42);
      this.lightningLight.position.set(0, 14, 0);
      this.scene.add(this.lightningLight);
    }

    _initCameraAndControls() {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera = new THREE.PerspectiveCamera(45, w / h, 0.5, 180);
      this.camera.position.set(0, 14.5, 34);
      this.controls = new SimpleOrbitController(this.camera, this.renderer.domElement);
      this.controls.setLookAt(new THREE.Vector3(0, 14.5, 34), new THREE.Vector3(0, 7.2, 0));
    }

    getTerrainHeight(x, z) {
      const backHill = Math.exp(-Math.pow((z + 14) / 11, 2)) * (3.6 + 2.2 * Math.sin(x * 0.14 + 0.6));
      const leftHill = Math.exp(-(Math.pow((x + 17) / 10, 2) + Math.pow((z + 3) / 11, 2))) * 4.2;
      const rightHill = Math.exp(-(Math.pow((x - 19) / 10, 2) + Math.pow((z + 5) / 11, 2))) * 3.8;
      const gentleUndulation = 0.45 * Math.sin(x * 0.16) * Math.cos(z * 0.18) + 0.25 * Math.cos(x * 0.27 - z * 0.21);
      const valleyDip = -1.25 * Math.exp(-(Math.pow((x + 1.5) / 7.2, 2) + Math.pow((z - 2.2) / 5.5, 2)));

      const stationPadDist = Math.hypot(x - 9.5, z - 4.2);
      const baseHeight = backHill + leftHill + rightHill + gentleUndulation + valleyDip;
      if (stationPadDist < 4.5) {
        const blend = Math.max(0, Math.min(1, (stationPadDist - 2.5) / 2.0));
        const smooth = blend * blend * (3 - 2 * blend);
        return 1.35 * (1 - smooth) + baseHeight * smooth;
      }
      return baseHeight;
    }

    _buildTerrain() {
      const geo = new THREE.PlaneGeometry(74, 54, 72, 54);
      geo.rotateX(-Math.PI / 2);

      const pos = geo.attributes.position;
      const colors = [];
      const colorLow = new THREE.Color(0x4b7744);
      const colorMid = new THREE.Color(0x5d934f);
      const colorHigh = new THREE.Color(0x78a85a);
      const colorSoil = new THREE.Color(0x6e6a56);

      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const y = this.getTerrainHeight(x, z);
        pos.setY(i, y);

        const c = new THREE.Color();
        if (y < -0.45) {
          c.copy(colorSoil).lerp(colorLow, Math.max(0, (y + 1.1) / 0.65));
        } else if (y < 2.2) {
          c.copy(colorLow).lerp(colorMid, (y + 0.45) / 2.65);
        } else {
          c.copy(colorMid).lerp(colorHigh, Math.min(1, (y - 2.2) / 3.5));
        }
        colors.push(c.r, c.g, c.b);
      }

      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.computeVertexNormals();

      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.92,
        metalness: 0.02,
        flatShading: true,
      });
      const terrain = new THREE.Mesh(geo, mat);
      terrain.receiveShadow = true;
      this.scene.add(terrain);

      const baseGeo = new THREE.BoxGeometry(74, 3, 54);
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x3b362f, roughness: 0.95 });
      const baseMesh = new THREE.Mesh(baseGeo, baseMat);
      baseMesh.position.y = -2.6;
      this.scene.add(baseMesh);
    }

    _buildPuddles() {
      const puddleConfigs = [
        { x: -1.5, z: 2.4, rx: 4.3, rz: 3.0, y: -0.42 },
        { x: -7.2, z: 5.5, rx: 2.4, rz: 1.7, y: -0.18 },
        { x: 3.4,  z: 7.1, rx: 2.1, rz: 1.4, y: -0.05 },
      ];

      const waterMat = new THREE.MeshStandardMaterial({
        color: 0x3898d8,
        emissive: 0x0b2c44,
        emissiveIntensity: 0.25,
        roughness: 0.14,
        metalness: 0.42,
        transparent: true,
        opacity: 0.84,
      });

      for (const cfg of puddleConfigs) {
        const geo = new THREE.CircleGeometry(1, 32);
        geo.rotateX(-Math.PI / 2);
        const mesh = new THREE.Mesh(geo, waterMat);
        mesh.scale.set(cfg.rx, 1, cfg.rz);
        mesh.position.set(cfg.x, cfg.y, cfg.z);
        mesh.receiveShadow = true;
        this.scene.add(mesh);
        this.puddles.push({ ...cfg, mesh });
      }
    }

    _spawnRipple(x, y, z, strength) {
      if (this.ripples.length > 26) return;
      const geo = new THREE.RingGeometry(0.12, 0.22, 24);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xdff6ff,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(geo, mat);
      ring.position.set(x, y + 0.03, z);
      this.scene.add(ring);
      this.ripples.push({
        mesh: ring,
        age: 0,
        maxAge: 0.75 + strength * 0.35,
        maxScale: 2.2 + strength * 2.4,
      });
    }

    _buildTrees() {
      const treeSpots = [
        [-16, -9, 1.25, 'pine'], [-13, -11, 1.1, 'pine'], [-19, -4, 1.3, 'pine'],
        [-15, -2, 1.0, 'broad'], [-21, 3, 1.15, 'pine'],  [-13, 4, 0.95, 'broad'],
        [-10, -13, 1.2, 'pine'], [-6, -15, 1.35, 'pine'], [-2, -13, 1.05, 'broad'],
        [3, -15, 1.25, 'pine'],  [8, -13, 1.15, 'pine'],  [13, -12, 1.3, 'pine'],
        [17, -9, 1.2, 'pine'],   [21, -6, 1.35, 'pine'],  [16, -3, 1.0, 'broad'],
        [20, 1, 1.15, 'pine'],   [18, 7, 1.05, 'broad'],  [15, 10, 0.95, 'pine'],
        [-15, 10, 1.1, 'pine'],  [-11, 11, 0.95, 'broad'],[-6, -9, 0.9, 'pine'],
        [6, -9, 0.95, 'broad'],  [12, -7, 1.05, 'pine'],  [-18, -12, 1.25, 'pine'],
      ];

      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
      const pineMat1 = new THREE.MeshStandardMaterial({ color: 0x265c36, roughness: 0.85, flatShading: true });
      const pineMat2 = new THREE.MeshStandardMaterial({ color: 0x2f7041, roughness: 0.85, flatShading: true });
      const broadMat = new THREE.MeshStandardMaterial({ color: 0x458b45, roughness: 0.85, flatShading: true });

      for (const [x, z, s, kind] of treeSpots) {
        const y = this.getTerrainHeight(x, z);
        const group = new THREE.Group();
        group.position.set(x, y, z);

        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.22 * s, 1.1 * s, 6), trunkMat);
        trunk.position.y = 0.55 * s;
        trunk.castShadow = true;
        group.add(trunk);

        if (kind === 'pine') {
          const cone1 = new THREE.Mesh(new THREE.ConeGeometry(1.05 * s, 1.9 * s, 7), pineMat1);
          cone1.position.y = 1.6 * s;
          cone1.castShadow = true;
          group.add(cone1);

          const cone2 = new THREE.Mesh(new THREE.ConeGeometry(0.8 * s, 1.55 * s, 7), pineMat2);
          cone2.position.y = 2.55 * s;
          cone2.castShadow = true;
          group.add(cone2);
        } else {
          const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95 * s, 0), broadMat);
          crown.position.y = 1.75 * s;
          crown.castShadow = true;
          group.add(crown);
        }

        this.scene.add(group);
        this.trees.push({ group, phase: Math.random() * Math.PI * 2 });
      }
    }

    _buildWeatherStation() {
      const sx = 9.5;
      const sz = 4.2;
      const sy = this.getTerrainHeight(sx, sz);

      const station = new THREE.Group();
      station.position.set(sx, sy, sz);

      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(2.7, 2.95, 0.25, 16),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 })
      );
      pad.position.y = 0.12;
      pad.receiveShadow = true;
      station.add(pad);

      const postMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 });
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.65, 6), postMat);
        post.position.set(Math.cos(ang) * 2.4, 0.55, Math.sin(ang) * 2.4);
        station.add(post);
      }

      const boxWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
      const legsMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6 });
      const legOffsets = [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]];
      for (const [lx, lz] of legOffsets) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.08), legsMat);
        leg.position.set(-0.9 + lx, 0.72, 0.4 + lz);
        station.add(leg);
      }
      const screenBody = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 1.15), boxWhite);
      screenBody.position.set(-0.9, 1.55, 0.4);
      screenBody.castShadow = true;
      station.add(screenBody);

      const screenRoof = new THREE.Mesh(
        new THREE.BoxGeometry(1.32, 0.12, 1.32),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 })
      );
      screenRoof.position.set(-0.9, 2.08, 0.4);
      screenRoof.rotation.z = -0.08;
      station.add(screenRoof);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 3.6, 8), legsMat);
      mast.position.set(0.85, 2.0, -0.35);
      mast.castShadow = true;
      station.add(mast);

      const rotor = new THREE.Group();
      rotor.position.set(0.85, 3.85, -0.35);
      const cupMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 });
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.04), legsMat);
        arm.position.set(Math.cos(a) * 0.26, 0, Math.sin(a) * 0.26);
        arm.rotation.y = -a;
        rotor.add(arm);

        const cup = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), cupMat);
        cup.position.set(Math.cos(a) * 0.54, 0, Math.sin(a) * 0.54);
        rotor.add(cup);
      }
      station.add(rotor);
      this.anemometerRotor = rotor;

      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0xff3b30,
        emissive: 0xff3b30,
        emissiveIntensity: 1.2,
      });
      this.beaconLight = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), beaconMat);
      this.beaconLight.position.set(0.85, 4.08, -0.35);
      station.add(this.beaconLight);

      const gauge = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.3, 0.95, 14),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4, roughness: 0.35 })
      );
      gauge.position.set(0.95, 0.72, 1.05);
      gauge.castShadow = true;
      station.add(gauge);

      const labelSprite = this._makeTextSprite('📡 氣象觀測站', '#ffffff', 'rgba(15, 23, 42, 0.78)', 28);
      labelSprite.position.set(0, 5.05, 0);
      labelSprite.scale.set(4.5, 1.25, 1);
      station.add(labelSprite);

      this.scene.add(station);
    }

    _buildFreezingLayerIndicator() {
      const group = new THREE.Group();
      group.position.set(0, 12.2, 0);

      const planeGeo = new THREE.CircleGeometry(15.5, 48);
      planeGeo.rotateX(-Math.PI / 2);
      const planeMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.12,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      group.add(new THREE.Mesh(planeGeo, planeMat));

      const ringGeo = new THREE.RingGeometry(15.2, 15.55, 64);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      group.add(new THREE.Mesh(ringGeo, ringMat));

      this.freezingLabelSprite = this._makeTextSprite('❄️ 高空結冰層 -10°C', '#e0f7ff', 'rgba(14, 116, 144, 0.88)', 30);
      this.freezingLabelSprite.position.set(-12.2, 0.85, 5.5);
      this.freezingLabelSprite.scale.set(6.4, 1.65, 1);
      group.add(this.freezingLabelSprite);

      this.freezingPlaneGroup = group;
      this.scene.add(group);
    }

    _makeTextSprite(text, color, bgColor, fontSize) {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = bgColor || 'rgba(15,23,42,0.78)';
      HailLab.drawRoundRect(ctx, 14, 18, canvas.width - 28, canvas.height - 36, 28);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.font = `700 ${fontSize || 28}px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`;
      ctx.fillStyle = color || '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);

      const tex = new THREE.CanvasTexture(canvas);
      tex.needsUpdate = true;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
      return new THREE.Sprite(mat);
    }

    _buildStormCloudSystem() {
      this.stormCloudMat = new THREE.MeshStandardMaterial({
        color: 0xd9e3ef,
        roughness: 0.95,
        metalness: 0.0,
        transparent: true,
        opacity: 0.92,
        flatShading: true,
      });

      this.stormTopMat = new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.92,
        transparent: true,
        opacity: 0.95,
        flatShading: true,
      });

      const cellOffsets = [-6, 16];
      for (let c = 0; c < cellOffsets.length; c++) {
        const cell = new THREE.Group();
        cell.position.set(cellOffsets[c], 10.5, c === 0 ? 0.5 : -2.2);

        const basePuffs = [
          [0, 0, 0, 3.8], [-3.4, -0.2, 0.8, 3.0], [3.5, -0.1, -0.6, 3.2],
          [-1.8, -0.3, -2.4, 2.7], [2.1, -0.3, 2.2, 2.8], [-5.2, 0.1, -0.6, 2.2],
          [5.4, 0.2, 0.9, 2.4],
        ];
        for (const [px, py, pz, r] of basePuffs) {
          const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), this.stormCloudMat);
          mesh.position.set(px, py, pz);
          mesh.scale.set(1.25, 0.72, 1.05);
          mesh.castShadow = true;
          cell.add(mesh);
        }

        const turretGroup = new THREE.Group();
        const topPuffs = [
          [0, 2.5, 0, 3.1], [-2.1, 2.0, 0.6, 2.3], [2.2, 2.2, -0.4, 2.4],
          [0.2, 4.6, 0.2, 2.8], [-1.8, 4.3, -0.4, 2.0], [2.4, 4.7, 0.3, 2.2],
          [4.2, 5.1, 0, 1.9],
        ];
        for (const [px, py, pz, r] of topPuffs) {
          const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), this.stormTopMat);
          mesh.position.set(px, py, pz);
          mesh.scale.set(1.2, 0.88, 1.0);
          turretGroup.add(mesh);
        }
        cell.add(turretGroup);

        this.scene.add(cell);
        this.stormClouds.push({
          group: cell,
          turretGroup,
          speedFactor: c === 0 ? 1.0 : 0.88,
        });
      }
    }

    _buildPassingClouds() {
      const puffMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.95,
        transparent: true,
        opacity: 0.72,
        flatShading: true,
      });

      const configs = [
        { x: -24, y: 15.5, z: -12, s: 1.15, speed: 1.7 },
        { x: -8,  y: 17.2, z: -16, s: 1.35, speed: 1.35 },
        { x: 12,  y: 14.8, z: -10, s: 0.95, speed: 1.9 },
        { x: 24,  y: 16.5, z: -15, s: 1.2,  speed: 1.5 },
        { x: -18, y: 13.5, z: 12,  s: 0.85, speed: 2.1 },
        { x: 8,   y: 14.2, z: 13,  s: 0.9,  speed: 1.85 },
      ];

      for (const cfg of configs) {
        const g = new THREE.Group();
        g.position.set(cfg.x, cfg.y, cfg.z);
        const blobs = [
          [0, 0, 0, 1.8], [-1.7, -0.2, 0.2, 1.35], [1.8, -0.1, -0.2, 1.45], [0.4, 0.7, 0, 1.25],
        ];
        for (const [bx, by, bz, r] of blobs) {
          const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r * cfg.s, 1), puffMat);
          m.position.set(bx * cfg.s, by * cfg.s, bz * cfg.s);
          m.scale.set(1.3, 0.65, 0.95);
          g.add(m);
        }
        this.scene.add(g);
        this.passingClouds.push({ group: g, baseSpeed: cfg.speed });
      }
    }

    _buildUpdraftVisuals() {
      const arrowMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.72,
      });

      for (let i = 0; i < 14; i++) {
        const arrow = new THREE.Group();
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 8), arrowMat.clone());
        cone.position.y = 0.55;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.75, 8), arrowMat.clone());
        stem.position.y = -0.15;
        arrow.add(cone, stem);

        const angle = (i / 14) * Math.PI * 2 * 2;
        const radius = 1.6 + (i % 3) * 1.35;
        const progress = i / 14;
        arrow.userData = { angle, radius, progress };
        this.scene.add(arrow);
        this.updraftArrows.push(arrow);
      }

      const count = 140;
      const positions = new Float32Array(count * 3);
      this.updraftParticleMeta = [];
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const radius = 0.6 + Math.random() * 5.2;
        const y = 0.8 + Math.random() * 14.5;
        positions[i * 3] = Math.cos(angle) * radius;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = Math.sin(angle) * radius;
        this.updraftParticleMeta.push({ angle, radius, speed: 0.7 + Math.random() * 0.7 });
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const pMat = new THREE.PointsMaterial({
        color: 0xbae6fd,
        size: 0.24,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      });
      this.updraftParticles = new THREE.Points(pGeo, pMat);
      this.scene.add(this.updraftParticles);
    }

    _buildHailSystem() {
      const hailGeo = new THREE.IcosahedronGeometry(1, 1);
      const hailMat = new THREE.MeshStandardMaterial({
        color: 0xf4fbff,
        emissive: 0x93c5fd,
        emissiveIntensity: 0.22,
        roughness: 0.22,
        metalness: 0.12,
      });

      for (let i = 0; i < 70; i++) {
        const mesh = new THREE.Mesh(hailGeo, hailMat);
        this.scene.add(mesh);

        const h = {
          mesh,
          x: 0, y: 5, z: 0,
          vx: 1.5, vy: -5, vz: 0,
          bounced: false,
          life: 0,
        };
        this._resetHailstone(h, true);
        this.hailstones.push(h);
      }
    }

    _resetHailstone(h, randomY) {
      const cloudRef = this.stormClouds[Math.random() < 0.75 ? 0 : 1];
      const cx = cloudRef ? cloudRef.group.position.x : 0;
      const cz = cloudRef ? cloudRef.group.position.z : 0;

      h.x = cx + (Math.random() - 0.5) * 11;
      h.z = cz + (Math.random() - 0.5) * 8.5;
      if (h.x < -15 || h.x > 16) {
        h.x = (Math.random() - 0.5) * 18;
      }
      h.y = randomY ? 1.5 + Math.random() * 10.5 : 9.8 + Math.random() * 2.4;

      const lv = this.physics ? this.physics.level : 4;
      h.vx = 0.8 + lv * 0.22 + (Math.random() - 0.5) * 0.6;
      h.vy = -(5.5 + lv * 1.15 + Math.random() * 2.0);
      h.vz = (Math.random() - 0.5) * 0.5;
      h.bounced = false;
      h.life = 0;
    }

    updatePhysics(physicsData) {
      const prevTemp = this.physics ? this.physics.freezingTemp : null;
      this.physics = physicsData;

      if (prevTemp !== physicsData.freezingTemp && this.freezingLabelSprite) {
        this.freezingPlaneGroup.remove(this.freezingLabelSprite);
        if (this.freezingLabelSprite.material.map) this.freezingLabelSprite.material.map.dispose();
        this.freezingLabelSprite.material.dispose();

        this.freezingLabelSprite = this._makeTextSprite(
          `❄️ 高空結冰層 ${physicsData.freezingTemp}°C`,
          '#e0f7ff',
          'rgba(14, 116, 144, 0.88)',
          30
        );
        this.freezingLabelSprite.position.set(-12.2, 0.85, 5.5);
        this.freezingLabelSprite.scale.set(6.4, 1.65, 1);
        this.freezingPlaneGroup.add(this.freezingLabelSprite);
      }

      if (this.freezingPlaneGroup) {
        this.freezingPlaneGroup.position.y = 12.2 + (-10 - physicsData.freezingTemp) * 0.14;
      }
    }

    setCameraPreset(preset) {
      const presets = {
        overview: { pos: new THREE.Vector3(0, 14.5, 34), target: new THREE.Vector3(0, 7.2, 0) },
        cloud:    { pos: new THREE.Vector3(-2.5, 13.8, 25.5), target: new THREE.Vector3(0, 11.2, 0) },
        station:  { pos: new THREE.Vector3(16.8, 7.2, 14.8), target: new THREE.Vector3(6.2, 1.8, 3.6) },
      };
      const p = presets[preset] || presets.overview;
      this.controls.setLookAt(p.pos, p.target);
    }

    _bindResize() {
      this._onResize = () => {
        if (this.isDisposed) return;
        const w = this.container.clientWidth || window.innerWidth;
        const h = this.container.clientHeight || window.innerHeight;
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
      };
      window.addEventListener('resize', this._onResize);
    }

    _animate() {
      if (this.isDisposed) return;
      requestAnimationFrame(this._animate);

      const dt = Math.min(this.clock.getDelta(), 0.05);
      this.elapsed += dt;

      const lv = this.physics ? this.physics.level : 4;
      const tNorm = (lv - 1) / 9;
      const diameterMm = this.physics ? this.physics.diameterMm : 17.5;

      const targetSky = this.skyColorLight.clone().lerp(this.skyColorStorm, tNorm * 0.82);
      this.currentSkyColor.lerp(targetSky, dt * 2.5);
      this.scene.background.copy(this.currentSkyColor);
      this.scene.fog.color.copy(this.currentSkyColor);
      this.sunLight.intensity = THREE.MathUtils.lerp(1.45, 0.65, tNorm);

      const cloudBaseColor = new THREE.Color(0xe6eef7).lerp(new THREE.Color(0x475569), tNorm * 0.85);
      const cloudTopColor = new THREE.Color(0xffffff).lerp(new THREE.Color(0x94a3b8), tNorm * 0.55);
      this.stormCloudMat.color.lerp(cloudBaseColor, dt * 3);
      this.stormTopMat.color.lerp(cloudTopColor, dt * 3);

      // 雲層自左向右持續移動
      const cloudWindSpeed = 1.15 + tNorm * 2.6;
      for (const sc of this.stormClouds) {
        sc.group.position.x += cloudWindSpeed * sc.speedFactor * dt;
        if (sc.group.position.x > 24) sc.group.position.x = -24;
        const targetScaleY = 0.68 + tNorm * 0.78;
        sc.turretGroup.scale.y = THREE.MathUtils.lerp(sc.turretGroup.scale.y, targetScaleY, dt * 3);
      }

      for (const pc of this.passingClouds) {
        pc.group.position.x += (pc.baseSpeed + tNorm * 1.8) * dt;
        if (pc.group.position.x > 34) pc.group.position.x = -34;
      }

      const windSway = 0.015 + tNorm * 0.085;
      for (const t of this.trees) {
        t.group.rotation.z = -windSway * 0.6 - Math.sin(this.elapsed * (2.2 + tNorm * 3.5) + t.phase) * windSway;
      }
      if (this.anemometerRotor) {
        this.anemometerRotor.rotation.y += dt * (2.5 + tNorm * 14.0);
      }
      if (this.beaconLight) {
        const pulse = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(this.elapsed * 4.5));
        this.beaconLight.material.emissiveIntensity = pulse * 1.8;
      }

      const activeArrowCount = Math.max(4, Math.round(4 + tNorm * 10));
      const updraftAnimSpeed = 0.24 + tNorm * 0.65;
      const maxUpdraftY = 10.5 + tNorm * 5.8;
      const cloudCenterX = this.stormClouds[0] ? THREE.MathUtils.clamp(this.stormClouds[0].group.position.x, -8, 8) : 0;

      for (let i = 0; i < this.updraftArrows.length; i++) {
        const arrow = this.updraftArrows[i];
        arrow.visible = i < activeArrowCount;
        if (!arrow.visible) continue;

        const u = arrow.userData;
        u.progress = (u.progress + updraftAnimSpeed * dt) % 1;
        const y = 0.9 + u.progress * maxUpdraftY;
        const swirlAngle = u.angle + this.elapsed * (0.8 + tNorm * 1.6) + u.progress * 3.2;
        const r = u.radius * (0.75 + 0.35 * u.progress);

        arrow.position.set(
          cloudCenterX * 0.4 + Math.cos(swirlAngle) * r,
          y,
          Math.sin(swirlAngle) * r
        );

        const c = new THREE.Color(0xfbbf24).lerp(new THREE.Color(0x38bdf8), u.progress);
        const fade = Math.sin(u.progress * Math.PI);
        arrow.children.forEach((mesh) => {
          mesh.material.color.copy(c);
          mesh.material.opacity = fade * (0.42 + tNorm * 0.48);
        });
        arrow.scale.setScalar(0.72 + tNorm * 0.45);
      }

      if (this.updraftParticles) {
        const posAttr = this.updraftParticles.geometry.attributes.position;
        for (let i = 0; i < this.updraftParticleMeta.length; i++) {
          const meta = this.updraftParticleMeta[i];
          let y = posAttr.getY(i) + (2.5 + tNorm * 7.5) * meta.speed * dt;
          if (y > maxUpdraftY + 1.5) y = 0.6;
          const a = meta.angle + this.elapsed * (0.6 + tNorm * 1.2);
          posAttr.setXYZ(i, Math.cos(a) * meta.radius, y, Math.sin(a) * meta.radius);
        }
        posAttr.needsUpdate = true;
      }

      const visualHailRadius = 0.08 + ((diameterMm - 4) / 56) * 0.34;
      const activeHailCount = Math.round(18 + tNorm * 52);

      for (let i = 0; i < this.hailstones.length; i++) {
        const h = this.hailstones[i];
        h.mesh.visible = i < activeHailCount;
        if (!h.mesh.visible) continue;

        h.life += dt;
        h.vy -= 14.5 * dt;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.z += h.vz * dt;

        const groundY = this.getTerrainHeight(h.x, h.z);
        let hitPuddle = null;
        for (const p of this.puddles) {
          const nx = (h.x - p.x) / p.rx;
          const nz = (h.z - p.z) / p.rz;
          if (nx * nx + nz * nz <= 1.0 && h.y <= p.y + visualHailRadius) {
            hitPuddle = p;
            break;
          }
        }

        if (hitPuddle) {
          this._spawnRipple(h.x, hitPuddle.y, h.z, Math.max(0.3, (diameterMm - 4) / 56));
          this._resetHailstone(h, false);
        } else if (h.y <= groundY + visualHailRadius) {
          if (!h.bounced) {
            h.y = groundY + visualHailRadius;
            h.vy = Math.abs(h.vy) * (0.28 + tNorm * 0.14);
            h.vx *= 0.6;
            h.bounced = true;
          } else {
            this._resetHailstone(h, false);
          }
        } else if (h.life > 5.5) {
          this._resetHailstone(h, false);
        }

        h.mesh.position.set(h.x, h.y, h.z);
        h.mesh.scale.setScalar(visualHailRadius);
      }

      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const r = this.ripples[i];
        r.age += dt;
        const p = r.age / r.maxAge;
        if (p >= 1) {
          this.scene.remove(r.mesh);
          r.mesh.geometry.dispose();
          r.mesh.material.dispose();
          this.ripples.splice(i, 1);
        } else {
          const s = 0.5 + p * r.maxScale;
          r.mesh.scale.set(s, 1, s);
          r.mesh.material.opacity = (1 - p) * 0.8;
        }
      }

      if (lv >= 6) {
        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          this.lightningLight.intensity = 6 + tNorm * 8;
          this.lightningLight.position.set(
            (Math.random() - 0.5) * 12,
            12.5 + Math.random() * 3,
            (Math.random() - 0.5) * 6
          );
          this.lightningTimer = Math.max(1.2, 5.5 - lv * 0.42 + Math.random() * 2.2);
        }
      }
      if (this.lightningLight.intensity > 0.05) {
        this.lightningLight.intensity *= Math.pow(0.04, dt * 2.2);
      } else {
        this.lightningLight.intensity = 0;
      }

      this.controls.update(dt);
      this.renderer.render(this.scene, this.camera);
    }

    dispose() {
      this.isDisposed = true;
      window.removeEventListener('resize', this._onResize);
      this.controls.dispose();
      this.renderer.dispose();
    }
  }

  HailLab.HailMacroScene = HailMacroScene;
})(window);

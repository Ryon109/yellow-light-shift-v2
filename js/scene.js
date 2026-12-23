/* =====================================================================
   黃光值班大作戰 v2.0.0 — PS1 3D 黃光無塵室場景、OHT 天車、物件池＋2D 備援
   全面去識別化：主機台統稱「黃光一號」，絕不含任何真實廠商或型號字樣
   ===================================================================== */
import { MACHINE_NAME } from './config.js';

const ALARM_ANCHORS = [
  { x: -1.8, y: 2.3, z: -2.1 },
  { x:  0.0, y: 2.7, z: -1.9 },
  { x:  1.9, y: 2.2, z: -2.0 },
  { x: -1.4, y: 1.5, z: -1.4 },
  { x:  1.4, y: 1.5, z: -1.4 },
  { x:  0.0, y: 1.6, z: -1.3 }
];

const ALARM_COLORS = [0xff4d4f, 0xff9f1c, 0xfacc15, 0xa855f7, 0x38bdf8];

function makeCanvasTexture(THREE, width, height, drawFn) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace || tex.colorSpace;
  return tex;
}

export class CleanroomScene {
  constructor({ canvas, fallbackCanvas, onCharClick, onAlarmClick } = {}) {
    this.canvas = canvas;
    this.fallbackCanvas = fallbackCanvas;
    this.onCharClick = onCharClick || (() => {});
    this.onAlarmClick = onAlarmClick || (() => {});

    this.use2D = false;
    this.mode = 'home'; // 'home' | 'play' | 'wardrobe' | 'dream'
    this.time = 0;
    this.rafId = null;
    this.lastFrameTs = 0;

    // 狀態同步欄位
    this.charGroup = null;
    this.charPos = { x: 0, z: 1.4, yaw: 0 };
    this.patrolTarget = { x: 0, z: 1.4 };
    this.patrolWait = 0;
    this.wardrobeYaw = 0;
    this.sleeping = false;
    this.emoFlash = false;
    this.exploded = false;
    this.activeAlarms = []; // [{ id, anchorIndex, color }]

    // 夢境可互動物件清單（3D 與 2D 共用座標）
    this.dreamProps = [];
    this.machineDents = [];

    // OHT 天車狀態
    this.ohtState = {
      x: -6.5,
      dir: 1,
      phase: 'cruise', // cruise | lower | drop | raise
      cableLen: 0,
      hasFoup: true,
      pauseTimer: 0
    };

    // 粒子池（煙霧 / 火花）
    this.smokePool = [];
    this.sparkPool = [];
    this._explosionPieces = [];
    this._alarmMeshes = new Map();

    // 綁定監聽器以便清理
    this._onResize = this.resize.bind(this);
    this._onPointerDown = this._handlePointerDown.bind(this);

    this._initRenderer();
    window.addEventListener('resize', this._onResize);
    (this.use2D ? this.fallbackCanvas : this.canvas).addEventListener('pointerdown', this._onPointerDown);

    this.resize();
    this.lastFrameTs = performance.now();
    this._loop(this.lastFrameTs);
  }

  _initRenderer() {
    const THREE = window.THREE;
    if (!THREE || !this.canvas) {
      this._enable2DFallback();
      return;
    }

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true, // 平滑邊緣，提升高解析度場景質感
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
      this.renderer.setClearColor(0x18212b, 1);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.12;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x17212b);
      this.scene.fog = new THREE.FogExp2(0x26313a, 0.012);

      this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 60);
      this.camera.position.set(0, 3.2, 6.4);
      this.camera.lookAt(0, 1.3, -1.2);

      this.raycaster = new THREE.Raycaster();
      this.pointerNdc = new THREE.Vector2();

      this._buildLights(THREE);
      this._buildRoom(THREE);
      this._buildYellowLightOne(THREE);
      this._buildTrackCoating(THREE);
      this._buildProps(THREE);
      this._buildOHT(THREE);
      this._initParticlePools(THREE);
      this._buildSleepSprite(THREE);
    } catch (err) {
      console.warn('[CleanroomScene] WebGL 初始化失敗，切換至 Canvas 2D 備援:', err);
      this._enable2DFallback();
    }
  }

  _enable2DFallback() {
    this.use2D = true;
    if (this.canvas) this.canvas.classList.add('hidden');
    if (this.fallbackCanvas) {
      this.fallbackCanvas.classList.remove('hidden');
      this.ctx2d = this.fallbackCanvas.getContext('2d');
    }
    this._seed2DDreamProps();
  }

  _seed2DDreamProps() {
    this.dreamProps = [
      { id: 'foup_1', type: 'foup', label: '晶圓盒 (FOUP)', x: -2.4, z: -0.6, vx: 0, vz: 0, kicked: false },
      { id: 'pod_1',  type: 'pod',  label: '光罩盒 (Pod)',  x:  2.4, z: -0.6, vx: 0, vz: 0, kicked: false },
      { id: 'box_1',  type: 'box',  label: '物料箱',        x: -3.2, z:  1.8, vx: 0, vz: 0, kicked: false, hasFood: true },
      { id: 'box_2',  type: 'box',  label: '物料箱',        x:  3.2, z:  1.6, vx: 0, vz: 0, kicked: false, hasFood: true },
      { id: 'chair',  type: 'chair',label: '無塵椅',        x: -3.6, z:  0.4, vx: 0, vz: 0 },
      { id: 'machine',type: 'machine',label: MACHINE_NAME,  x:  0.0, z: -2.0, vx: 0, vz: 0 },
      { id: 'emo_wall',type: 'emo', label: 'EMO 緊急停止鈕',x:  4.2, z: -1.6, vx: 0, vz: 0 }
    ];
  }

  _buildLights(THREE) {
    // 新版照明：冷白無塵室環境光，搭配黃光設備的暖色工作燈。
    this.ambientLight = new THREE.AmbientLight(0xdce8f2, 0.82);
    this.scene.add(this.ambientLight);

    this.mainDirLight = new THREE.DirectionalLight(0xffedc2, 1.25);
    this.mainDirLight.position.set(-3.5, 9, 5);
    this.mainDirLight.castShadow = true;
    this.mainDirLight.shadow.mapSize.set(1024, 1024);
    this.mainDirLight.shadow.camera.left = -9;
    this.mainDirLight.shadow.camera.right = 9;
    this.mainDirLight.shadow.camera.top = 8;
    this.mainDirLight.shadow.camera.bottom = -7;
    this.mainDirLight.shadow.bias = -0.00035;
    this.scene.add(this.mainDirLight);

    this.fillLight = new THREE.PointLight(0xffbd55, 0.8, 20);
    this.fillLight.position.set(0, 4.1, 1.2);
    this.scene.add(this.fillLight);

    const coolFill = new THREE.PointLight(0x8fc8ed, 0.55, 17);
    coolFill.position.set(-5.2, 3.2, -1.5);
    this.scene.add(coolFill);

    // 緊急 EMO 紅燈（預設關閉）
    this.emoLight = new THREE.PointLight(0xff1e1e, 0, 22);
    this.emoLight.position.set(0, 4.5, 0.5);
    this.scene.add(this.emoLight);
  }

  _buildRoom(THREE) {
    const mat = (color, roughness = 0.72, metalness = 0.08) => new THREE.MeshStandardMaterial({
      color, roughness, metalness
    });
    const floorMat = mat(0x687783, 0.48, 0.28);
    const wallMat = mat(0xb9c7cf, 0.82, 0.04);
    const panelMat = mat(0x8d9da7, 0.62, 0.18);
    const trimMat = mat(0x344653, 0.5, 0.35);
    const safetyYellow = new THREE.MeshStandardMaterial({ color: 0xe7ad32, roughness: 0.62, metalness: 0.08 });
    const darkGlass = new THREE.MeshStandardMaterial({ color: 0x183344, roughness: 0.22, metalness: 0.45 });

    // 無塵室地坪：金屬高架地板、分區接縫與走道導引線。
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const seamMat = new THREE.MeshBasicMaterial({ color: 0x435560, transparent: true, opacity: 0.55 });
    for (let x = -7; x <= 7; x += 1) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.008, 13.6), seamMat);
      seam.position.set(x, 0.008, 0);
      this.scene.add(seam);
    }
    for (let z = -6; z <= 6; z += 1) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.008, 0.012), seamMat);
      seam.position.set(0, 0.009, z);
      this.scene.add(seam);
    }

    // 中央安全走道邊界，保留角色巡邏與互動空間。
    [-2.15, 2.15].forEach(x => {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, 8.4), safetyYellow);
      line.position.set(x, 0.018, 0.2);
      this.scene.add(line);
    });
    for (let z = -3.5; z < 4.2; z += 0.72) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.016, 0.045), safetyYellow);
      dash.position.set(0, 0.02, z);
      this.scene.add(dash);
    }

    // 牆體與模組化無塵室牆板。
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(16, 6.2, 0.3), wallMat);
    backWall.position.set(0, 3.1, -4.6);
    backWall.receiveShadow = true;
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 6.2, 14), wallMat);
    leftWall.position.set(-7.5, 3.1, 0);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 6.2, 14), wallMat);
    rightWall.position.set(7.5, 3.1, 0);
    this.scene.add(backWall, leftWall, rightWall);

    // 牆面分割線、下緣踢腳板與檢修面板。
    const baseboard = new THREE.Mesh(new THREE.BoxGeometry(15.8, 0.22, 0.12), trimMat);
    baseboard.position.set(0, 0.18, -4.39);
    this.scene.add(baseboard);
    for (let x = -6.8; x <= 6.8; x += 1.7) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.025, 5.55, 0.025), panelMat);
      seam.position.set(x, 3.05, -4.42);
      this.scene.add(seam);
    }
    [-5.8, 5.8].forEach(x => {
      const servicePanel = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.25, 0.08), darkGlass);
      servicePanel.position.set(x, 2.35, -4.39);
      this.scene.add(servicePanel);
      for (let i = 0; i < 3; i++) {
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: [0x38bdf8, 0x22c55e, 0xf59e0b][i] }));
        led.position.set(x - 0.28 + i * 0.14, 2.82, -4.32);
        this.scene.add(led);
      }
    });

    // 天花板格柵與結構樑，增加空間深度。
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), mat(0x82939d, 0.88, 0.02));
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 5.9;
    this.scene.add(ceiling);
    const beamMat = mat(0x536571, 0.58, 0.3);
    [-5.2, -2.6, 0, 2.6, 5.2].forEach(x => {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 9.2), beamMat);
      beam.position.set(x, 5.55, -0.1);
      this.scene.add(beam);
    });

    // 密封式 LED 燈具，使用柔和暖白光，不再是單純發光方塊。
    [-3.2, 0, 3.2].forEach(z => {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.16, 0.48), trimMat);
      housing.position.set(0, 5.48, z);
      const diffuser = new THREE.Mesh(new THREE.BoxGeometry(4.95, 0.045, 0.31), new THREE.MeshBasicMaterial({ color: 0xfff1ce }));
      diffuser.position.set(0, 5.385, z);
      this.scene.add(housing, diffuser);
      const glow = new THREE.PointLight(0xffe6b0, 0.34, 8);
      glow.position.set(0, 5.15, z);
      this.scene.add(glow);
    });

    // 牆邊管線與支架，補足半導體廠務環境細節。
    const pipeMat = mat(0x91a8b5, 0.38, 0.62);
    [4.85, 5.05].forEach(y => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 13.8, 10), pipeMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, y, -4.05);
      this.scene.add(pipe);
    });
    for (let x = -6; x <= 6; x += 2) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.36, 0.12), trimMat);
      bracket.position.set(x, 4.9, -4.04);
      this.scene.add(bracket);
    }

    // 牆面區域標示牌。
    const signTex = makeCanvasTexture(THREE, 512, 128, (ctx, w, h) => {
      ctx.fillStyle = '#20313d'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#e6b34c'; ctx.lineWidth = 7; ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.fillStyle = '#f7e8c5'; ctx.font = 'bold 42px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('YELLOW LIGHT  /  CLEANROOM', w / 2, 48);
      ctx.fillStyle = '#9bc4d8'; ctx.font = 'bold 20px monospace';
      ctx.fillText('LITHOGRAPHY AREA  •  AUTHORIZED STAFF ONLY', w / 2, 91);
    });
    const wallSign = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 0.88), new THREE.MeshBasicMaterial({ map: signTex }));
    wallSign.position.set(0, 4.35, -4.39);
    this.scene.add(wallSign);

    // 牆上紅色 EMO 按鈕座（供夢境互動，座標與互動 ID 保持不變）。
    const emoGroup = new THREE.Group();
    const emoBox = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.22), safetyYellow);
    const emoBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 20), new THREE.MeshStandardMaterial({ color: 0xd92d35, roughness: 0.28, metalness: 0.12 }));
    emoBtn.rotation.x = Math.PI / 2;
    emoBtn.position.z = 0.14;
    const emoRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.025, 8, 24), mat(0xe8edf0, 0.3, 0.55));
    emoRing.position.z = 0.17;
    emoGroup.add(emoBox, emoBtn, emoRing);
    emoGroup.position.set(4.2, 1.35, -4.35);
    this.scene.add(emoGroup);
    this.dreamProps.push({
      id: 'emo_wall', type: 'emo', label: 'EMO 緊急停止鈕', mesh: emoGroup,
      x: 4.2, z: -3.6, vx: 0, vz: 0
    });
  }

  _buildYellowLightOne(THREE) {
    // EUV scanner inspired hero asset. Exterior proportions and service modules
    // are stylized for gameplay; internal optical architecture is not represented
    // as a technical/engineering drawing of the real NXE:3400C.
    this.machineGroup = new THREE.Group();
    this.machineGroup.position.set(0, 0, -2.5);

    const shell = new THREE.MeshStandardMaterial({ color: 0xe8edf0, roughness: 0.38, metalness: 0.16 });
    const shellAlt = new THREE.MeshStandardMaterial({ color: 0xc5d0d7, roughness: 0.48, metalness: 0.22 });
    const graphite = new THREE.MeshStandardMaterial({ color: 0x263744, roughness: 0.32, metalness: 0.58 });
    const black = new THREE.MeshStandardMaterial({ color: 0x101c26, roughness: 0.28, metalness: 0.42 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xd7a83e, roughness: 0.36, metalness: 0.52 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x9bd5e8, roughness: 0.12, metalness: 0.22, transparent: true, opacity: 0.28, clearcoat: 0.9 });
    const ledGreen = new THREE.MeshBasicMaterial({ color: 0x38e58a });
    const ledBlue = new THREE.MeshBasicMaterial({ color: 0x42c8ff });
    const ledAmber = new THREE.MeshBasicMaterial({ color: 0xffc247 });
    const parts = [];
    const addBox = (w,h,d, material, x,y,z, parent=this.machineGroup, bevel=0) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), material);
      mesh.position.set(x,y,z); mesh.castShadow = true; mesh.receiveShadow = true;
      parent.add(mesh); parts.push(mesh); return mesh;
    };
    const addCylinder = (rt,rb,h,material,x,y,z, parent=this.machineGroup, seg=24) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg), material);
      mesh.position.set(x,y,z); mesh.castShadow = true; mesh.receiveShadow = true;
      parent.add(mesh); parts.push(mesh); return mesh;
    };

    // Heavy isolated base and vibration-isolation feet.
    addBox(5.15,0.42,2.55,graphite,0,0.28,0);
    for (const x of [-2.05,-0.7,0.7,2.05]) for (const z of [-0.88,0.88]) {
      addCylinder(0.16,0.19,0.22,black,x,0.08,z);
      addCylinder(0.11,0.11,0.07,gold,x,0.2,z);
    }
    // Main scanner enclosure, split into clean serviceable modules.
    addBox(4.7,2.75,2.12,shell,0,1.78,-0.02);
    addBox(4.82,0.22,2.2,shellAlt,0,3.19,-0.02);
    addBox(4.82,0.12,2.2,graphite,0,0.42,-0.02);
    // Front central optical/service bay with deep recessed dark glass.
    addBox(2.28,1.78,0.12,black,0,2.0,1.055);
    const bayGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.05,1.55),glassMat);
    bayGlass.position.set(0,2.02,1.125); this.machineGroup.add(bayGlass); parts.push(bayGlass);
    // Layered vertical service columns.
    for (const x of [-2.02,2.02]) {
      addBox(0.66,2.5,2.18,shellAlt,x,1.78,0.02);
      addBox(0.48,1.72,0.055,graphite,x,1.92,1.14);
      for (let i=0;i<5;i++) addBox(0.32,0.035,0.025,gold,x,1.28+i*0.25,1.18);
      for (let i=0;i<3;i++) {
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.045,16,12),[ledGreen,ledBlue,ledAmber][i]);
        led.position.set(x-0.18+i*0.18,2.95,1.19); this.machineGroup.add(led); parts.push(led);
      }
    }
    // Upper optical enclosure and rear utility spine.
    addBox(2.5,0.76,1.88,shell,0,3.45,-0.05);
    addBox(2.12,0.54,0.08,graphite,0,3.42,0.93);
    addBox(3.1,2.28,0.62,shellAlt,0,1.72,-1.36);
    // Distinctive round optical/service access covers (decorative exterior panels).
    for (const x of [-0.82,0.82]) {
      addCylinder(0.38,0.38,0.09,graphite,x,2.05,-1.02);
      addCylinder(0.29,0.29,0.095,shellAlt,x,2.05,-0.96);
      addCylinder(0.19,0.19,0.1,black,x,2.05,-0.9);
      addCylinder(0.07,0.07,0.105,gold,x,2.05,-0.84);
    }
    // Front wafer handling / load-port modules.
    this.loadPort = new THREE.Group();
    this.loadPort.position.set(-1.62,0.62,1.42);
    addBox(1.12,0.9,0.78,shellAlt,0,0,0,this.loadPort);
    addBox(0.86,0.48,0.08,graphite,0,0.02,0.42,this.loadPort);
    addBox(0.68,0.29,0.035,black,0,0.02,0.47,this.loadPort);
    addBox(0.72,0.06,0.05,gold,0,-0.3,0.49,this.loadPort);
    for (let i=0;i<4;i++) addBox(0.045,0.23,0.035,ledBlue,-0.25+i*0.17,0.02,0.5,this.loadPort);
    this.machineGroup.add(this.loadPort);
    // Secondary load-port at opposite side for visual balance.
    const lp2 = new THREE.Group(); lp2.position.set(1.62,0.62,1.42);
    addBox(1.12,0.9,0.78,shellAlt,0,0,0,lp2);
    addBox(0.86,0.48,0.08,graphite,0,0.02,0.42,lp2);
    addBox(0.68,0.29,0.035,black,0,0.02,0.47,lp2);
    addBox(0.72,0.06,0.05,gold,0,-0.3,0.49,lp2);
    this.machineGroup.add(lp2);
    // Stylized wafer stage visible through the service window.
    this.waferStage = new THREE.Mesh(new THREE.CylinderGeometry(0.62,0.68,0.12,48),new THREE.MeshStandardMaterial({color:0x718b9c,roughness:0.2,metalness:0.82}));
    this.waferStage.position.set(0,1.12,0.36); this.waferStage.castShadow=true; this.machineGroup.add(this.waferStage); parts.push(this.waferStage);
    const wafer = new THREE.Mesh(new THREE.CylinderGeometry(0.48,0.48,0.018,64),new THREE.MeshStandardMaterial({color:0x6cc8d9,roughness:0.16,metalness:0.72, emissive:0x082c38,emissiveIntensity:0.18}));
    wafer.position.set(0,1.205,0.36); this.machineGroup.add(wafer); parts.push(wafer);
    // Exterior ventilation, access handles, seams and fasteners.
    for (const x of [-2.02,2.02]) {
      for (let i=0;i<9;i++) addBox(0.34,0.025,0.025,graphite,x,0.86+i*0.075,1.19);
      addBox(0.12,0.42,0.055,gold,x+0.2,2.15,1.2);
      for (let i=0;i<4;i++) {
        const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.025,0.012,12),black);
        screw.rotation.x=Math.PI/2; screw.position.set(x-0.19,1.15+i*0.42,1.2); this.machineGroup.add(screw); parts.push(screw);
      }
    }
    // Status display with a live-looking diagnostic screen.
    const displayTex = makeCanvasTexture(THREE,512,256,(ctx,w,h)=>{
      ctx.fillStyle='#071b27';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#9bd8e8';ctx.font='bold 30px monospace';ctx.fillText('EUV SCANNER',24,42);
      ctx.fillStyle='#62e6a3';ctx.font='bold 22px monospace';ctx.fillText('SYSTEM READY',24,82);
      ctx.strokeStyle='#2c6172';ctx.lineWidth=3;ctx.strokeRect(22,104,468,118);
      for(let i=0;i<7;i++){ctx.fillStyle=i<5?'#35c8a0':'#294552';ctx.fillRect(38+i*62,174-(i%3)*18,34,34+(i%3)*18);}
      ctx.fillStyle='#e8c46a';ctx.font='18px monospace';ctx.fillText('VACUUM  /  STAGE  /  EXPOSURE',24,245);
    });
    const display = new THREE.Mesh(new THREE.PlaneGeometry(0.82,0.48),new THREE.MeshBasicMaterial({map:displayTex}));
    display.position.set(1.62,2.48,1.205); this.machineGroup.add(display); parts.push(display);
    // Machine identity plaque. NXE:3400C is the visual reference, not a claim of exact internal geometry.
    const signTex = makeCanvasTexture(THREE,512,112,(ctx,w,h)=>{
      ctx.fillStyle='#142a37';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#d8b35d';ctx.lineWidth=6;ctx.strokeRect(4,4,w-8,h-8);
      ctx.fillStyle='#f5f7f8';ctx.font='bold 48px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('EUV  /  NXE:3400C',w/2,54);
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2,0.48),new THREE.MeshBasicMaterial({map:signTex}));
    sign.position.set(0,3.47,1.08); this.machineGroup.add(sign); parts.push(sign);
    // Signal tower on top right.
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045,0.045,0.48,16),graphite);pole.position.set(2.12,3.82,0.5);this.machineGroup.add(pole);parts.push(pole);
    this.towerGreen = new THREE.Mesh(new THREE.SphereGeometry(0.105,20,16),ledGreen);this.towerGreen.position.set(2.12,4.1,0.5);
    this.towerRed = new THREE.Mesh(new THREE.SphereGeometry(0.105,20,16),new THREE.MeshBasicMaterial({color:0x551111}));this.towerRed.position.set(2.12,4.32,0.5);
    this.machineGroup.add(this.towerGreen,this.towerRed);parts.push(this.towerGreen,this.towerRed);

    this.machineParts = parts;
    this.machineGroup.traverse(node=>{if(node.isMesh){node.castShadow=true;node.receiveShadow=true;node.userData.isMachine=true;}});
    this.scene.add(this.machineGroup);
    this.dreamProps.push({id:'machine',type:'machine',label:`${MACHINE_NAME}（敲出凹痕）`,mesh:this.machineGroup,x:0,z:-1.1,vx:0,vz:0});
  }

  _buildTrackCoating(THREE) {
    // 前方偏右側的 Track Coating 機台（留出中央主走道 >50% 視野）
    const trackGroup = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 2.2, 1.3),
      new THREE.MeshLambertMaterial({ color: 0xcbd5e1, flatShading: true })
    );
    body.position.y = 1.1;

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 0.45),
      new THREE.MeshBasicMaterial({ color: 0x0ea5e9 })
    );
    screen.position.set(0, 1.55, 0.66);

    const lblTex = makeCanvasTexture(THREE, 128, 32, (ctx, w, h) => {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TRACK COAT', w / 2, h / 2);
    });
    const label = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.26), new THREE.MeshBasicMaterial({ map: lblTex }));
    label.position.set(0, 2.0, 0.66);

    trackGroup.add(body, screen, label);
    trackGroup.position.set(4.5, 0, -0.3);
    trackGroup.rotation.y = -0.35;
    trackGroup.traverse(node => { if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; } });
    this.scene.add(trackGroup);
  }

  _buildProps(THREE) {
    // 1. 無塵桌與可坐的無塵椅（左側）
    const deskMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8, flatShading: true });
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.85), deskMat);
    deskTop.position.set(-4.6, 0.85, 0.2);
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.75), deskMat);
    leg1.position.set(-5.3, 0.42, 0.2);
    const leg2 = leg1.clone();
    leg2.position.x = -3.9;
    // 桌上電腦螢幕
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.42, 0.08), new THREE.MeshLambertMaterial({ color: 0x1e293b }));
    mon.position.set(-4.6, 1.15, 0.05);
    [deskTop, leg1, leg2, mon].forEach(m => { m.castShadow = true; m.receiveShadow = true; });
    this.scene.add(deskTop, leg1, leg2, mon);

    // 無塵椅
    const chairGroup = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.09, 8), new THREE.MeshLambertMaterial({ color: 0x1d4ed8, flatShading: true }));
    seat.position.y = 0.52;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.5, 6), deskMat);
    stem.position.y = 0.25;
    chairGroup.add(seat, stem);
    chairGroup.position.set(-3.6, 0, 0.45);
    this.scene.add(chairGroup);
    this.dreamProps.push({
      id: 'chair',
      type: 'chair',
      label: '無塵椅（坐下休息）',
      mesh: chairGroup,
      x: -3.6,
      z: 0.45,
      vx: 0,
      vz: 0
    });

    // 2. 鐵櫃與工具箱（左後方）
    const cabinet = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.3, 0.75),
      new THREE.MeshLambertMaterial({ color: 0x64748b, flatShading: true })
    );
    cabinet.position.set(-4.9, 1.15, -2.6);
    const toolbox = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.35, 0.35),
      new THREE.MeshLambertMaterial({ color: 0xdc2626, flatShading: true })
    );
    toolbox.position.set(-3.7, 0.18, -2.3);
    this.scene.add(cabinet, toolbox);

    // 3. 紅龍圍成的暫存區（右側偏前）
    const postMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0, flatShading: true });
    const beltMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const postCoords = [[2.8, 1.2], [4.5, 1.2], [4.5, 2.6], [2.8, 2.6]];
    postCoords.forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 0.95, 6), postMat);
      post.position.set(px, 0.48, pz);
      this.scene.add(post);
    });
    const belt1 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.04), beltMat);
    belt1.position.set(3.65, 0.82, 1.2);
    const belt2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 1.4), beltMat);
    belt2.position.set(4.5, 0.82, 1.9);
    const belt3 = belt1.clone();
    belt3.position.z = 2.6;
    this.scene.add(belt1, belt2, belt3);

    // 4. 機台旁可互動晶圓盒 (FOUP) 與光罩盒 (Pod)
    const foupMesh = this._makeFoupMesh(THREE, 0xe2e8f0, 0x38bdf8);
    foupMesh.position.set(-2.5, 0.25, -0.5);
    this.scene.add(foupMesh);
    this.dreamProps.push({
      id: 'foup_1',
      type: 'foup',
      label: '晶圓盒 (FOUP)',
      mesh: foupMesh,
      x: -2.5,
      z: -0.5,
      baseY: 0.25,
      vx: 0,
      vz: 0,
      vy: 0,
      rotSpeed: 0
    });

    const podMesh = this._makeFoupMesh(THREE, 0x1e293b, 0xf59e0b);
    podMesh.scale.set(0.85, 0.72, 0.85);
    podMesh.position.set(2.5, 0.2, -0.5);
    this.scene.add(podMesh);
    this.dreamProps.push({
      id: 'pod_1',
      type: 'pod',
      label: '光罩盒 (Pod)',
      mesh: podMesh,
      x: 2.5,
      z: -0.5,
      baseY: 0.2,
      vx: 0,
      vz: 0,
      vy: 0,
      rotSpeed: 0
    });

    // 5. 地上物料箱（夢境可踢翻掉出漢堡）
    const boxMat = new THREE.MeshLambertMaterial({ color: 0xb45309, flatShading: true });
    [
      { id: 'box_1', x: -2.9, z: 1.85 },
      { id: 'box_2', x:  3.6, z: 1.9 }
    ].forEach(b => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 0.56), boxMat);
      mesh.position.set(b.x, 0.24, b.z);
      this.scene.add(mesh);
      this.dreamProps.push({
        id: b.id,
        type: 'box',
        label: '物料箱（翻找／踢飛）',
        mesh,
        x: b.x,
        z: b.z,
        baseY: 0.24,
        vx: 0,
        vz: 0,
        vy: 0,
        rotSpeed: 0,
        hasFood: true
      });
    });
  }

  _makeFoupMesh(THREE, bodyColor, windowColor) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.46, 0.46),
      new THREE.MeshLambertMaterial({ color: bodyColor, flatShading: true })
    );
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.3),
      new THREE.MeshBasicMaterial({ color: windowColor })
    );
    win.position.z = 0.235;
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.06, 0.08),
      new THREE.MeshLambertMaterial({ color: 0xfacc15 })
    );
    handle.position.y = 0.26;
    g.add(box, win, handle);
    return g;
  }

  _buildOHT(THREE) {
    // 上方 OHT 天車軌道
    const railMat = new THREE.MeshLambertMaterial({ color: 0x475569, flatShading: true });
    const railL = new THREE.Mesh(new THREE.BoxGeometry(15, 0.14, 0.14), railMat);
    railL.position.set(0, 4.95, -1.05);
    const railR = railL.clone();
    railR.position.z = -1.35;
    this.scene.add(railL, railR);

    // OHT 天車本體
    this.ohtGroup = new THREE.Group();
    this.ohtGroup.position.set(this.ohtState.x, 4.75, -1.2);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.42, 0.72),
      new THREE.MeshLambertMaterial({ color: 0xf8fafc, flatShading: true })
    );
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.17, 0.1, 0.74),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b })
    );
    stripe.position.y = -0.05;
    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    led.position.set(0.55, 0, 0.25);

    // 吊索與吊掛晶圓盒
    this.ohtCable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 1, 5),
      new THREE.MeshBasicMaterial({ color: 0x94a3b8 })
    );
    this.ohtCable.visible = false;

    this.ohtGripper = new THREE.Group();
    const gripBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.08, 0.42),
      new THREE.MeshLambertMaterial({ color: 0x334155 })
    );
    this.ohtPayload = this._makeFoupMesh(THREE, 0xe2e8f0, 0x22d3ee);
    this.ohtPayload.scale.set(0.85, 0.85, 0.85);
    this.ohtPayload.position.y = -0.26;
    this.ohtGripper.add(gripBar, this.ohtPayload);
    this.ohtGripper.position.y = -0.28;

    this.ohtGroup.add(body, stripe, led, this.ohtCable, this.ohtGripper);
    this.scene.add(this.ohtGroup);
  }

  _initParticlePools(THREE) {
    // 煙霧物件池（重用 48 顆低面數球體，避免反覆 GC）
    const smokeGeo = new THREE.IcosahedronGeometry(0.24, 0);
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshLambertMaterial({ color: 0xff4d4f, transparent: true, opacity: 0.75, flatShading: true });
      const mesh = new THREE.Mesh(smokeGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.smokePool.push({ mesh, active: false, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0 });
    }

    // 火花物件池（重用 60 顆亮色四面體）
    const sparkGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
    for (let i = 0; i < 60; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.sparkPool.push({ mesh, active: false, life: 0, maxLife: 0.6, vx: 0, vy: 0, vz: 0 });
    }
  }

  _buildSleepSprite(THREE) {
    const tex = makeCanvasTexture(THREE, 128, 64, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('Z z z', 18, 44);
    });
    this.sleepSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    this.sleepSprite.scale.set(1.2, 0.6, 1);
    this.sleepSprite.visible = false;
    this.scene.add(this.sleepSprite);
  }

  /* ==================== 對外公開 API ==================== */
  setCharacterMesh(group) {
    if (this.use2D) {
      this.char2DMeta = group && group.userData ? group.userData : null;
      return;
    }
    if (this.charGroup) {
      this.scene.remove(this.charGroup);
    }
    this.charGroup = group;
    if (this.charGroup) {
      this.charGroup.position.set(this.charPos.x, 0, this.charPos.z);
      this.scene.add(this.charGroup);
    }
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'home') {
      this.charPos = { x: 0, z: 1.35, yaw: 0 };
      this.sleeping = false;
      this.resetMachineExplosion();
    } else if (mode === 'wardrobe') {
      this.charPos = { x: 0, z: 1.5, yaw: this.wardrobeYaw };
      this.sleeping = false;
    } else if (mode === 'dream') {
      this.charPos = { x: 0, z: 1.4, yaw: 0 };
      this.sleeping = false;
      this.resetDreamProps();
    } else if (mode === 'play') {
      this.sleeping = false;
      this.resetMachineExplosion();
    }
  }

  setWardrobeYaw(yaw) {
    this.wardrobeYaw = yaw;
  }

  setSleeping(flag) {
    this.sleeping = Boolean(flag);
  }

  setEmoFlash(flag) {
    this.emoFlash = Boolean(flag);
    if (!flag && this.emoLight) this.emoLight.intensity = 0;
  }

  setDreamPlayer(x, z, yaw, moving = false, sitting = false) {
    this.charPos.x = x;
    this.charPos.z = z;
    this.charPos.yaw = yaw;
    this._dreamMoving = moving;
    this._dreamSitting = sitting;
  }

  getDreamProps() {
    return this.dreamProps;
  }

  kickDreamProp(propId, dirX, dirZ) {
    const p = this.dreamProps.find(i => i.id === propId);
    if (!p) return null;
    p.vx = dirX * 5.2 + (Math.random() - 0.5) * 1.4;
    p.vz = dirZ * 5.2 + (Math.random() - 0.5) * 1.4;
    p.vy = 2.6;
    p.rotSpeed = (Math.random() > 0.5 ? 1 : -1) * 7;
    this.spawnSparks(p.x, 0.5, p.z, 10, 0xffe066);
    if (p.hasFood) {
      p.hasFood = false;
      return { droppedFood: true };
    }
    return { droppedFood: false };
  }

  addMachineDent() {
    if (this.use2D || !window.THREE) {
      this.machineDents.push({ x: (Math.random() - 0.5) * 120, y: (Math.random() - 0.5) * 60 });
      return;
    }
    const THREE = window.THREE;
    const dent = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.24, 0),
      new THREE.MeshLambertMaterial({ color: 0x334155, flatShading: true })
    );
    dent.scale.set(1.2, 0.8, 0.35);
    dent.position.set((Math.random() - 0.5) * 3.6, 1.0 + Math.random() * 1.8, 1.05);
    this.machineGroup.add(dent);
    this.machineDents.push(dent);
    this.spawnSparks(dent.position.x, dent.position.y, -1.3, 14, 0xff9f1c);
  }

  resetDreamProps() {
    const defaults = {
      foup_1: { x: -2.5, z: -0.5 },
      pod_1:  { x:  2.5, z: -0.5 },
      box_1:  { x: -2.9, z:  1.85 },
      box_2:  { x:  3.6, z:  1.9 }
    };
    this.dreamProps.forEach(p => {
      if (defaults[p.id]) {
        p.x = defaults[p.id].x;
        p.z = defaults[p.id].z;
        p.vx = p.vz = p.vy = p.rotSpeed = 0;
        if (p.type === 'box') p.hasFood = true;
        if (p.mesh) {
          p.mesh.position.set(p.x, p.baseY || 0.24, p.z);
          p.mesh.rotation.set(0, 0, 0);
        }
      }
    });
    if (!this.use2D && this.machineGroup) {
      this.machineDents.forEach(d => this.machineGroup.remove(d));
    }
    this.machineDents = [];
  }

  setActiveAlarms(alarms) {
    this.activeAlarms = alarms.map((a, idx) => ({
      id: a.id,
      name: a.name,
      anchorIndex: a.anchorIndex !== undefined ? a.anchorIndex : (idx % ALARM_ANCHORS.length),
      color: ALARM_COLORS[idx % ALARM_COLORS.length]
    }));

    if (this.use2D || !window.THREE) return;
    const THREE = window.THREE;
    const validIds = new Set(this.activeAlarms.map(a => a.id));

    // 移除已解除的 Alarm 標記
    for (const [id, mesh] of this._alarmMeshes.entries()) {
      if (!validIds.has(id)) {
        this.scene.remove(mesh);
        this._alarmMeshes.delete(id);
      }
    }

    // 建立新 Alarm 浮動三角警標
    this.activeAlarms.forEach(a => {
      if (this._alarmMeshes.has(a.id)) return;
      const pt = ALARM_ANCHORS[a.anchorIndex % ALARM_ANCHORS.length];
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.55, 6),
        new THREE.MeshBasicMaterial({ color: a.color })
      );
      cone.rotation.x = Math.PI;
      cone.position.set(pt.x, pt.y + 0.55, pt.z + 0.4);
      cone.userData.alarmId = a.id;
      this.scene.add(cone);
      this._alarmMeshes.set(a.id, cone);
    });
  }

  spawnSmoke(x, y, z, color = 0xff4d4f) {
    if (this.use2D) return;
    const p = this.smokePool.find(item => !item.active);
    if (!p) return;
    p.active = true;
    p.life = 0;
    p.maxLife = 0.9 + Math.random() * 0.6;
    p.vx = (Math.random() - 0.5) * 0.6;
    p.vy = 1.2 + Math.random() * 0.9;
    p.vz = (Math.random() - 0.5) * 0.6;
    p.mesh.material.color.setHex(color);
    p.mesh.material.opacity = 0.78;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(0.55);
    p.mesh.visible = true;
  }

  spawnSparks(x, y, z, count = 10, color = 0xffe066) {
    if (this.use2D) return;
    let spawned = 0;
    for (let i = 0; i < this.sparkPool.length && spawned < count; i++) {
      const p = this.sparkPool[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.45 + Math.random() * 0.35;
      p.vx = (Math.random() - 0.5) * 4.2;
      p.vy = 1.5 + Math.random() * 3.4;
      p.vz = (Math.random() - 0.5) * 4.2;
      p.mesh.material.color.setHex(color);
      p.mesh.position.set(x, y, z);
      p.mesh.visible = true;
      spawned++;
    }
  }

  triggerMachineExplosion() {
    this.exploded = true;
    this.setEmoFlash(true);
    if (this.use2D) return;

    this._explosionPieces = this.machineParts.map(part => ({
      mesh: part,
      origPos: part.position.clone(),
      origRot: part.rotation.clone(),
      vx: (Math.random() - 0.5) * 7.5,
      vy: 2.5 + Math.random() * 5.0,
      vz: 1.5 + Math.random() * 5.5,
      rx: (Math.random() - 0.5) * 6,
      ry: (Math.random() - 0.5) * 6
    }));

    for (let i = 0; i < 24; i++) {
      this.spawnSmoke((Math.random() - 0.5) * 3, 1 + Math.random() * 2, -2, i % 2 ? 0xff4d4f : 0xf97316);
    }
    this.spawnSparks(0, 2, -1.8, 36, 0xffd24c);
  }

  resetMachineExplosion() {
    if (!this.exploded) return;
    this.exploded = false;
    this.setEmoFlash(false);
    this._explosionPieces.forEach(item => {
      item.mesh.position.copy(item.origPos);
      item.mesh.rotation.copy(item.origRot);
    });
    this._explosionPieces = [];
  }

  /* ==================== 主更新迴圈 ==================== */
  _loop(ts) {
    this.rafId = requestAnimationFrame(t => this._loop(t));
    const dt = Math.min(0.05, (ts - this.lastFrameTs) / 1000);
    this.lastFrameTs = ts;
    this.time += dt;

    this._updateOHT(dt);
    this._updateCharacterBehavior(dt);
    this._updateDreamProps(dt);

    if (this.use2D) {
      this._render2D();
      return;
    }

    this._updateCamera(dt);
    this._updateEffects(dt);
    this.renderer.render(this.scene, this.camera);
  }

  _updateOHT(dt) {
    const o = this.ohtState;
    const dropX = -1.85; // 對應黃光一號 Load Port

    if (o.phase === 'cruise') {
      o.x += o.dir * 2.1 * dt;
      if (o.x > 6.2) o.dir = -1;
      if (o.x < -6.2) o.dir = 1;
      if (o.pauseTimer > 0) {
        o.pauseTimer -= dt;
      } else if (Math.abs(o.x - dropX) < 0.14) {
        o.x = dropX;
        o.phase = 'lower';
        o.hasFoup = true;
      }
    } else if (o.phase === 'lower') {
      o.cableLen += 2.2 * dt;
      if (o.cableLen >= 3.15) {
        o.cableLen = 3.15;
        o.phase = 'drop';
        o.pauseTimer = 0.7;
        o.hasFoup = false;
        this.spawnSparks(dropX, 1.1, -1.2, 6, 0x38bdf8);
      }
    } else if (o.phase === 'drop') {
      o.pauseTimer -= dt;
      if (o.pauseTimer <= 0) o.phase = 'raise';
    } else if (o.phase === 'raise') {
      o.cableLen -= 2.6 * dt;
      if (o.cableLen <= 0) {
        o.cableLen = 0;
        o.phase = 'cruise';
        o.pauseTimer = 4.5;
        o.hasFoup = true;
      }
    }

    if (!this.use2D && this.ohtGroup) {
      this.ohtGroup.position.x = o.x;
      this.ohtPayload.visible = o.hasFoup;
      if (o.cableLen > 0.05) {
        this.ohtCable.visible = true;
        this.ohtCable.scale.y = o.cableLen;
        this.ohtCable.position.y = -0.25 - o.cableLen / 2;
        this.ohtGripper.position.y = -0.28 - o.cableLen;
      } else {
        this.ohtCable.visible = false;
        this.ohtGripper.position.y = -0.28;
      }
    }
  }

  _updateCharacterBehavior(dt) {
    let walking = false;
    let waving = false;

    if (this.mode === 'home') {
      this.charPos.x += (0 - this.charPos.x) * Math.min(1, dt * 6);
      this.charPos.z += (1.35 - this.charPos.z) * Math.min(1, dt * 6);
      this.charPos.yaw = Math.sin(this.time * 0.9) * 0.14;
    } else if (this.mode === 'wardrobe') {
      this.charPos.x = 0;
      this.charPos.z = 1.5;
      this.charPos.yaw = this.wardrobeYaw;
    } else if (this.mode === 'play') {
      if (this.activeAlarms.length > 0) {
        // 有 Alarm 時快步衝往第一個 Alarm
        const pt = ALARM_ANCHORS[this.activeAlarms[0].anchorIndex % ALARM_ANCHORS.length];
        this.patrolTarget.x = pt.x * 0.95;
        this.patrolTarget.z = -0.4;
      } else if (this.patrolWait <= 0) {
        this.patrolTarget.x = (Math.random() - 0.5) * 4.4;
        this.patrolTarget.z = 0.2 + Math.random() * 1.4;
        this.patrolWait = 2.6 + Math.random() * 1.8;
      }

      const dx = this.patrolTarget.x - this.charPos.x;
      const dz = this.patrolTarget.z - this.charPos.z;
      const dist = Math.hypot(dx, dz);
      const speed = this.activeAlarms.length > 0 ? 3.8 : 1.75;

      if (dist > 0.18) {
        this.charPos.x += (dx / dist) * speed * dt;
        this.charPos.z += (dz / dist) * speed * dt;
        this.charPos.yaw = Math.atan2(dx, dz);
        walking = true;
      } else {
        this.patrolWait -= dt;
        waving = true;
        this.charPos.yaw = Math.PI; // 面向機台修機
        if (Math.random() < dt * 2.5) {
          this.spawnSparks(this.charPos.x, 1.25, this.charPos.z - 0.55, 5, 0xffd24c);
        }
      }
    } else if (this.mode === 'dream') {
      walking = Boolean(this._dreamMoving);
    }

    if (!this.use2D && this.charGroup) {
      const bob = walking ? Math.abs(Math.sin(this.time * 12)) * 0.12 : Math.sin(this.time * 2.6) * 0.03;
      const sitOffset = this.mode === 'dream' && this._dreamSitting ? -0.25 : 0;
      this.charGroup.position.set(this.charPos.x, Math.max(0, bob + sitOffset), this.charPos.z);
      this.charGroup.rotation.y = this.charPos.yaw;

      // 驅動角色肢體（若 chars.js 有掛載 animRefs）
      const refs = this.charGroup.userData.animRefs;
      if (refs) {
        const swing = walking ? Math.sin(this.time * 12) * 0.65 : 0;
        if (refs.leftLeg) refs.leftLeg.rotation.x = swing;
        if (refs.rightLeg) refs.rightLeg.rotation.x = -swing;
        if (refs.leftArm) refs.leftArm.rotation.x = waving ? -1.4 + Math.sin(this.time * 14) * 0.45 : -swing * 0.7;
        if (refs.rightArm) refs.rightArm.rotation.x = waving ? -1.6 + Math.cos(this.time * 14) * 0.45 : swing * 0.7;
        if (refs.head) refs.head.rotation.x = this.sleeping ? 0.35 : 0;
      }

      if (this.sleepSprite) {
        this.sleepSprite.visible = this.sleeping;
        if (this.sleeping) {
          this.sleepSprite.position.set(
            this.charPos.x + 0.5,
            2.15 + Math.sin(this.time * 3) * 0.12,
            this.charPos.z
          );
        }
      }
    }
  }

  _updateDreamProps(dt) {
    this.dreamProps.forEach(p => {
      if (p.vx || p.vz || p.vy) {
        p.x = Math.max(-5.8, Math.min(5.8, p.x + p.vx * dt));
        p.z = Math.max(-3.2, Math.min(3.4, p.z + p.vz * dt));
        p.vx *= Math.pow(0.18, dt);
        p.vz *= Math.pow(0.18, dt);
        if (Math.abs(p.vx) < 0.05) p.vx = 0;
        if (Math.abs(p.vz) < 0.05) p.vz = 0;

        if (p.mesh) {
          const baseY = p.baseY || 0.24;
          p.vy = (p.vy || 0) - 9.8 * dt;
          let nextY = p.mesh.position.y + p.vy * dt;
          if (nextY <= baseY) {
            nextY = baseY;
            p.vy = 0;
            p.rotSpeed *= 0.6;
          }
          p.mesh.position.set(p.x, nextY, p.z);
          p.mesh.rotation.x += (p.rotSpeed || 0) * dt;
          p.mesh.rotation.z += (p.rotSpeed || 0) * 0.7 * dt;
        }
      }
    });
  }

  _updateCamera(dt) {
    const lerp = Math.min(1, dt * 5.5);
    let tx = 0, ty = 3.0, tz = 6.2;
    let lx = 0, ly = 1.35, lz = -1.0;

    if (this.mode === 'home') {
      // 開局正前方走道展示角色，中央保留 >50% 開闊視野
      tx = Math.sin(this.time * 0.25) * 0.35;
      ty = 2.45;
      tz = 5.4;
      lx = 0;
      ly = 1.25;
      lz = -0.8;
    } else if (this.mode === 'wardrobe') {
      tx = 0;
      ty = 1.85;
      tz = 4.15;
      lx = 0;
      ly = 1.05;
      lz = 1.4;
    } else if (this.mode === 'play') {
      tx = 0;
      ty = 3.85;
      tz = 6.6;
      lx = 0;
      ly = 1.3;
      lz = -1.3;
    } else if (this.mode === 'dream') {
      tx = this.charPos.x * 0.75;
      ty = 3.9;
      tz = this.charPos.z + 4.4;
      lx = this.charPos.x;
      ly = 0.9;
      lz = this.charPos.z - 0.6;
    }

    this.camera.position.x += (tx - this.camera.position.x) * lerp;
    this.camera.position.y += (ty - this.camera.position.y) * lerp;
    this.camera.position.z += (tz - this.camera.position.z) * lerp;
    this.camera.lookAt(lx, ly, lz);
  }

  _updateEffects(dt) {
    // 晶圓載台緩慢旋轉
    if (this.waferStage) this.waferStage.rotation.y += dt * 1.4;

    // 訊號塔紅綠燈切換
    const hasAlarm = this.activeAlarms.length > 0;
    if (this.towerRed && this.towerGreen) {
      const blink = Math.sin(this.time * 12) > 0;
      this.towerRed.material.color.setHex(hasAlarm && blink ? 0xff2222 : 0x551111);
      this.towerGreen.material.color.setHex(hasAlarm ? 0x14532d : 0x22c55e);
    }

    // EMO 全場紅燈閃爍
    if (this.emoFlash && this.emoLight) {
      this.emoLight.intensity = Math.sin(this.time * 18) > 0 ? 3.2 : 0.4;
    }

    // Alarm 彩色煙霧持續冒出 + 警標上下浮動
    this.activeAlarms.forEach(a => {
      const pt = ALARM_ANCHORS[a.anchorIndex % ALARM_ANCHORS.length];
      if (Math.random() < dt * 7.5) {
        this.spawnSmoke(pt.x, pt.y, pt.z, a.color);
      }
      const cone = this._alarmMeshes.get(a.id);
      if (cone) {
        cone.rotation.y += dt * 3.5;
        cone.position.y = pt.y + 0.55 + Math.sin(this.time * 6) * 0.14;
      }
    });

    // 機台 3D 爆炸飛散
    if (this.exploded) {
      this._explosionPieces.forEach(item => {
        item.vy -= 9.8 * dt;
        item.mesh.position.x += item.vx * dt;
        item.mesh.position.y = Math.max(0.2, item.mesh.position.y + item.vy * dt);
        item.mesh.position.z += item.vz * dt;
        item.mesh.rotation.x += item.rx * dt;
        item.mesh.rotation.y += item.ry * dt;
      });
    }

    // 更新煙霧池
    this.smokePool.forEach(p => {
      if (!p.active) return;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        return;
      }
      const t = p.life / p.maxLife;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(0.55 + t * 1.45);
      p.mesh.material.opacity = (1 - t) * 0.72;
    });

    // 更新火花池
    this.sparkPool.forEach(p => {
      if (!p.active) return;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        return;
      }
      p.vy -= 9.2 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 8;
    });
  }

  /* ==================== Canvas 2D 備援渲染（確保零白屏） ==================== */
  _render2D() {
    const ctx = this.ctx2d;
    const c = this.fallbackCanvas;
    if (!ctx || !c) return;
    const w = c.width;
    const h = c.height;

    // 黃光無塵室背景
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, this.emoFlash && Math.sin(this.time * 16) > 0 ? '#5c0c0c' : '#3a290b');
    grad.addColorStop(1, '#1a1204');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 透視地板格線
    ctx.strokeStyle = 'rgba(255, 204, 77, 0.16)';
    ctx.lineWidth = 1;
    const horizon = h * 0.45;
    for (let i = 0; i <= 10; i++) {
      const y = horizon + (h - horizon) * (i / 10);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // 空中 OHT 軌道與天車
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, h * 0.16); ctx.lineTo(w, h * 0.16); ctx.stroke();
    const ohtX = w * 0.5 + (this.ohtState.x / 7) * (w * 0.42);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(ohtX - 24, h * 0.13, 48, 18);
    if (this.ohtState.cableLen > 0.1) {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ohtX, h * 0.16);
      ctx.lineTo(ohtX, h * 0.16 + this.ohtState.cableLen * 28);
      ctx.stroke();
    }

    // 主機台「黃光一號」
    const mw = Math.min(w * 0.56, 300);
    const mh = Math.min(h * 0.28, 175);
    const mx = (w - mw) / 2;
    const my = horizon - mh * 0.65;
    ctx.fillStyle = this.exploded ? '#7f1d1d' : '#d6d3c9';
    ctx.fillRect(mx, my, mw, mh);
    ctx.fillStyle = '#1f1606';
    ctx.fillRect(mx + mw * 0.2, my + 26, mw * 0.6, mh - 42);
    ctx.fillStyle = '#ffd24c';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(MACHINE_NAME, w / 2, my + 18);

    // Alarm 警示圓點
    this.activeAlarms.forEach((a, i) => {
      const ax = mx + 30 + ((i * 58) % (mw - 60));
      const ay = my + 48 + Math.sin(this.time * 8 + i) * 6;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(ax, ay, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('!', ax, ay + 4);
    });

    // 場上角色剪影
    const cx = w * 0.5 + (this.charPos.x / 5) * (w * 0.36);
    const cy = h * 0.62 + (this.charPos.z / 4) * (h * 0.12);
    const suitHex = (this.char2DMeta && this.char2DMeta.suitHex) || '#f1f5f9';
    const furHex = (this.char2DMeta && this.char2DMeta.furColor) || '#d9a066';

    ctx.fillStyle = suitHex;
    ctx.fillRect(cx - 20, cy - 26, 40, 48);
    ctx.fillStyle = furHex;
    ctx.beginPath();
    ctx.arc(cx, cy - 40, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.fillRect(cx - 8, cy - 44, 4, 4);
    ctx.fillRect(cx + 4, cy - 44, 4, 4);

    if (this.sleeping) {
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('Zzz', cx + 28, cy - 58);
    }
  }

  /* ==================== 互動點擊（射線檢測） ==================== */
  _handlePointerDown(e) {
    if (this.mode === 'wardrobe' || this.mode === 'dream') return;
    const rect = (this.use2D ? this.fallbackCanvas : this.canvas).getBoundingClientRect();

    if (this.use2D) {
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (Math.abs(x - rect.width * 0.5) < 70 && Math.abs(y - rect.height * 0.62) < 80) {
        this.onCharClick();
      }
      return;
    }

    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // 1. 優先檢測 Alarm 警標點擊
    if (this.mode === 'play' && this._alarmMeshes.size > 0) {
      const cones = Array.from(this._alarmMeshes.values());
      const hits = this.raycaster.intersectObjects(cones, true);
      if (hits.length > 0 && hits[0].object.userData.alarmId) {
        this.onAlarmClick(hits[0].object.userData.alarmId);
        return;
      }
    }

    // 2. 檢測角色點擊（觸發黑雞湯與聲線）
    if (this.charGroup) {
      const hits = this.raycaster.intersectObject(this.charGroup, true);
      if (hits.length > 0) {
        this.onCharClick();
      }
    }
  }

  resize() {
    const w = window.innerWidth || 360;
    const h = window.innerHeight || 640;
    if (this.use2D && this.fallbackCanvas) {
      this.fallbackCanvas.width = w;
      this.fallbackCanvas.height = h;
      return;
    }
    if (this.renderer && this.camera) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    }
  }

  dispose() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    if (this.canvas) this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    if (this.fallbackCanvas) this.fallbackCanvas.removeEventListener('pointerdown', this._onPointerDown);
    if (this.renderer) this.renderer.dispose();
  }
}
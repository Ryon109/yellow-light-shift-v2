/* =====================================================================
   黃光值班大作戰 v2.0.0 — PS1 3D 黃光無塵室場景、OHT 天車、物件池＋2D 備援
   全面去識別化：主機台統稱「黃光一號」，絕不含任何真實廠商或型號字樣
   ===================================================================== */
import { MACHINE_NAME } from './config.js';

const ALARM_ANCHORS = [
  // Alarm 固定在機台前側的模組面板與訊號塔附近（世界座標）
  { x: -2.15, y: 2.75, z: -1.28 },
  { x:  0.00, y: 3.35, z: -1.24 },
  { x:  2.15, y: 2.75, z: -1.28 },
  { x: -1.75, y: 1.35, z: -1.05 },
  { x:  1.75, y: 1.35, z: -1.05 },
  { x:  0.00, y: 2.05, z: -1.02 }
];

const ALARM_COLORS = [0xff4d4f, 0xff9f1c, 0xfacc15, 0xa855f7, 0x38bdf8];

function makeCanvasTexture(THREE, width, height, drawFn) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter; // PS1 復古像素銳利感
  tex.minFilter = THREE.LinearFilter;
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
        antialias: true, // 保留復古低多邊形輪廓，但讓角色與小物件邊緣更細緻
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      if (this.renderer.outputColorSpace !== undefined) this.renderer.outputColorSpace = THREE.SRGBColorSpace || this.renderer.outputColorSpace;
      if (this.renderer.toneMapping !== undefined) { this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.08; }
      this.renderer.setClearColor(0x231908, 1);

      this.scene = new THREE.Scene();
      this.scene.fog = new THREE.FogExp2(0x281c08, 0.042);

      this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 60);
      this.camera.position.set(0, 4.25, 9.1);
      this.camera.lookAt(0, 1.45, -1.45);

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
    // 黃光無塵室標誌性暖琥珀光線
    this.ambientLight = new THREE.AmbientLight(0xffe6b2, 0.92);
    this.scene.add(this.ambientLight);

    this.mainDirLight = new THREE.DirectionalLight(0xffd98a, 1.05);
    this.mainDirLight.position.set(4, 9, 6);
    this.scene.add(this.mainDirLight);

    this.fillLight = new THREE.PointLight(0xffc45c, 0.55, 22);
    this.fillLight.position.set(0, 4.2, 1.5);
    this.scene.add(this.fillLight);

    // 緊急 EMO 紅燈（預設關閉）
    this.emoLight = new THREE.PointLight(0xff1e1e, 0, 22);
    this.emoLight.position.set(0, 4.5, 0.5);
    this.scene.add(this.emoLight);
  }

  _buildRoom(THREE) {
    // 高架沖孔地板貼圖
    const floorTex = makeCanvasTexture(THREE, 128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#7d786b';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#514f49';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.fillStyle = '#5c5a53';
      for (let y = 14; y < h - 8; y += 16) {
        for (let x = 14; x < w - 8; x += 16) {
          ctx.fillRect(x, y, 5, 5);
        }
      }
    });
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(12, 12);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 14),
      new THREE.MeshLambertMaterial({ map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    // 後牆與側牆
    const wallMat = new THREE.MeshLambertMaterial({ color: 0xc9c7bd, flatShading: false });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(16, 6.2, 0.3), wallMat);
    backWall.position.set(0, 3.1, -4.6);
    this.scene.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 6.2, 14), wallMat);
    leftWall.position.set(-7.5, 3.1, 0);
    this.scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 6.2, 14), wallMat);
    rightWall.position.set(7.5, 3.1, 0);
    this.scene.add(rightWall);

    // 天花板黃光燈條
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd77a });
    [-3.2, 0, 3.2].forEach(z => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.12, 0.28), lampMat);
      strip.position.set(0, 5.5, z);
      this.scene.add(strip);
    });

    // --- 真實黃光區環境細節：模組牆板、天花板 FFU、回風格柵、地面標線 ---
    const panelMat = new THREE.MeshLambertMaterial({ color: 0xe4e2d9 });
    const seamMat = new THREE.MeshBasicMaterial({ color: 0x85857d });
    const darkMetal = new THREE.MeshLambertMaterial({ color: 0x525b60 });
    const ceilingMat = new THREE.MeshLambertMaterial({ color: 0xb8b9b3 });
    // 後牆分段板與垂直接縫
    for (let x=-6.8; x<=6.81; x+=1.7) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.025, 5.7, 0.025), seamMat);
      seam.position.set(x, 3.0, -4.42); this.scene.add(seam);
      const wallPanel = new THREE.Mesh(new THREE.BoxGeometry(1.62, 5.55, 0.035), panelMat);
      wallPanel.position.set(x+0.82, 3.0, -4.40); this.scene.add(wallPanel);
    }
    // 天花板濾網格與 FFU 面板（視覺化，不代表實際風量配置）
    for (let x=-5.8; x<=5.81; x+=2.9) {
      for (let z=-3.4; z<=2.61; z+=2.6) {
        const ffu = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.12, 1.9), ceilingMat);
        ffu.position.set(x, 5.25, z); this.scene.add(ffu);
        const grille = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 1.58), new THREE.MeshLambertMaterial({ color: 0xd7d8d2, wireframe: true }));
        grille.rotation.x = -Math.PI/2; grille.position.set(x, 5.17, z); this.scene.add(grille);
      }
    }
    // 牆面回風格柵
    for (let y=0.55; y<2.5; y+=0.22) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.035, 0.045), darkMetal);
      vent.position.set(6.98, y, -3.7); this.scene.add(vent);
    }
    // 地板模組接縫與黃黑安全標線
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xd6a52b });
    for (let x=-6.5; x<=6.51; x+=1.3) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.006, 12.2), seamMat);
      seam.position.set(x, 0.012, 0.2); this.scene.add(seam);
    }
    const safetyLine = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.012, 10.5), lineMat);
    safetyLine.position.set(5.9, 0.02, 0.0); this.scene.add(safetyLine);
    const safetyLine2 = safetyLine.clone(); safetyLine2.position.x = 2.55; this.scene.add(safetyLine2);
    // 牆上設備區域標牌
    const zoneTex = makeCanvasTexture(THREE, 256, 64, (ctx,w,h)=>{
      ctx.fillStyle='#30383a'; ctx.fillRect(0,0,w,h); ctx.fillStyle='#f4d27a';
      ctx.font='bold 23px monospace'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText('LITHOGRAPHY BAY  /  YELLOW LIGHT',w/2,h/2);
    });
    const zoneSign = new THREE.Mesh(new THREE.PlaneGeometry(3.3,0.72), new THREE.MeshBasicMaterial({map:zoneTex}));
    zoneSign.position.set(-2.8,3.75,-4.39); this.scene.add(zoneSign);

    // 牆上紅色 EMO 按鈕座（供夢境互動）
    const emoGroup = new THREE.Group();
    const emoBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.55, 0.2),
      new THREE.MeshLambertMaterial({ color: 0xfacc15, flatShading: true })
    );
    const emoBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.14, 10),
      new THREE.MeshLambertMaterial({ color: 0xef4444, flatShading: true })
    );
    emoBtn.rotation.x = Math.PI / 2;
    emoBtn.position.z = 0.12;
    emoGroup.add(emoBox, emoBtn);
    emoGroup.position.set(4.2, 1.35, -4.35);
    this.scene.add(emoGroup);
    this.dreamProps.push({
      id: 'emo_wall',
      type: 'emo',
      label: 'EMO 緊急停止鈕',
      mesh: emoGroup,
      x: 4.2,
      z: -3.6,
      vx: 0,
      vz: 0
    });
  }

  _buildYellowLightOne(THREE) {
    // 剖面主機台「黃光一號」（完全去識別化）
    this.machineGroup = new THREE.Group();
    this.machineGroup.position.set(0, 0, -2.5);
    this.machineGroup.scale.set(1.12, 1.0, 1.0);

    const chassisMat = new THREE.MeshLambertMaterial({ color: 0xd6d3c9, flatShading: true });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x33302b, flatShading: true });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0xca8a04, flatShading: true });

    // 主外框（左柱、右柱、底座、頂蓋形成正面剖面窗口）
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.7, 2.2), darkMat);
    base.position.y = 0.35;
    const leftCol = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.6, 2.0), chassisMat);
    leftCol.position.set(-1.85, 2.0, 0);
    const rightCol = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.6, 2.0), chassisMat);
    rightCol.position.set(1.85, 2.0, 0);
    const backPanel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 0.3), darkMat);
    backPanel.position.set(0, 2.0, -0.85);
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.55, 2.25), chassisMat);
    topCap.position.set(0, 3.55, 0);

    // 剖面內部結構：曝光鏡筒 + 晶圓載台 + 黃橘雷射光柱
    const lensCol = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.58, 1.35, 10),
      new THREE.MeshLambertMaterial({ color: 0x94a3b8, flatShading: true })
    );
    lensCol.position.set(0, 2.55, 0.05);

    this.waferStage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.72, 0.22, 12),
      new THREE.MeshLambertMaterial({ color: 0x38bdf8, flatShading: true })
    );
    this.waferStage.position.set(0, 1.05, 0.15);

    const innerBeam = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.85, 8),
      new THREE.MeshBasicMaterial({ color: 0xffb703, transparent: true, opacity: 0.45 })
    );
    innerBeam.position.set(0, 1.55, 0.15);

    // 剖面玻璃前窗框
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 2.3),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.14, side: THREE.DoubleSide })
    );
    glass.position.set(0, 2.0, 0.96);

    // 招牌貼圖：「黃光一號」
    const signTex = makeCanvasTexture(THREE, 256, 64, (ctx, w, h) => {
      ctx.fillStyle = '#1f1606';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      ctx.strokeRect(3, 3, w - 6, h - 6);
      ctx.fillStyle = '#ffd24c';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('EUV  /  LITHOGRAPHY', w / 2, h / 2 - 6);
      ctx.fillStyle = '#93c5fd';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('LITHOGRAPHY SYSTEM  /  BAY 01', w / 2, h - 13);
    });
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 0.65),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signBoard.position.set(0, 3.56, 1.14);

    // 頂部三色訊號塔（Signal Tower）
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 6), darkMat);
    pole.position.set(2.0, 4.15, 0.5);
    this.towerGreen = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    this.towerGreen.position.set(2.0, 4.35, 0.5);
    this.towerRed = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 8), new THREE.MeshBasicMaterial({ color: 0x551111 }));
    this.towerRed.position.set(2.0, 4.6, 0.5);

    // 正面 Load Port（供 OHT 投放晶圓盒）
    this.loadPort = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.9, 0.72), trimMat);
    this.loadPort.position.set(-1.85, 0.45, 1.32);

    // EUV scanner 外觀細節：封閉式服務模組、檢修門、通風百葉、線纜槽
    const whitePanel = new THREE.MeshLambertMaterial({ color: 0xe8e8e3 });
    const panelEdge = new THREE.MeshLambertMaterial({ color: 0x7d8588 });
    const screenMat = new THREE.MeshBasicMaterial({ color: 0x163b4b });
    const serviceModules = [
      {x:-2.65,y:1.45,z:-0.15,w:0.72,h:1.75,d:1.55},
      {x: 2.65,y:1.45,z:-0.15,w:0.72,h:1.75,d:1.55},
      {x:-1.1,y:1.05,z:-1.28,w:1.05,h:1.35,d:0.55},
      {x: 1.15,y:1.05,z:-1.28,w:1.05,h:1.35,d:0.55}
    ];
    serviceModules.forEach(m=>{
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(m.w,m.h,m.d),whitePanel);
      cabinet.position.set(m.x,m.y,m.z); this.machineGroup.add(cabinet); this.machineParts?.push(cabinet);
      const door = new THREE.Mesh(new THREE.BoxGeometry(m.w*0.78,m.h*0.72,0.025),panelEdge);
      door.position.set(m.x,m.y,m.z+m.d/2+0.018); this.machineGroup.add(door);
      const status = new THREE.Mesh(new THREE.BoxGeometry(0.16,0.09,0.035),screenMat);
      status.position.set(m.x+m.w*0.24,m.y+m.h*0.28,m.z+m.d/2+0.04); this.machineGroup.add(status);
      for(let i=0;i<5;i++){
        const vent = new THREE.Mesh(new THREE.BoxGeometry(m.w*0.52,0.018,0.025),panelEdge);
        vent.position.set(m.x,m.y-0.32+i*0.09,m.z+m.d/2+0.04); this.machineGroup.add(vent);
      }
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.035,0.22,0.045),darkMat);
      handle.position.set(m.x+m.w*0.32,m.y,m.z+m.d/2+0.05); this.machineGroup.add(handle);
    });
    // 前端雙 FOUP load port 平台與防撞邊
    [-1.8,-0.55,0.7].forEach((x,i)=>{
      const lp = new THREE.Mesh(new THREE.BoxGeometry(0.82,0.13,0.62),panelEdge);
      lp.position.set(x,0.78,1.36); this.machineGroup.add(lp);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.76,0.035,0.06),trimMat);
      lip.position.set(x,0.88,1.66); this.machineGroup.add(lip);
    });
    // 模組間連接管線與線纜橋架
    const cableTray = new THREE.Mesh(new THREE.BoxGeometry(4.8,0.12,0.22),panelEdge);
    cableTray.position.set(0,2.85,-0.95); this.machineGroup.add(cableTray);
    for(let i=0;i<7;i++){
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.025,1.1,8),darkMat);
      cable.rotation.z=Math.PI/2; cable.position.set(-1.5+i*0.5,2.7,-0.92); this.machineGroup.add(cable);
    }

    this.machineParts = [base, leftCol, rightCol, backPanel, topCap, lensCol, this.waferStage, innerBeam, glass, signBoard, pole, this.towerGreen, this.towerRed, this.loadPort];
    this.machineParts.forEach(p => {
      p.userData.isMachine = true;
      this.machineGroup.add(p);
    });

    this.scene.add(this.machineGroup);

    // 夢境敲凹機台互動點
    this.dreamProps.push({
      id: 'machine',
      type: 'machine',
      label: `${MACHINE_NAME}（敲出凹痕）`,
      mesh: this.machineGroup,
      x: 0,
      z: -1.1,
      vx: 0,
      vz: 0
    });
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

    // --- 工作現場細節：暫存架、無塵桌工具、維修推車、耗材與紀錄板 ---
    const stainless = new THREE.MeshLambertMaterial({ color: 0xb9c1c2 });
    const rubber = new THREE.MeshLambertMaterial({ color: 0x30383b });
    const yellow = new THREE.MeshLambertMaterial({ color: 0xe5b83f });
    const blue = new THREE.MeshLambertMaterial({ color: 0x456b83 });
    // FOUP 暫存架：多層架體與定位格
    const rack = new THREE.Group();
    for(let level=0; level<3; level++){
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.65,0.075,0.62),stainless);
      shelf.position.set(0,0.38+level*0.62,0); rack.add(shelf);
      for(let slot=0;slot<3;slot++){
        const divider = new THREE.Mesh(new THREE.BoxGeometry(0.035,0.48,0.58),stainless);
        divider.position.set(-0.53+slot*0.53,0.62+level*0.62,0); rack.add(divider);
      }
    }
    [-0.78,0.78].forEach(x=>{ const post=new THREE.Mesh(new THREE.BoxGeometry(0.07,2.25,0.08),stainless); post.position.set(x,1.13,0); rack.add(post); });
    rack.position.set(5.45,0,-1.55); this.scene.add(rack);
    // 架上 FOUP 三個，分別呈現暫存狀態
    [0,1,2].forEach(i=>{
      const f=this._makeFoupMesh(THREE, i===1?0xc9d4d7:0xe1e5e3, i===1?0xf0bd45:0x6aa8bf);
      f.scale.set(0.72,0.72,0.72); f.position.set(4.95+i*0.5,0.82,-1.55); this.scene.add(f);
    });
    // 無塵桌面小工具：ESD 工具墊、鑷子、六角扳手、無塵布、螺絲盒
    const toolMat = new THREE.MeshLambertMaterial({ color: 0x65747b });
    const matPad = new THREE.Mesh(new THREE.BoxGeometry(0.72,0.018,0.42),blue);
    matPad.position.set(-4.55,0.915,0.23); this.scene.add(matPad);
    for(let i=0;i<3;i++){
      const driver = new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.025,0.42,8),toolMat);
      driver.rotation.z=Math.PI/2; driver.position.set(-4.72+i*0.2,0.96,0.15); this.scene.add(driver);
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.045,0.045,0.13,8),yellow);
      grip.rotation.z=Math.PI/2; grip.position.set(-4.94+i*0.2,0.96,0.15); this.scene.add(grip);
    }
    // 鑷子與折疊無塵布
    const tweezer = new THREE.Mesh(new THREE.BoxGeometry(0.42,0.018,0.025),stainless);
    tweezer.position.set(-4.25,0.96,0.43); tweezer.rotation.y=0.22; this.scene.add(tweezer);
    const wipe = new THREE.Mesh(new THREE.BoxGeometry(0.28,0.035,0.24),new THREE.MeshLambertMaterial({color:0xf1eee2}));
    wipe.position.set(-4.95,0.94,0.43); this.scene.add(wipe);
    // 分格零件盒與標籤
    const partsBox = new THREE.Mesh(new THREE.BoxGeometry(0.34,0.12,0.22),rubber);
    partsBox.position.set(-4.15,0.96,-0.05); this.scene.add(partsBox);
    for(let i=0;i<4;i++){const slot=new THREE.Mesh(new THREE.BoxGeometry(0.012,0.08,0.19),stainless);slot.position.set(-4.28+i*0.085,1.02,-0.05);this.scene.add(slot);}
    // 維修推車：雙層托盤、把手、腳輪、收納盒
    const cart = new THREE.Group();
    [0.38,0.92].forEach(y=>{const tray=new THREE.Mesh(new THREE.BoxGeometry(0.82,0.07,0.52),stainless);tray.position.y=y;cart.add(tray);});
    [-0.34,0.34].forEach(x=>{const post=new THREE.Mesh(new THREE.CylinderGeometry(0.025,0.025,0.9,8),toolMat);post.position.set(x,0.66,-0.2);cart.add(post);});
    const handle=new THREE.Mesh(new THREE.BoxGeometry(0.78,0.045,0.045),rubber);handle.position.set(0,1.08,-0.2);cart.add(handle);
    [-0.3,0.3].forEach(x=>[-0.18,0.18].forEach(z=>{const wheel=new THREE.Mesh(new THREE.CylinderGeometry(0.075,0.075,0.045,10),rubber);wheel.rotation.z=Math.PI/2;wheel.position.set(x,0.09,z);cart.add(wheel);}));
    const tote=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.25,0.34),blue);tote.position.set(0,0.55,0);cart.add(tote);
    cart.position.set(-2.9,0,2.65); this.scene.add(cart);
    // 牆邊耗材櫃、無塵布補充包與廢棄物分類桶
    const supplyCab=new THREE.Mesh(new THREE.BoxGeometry(0.72,1.45,0.48),stainless);
    supplyCab.position.set(6.65,0.73,2.9); this.scene.add(supplyCab);
    for(let i=0;i<4;i++){const drawer=new THREE.Mesh(new THREE.BoxGeometry(0.62,0.025,0.025),darkMetal);drawer.position.set(6.65,0.35+i*0.3,3.15);this.scene.add(drawer);}
    const bin=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.24,0.58,12),blue);bin.position.set(5.8,0.29,3.1);this.scene.add(bin);
    const binLid=new THREE.Mesh(new THREE.CylinderGeometry(0.23,0.23,0.055,12),rubber);binLid.position.set(5.8,0.6,3.1);this.scene.add(binLid);
    // 值班交接板與小型狀態螢幕
    const board=new THREE.Mesh(new THREE.BoxGeometry(0.95,0.68,0.07),rubber);board.position.set(-6.9,1.85,-3.9);this.scene.add(board);
    const boardFace=new THREE.Mesh(new THREE.PlaneGeometry(0.82,0.54),new THREE.MeshBasicMaterial({color:0xd7d4c5}));boardFace.position.set(-6.9,1.85,-3.855);this.scene.add(boardFace);
    for(let i=0;i<4;i++){const note=new THREE.Mesh(new THREE.BoxGeometry(0.28,0.055,0.008),new THREE.MeshBasicMaterial({color:i%2?0xe5c86c:0x9bb6c0}));note.position.set(-7.12+(i%2)*0.42,1.98-Math.floor(i/2)*0.2,-3.845);this.scene.add(note);}
    // 電纜盤與地面備品小箱，呈現有人維護過的工作現場
    const cableCoil=new THREE.Mesh(new THREE.TorusGeometry(0.18,0.035,6,16),rubber);cableCoil.rotation.x=Math.PI/2;cableCoil.position.set(-1.9,0.08,2.9);this.scene.add(cableCoil);
    const spareBox=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.34,0.38),new THREE.MeshLambertMaterial({color:0x9b8b70}));spareBox.position.set(1.9,0.17,3.05);this.scene.add(spareBox);
    const spareLabel=new THREE.Mesh(new THREE.PlaneGeometry(0.22,0.1),new THREE.MeshBasicMaterial({color:0xf0e6c8}));spareLabel.position.set(1.9,0.22,3.245);this.scene.add(spareLabel);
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
      cone.position.set(pt.x, pt.y + 0.28, pt.z);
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
      ty = 3.15;
      tz = 7.15;
      lx = 0;
      ly = 1.4;
      lz = -1.1;
    } else if (this.mode === 'wardrobe') {
      tx = 0;
      ty = 1.85;
      tz = 4.15;
      lx = 0;
      ly = 1.05;
      lz = 1.4;
    } else if (this.mode === 'play') {
      tx = 0;
      ty = 4.55;
      tz = 9.2;
      lx = 0;
      ly = 1.45;
      lz = -1.45;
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
        cone.position.y = pt.y + 0.28 + Math.sin(this.time * 6) * 0.10;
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
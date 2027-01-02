import {AdaptiveRenderBudget} from './render-budget.js';
import {surface,lightArt} from './art-materials.js';
import {sceneFade} from './scene-transition.js';
import {renderPixelRatio,allowRender,sparkBudget} from './performance-settings.js';
import {loadBay, markers} from './bay.js';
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
  tex.magFilter = THREE.NearestFilter; // PS1 復古像素銳利感
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

export class CleanroomScene {
  constructor({ canvas, fallbackCanvas, onCharClick, onCharThrow, onAlarmClick, powerSaving=false, deferBayLoad=false } = {}) {
    this.canvas = canvas;
    this.fallbackCanvas = fallbackCanvas;
    this.onCharClick = onCharClick || (() => {});
    this.onCharThrow = onCharThrow || (() => {});
    this.onAlarmClick = onAlarmClick || (() => {});

    this.use2D = false;
    this.powerSaving=!!powerSaving;this.deferBayLoad=!!deferBayLoad;this._lastRenderedTs=0;this._renderBudget=new AdaptiveRenderBudget();
    this.mode = 'home'; // 'home' | 'play' | 'wardrobe' | 'dream'
    this.time = 0;
    this.rafId = null;
    this.lastFrameTs = 0;

    // 狀態同步欄位
    this.charGroup = null;
    this.charPos = { x: 0, z: 1.4, yaw: 0 };
    this.toss = { dragging: false, ptrId: null, startX: 0, startY: 0, lastX: 0, lastY: 0, lastT: 0, moved: false, active: false, y: 0, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, spinX: 0, spinZ: 0, settle: 0 };
    this.patrolTarget = { x: 0, z: 1.4 };
    this.patrolWait = 0;
    this.wardrobeYaw = 0;
    this.sleeping = false;
    this.emoFlash = false;
    this.powerDip = false;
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
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerUp = this._handlePointerUp.bind(this);

    this._initRenderer();
    window.addEventListener('resize', this._onResize);
    (this.use2D ? this.fallbackCanvas : this.canvas).addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);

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
        antialias: false, // 懷舊 PS1 質感 + 手機 60fps 省資源
        powerPreference: this.powerSaving?'low-power':'high-performance',
        preserveDrawingBuffer: true
      });
      this.renderer.setPixelRatio(renderPixelRatio(this.powerSaving,window.devicePixelRatio,window.innerWidth));
      this.renderer.setClearColor(0x231908, 1);

      this.scene = new THREE.Scene();
      lightArt(THREE,this.scene,'fab');
      this.renderer.outputEncoding=THREE.LinearEncoding;
      this.renderer.toneMapping=THREE.NoToneMapping;this.renderer.toneMappingExposure=1;
      this.scene.fog = new THREE.FogExp2(0x281c08, 0.042);

      this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 60);
      this.camera.position.set(0, 3.2, 6.4);
      this.camera.lookAt(0, 1.3, -1.2);

      this.raycaster = new THREE.Raycaster();
      this.pointerNdc = new THREE.Vector2();

      this._buildLights(THREE);
      const beforeRoom = this.scene.children.length;
      this._buildRoom(THREE);
      this._buildYellowLightOne(THREE);
      this._buildTrackCoating(THREE);
      this._buildProps(THREE);
      this.classic = this.scene.children.slice(beforeRoom);
      this._buildOHT(THREE);
      this._initParticlePools(THREE);
      this._buildSleepSprite(THREE);
      if(!this.deferBayLoad)this.beginBayLoad();
    } catch (err) {
      console.warn('[CleanroomScene] WebGL 初始化失敗，切換至 Canvas 2D 備援:', err);
      this._enable2DFallback();
    }
  }

  beginBayLoad(){if(this._bayStarted||this.use2D)return;this._bayStarted=true;loadBay(this,window.THREE)}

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
    this.ambientLight = new THREE.AmbientLight(0xffd275, 0.72);
    this.scene.add(this.ambientLight);

    this.mainDirLight = new THREE.DirectionalLight(0xffbc31, 0.9);
    this.mainDirLight.position.set(4, 9, 6);
    this.scene.add(this.mainDirLight);
    this.artRim=new THREE.DirectionalLight(0xffe9b9,.20);this.artRim.position.set(-4,4,-5);this.scene.add(this.artRim);

    this.fillLight = new THREE.PointLight(0xffb703, 0.75, 18);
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
      ctx.fillStyle = '#4a3a18';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#2d220d';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.fillStyle = '#2a1e0a';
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
      surface(THREE,'floor',{ map: floorTex })
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    // 後牆與側牆
    const wallMat = surface(THREE,'painted',{ color: 0x3b2d12 });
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
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd15c });
    [-3.2, 0, 3.2].forEach(z => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.12, 0.28), lampMat);
      strip.position.set(0, 5.5, z);
      this.scene.add(strip);
    });

    // 牆上紅色 EMO 按鈕座（供夢境互動）
    const emoGroup = new THREE.Group();
    const emoBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.55, 0.2),
      surface(THREE,'painted',{ color: 0xfacc15 })
    );
    const emoBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.14, 10),
      surface(THREE,'painted',{ color: 0xef4444 })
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

    const chassisMat = surface(THREE,'painted',{ color: 0xd6d3c9 });
    const darkMat = surface(THREE,'painted',{ color: 0x33302b });
    const trimMat = surface(THREE,'painted',{ color: 0xca8a04 });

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
      surface(THREE,'metal',{ color: 0x94a3b8 })
    );
    lensCol.position.set(0, 2.55, 0.05);

    this.waferStage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.72, 0.22, 12),
      surface(THREE,'painted',{ color: 0x38bdf8 })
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
      ctx.font = 'bold 28px FabIcons, FabRound, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(MACHINE_NAME, w / 2, h / 2 - 6);
      ctx.fillStyle = '#93c5fd';
      ctx.font = 'bold 12px FabIcons, FabRound, sans-serif';
      ctx.fillText('LITHO UNIT 01 // READY', w / 2, h - 13);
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
      surface(THREE,'painted',{ color: 0xcbd5e1 })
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
      ctx.font = 'bold 14px FabIcons, FabRound, sans-serif';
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
    const deskMat = surface(THREE,'metal',{ color: 0x94a3b8 });
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.85), deskMat);
    deskTop.position.set(-4.6, 0.85, 0.2);
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.75), deskMat);
    leg1.position.set(-5.3, 0.42, 0.2);
    const leg2 = leg1.clone();
    leg2.position.x = -3.9;
    // 桌上電腦螢幕
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.42, 0.08), surface(THREE,'painted',{ color: 0x1e293b }));
    mon.position.set(-4.6, 1.15, 0.05);
    this.scene.add(deskTop, leg1, leg2, mon);

    // 無塵椅
    const chairGroup = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.09, 8), surface(THREE,'painted',{ color: 0x1d4ed8 }));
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
      surface(THREE,'painted',{ color: 0x64748b })
    );
    cabinet.position.set(-4.9, 1.15, -2.6);
    const toolbox = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.35, 0.35),
      surface(THREE,'painted',{ color: 0xdc2626 })
    );
    toolbox.position.set(-3.7, 0.18, -2.3);
    this.scene.add(cabinet, toolbox);

    // 3. 紅龍圍成的暫存區（右側偏前）
    const postMat = surface(THREE,'painted',{ color: 0xe2e8f0 });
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
    const boxMat = surface(THREE,'painted',{ color: 0xb45309 });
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
      surface(THREE,'painted',{ color: bodyColor })
    );
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.3),
      new THREE.MeshBasicMaterial({ color: windowColor })
    );
    win.position.z = 0.235;
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.06, 0.08),
      surface(THREE,'painted',{ color: 0xfacc15 })
    );
    handle.position.y = 0.26;
    g.add(box, win, handle);
    return g;
  }

  _buildOHT(THREE) {
    // 上方 OHT 天車軌道
    const railMat = surface(THREE,'metal',{ color: 0x475569 });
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
      surface(THREE,'painted',{ color: 0xf8fafc })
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
      surface(THREE,'painted',{ color: 0x334155 })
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
      const mat = surface(THREE,'painted',{ color: 0xff4d4f, transparent: true, opacity: 0.75 });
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
      ctx.font = 'bold 34px FabIcons, FabRound, sans-serif';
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
      const used=new Set();this.charGroup.traverse(o=>{if(o.isMesh){used.add(o.geometry);used.add(o.material)}});
      used.forEach(v=>v.dispose?.());
    }
    this.charGroup = group;
    if (this.charGroup) {
      this.charGroup.position.set(this.charPos.x, 0, this.charPos.z);
      this.scene.add(this.charGroup);this.charGroup.traverse(o=>{if(o.userData?.cosmeticFX)o.visible=!this.powerSaving});
    }
  }

  setMode(mode) {
    if(this.mode!==mode&&!this.introPose)sceneFade();
    this.mode = mode;
    if(this.night){
      if(mode==='dream')this.night.reset();
      else {this.caught=this.gateOpening=false;this.first=false;if(this.charGroup)this.charGroup.visible=true;}
    }
    if(this.syncBay)this.syncBay();
    if(!this.use2D&&this.scene){
      const shower=mode==='wardrobe';
      lightArt(window.THREE,this.scene,shower?'studio':'fab');
      this.ambientLight.color.setHex(shower?0xe7f1ff:0xffd275);
      this.mainDirLight.color.setHex(shower?0xfff4e3:0xffbc31);
      this.fillLight.color.setHex(shower?0xceeaff:0xffb703);
      this.renderer.outputEncoding=shower?window.THREE.sRGBEncoding:window.THREE.LinearEncoding;this.renderer.toneMapping=shower?window.THREE.ACESFilmicToneMapping:window.THREE.NoToneMapping;this.renderer.toneMappingExposure=shower?.76:1;
    }
    if (mode !== 'home') { this.toss.dragging = false; this.toss.active = false; this.toss.y = 0; this.toss.rx = 0; this.toss.rz = 0; }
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

  setPowerDip(flag) {
    this.powerDip = Boolean(flag);
    if (this.use2D || !this.ambientLight) return;
    if (this.powerDip) {
      // Keep the same shader programme during power dips; only adjust light uniform values.
      this._artDipMats ||= new Map();this.scene.traverse(o=>{if(!o.isMesh)return;for(const m of [].concat(o.material||[]))if(m.isMeshStandardMaterial&&!this._artDipMats.has(m)){this._artDipMats.set(m,m.envMapIntensity);m.envMapIntensity*=.13}});
      this.artRim.intensity=0;
      this.ambientLight.intensity = 0.08;
      this.mainDirLight.intensity = 0.12;
      this.fillLight.intensity = 0.08;
      if (this.emoLight) this.emoLight.intensity = 1.4;
    } else {
      if(this._artDipMats){for(const [m,intensity] of this._artDipMats)m.envMapIntensity=intensity;this._artDipMats.clear();}
      this.artRim.intensity=.20;
      this.ambientLight.intensity = this.inBay ? 0.23 : 0.72;
      this.mainDirLight.intensity = this.inBay ? 0.70 : 0.9;
      this.fillLight.intensity = this.inBay ? 0.20 : 0.75;
      if (this.emoLight && !this.emoFlash) this.emoLight.intensity = 0;
    }
  }

  setDreamPlayer(x, z, yaw, moving = false, sitting = false) {
    this.charPos.x = x;
    this.charPos.z = z;
    this.charPos.yaw = yaw;
    this._dreamMoving = moving;
    this._dreamSitting = sitting;
  }

  getDreamProps() {
    return this.night&&this.mode==='dream'?this.night.props:this.dreamProps;
  }

  kickDreamProp(propId, dirX, dirZ) {
    if(this.night&&this.mode==='dream')return this.night.hit(this.night.props.find(o=>o.id===propId),dirX,dirZ);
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
      surface(THREE,'painted',{ color: 0x334155 })
    );
    dent.scale.set(1.2, 0.8, 0.35);
    dent.position.set((Math.random() - 0.5) * 3.6, 1.0 + Math.random() * 1.8, 1.05);
    if(this.night&&this.mode==='dream'){
      dent.position.set(this.charPos.x,1+Math.random(),-1.26);
      this.night.world.add(dent)
    }else this.machineGroup.add(dent);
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
      this.machineDents.forEach(d => {if(d.parent)d.parent.remove(d);d.geometry.dispose();d.material.dispose()});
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

    // 移除已解除的 Alarm 標記並釋放獨立材質
    for (const [id, mesh] of this._alarmMeshes.entries()) {
      if (!validIds.has(id)) {
        this.scene.remove(mesh);
        mesh.material?.dispose();
        this._alarmMeshes.delete(id);
      }
    }

    // 共用同一份圓錐幾何體，減少反覆配置與 GC
    if (!this._alarmConeGeo) {
      this._alarmConeGeo = new THREE.ConeGeometry(0.28, 0.55, 6);
    }

    // 建立新 Alarm 浮動三角警標
    this.activeAlarms.forEach(a => {
      if (this._alarmMeshes.has(a.id)) return;
      const pt = (this.inBay ? markers : ALARM_ANCHORS)[a.anchorIndex % ALARM_ANCHORS.length];
      const cone = new THREE.Mesh(
        this._alarmConeGeo,
        new THREE.MeshBasicMaterial({ color: a.color })
      );
      cone.rotation.x = Math.PI;
      cone.visible = !this.inBay;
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
    count=sparkBudget(this.powerSaving,count);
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
    if(this.exploded)return;
    this.blastStart=performance.now();
    this.exploded = true;
    this.setEmoFlash(true);
    if (this.use2D) return;

    const T=window.THREE;
    this.blastGroup=new T.Group();this.scene.add(this.blastGroup);
    const geo=new T.IcosahedronGeometry(1,1);
    const colors=[0xfff4a5,0xffc338,0xff632a,0x613937,0x3f353a].map(color=>new T.MeshBasicMaterial({color}));
    for(let i=0;i<86;i++){
      const o=new T.Mesh(geo,colors[i%5]);this.blastGroup.add(o);
      const t=i*2.4;const chip=i>=46;
      o.userData={x:(i%2?1:-1)*1.1,z:-1.39,dx:Math.sin(t)*(chip?5:2.15),dy:chip?2+Math.random()*4:.5+Math.random()*3,dz:Math.cos(t)*1.6+1.7,chip};
      o.scale.setScalar(.01);
    }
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
    if(this.blastGroup){
      this.scene.remove(this.blastGroup);
      this.blastGroup.children[0].geometry.dispose();
      new Set(this.blastGroup.children.map(o=>o.material)).forEach(m=>m.dispose());
      this.blastGroup=null;
    }
    this.setEmoFlash(false);
    this._explosionPieces.forEach(item => {
      item.mesh.position.copy(item.origPos);
      item.mesh.rotation.copy(item.origRot);
    });
    this._explosionPieces = [];
    if(this.syncBay)this.syncBay();
  }

  /* ==================== 主更新迴圈 ==================== */
  _loop(ts) {
    this.rafId = requestAnimationFrame(t => this._loop(t));
    const dt = Math.min(0.05, (ts - this.lastFrameTs) / 1000);
    this.lastFrameTs = ts;
    // Main simulation is independent; do not waste GPU time when another main overlay owns the viewport.
    if(document.hidden||(this.mode==='home'&&document.body.classList.contains('bb-open')))return;
    this.time += dt;

    this._updateOHT(dt);
    this._updateCharacterBehavior(dt);
    this._updateDreamProps(dt);

    if (this.use2D) {
      if(allowRender(this.powerSaving,ts,this._lastRenderedTs)){this._lastRenderedTs=ts;this._render2D();}
      return;
    }

    this._updateCamera(dt);
    this._updateEffects(dt);
    const covered=this.mode==='home'&&!this.introPose&&!!document.querySelector('.modal-backdrop:not(.hidden)');
    if(covered)this._renderBudget.resetTiming();
    if (!covered&&!document.hidden&&!document.body.classList.contains('bb-open')&&allowRender(this.powerSaving,ts,this._lastRenderedTs)) {
      this._lastRenderedTs=ts;const start=performance.now();this.renderer.render(this.scene,this.camera);
      if(this._renderBudget.observe(ts,{drawMs:performance.now()-start,continuous:true,visible:true,powerSaving:this.powerSaving})){
        this.renderer.setPixelRatio(this._renderBudget.ratio(renderPixelRatio(this.powerSaving,window.devicePixelRatio,window.innerWidth),{powerSaving:this.powerSaving}));this.resize();
      }
    }

  }

  _updateOHT(dt) {
    const o = this.ohtState;
    const dream=this.mode==='dream'&&this.night;
    if(this.ohtGroup){
      this.ohtGroup.position.z=dream?1.93:-1.2;this.ohtGroup.position.y=dream?4.28:4.75;
    }
    if(this.mode==='wardrobe')this.airTick?.();
    const dropX = dream?-1.65:this.inBay ? 1.558 : -1.85; // 對應黃光一號 Load Port

    if (o.phase === 'cruise') {
      o.x += o.dir * 2.1 * dt;
      if (o.x > 6.2) o.dir = -1;
      if (o.x < -6.2) o.dir = 1;
      if (o.pauseTimer > 0) {
        o.pauseTimer -= dt;
      } else if (Math.abs(o.x - dropX) < 0.14) {
        o.x = dropX;
        o.phase = 'lower';o.tried=false;
        o.hasFoup = true;
      }
    } else if (o.phase === 'lower') {
      o.cableLen += 2.2 * dt;
      if (o.cableLen >= (dream?2.59:3.15)) {
        o.cableLen = dream?2.59:3.15;
        o.phase = 'drop';
        o.pauseTimer = 0.7;
        o.hasFoup = false;
        this.spawnSparks(dropX, 1.1, dream?1.93:-1.2, 6, 0x38bdf8);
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
      this.ohtPayload.visible = !dream&&o.hasFoup;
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
      const t = this.toss;
      if (t.dragging) {
        t.y += (0.85 - t.y) * Math.min(1, dt * 14);
        t.rx += (0.18 - t.rx) * Math.min(1, dt * 10);
        t.rz = Math.sin(this.time * 18) * 0.18;
      } else if (t.active) {
        t.vy -= 18 * dt;
        this.charPos.x += t.vx * dt;
        this.charPos.z += t.vz * dt;
        t.y += t.vy * dt;
        t.rx += t.spinX * dt;
        t.rz += t.spinZ * dt;
        if (this.charPos.x < -4.8) { this.charPos.x = -4.8; t.vx = Math.abs(t.vx) * 0.65; this.spawnSparks(-4.8, t.y + 0.5, this.charPos.z, 6, 0xffd24c); }
        if (this.charPos.x > 4.8) { this.charPos.x = 4.8; t.vx = -Math.abs(t.vx) * 0.65; this.spawnSparks(4.8, t.y + 0.5, this.charPos.z, 6, 0xffd24c); }
        if (this.charPos.z < -0.6) { this.charPos.z = -0.6; t.vz = Math.abs(t.vz) * 0.65; this.spawnSparks(this.charPos.x, t.y + 0.5, -0.6, 6, 0xffd24c); }
        if (this.charPos.z > 3.6) { this.charPos.z = 3.6; t.vz = -Math.abs(t.vz) * 0.65; }
        if (t.y <= 0) {
          t.y = 0;
          if (Math.abs(t.vy) > 1.8) {
            t.vy = -t.vy * 0.45;
            t.vx *= 0.72;
            t.vz *= 0.72;
            t.spinX *= 0.6;
            t.spinZ *= 0.6;
            this.spawnSparks(this.charPos.x, 0.2, this.charPos.z, 8, 0xffe066);
          } else {
            t.vy = 0;
            t.vx *= Math.pow(0.05, dt);
            t.vz *= Math.pow(0.05, dt);
            t.spinX *= Math.pow(0.05, dt);
            t.spinZ *= Math.pow(0.05, dt);
            t.settle += dt;
            if (t.settle > 1.15) {
              t.active = false;
              t.settle = 0;
            }
          }
        }
      } else {
        this.charPos.x += (0 - this.charPos.x) * Math.min(1, dt * 5);
        this.charPos.z += (1.35 - this.charPos.z) * Math.min(1, dt * 5);
        this.charPos.yaw = Math.sin(this.time * 0.9) * 0.14;
        t.y *= Math.pow(0.01, dt);
        t.rx *= Math.pow(0.01, dt);
        t.rz *= Math.pow(0.01, dt);
      }
    } else if (this.mode === 'wardrobe') {
      this.charPos.x = 0;
      this.charPos.z = 1.5;
      this.charPos.yaw = this.wardrobeYaw;
    } else if (this.mode === 'play') {
      if (this.activeAlarms.length > 0) {
        // 有 Alarm 時快步衝往第一個 Alarm
        const pt = (this.inBay ? markers : ALARM_ANCHORS)[this.activeAlarms[0].anchorIndex % ALARM_ANCHORS.length];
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

    if(this.introPose){Object.assign(this.charPos,this.introPose);walking=this.introPose.walk;waving=false;}
    if (!this.use2D && this.charGroup) {
      const bob = walking ? Math.abs(Math.sin(this.time * 12)) * 0.085 : Math.sin(this.time * 2.6) * 0.03;
      const sitOffset = this.mode === 'dream' && this._dreamSitting ? .64 : 0;
      const tossY = this.mode === 'home' ? (this.toss.y || 0) : 0;
      this.charGroup.position.set(this.charPos.x, this.caught?Math.max(0,2.59-this.ohtState.cableLen):sitOffset||(tossY > 0.01 ? tossY : Math.max(0,bob)), this.charPos.z);
      this.charGroup.rotation.set(this.mode === 'home' ? this.toss.rx : 0, this.charPos.yaw, this.mode === 'home' ? this.toss.rz : 0);

      // 驅動角色肢體（若 chars.js 有掛載 animRefs）
      if(!this.powerSaving)this.charGroup.userData.effects?.forEach(effect=>effect(this.time));
      const refs = this.charGroup.userData.animRefs;
      if (refs) {
        const swing = walking ? Math.sin(this.time * 12) * 0.65 : 0;
        for(const [leg,step] of [[refs.leftLeg,swing],[refs.rightLeg,-swing]])if(leg){
          leg.rotation.x=sitOffset?-1.52:step;
          if(leg.userData.knee)leg.userData.knee.rotation.x=sitOffset?1.52:0;
        }
        if (refs.leftArm) refs.leftArm.rotation.x = waving ? -1.4 + Math.sin(this.time * 14) * 0.45 : -swing * 0.7;
        if (refs.rightArm) refs.rightArm.rotation.x = this.introPose?.phone ? -2.1 : waving ? -1.6 + Math.cos(this.time * 14) * 0.45 : swing * 0.7;
        if (refs.head) {
          refs.head.rotation.x = this.sleeping ? 0.35 : this.mode==='home' ? (this.charGroup.userData.charId==='axuan'?.04:-.19) : -.07;
          refs.head.rotation.z = Math.sin(this.time*(walking?10:2.2))*(walking ? .06:.035);
        }
      }

      if (this.sleepSprite) {
        this.sleepSprite.visible = this.sleeping;
        if (this.sleeping) {
          this.sleepSprite.position.set(
            this.charPos.x + 0.5,
            1.78 + Math.sin(this.time * 3) * 0.12,
            this.charPos.z
          );
        }
      }
    }
  }

  _updateDreamProps(dt) {
    if(this.mode==="dream"&&this.night)return this.night.tick(dt);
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
    const night=this.mode==='dream'&&this.night;
    const cam=this.camera;
    const wardrobeHat=this.mode==='wardrobe' && this.charGroup?.userData.tallHat;
    const fov=night?(this.first?(cam.aspect<.8?90:74):(cam.aspect<.8?81:62)):(wardrobeHat?53:48);
    if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
    if(this.charGroup)this.charGroup.visible=!(night&&this.first);
    if(night&&this.caught){cam.position.set(-1.65,2.17,4.55);cam.lookAt(-1.65,1.13+this.charGroup.position.y,1.93);return}
    if(night&&this.gateOpening){cam.position.set(-3.28,1.8,2.52);cam.lookAt(-6.72,1.32,1.79);return}
    if(this.exploded && night){
      cam.position.set(0,2.07,4.35);cam.lookAt(0,1.45,-1.48);return;
    }
    if(night){
      const {x,z}=this.charPos,s=Math.sin(this.heading),c=Math.cos(this.heading);
      const shake=this.shock*.23*Math.sin(this.time*95);
      if(this.first){
        const y=(this._dreamSitting?1.68:1.06)+shake+(this._dreamMoving?.025*Math.sin(this.time*12):0);
        cam.position.set(x,y,z);cam.lookAt(x+s,y+Math.tan(this.pitch),z-c);
      }else{
        let d=3.25;
        if(s>0)d=Math.min(d,(x+6.63)/s);
        if(s<0)d=Math.min(d,(6.63-x)/-s);
        if(c>0)d=Math.min(d,(4.64-z)/c);
        if(c<0)d=Math.min(d,(z+1.05)/-c);
        d=Math.max(.05,d);
        cam.position.set(x-s*d,(cam.aspect<.8?3.3:2.86)+shake,z+c*d);
        cam.lookAt(x+s*.57,.55,z-c*.57);
      }
      return;
    }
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
      ty = 1.42;
      tz = 6.4;
      lx = 0;
      ly = -.29;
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

    if(this.inBay){
      const portrait=Math.max(0,1/this.camera.aspect-1);
      ty=(this.mode==='home'?3.65:4.55)+portrait*.62;
      tz=(this.mode==='home'?7.15:8.45)+portrait*3.05;
      ly=1.4; lz=-.55;
      if(this.mode==='home' && this.camera.aspect<1.25 && innerHeight<750) ly=1.18;
    }
    this.camera.position.x += (tx - this.camera.position.x) * lerp;
    this.camera.position.y += (ty - this.camera.position.y) * lerp;
    this.camera.position.z += (tz - this.camera.position.z) * lerp;
    this.camera.lookAt(lx, ly, lz);
  }

  _updateEffects(dt) {
    if(this.updateBay)this.updateBay();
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
      this.emoLight.intensity = this.exploded?Math.max(.2,3.5-(performance.now()-this.blastStart)/312):1.1;
    }

    // Alarm 彩色煙霧持續冒出 + 警標上下浮動
    this.activeAlarms.forEach(a => {
      const pt = (this.inBay ? markers : ALARM_ANCHORS)[a.anchorIndex % ALARM_ANCHORS.length];
      if (Math.random() < dt * 7.5) {
        this.spawnSmoke(pt.x, pt.y, pt.z, a.color);
      }
      const cone = this._alarmMeshes.get(a.id);
      if (cone) {
        cone.visible=!this.inBay;
        cone.position.x=pt.x * (this.inBay ? Math.min(1, .46 + this.camera.aspect * .68) : 1); cone.position.z=pt.z+0.4;
        cone.rotation.y += dt * 3.5;
        cone.position.y = pt.y + 0.55 + Math.sin(this.time * 6) * 0.14;
      }
    });

    // 機台 3D 爆炸飛散
    if (this.exploded) {
      const t=Math.max(0,(performance.now()-this.blastStart)/1000);
      this.blastGroup.children.forEach((o,i)=>{
        const a=o.userData;
        const r=a.chip?.082:Math.max(0,Math.sin(Math.min(1,t/(.64+(i%5)*.13))*Math.PI))*.58;
        o.visible=t<1.42&&r>.001;
        o.position.set(a.x+a.dx*t,Math.max(.08,.96+a.dy*t-(a.chip?5.5:.55)*t*t),a.z+a.dz*t);
        o.scale.set(r,a.chip?r*.5:r,a.chip?r*2:r);
        o.rotation.set(i+t*6,i+t*4,t*4);
      });
      this._explosionPieces.forEach(item => {
        if(t>1.5)return;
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
    ctx.font = 'bold 16px FabIcons, FabRound, sans-serif';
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
      ctx.font = 'bold 12px FabIcons, FabRound, sans-serif';
      ctx.fillText('!', ax, ay + 4);
    });

    // 場上角色剪影
    const cx = w * 0.5 + (this.charPos.x / 5) * (w * 0.36);
    const cy = h * 0.62 + (this.charPos.z / 4) * (h * 0.12);
    const suitHex = (this.char2DMeta && this.char2DMeta.suitHex) || '#f1f5f9';
    const furHex = (this.char2DMeta && this.char2DMeta.furColor) || '#d9a066';

    ctx.fillStyle = suitHex;
    ctx.fillRect(cx - 20, cy - 26, 40, 48);
    const animal=this.char2DMeta?.charId;
    ctx.fillStyle=furHex;
    if(animal==='axuan')for(const d of [-1,1]){ctx.beginPath();ctx.arc(cx+d*20,cy-44,12,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d4b4b8';ctx.beginPath();ctx.arc(cx+d*21,cy-44,7,0,Math.PI*2);ctx.fill();ctx.fillStyle=furHex;}
    if(['asen','ayong','awei'].includes(animal))for(const d of [-1,1]){ctx.beginPath();ctx.moveTo(cx+d*12-7,cy-52);ctx.lineTo(cx+d*16,cy-72);ctx.lineTo(cx+d*12+7,cy-52);ctx.closePath();ctx.fill();}
    ctx.fillStyle = furHex;
    ctx.beginPath();
    ctx.arc(cx, cy - 40, 20, 0, Math.PI * 2);
    ctx.fill();
    if(animal==='asen'){ctx.fillStyle='#c9874d';ctx.beginPath();ctx.ellipse(cx-10,cy-49,9,11,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#554149';ctx.beginPath();ctx.ellipse(cx+11,cy-48,8,10,0,0,Math.PI*2);ctx.fill();}
    if(animal==='awei'){ctx.fillStyle='#fff1d8';ctx.beginPath();ctx.ellipse(cx,cy-35,15,11,0,0,Math.PI*2);ctx.fill();}
    if(animal==='axuan'){ctx.fillStyle='#39434f';ctx.beginPath();ctx.ellipse(cx,cy-40,5,7,0,0,Math.PI*2);ctx.fill();}
    ctx.fillStyle = '#111';
    ctx.fillRect(cx - 8, cy - 44, 4, 4);
    ctx.fillRect(cx + 4, cy - 44, 4, 4);

    if (this.sleeping) {
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 18px FabIcons, FabRound, sans-serif';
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

    // 1. 優先檢測可見 Alarm 警標點擊（inBay 時圓錐隱藏，改由 HUD 警報按鈕操作）
    if (this.mode === 'play' && !this.inBay && this._alarmMeshes.size > 0) {
      const cones = Array.from(this._alarmMeshes.values()).filter(m => m.visible);
      if (cones.length > 0) {
        const hits = this.raycaster.intersectObjects(cones, true);
        if (hits.length > 0 && hits[0].object.userData.alarmId) {
          this.onAlarmClick(hits[0].object.userData.alarmId);
          return;
        }
      }
    }

    // 2. 檢測角色點擊（主畫面可抓起亂丟；輕點觸發黑雞湯與聲線）
    if (this.charGroup) {
      const hits = this.raycaster.intersectObject(this.charGroup, true);
      if (hits.length > 0) {
        if (this.mode === 'home' && !this.introPose) {
          const t = this.toss;
          t.dragging = true;
          t.active = false;
          t.moved = false;
          t.settle = 0;
          t.ptrId = e.pointerId;
          t.startX = t.lastX = e.clientX;
          t.startY = t.lastY = e.clientY;
          t.lastT = performance.now();
          t.vx = t.vy = t.vz = 0;
        } else {
          this.onCharClick();
        }
      }
    }
  }

  _handlePointerMove(e) {
    const t = this.toss;
    if (!t.dragging || (t.ptrId !== null && e.pointerId !== t.ptrId)) return;
    if (this.mode !== 'home') { t.dragging = false; return; }
    const now = performance.now();
    const dt = Math.max(0.008, (now - t.lastT) / 1000);
    const dx = e.clientX - t.lastX;
    const dy = e.clientY - t.lastY;
    if (!t.moved && Math.hypot(e.clientX - t.startX, e.clientY - t.startY) > 10) {
      t.moved = true;
    }
    if (t.moved) {
      const scaleX = 9.0 / Math.max(320, window.innerWidth);
      const scaleZ = 6.5 / Math.max(480, window.innerHeight);
      const nx = Math.max(-4.5, Math.min(4.5, this.charPos.x + dx * scaleX));
      const nz = Math.max(-0.4, Math.min(3.4, this.charPos.z + dy * scaleZ));
      t.vx = Math.max(-14, Math.min(14, (nx - this.charPos.x) / dt));
      t.vz = Math.max(-12, Math.min(12, (nz - this.charPos.z) / dt));
      this.charPos.x = nx;
      this.charPos.z = nz;
      t.y = Math.max(0.55, Math.min(2.6, 0.85 - (e.clientY - t.startY) * 0.006));
    }
    t.lastX = e.clientX;
    t.lastY = e.clientY;
    t.lastT = now;
  }

  _handlePointerUp(e) {
    const t = this.toss;
    if (!t.dragging || (t.ptrId !== null && e.pointerId !== t.ptrId)) return;
    t.dragging = false;
    t.ptrId = null;
    if(e.type==='pointercancel'){t.y=0;t.rx=0;t.rz=0;t.active=false;return}
    if (!t.moved) {
      t.y = 0; t.rx = 0; t.rz = 0;
      this.onCharClick();
      return;
    }
    const speed = Math.hypot(t.vx, t.vz);
    t.active = true;
    t.settle = 0;
    t.vy = Math.min(10.5, 4.2 + speed * 0.45);
    t.spinX = (t.vz >= 0 ? 1 : -1) * (4 + Math.random() * 4);
    t.spinZ = (t.vx >= 0 ? -1 : 1) * (5 + Math.random() * 5);
    this.onCharThrow();
  }

  setPowerSaving(enabled){
    enabled=!!enabled;if(this.powerSaving===enabled)return;
    this.powerSaving=enabled;this._lastRenderedTs=0;this.charGroup?.traverse(o=>{if(o.userData?.cosmeticFX)o.visible=!enabled});
    if(this.renderer)this.renderer.setPixelRatio(this._renderBudget.ratio(renderPixelRatio(enabled,window.devicePixelRatio,window.innerWidth),{powerSaving:enabled}));this._renderBudget.resetTiming();
    this.resize();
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
    this.disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    if (this.canvas) this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    if (this.fallbackCanvas) this.fallbackCanvas.removeEventListener('pointerdown', this._onPointerDown);
    for (const mesh of this._alarmMeshes.values()) {
      this.scene?.remove(mesh);
      mesh.material?.dispose();
    }
    this._alarmMeshes.clear();
    this._alarmConeGeo?.dispose();
    if (this.renderer) this.renderer.dispose();
  }
}
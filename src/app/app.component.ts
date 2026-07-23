import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild
} from '@angular/core';

import * as THREE from 'three';
import { BlindCommandService } from './services/blind-command.service';

@Component({
  selector: 'app-root',
  standalone: true,
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements AfterViewInit, OnDestroy {
  @ViewChild('sceneContainer', { static: true })
  private sceneContainer!: ElementRef<HTMLDivElement>;

  readonly connected = this.commandService.connected;
  readonly targetPositions = this.commandService.targetPositions;

  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;

  private previousFrameTime: number | null = null;

  private readonly blinds: THREE.Mesh[] = [];

  private readonly windowHeight = 4.8;
  private readonly minimumBlindHeight = 0.14;

  /**
   * Full travel time in seconds.
   * Increase this number to make the blinds slower.
   */
  private readonly blindTravelTimeSeconds = 18;

  private lastStatusSentAt = 0;
  private readonly statusIntervalMilliseconds = 100;

  private lastReportedPositions: number[] = [
    -1, -1, -1, -1, -1, -1
  ];

  constructor(
    private readonly commandService: BlindCommandService
  ) {}

  ngAfterViewInit(): void {
    this.commandService.connect();

    this.createScene();
    this.createOffice();
    this.createLights();
    this.startAnimation();

    window.addEventListener('resize', this.onResize);
  }

  private createScene(): void {
    const container = this.sceneContainer.nativeElement;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc8dce7);

    this.camera = new THREE.PerspectiveCamera(
      52,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );

    this.camera.position.set(0, 5.4, 16.5);
    this.camera.lookAt(0, 3.7, -2.4);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true
    });

    this.renderer.setSize(
      container.clientWidth,
      container.clientHeight
    );

    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, 2)
    );

    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    container.appendChild(this.renderer.domElement);
  }

  private createOffice(): void {
    this.createFloor();
    this.createCeiling();
    this.createWindowWall();
    this.createSideWalls();
    this.createWindows();
    this.createDesks();
  }

  private createFloor(): void {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 20),
      new THREE.MeshStandardMaterial({
        color: 0xa99b8b,
        roughness: 0.9
      })
    );

    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 2.5);
    floor.receiveShadow = true;

    this.scene.add(floor);
  }

  private createCeiling(): void {
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 20),
      new THREE.MeshStandardMaterial({
        color: 0xf4f3ef,
        roughness: 1,
        side: THREE.DoubleSide
      })
    );

    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 8, 2.5);

    this.scene.add(ceiling);
  }

  private createWindowWall(): void {
    const material = new THREE.MeshStandardMaterial({
      color: 0xf0eee9,
      roughness: 0.9
    });

    this.addBox(22, 1.3, 0.45, 0, 0.65, -3, material);
    this.addBox(22, 1.3, 0.45, 0, 7.35, -3, material);
  }

  private createSideWalls(): void {
    const material = new THREE.MeshStandardMaterial({
      color: 0xe7e4de,
      roughness: 0.9
    });

    this.addBox(0.4, 8, 20, -11, 4, 2.5, material);
    this.addBox(0.4, 8, 20, 11, 4, 2.5, material);
  }

  private createWindows(): void {
    const windowWidth = 2.8;
    const gap = 0.34;
    const totalWidth = windowWidth * 6 + gap * 5;
    const startingX = -totalWidth / 2 + windowWidth / 2;

    for (let index = 0; index < 6; index++) {
      const x =
        startingX +
        index * (windowWidth + gap);

      this.createWindow(x, windowWidth, index);
    }
  }

  private createWindow(
    x: number,
    width: number,
    index: number
  ): void {
    const group = new THREE.Group();
    group.position.set(x, 4.1, -2.73);

    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(width, this.windowHeight),
      new THREE.MeshPhysicalMaterial({
        color: 0x71afd0,
        transparent: true,
        opacity: 0.72,
        roughness: 0.12,
        transmission: 0.08
      })
    );

    group.add(glass);

    const frameMaterial =
      new THREE.MeshStandardMaterial({
        color: 0x30363b,
        metalness: 0.55,
        roughness: 0.35
      });

    const verticalGeometry =
      new THREE.BoxGeometry(
        0.12,
        this.windowHeight + 0.12,
        0.18
      );

    const horizontalGeometry =
      new THREE.BoxGeometry(
        width + 0.12,
        0.12,
        0.18
      );

    const leftFrame =
      new THREE.Mesh(verticalGeometry, frameMaterial);

    leftFrame.position.x = -width / 2;

    const rightFrame =
      new THREE.Mesh(verticalGeometry, frameMaterial);

    rightFrame.position.x = width / 2;

    const centerFrame =
      new THREE.Mesh(verticalGeometry, frameMaterial);

    const topFrame =
      new THREE.Mesh(horizontalGeometry, frameMaterial);

    topFrame.position.y = this.windowHeight / 2;

    const bottomFrame =
      new THREE.Mesh(horizontalGeometry, frameMaterial);

    bottomFrame.position.y = -this.windowHeight / 2;

    group.add(
      leftFrame,
      rightFrame,
      centerFrame,
      topFrame,
      bottomFrame
    );

    const blind = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.12, 1, 0.08),
      new THREE.MeshStandardMaterial({
        color: 0xded8cc,
        roughness: 0.78
      })
    );

    blind.scale.y = this.minimumBlindHeight;

    blind.position.set(
      0,
      this.windowHeight / 2 -
        this.minimumBlindHeight / 2,
      0.17
    );

    blind.castShadow = true;
    blind.receiveShadow = true;

    group.add(blind);

    this.blinds[index] = blind;

    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.22, 0.25),
      new THREE.MeshStandardMaterial({
        color: 0xc6bfae,
        roughness: 0.6
      })
    );

    housing.position.set(
      0,
      this.windowHeight / 2 - 0.08,
      0.21
    );

    housing.castShadow = true;

    group.add(housing);

    this.scene.add(group);
  }

  private createDesks(): void {
    const positions: Array<[number, number]> = [
      [-4.5, 1.4],
      [0, 1.4],
      [4.5, 1.4],
      [-4.5, 6],
      [0, 6],
      [4.5, 6]
    ];

    for (const [x, z] of positions) {
      this.createDesk(x, z);
    }
  }

  private createDesk(x: number, z: number): void {
    const group = new THREE.Group();

    const woodMaterial =
      new THREE.MeshStandardMaterial({
        color: 0x936844,
        roughness: 0.72
      });

    const metalMaterial =
      new THREE.MeshStandardMaterial({
        color: 0x363d42,
        metalness: 0.55,
        roughness: 0.4
      });

    const desktop = new THREE.Mesh(
      new THREE.BoxGeometry(3, 0.18, 1.45),
      woodMaterial
    );

    desktop.position.y = 1.5;
    desktop.castShadow = true;

    group.add(desktop);

    const legGeometry =
      new THREE.BoxGeometry(0.12, 1.5, 0.12);

    const legPositions: Array<
      [number, number, number]
    > = [
      [-1.3, 0.75, -0.55],
      [1.3, 0.75, -0.55],
      [-1.3, 0.75, 0.55],
      [1.3, 0.75, 0.55]
    ];

    for (const [legX, legY, legZ] of legPositions) {
      const leg =
        new THREE.Mesh(legGeometry, metalMaterial);

      leg.position.set(legX, legY, legZ);
      leg.castShadow = true;

      group.add(leg);
    }

    group.position.set(x, 0, z);

    this.scene.add(group);
  }

  private addBox(
    width: number,
    height: number,
    depth: number,
    x: number,
    y: number,
    z: number,
    material: THREE.Material
  ): void {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      material
    );

    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;

    this.scene.add(mesh);
  }

  private createLights(): void {
    const hemisphereLight =
      new THREE.HemisphereLight(
        0xffffff,
        0x6e7a83,
        2.1
      );

    this.scene.add(hemisphereLight);

    const sunlight =
      new THREE.DirectionalLight(
        0xffffff,
        2.8
      );

    sunlight.position.set(-6, 11, 8);
    sunlight.castShadow = true;
    sunlight.shadow.mapSize.set(2048, 2048);

    this.scene.add(sunlight);
  }

  private startAnimation(): void {
    this.previousFrameTime = null;
    this.renderer.setAnimationLoop(this.animate);
  }

  private readonly animate = (
    timestampMilliseconds: number
  ): void => {
    if (this.previousFrameTime === null) {
      this.previousFrameTime = timestampMilliseconds;

      this.renderer.render(
        this.scene,
        this.camera
      );

      return;
    }

    const deltaTimeSeconds =
      (
        timestampMilliseconds -
        this.previousFrameTime
      ) / 1000;

    this.previousFrameTime =
      timestampMilliseconds;

    const safeDeltaTime =
      Math.min(
        Math.max(deltaTimeSeconds, 0),
        0.05
      );

    this.animateBlinds(safeDeltaTime);

    this.reportActualPositions(
      timestampMilliseconds
    );

    this.renderer.render(
      this.scene,
      this.camera
    );
  };

  private animateBlinds(
    deltaTimeSeconds: number
  ): void {
    const targetPositions =
      this.targetPositions();

    const fullTravelDistance =
      this.windowHeight -
      this.minimumBlindHeight;

    const heightSpeedPerSecond =
      fullTravelDistance /
      this.blindTravelTimeSeconds;

    const maximumHeightChange =
      heightSpeedPerSecond *
      deltaTimeSeconds;

    this.blinds.forEach((blind, index) => {
      const blindId = index + 1;

      if (
        this.commandService.isBlindStopped(blindId)
      ) {
        return;
      }

      const targetPercentage =
        targetPositions[index] ?? 100;

      const openness =
        THREE.MathUtils.clamp(
          targetPercentage / 100,
          0,
          1
        );

      const targetHeight =
        THREE.MathUtils.lerp(
          this.windowHeight,
          this.minimumBlindHeight,
          openness
        );

      const targetY =
        this.windowHeight / 2 -
        targetHeight / 2;

      blind.scale.y = this.moveTowards(
        blind.scale.y,
        targetHeight,
        maximumHeightChange
      );

      blind.position.y = this.moveTowards(
        blind.position.y,
        targetY,
        maximumHeightChange / 2
      );
    });
  }

  private reportActualPositions(
    timestampMilliseconds: number
  ): void {
    const elapsed =
      timestampMilliseconds -
      this.lastStatusSentAt;

    if (
      elapsed <
      this.statusIntervalMilliseconds
    ) {
      return;
    }

    this.lastStatusSentAt =
      timestampMilliseconds;

    const fullTravelDistance =
      this.windowHeight -
      this.minimumBlindHeight;

    const actualPositions =
      this.blinds.map(blind => {
        const openness =
          (
            this.windowHeight -
            blind.scale.y
          ) /
          fullTravelDistance;

        return Math.round(
          THREE.MathUtils.clamp(
            openness * 100,
            0,
            100
          )
        );
      });

    const changed =
      actualPositions.some(
        (position, index) =>
          position !==
          this.lastReportedPositions[index]
      );

    if (!changed) {
      return;
    }

    this.lastReportedPositions =
      [...actualPositions];

    this.commandService.sendStatus(
      actualPositions
    );
  }

  private moveTowards(
    current: number,
    target: number,
    maximumChange: number
  ): number {
    const difference = target - current;

    if (
      Math.abs(difference) <=
      maximumChange
    ) {
      return target;
    }

    return (
      current +
      Math.sign(difference) *
      maximumChange
    );
  }

  private readonly onResize = (): void => {
    const container =
      this.sceneContainer.nativeElement;

    this.camera.aspect =
      container.clientWidth /
      container.clientHeight;

    this.camera.updateProjectionMatrix();

    this.renderer.setSize(
      container.clientWidth,
      container.clientHeight
    );
  };

  ngOnDestroy(): void {
    this.renderer?.setAnimationLoop(null);

    this.previousFrameTime = null;

    window.removeEventListener(
      'resize',
      this.onResize
    );

    this.commandService.disconnect();

    this.scene?.traverse(object => {
      if (!(object instanceof THREE.Mesh)) {
        return;
      }

      object.geometry.dispose();

      if (Array.isArray(object.material)) {
        object.material.forEach(
          material => material.dispose()
        );
      } else {
        object.material.dispose();
      }
    });

    this.renderer?.dispose();
    this.renderer?.domElement.remove();
  }
}

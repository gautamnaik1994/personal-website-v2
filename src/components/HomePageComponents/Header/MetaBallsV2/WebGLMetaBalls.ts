interface MetaBallObject {
  key: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

interface IState {
  radiusDivider: number;
  smallCircleRadius: number;
  distributionRadius: number;
  xSpeed: number;
  ySpeed: number;
  ballCount: number;
  r: number;
  g: number;
  b: number;
  webGLNotSupported: boolean;
  canvasWidth: number;
  canvasHeight: number;
}

const webglOptions = {
  powerPreference: `high-performance`,
  antialias: false,
  alpha: false,
  desynchronized: true,
  depth: false,
  failIfMajorPerformanceCaveat: true,
  premultipliedAlpha: false,
  preserveDrawingBuffer: true,
};

// Ball velocities were tuned when the loop effectively ran at ~30fps
// (setTimeout + rAF stacked). Keep that apparent speed, but at any refresh rate.
const BASE_FRAME_MS = 1000 / 30;
// Longest time step we simulate, so returning from a background tab doesn't jump.
const MAX_FRAME_MS = 50;

const CURSOR_BALL_RADIUS = 80;
const CURSOR_EASE = 0.15;
const ATTRACT_RANGE = 380;
const ATTRACT_STRENGTH = 0.06;
const MAX_SPEED_FACTOR = 2.5;
const DRAG_PER_FRAME = 0.99;

export class WebGLMetaballs {
  private gl: WebGLRenderingContext | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private metaballsHandle: WebGLUniformLocation | null = null;
  private bgColorUniformLocation: WebGLUniformLocation | null = null;
  private animationRequest: number | null = null;
  private running = false;
  private lastTime: number | null = null;
  private CANVAS_WIDTH: number = 0;
  private CANVAS_HEIGHT: number = 0;
  private CANVAS_CENTER_X: number = 0;
  private CANVAS_CENTER_Y: number = 0;
  private metaBalls: Array<MetaBallObject> = [];
  private state: IState;
  // x, y, r for every ball plus the cursor ball (last), reused every frame
  private gpuData: Float32Array = new Float32Array(0);
  // Pointer position in viewport (client) coordinates, null when absent
  private pointer: { x: number; y: number } | null = null;
  private cursorBall = { x: 0, y: 0, r: 0 };

  constructor(state: IState) {
    this.state = state;
    this.CANVAS_WIDTH = this.state.canvasWidth;
    this.CANVAS_HEIGHT = this.state.canvasHeight;
    this.CANVAS_CENTER_X = this.CANVAS_WIDTH / 2;
    this.CANVAS_CENTER_Y = this.CANVAS_HEIGHT / 2;
  }

  widthMultiplier = (): number => {
    return this.CANVAS_HEIGHT > this.CANVAS_WIDTH
      ? this.CANVAS_HEIGHT / (this.state.radiusDivider * 100)
      : this.CANVAS_WIDTH / (this.state.radiusDivider * 100);
  };

  // Sets up GL and the balls. Does not start animating: call start() or draw().
  initialize(canvasElem: HTMLCanvasElement): void {
    this.canvas = canvasElem;
    this.CANVAS_HEIGHT =
      canvasElem.parentElement?.clientHeight || this.state.canvasHeight;
    this.CANVAS_WIDTH =
      canvasElem.parentElement?.clientWidth || this.state.canvasWidth;
    canvasElem.setAttribute(`height`, this.CANVAS_HEIGHT + `px`);
    canvasElem.setAttribute(`width`, this.CANVAS_WIDTH + `px`);
    this.CANVAS_CENTER_X = this.CANVAS_WIDTH / 2;
    this.CANVAS_CENTER_Y = this.CANVAS_HEIGHT / 2;

    try {
      this.gl = canvasElem.getContext(
        `webgl`,
        webglOptions
      ) as WebGLRenderingContext;
    } catch (e) {
      console.log(`not supported` + e);
    }

    if (!this.gl) {
      this.state.webGLNotSupported = true;
      return;
    }

    this.gpuData = new Float32Array(3 * (this.state.ballCount + 1));
    this.metaBalls = [];
    this.cursorBall = { x: 0, y: 0, r: 0 };
    this.setupGL(this.gl);
    this.renderBalls(this.state.ballCount);
    this.changeBackground();
    this.draw();
  }

  // Latest pointer position in client coordinates; null when it left the page.
  setPointer(clientX: number | null, clientY?: number): void {
    this.pointer =
      clientX === null || clientY === undefined
        ? null
        : { x: clientX, y: clientY };
  }

  start = (): void => {
    if (this.running || !this.gl) return;
    this.running = true;
    this.lastTime = null;
    this.animationRequest = requestAnimationFrame(this.step);
  };

  stop = (): void => {
    this.running = false;
    this.lastTime = null;
    if (this.animationRequest !== null) {
      cancelAnimationFrame(this.animationRequest);
      this.animationRequest = null;
    }
  };

  step = (time: number): void => {
    if (!this.running) return;

    const dt = Math.min(
      this.lastTime === null ? BASE_FRAME_MS : time - this.lastTime,
      MAX_FRAME_MS
    );
    this.lastTime = time;
    this.update(dt / BASE_FRAME_MS);
    this.draw();

    this.animationRequest = requestAnimationFrame(this.step);
  };

  // Pointer in canvas pixels (GL origin is bottom-left), or null if outside.
  private getCanvasPointer = (): { x: number; y: number } | null => {
    if (!this.pointer || !this.canvas) return null;
    const rect = this.canvas.getBoundingClientRect();
    const x = this.pointer.x - rect.left;
    const y = rect.bottom - this.pointer.y;
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) return null;
    return { x, y };
  };

  private update = (frameScale: number): void => {
    const { xSpeed, ySpeed, ballCount } = this.state;
    const cruiseSpeed = Math.max(xSpeed, ySpeed);
    const maxSpeed = cruiseSpeed * MAX_SPEED_FACTOR;
    const drag = Math.pow(DRAG_PER_FRAME, frameScale);
    const pointer = this.getCanvasPointer();

    for (let i = 0; i < ballCount; i++) {
      const mb: MetaBallObject = this.metaBalls[i];

      if (pointer) {
        const dx = pointer.x - mb.x;
        const dy = pointer.y - mb.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < ATTRACT_RANGE) {
          const force =
            ATTRACT_STRENGTH * (1 - dist / ATTRACT_RANGE) * frameScale;
          mb.vx += (dx / dist) * force;
          mb.vy += (dy / dist) * force;
        }
      }

      // Cap speed, and bleed off any excess over cruise speed
      const speed = Math.hypot(mb.vx, mb.vy);
      if (speed > maxSpeed) {
        mb.vx *= maxSpeed / speed;
        mb.vy *= maxSpeed / speed;
      } else if (speed > cruiseSpeed) {
        mb.vx *= drag;
        mb.vy *= drag;
      }

      mb.x += mb.vx * frameScale;
      if (mb.x - mb.r < 0) {
        mb.x = mb.r + 1;
        mb.vx = Math.abs(mb.vx);
      } else if (mb.x + mb.r >= this.CANVAS_WIDTH) {
        mb.x = this.CANVAS_WIDTH - mb.r;
        mb.vx = -Math.abs(mb.vx);
      }
      mb.y += mb.vy * frameScale;
      if (mb.y - mb.r < 0) {
        mb.y = mb.r + 1;
        mb.vy = Math.abs(mb.vy);
      } else if (mb.y + mb.r > this.CANVAS_HEIGHT) {
        mb.y = this.CANVAS_HEIGHT - mb.r;
        mb.vy = -Math.abs(mb.vy);
      }
    }

    // Cursor ball eases toward the pointer, and grows/shrinks with its presence
    const ease = 1 - Math.pow(1 - CURSOR_EASE, frameScale);
    const cursor = this.cursorBall;
    if (pointer) {
      if (cursor.r < 1) {
        cursor.x = pointer.x;
        cursor.y = pointer.y;
      } else {
        cursor.x += (pointer.x - cursor.x) * ease;
        cursor.y += (pointer.y - cursor.y) * ease;
      }
      cursor.r +=
        (CURSOR_BALL_RADIUS * this.widthMultiplier() - cursor.r) * ease;
    } else {
      cursor.r += (0 - cursor.r) * ease;
      if (cursor.r < 0.5) cursor.r = 0;
    }
  };

  // Upload current ball positions and render one frame
  draw = (): void => {
    const gl = this.gl;
    if (!gl) return;

    const ballCount = this.state.ballCount;
    for (let i = 0; i < ballCount; i++) {
      const mb = this.metaBalls[i];
      this.gpuData[3 * i] = mb.x;
      this.gpuData[3 * i + 1] = mb.y;
      this.gpuData[3 * i + 2] = mb.r;
    }
    const cursorBase = 3 * ballCount;
    this.gpuData[cursorBase] = this.cursorBall.x;
    this.gpuData[cursorBase + 1] = this.cursorBall.y;
    this.gpuData[cursorBase + 2] = this.cursorBall.r;

    gl.uniform3fv(this.metaballsHandle, this.gpuData);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  renderBalls = (n: number): void => {
    const { xSpeed, ySpeed } = this.state;

    for (let i = 0; i < n; i++) {
      const r = Math.max(50, Math.random() * 100 + 70) * this.widthMultiplier();
      this.metaBalls.push({
        key: i,
        x: this.CANVAS_CENTER_X + r,
        y: this.CANVAS_CENTER_Y + r,
        r,
        vx: Math.random() * xSpeed * this.choose([-1, 1]),
        vy: Math.random() * ySpeed * this.choose([-1, 1]),
      });
    }
  };

  setupGL = (gl: WebGLRenderingContext): void => {
    // +1 for the cursor ball
    const totalBalls = this.state.ballCount + 1;
    const vertexShader = this.compileShader(
      `
      attribute vec2 position;

      void main() {
          gl_Position = vec4(position.x,position.y, 0.0, 1.0);
      }
      `,
      gl.VERTEX_SHADER,
      gl
    );

    const fragmentShader = this.compileShader(
      `
      precision highp float;
      uniform vec3 metaballs[${totalBalls}];
      const float WIDTH = ${this.CANVAS_WIDTH}.0;
      const float HEIGHT = ${this.CANVAS_HEIGHT}.0;
      uniform vec4 bg_color;
      uniform vec4 metaball_color;

      void main(){
          float x = gl_FragCoord.x;
          float y = gl_FragCoord.y;
          float v = 0.0;
          for (int i = 0; i < ${totalBalls}; i++) {
              vec3 mb = metaballs[i];
              float dx = mb.x - x;
              float dy = mb.y - y;
              float r = mb.z;
              // epsilon avoids 0/0 for a zero-radius (hidden) ball
              v += r*r/(dx*dx + dy*dy + 0.0001) ;
          }
          if (v > 1.0) {
              gl_FragColor = vec4(metaball_color.x,y/HEIGHT,metaball_color.z ,  1.0);
          } else {
              gl_FragColor=bg_color;
          }
      }
      `,
      gl.FRAGMENT_SHADER,
      gl
    );

    const program = gl.createProgram() as WebGLProgram;
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    gl.useProgram(program);

    const vertexData = new Float32Array([
      -1.0,
      1.0, // top left
      -1.0,
      -1.0, // bottom left
      1.0,
      1.0, // top right
      1.0,
      -1.0, // bottom right
    ]);
    const vertexDataBuffer = gl.createBuffer() as WebGLBuffer;
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexDataBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertexData, gl.STATIC_DRAW);

    const positionHandle = this.getAttribLocation(program, `position`, gl);
    gl.enableVertexAttribArray(positionHandle);
    gl.vertexAttribPointer(
      positionHandle,
      2, // position is a vec2
      gl.FLOAT, // each component is a float
      false, // don't normalize values
      2 * 4, // two 4 byte float components per vertex
      0 // offset into each span of vertex data
    );

    this.metaballsHandle = this.getUniformLocation(program, `metaballs`, gl);
    this.bgColorUniformLocation = this.getUniformLocation(
      program,
      `bg_color`,
      gl
    );
    const metaballColorUniformLocation = this.getUniformLocation(
      program,
      `metaball_color`,
      gl
    );
    // bgcolor=#1c2230
    gl.uniform4f(this.bgColorUniformLocation, 0.109, 0.133, 0.188, 1); // Updated background color to a lighter tone`

    gl.uniform4f(
      metaballColorUniformLocation,
      this.state.r,
      this.state.g,
      this.state.b,
      1
    );
  };

  changeBackground = (): void => {
    if (this.gl) {
      this.gl.uniform4f(this.bgColorUniformLocation, 0.109, 0.133, 0.188, 1);
    }
  };

  getAttribLocation = (
    program: WebGLProgram,
    name: string,
    gl: WebGLRenderingContext
  ): number => {
    const attributeLocation = gl.getAttribLocation(program, name);
    if (attributeLocation === -1) {
      throw new Error(`Can not find attribute ` + name + `.`);
    }
    return attributeLocation;
  };

  getUniformLocation = (
    program: WebGLProgram,
    name: string,
    gl: WebGLRenderingContext
  ): WebGLUniformLocation => {
    const uniformLocation = gl.getUniformLocation(program, name);
    if (uniformLocation === null) {
      throw new Error(`Can not find uniform ` + name + `.`);
    }
    return uniformLocation;
  };

  compileShader = (
    shaderSource: string,
    shaderType: number,
    gl: WebGLRenderingContext
  ): WebGLShader => {
    const shader: WebGLShader | null = gl.createShader(shaderType);
    if (!shader) {
      throw new Error(`Unable to create shader`);
    }
    gl.shaderSource(shader, shaderSource);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(
        `Shader compile failed with: ` + gl.getShaderInfoLog(shader)
      );
    }

    return shader;
  };

  choose = (choices: Array<number>): number => {
    const index = Math.floor(Math.random() * choices.length);
    return choices[index];
  };
}

// Use a repeatable visual layout, even when the browser returns constant randomness.
export function starSequence(seed: number): () => number {
	return () => {
		seed ^= seed << 13;
		seed ^= seed >>> 17;
		seed ^= seed << 5;
		return (seed >>> 0) / 4294967296;
	};
}

// The density wave turns slowly. Individual stars orbit faster near the core.
const vertex = `
precision highp float;
attribute vec4 seed;
uniform vec4 view;
uniform vec2 size;
uniform vec4 clock;
uniform vec2 focus;
varying vec3 light;
void main() {
 float time=clock.x;
 float r=seed.x;
 float drift=time*(.065+.19/(r+.13));
 float phase=seed.y+drift;
 float ridge=.145*time+clock.y-3.6*log(r+.126);
 float density=sin(2.*phase);
 float a=ridge+phase-.482*density;
 float scatter=seed.z*(.022+.15*r);
 float hand=step(.84,seed.w);
 a+=scatter+.048*sin(37.*r+seed.z*2.)+hand*density*.68;
 float height=seed.z*(.008+.029*r)+.01*sin(4.*a+time);
 float inc=clock.z;
 vec3 p=vec3(r*cos(a),r*sin(a),height);
 vec2 q=vec2(p.x,p.y*sin(inc)+p.z*cos(inc));
 float z=p.y*cos(inc)-p.z*sin(inc);
 q=mat2(.914,-.407,.407,.914)*q;
 q*=view.z*(1.+.13*z);
 vec2 screen=q+view.xy;
 float wave=clamp((clock.w-.35*seed.w)*.84,0.,1.);
 float pull=sin(wave*3.14159);
 float affected=step(.895,fract(seed.w*213.3));
 screen=mix(screen,focus+vec2(cos(a*4.),sin(a*4.))*9.,pull*pull*affected);
 gl_Position=vec4((screen/size*2.-1.)*vec2(1.,-1.),0.,1.);
 float brightness=fract(seed.w*73.9);
 float rare=pow(brightness,18.);
 float glow=step(.984,brightness);
 gl_PointSize=(1.35+1.3*rare+glow*2.3+2.*pull*affected)*view.w;
 float lum=(.038+.56*brightness*brightness)*(.83+.17*sin(3.*time+seed.y*19.));
 lum*=1.-smoothstep(.32,.87,r);
 lum*=.72+.28*sin(54.*r+3.*a+2.*sin(a*4.)+seed.z);
 // Diffuse blue knots and a warm dust lane along the inner edge of each arm.
 float knot=.5+.5*sin(phase*5.+r*35.+sin(a*6.));
 float blue=clamp(.7*knot+.6*fract(seed.w*199.),0.,1.);
 vec3 ice=mix(vec3(.24,.44,.96),vec3(.88,.96,1.),blue);
 ice=mix(ice,vec3(1.,.54,.28),smoothstep(.4,1.,-seed.z)*.72);
 lum*=.77+.67*knot;
 vec3 color=mix(vec3(1.,.76,.56),ice,smoothstep(.06,.31,r));
 // A minority of wider, dimmer points supply soft interstellar haze.
 float mist=step(.88,seed.w)*step(.08,r);
 gl_PointSize+=mist*view.w*8.;
 light=color*lum*mix(1.,.033,mist)*(1.+pull*affected*3.);
}
`;
const fragment = `
precision mediump float;
varying vec3 light;
void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float d=dot(p,p);
 gl_FragColor=vec4(light*(.32*exp(-3.1*d)+.97*exp(-9.*d)),1.);
}`;

type Draw = (
	w: number,
	h: number,
	t: number,
	turn: number,
	inc: number,
	elapsed: number,
	node: number[],
	zoom: number,
	panorama: boolean,
) => void;
export function galaxy(el: HTMLCanvasElement): Draw | undefined {
	const gl = el.getContext("webgl", {
		alpha: false,
		antialias: false,
		powerPreference: "low-power",
	});
	if (!gl) return;
	const program = gl.createProgram()!;
	for (const [type, source] of [
		[gl.VERTEX_SHADER, vertex],
		[gl.FRAGMENT_SHADER, fragment],
	] as const) {
		const shader = gl.createShader(type)!;
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return;
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
	gl.useProgram(program);
	const n = innerWidth <= 800 ? 80000 : 185000;
	const sample = starSequence(0x576ac381);
	const data = new Float32Array(n * 4);
	for (let i = 0; i < data.length; i += 4) {
		data[i] = Math.pow(sample(), 0.77);
		data[i + 1] = sample() * 6.2831853;
		data[i + 2] = (sample() + sample() + sample() - 1.5) * 1.45;
		data[i + 3] = sample();
	}
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
	const attr = gl.getAttribLocation(program, "seed");
	gl.enableVertexAttribArray(attr);
	gl.vertexAttribPointer(attr, 4, gl.FLOAT, false, 0, 0);
	gl.enable(gl.BLEND);
	gl.blendFunc(gl.ONE, gl.ONE);
	const view = gl.getUniformLocation(program, "view"),
		clock = gl.getUniformLocation(program, "clock"),
		focus = gl.getUniformLocation(program, "focus");
	const size = gl.getUniformLocation(program, "size");
	let failed = false;
	el.addEventListener("webglcontextlost", () => el.classList.remove("live"));
	return (
		w: number,
		h: number,
		t: number,
		turn: number,
		inc: number,
		elapsed: number,
		node: number[],
		zoom: number,
		panorama: boolean,
	) => {
		if (failed || !w || !h || gl.isContextLost()) return;
		const mobile = w <= 800;
		const cx = mobile || panorama ? 0.5 : 0.7;
		const cy = panorama ? 0.5 : mobile ? 0.39 : 0.49;
		const scale = Math.min(devicePixelRatio, 1.6, 1800 / w);
		if (
			el.width !== Math.round(w * scale) ||
			el.height !== Math.round(h * scale)
		) {
			el.width = Math.round(w * scale);
			el.height = Math.round(h * scale);
			gl.viewport(0, 0, el.width, el.height);
			el.classList.remove("live");
		}
		gl.clear(gl.COLOR_BUFFER_BIT);
		const radius = panorama
			? Math.min(w * 0.83, h * 1.08)
			: mobile
				? Math.min(h * 0.44, w * 0.93)
				: Math.min(890, w * 0.51, h * 0.79);
		gl.uniform2f(size, w, h);
		gl.uniform4f(
			view,
			w * cx,
			h * cy,
			radius * zoom,
			Math.min(2, scale) * Math.min(1.65, Math.max(0.9, radius / 465)),
		);
		gl.uniform4f(clock, t, turn, inc, elapsed);
		gl.uniform2f(focus, node?.[0] || 0, node?.[1] || 0);
		gl.drawArrays(gl.POINTS, 0, n);
		// Check a small core sample once per drawing-buffer size before hiding the image.
		if (el.classList.contains("live")) return;
		const core = new Uint8Array(8 * 8 * 4);
		try {
			gl.readPixels(
				Math.floor(el.width * cx) - 4,
				Math.floor(el.height * (1 - cy)) - 4,
				8,
				8,
				gl.RGBA,
				gl.UNSIGNED_BYTE,
				core,
			);
		} catch {
			// A blocked readback leaves the animated image in place.
		}
		failed = !core.some((value, i) => i % 4 === 0 && value > 16);
		if (!failed) el.classList.add("live");
	};
}

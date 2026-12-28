// Zero-dependency 2-Pass WebGL2 Spatial Engine for Statur
// Pass 1: Procedural corrugated architectural walls + volumetric mineral nebula + film grain
// Pass 2: 13,500-particle 3D spatial sculptures with LIVE GPU MORPHING between routes + starlight scintillation

export type SceneKey =
	| "home"
	| "observatory"
	| "post"
	| "archive"
	| "taxonomy"
	| "about"
	| "error";

export interface FolioGLController {
	setScene: (scene: SceneKey, tintHex?: string) => void;
	setTint: (hex: string) => void;
	setPaper: (isPaper: boolean) => void;
	eclipse: (x: number, y: number, day: boolean) => void;
	setCam: (cam: [number, number, number]) => void;
	setFluid: (strength: number) => void;
	setScroll: (ratio: number) => void;
	addOrbit: (dx: number, dy: number) => void;
	project3D: (pos3: [number, number, number]) => [number, number];
}

declare global {
	interface Window {
		__folioGL?: FolioGLController;
	}
}

interface ScenePreset {
	rib: number;
	fluid: number;
	dim: number;
	cam: [number, number, number];
}

const PRESETS: Record<SceneKey, ScenePreset> = {
	home: { rib: 0.28, fluid: 0.38, dim: 1.0, cam: [0, 0, 4.7] },
	observatory: { rib: 0.92, fluid: 0.78, dim: 1.08, cam: [-0.28, 0, 4.15] },
	post: { rib: 0.12, fluid: 0.08, dim: 0.22, cam: [0, 0.35, 6.4] },
	archive: { rib: 0.2, fluid: 0.22, dim: 0.68, cam: [-0.45, 0, 5.1] },
	taxonomy: { rib: 0.36, fluid: 0.48, dim: 1.02, cam: [0, 0, 4.8] },
	about: { rib: 0.52, fluid: 0.44, dim: 0.94, cam: [0, 0, 4.3] },
	error: { rib: 0.44, fluid: 0.65, dim: 0.96, cam: [0.22, 0, 4.65] },
};

function hexToRgb01(hex: string): [number, number, number] {
	const h = hex.replace("#", "").trim();
	if (h.length !== 6) return [0.55, 0.66, 0.74];
	return [
		Number.parseInt(h.slice(0, 2), 16) / 255,
		Number.parseInt(h.slice(2, 4), 16) / 255,
		Number.parseInt(h.slice(4, 6), 16) / 255,
	];
}

function buildFormation(scene: SceneKey, count: number): Float32Array {
	const a = new Float32Array(count * 3);
	let seed = 1337;
	const rnd = () => {
		seed = (seed * 16807) % 2147483647;
		return (seed - 1) / 2147483646;
	};

	for (let i = 0; i < count; i++) {
		const p = i / count;
		let x = 0;
		let y = 0;
		let z = 0;

		if (scene === "home") {
			if (p < 0.65) {
				const t = p / 0.65;
				const ang = t * Math.PI * 6.6 + (i % 2 ? Math.PI : 0);
				const r = 0.48 + Math.sin(t * Math.PI) * 0.34 + (rnd() - 0.5) * 0.22;
				x = 0.78 + Math.cos(ang) * r + (rnd() - 0.5) * 0.14;
				y = (t - 0.5) * 4.4 + (rnd() - 0.5) * 0.1;
				z = Math.sin(ang) * r + (rnd() - 0.5) * 0.16;
			} else if (p < 0.87) {
				const ang = rnd() * Math.PI * 2;
				const r = 1.15 + rnd() * 1.15;
				const tilt = 0.42;
				x = 0.78 + Math.cos(ang) * r;
				const ry = (rnd() - 0.5) * 0.06;
				const rz = Math.sin(ang) * r;
				y = ry * Math.cos(tilt) - rz * Math.sin(tilt);
				z = ry * Math.sin(tilt) + rz * Math.cos(tilt);
			} else {
				x = (rnd() - 0.5) * 8.5;
				y = (rnd() - 0.5) * 5.2;
				z = -1.6 - rnd() * 3.8;
			}
		} else if (scene === "observatory") {
			if (p < 0.72) {
				let u = (rnd() - 0.5) * 2.55;
				let v = (rnd() - 0.5) * 1.58;
				if (u + v > 1.72) {
					u -= 0.38;
					v -= 0.38;
				}
				if (u + v < -1.72) {
					u += 0.38;
					v += 0.38;
				}
				const rr = Math.hypot(u, v);
				x = u - 0.28;
				y = v;
				z = Math.sin(rr * 8.5) * 0.045 + (rnd() - 0.5) * 0.065;
			} else if (p < 0.88) {
				const ang = rnd() * Math.PI * 2;
				const r = i % 3 === 0 ? 0.66 : i % 3 === 1 ? 1.14 : 1.54;
				x = -0.28 + Math.cos(ang) * r;
				y = Math.sin(ang) * r * 0.84;
				z = 0.08 + (rnd() - 0.5) * 0.04;
			} else {
				x = (rnd() - 0.5) * 7.6;
				y = (rnd() - 0.5) * 4.6;
				z = -1.2 - rnd() * 3.0;
			}
		} else if (scene === "post") {
			const ang = rnd() * Math.PI * 2;
			const r = 2.6 + rnd() * 4.2;
			x = Math.cos(ang) * r;
			y = Math.sin(ang) * r * 0.55 + 0.55;
			z = -2.3 - rnd() * 3.5;
		} else if (scene === "archive") {
			const ring = i % 4;
			const ang = rnd() * Math.PI * 2;
			const rad = 0.65 + ring * 0.44 + (rnd() - 0.5) * 0.032;
			const tx = ring * 0.46;
			const ty = ring * 0.32;
			const lx = Math.cos(ang) * rad;
			const ly = Math.sin(ang) * rad;
			const lz = (rnd() - 0.5) * 0.03;
			const y1 = ly * Math.cos(tx) - lz * Math.sin(tx);
			const z1 = ly * Math.sin(tx) + lz * Math.cos(tx);
			x = 1.2 + lx * Math.cos(ty) + z1 * Math.sin(ty);
			y = y1;
			z = -lx * Math.sin(ty) + z1 * Math.cos(ty) - 0.35;
		} else if (scene === "taxonomy") {
			const centers: [number, number, number][] = [
				[-1.25, 0.54, 0.1],
				[1.24, -0.04, 0.2],
				[-0.82, -0.82, -0.15],
			];
			const c = centers[i % 3];
			const arm = (i % 6) * (Math.PI / 3);
			const r = rnd() ** 0.72 * 0.96;
			const ang = arm + r * 3.4 + (rnd() - 0.5) * 0.42;
			x = c[0] + Math.cos(ang) * r;
			y = c[1] + Math.sin(ang) * r * 0.72 + (rnd() - 0.5) * 0.2;
			z = c[2] + Math.sin(ang * 2) * r * 0.32 + (rnd() - 0.5) * 0.24;
		} else if (scene === "about") {
			if (p < 0.84) {
				const t = rnd() * Math.PI * 2;
				const denom = 1 + Math.sin(t) ** 2;
				const scale = 1.82;
				const cx = (scale * Math.cos(t)) / denom;
				const cy = (scale * Math.sin(t) * Math.cos(t)) / denom;
				const phi = rnd() * Math.PI * 2;
				const thick = 0.13 + rnd() * 0.08;
				x = cx + Math.cos(phi) * thick;
				y = cy + Math.sin(phi) * thick;
				z = Math.sin(t * 2) * 0.42 + Math.sin(phi) * thick * 1.4;
			} else {
				x = (rnd() - 0.5) * 7.2;
				y = (rnd() - 0.5) * 4.4;
				z = -1.6 - rnd() * 3.0;
			}
		} else {
			const ang = rnd() * Math.PI * 2;
			const burst = rnd() < 0.18 ? rnd() * 2.3 : 1.15 + rnd() ** 2.2 * 1.35;
			const gap = Math.sin(ang * 3) > 0.72 ? 0.45 : 0;
			x = 0.32 + Math.cos(ang) * (burst + gap);
			y = Math.sin(ang) * (burst + gap) * 0.88;
			z = (rnd() - 0.5) * 0.72;
		}

		a[i * 3] = x;
		a[i * 3 + 1] = y;
		a[i * 3 + 2] = z;
	}
	return a;
}

const BG_VS = `#version 300 es
out vec2 vUv;
void main() {
	vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
	vUv = pos;
	gl_Position = vec4(pos * 2.0 - 1.0, 0.0, 1.0);
}`;

const BG_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
uniform vec3 uTint;
uniform float uPaper;
uniform float uRib;
uniform vec4 uEclipse;

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
		mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
		f.y
	);
}

void main() {
	vec2 uv = vUv;
	float aspect = uRes.x / max(uRes.y, 1.0);
	vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
	vec2 m = (uMouse - 0.5) * vec2(aspect, 1.0);

	float n1 = noise(p * 2.1 + vec2(uTime * 0.025, -uTime * 0.018));
	float n2 = noise(p * 4.8 - vec2(uTime * 0.035, uTime * 0.022));
	float mist = n1 * 0.65 + n2 * 0.35;

	float ribFreq = max(86.0, uRes.x * 0.08);
	float ribNormal = sin(uv.x * ribFreq * 6.28318) * 0.5 + 0.5;
	float spot = exp(-length(p - m) * 2.1);
	float centerLight = exp(-length(p - vec2(0.24, 0.04)) * 1.45);

	float hA = exp(-length(p - vec2(-0.42, 0.22)) * 2.9);
	float hB = exp(-length(p - vec2(0.46, -0.02)) * 2.9);
	float hC = exp(-length(p - vec2(-0.28, -0.28)) * 3.1);
	vec3 vol = vec3(0.55, 0.66, 0.74) * hA * 0.13
	         + vec3(0.84, 0.63, 0.50) * hB * 0.11
	         + vec3(0.71, 0.78, 0.74) * hC * 0.10;

	vec3 darkBase = vec3(0.026, 0.033, 0.040);
	vec3 darkGlow = uTint * (0.15 * centerLight + 0.17 * spot + 0.06 * mist) + vol * (0.45 + 0.55 * mist);
	vec3 darkRibs = (uTint * 0.52 + vec3(0.2)) * pow(ribNormal, 4.0) * (0.05 + 0.13 * spot + 0.05 * centerLight) * uRib;
	float vig = 1.0 - smoothstep(0.22, 1.44, length(p));
	vec3 darkCol = (darkBase + darkGlow + darkRibs) * (0.64 + 0.36 * vig);

	vec3 paperBase = vec3(0.918, 0.910, 0.882);
	vec3 paperRibs = vec3(-0.020) * pow(ribNormal, 3.0) * uRib;
	vec3 paperTint = mix(vec3(0.92, 0.90, 0.86), vec3(0.86, 0.89, 0.94), 0.35 * centerLight);
	vec3 paperCol = mix(paperBase, paperTint, 0.32 * spot + 0.16 * mist) + paperRibs - vec3(0.028) * (1.0 - vig);

	vec3 col = mix(darkCol, paperCol, uPaper);
	if (uEclipse.z < 1.0) {
		vec2 delta=(uv-uEclipse.xy)*uRes/max(uRes.x,uRes.y);
		float r=length(delta);
		float age=uEclipse.z;
		float front=mix(1.0-age,age,uEclipse.w);
		float glow=exp(-abs(r-front*0.84)*8.0);
		float flare=exp(-r*6.0)*exp(-abs(age-0.28)*6.0);
		col += vec3(1.0,.59,.27)*(0.19*glow*sin(age*3.14159)+0.36*flare);
	}
	col += (hash(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * 0.02;
	fragColor = vec4(col, 1.0);
}`;

// Instanced ribbons follow a logarithmic spiral around the sun in the header.
const CORONA_VS = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec4 uEclipse; // origin in UV, phase, destination polarity
out vec4 vLight;
out vec2 vEdge;
float hash(float n){return fract(sin(n*127.1+311.7)*43758.5453);}
void main(){
	float id=float(gl_InstanceID)+1.0;
	float seed=hash(id), hue=hash(id+119.7), depth=hash(id+44.4);
	float p=clamp((uEclipse.z-0.22*seed)/0.78,0.0,1.0);
	float day=uEclipse.w;
	float t=mix(1.0-p,p,day);
	float side=float(gl_VertexID%2)*2.0-1.0;
	float along=float(gl_VertexID/2)/4.0;
	float sweep=t-(1.0-along)*(.012+.044*depth)*(day*2.0-1.0)*sin(p*3.14159);
	float radius=0.013+pow(max(0.0,sweep),mix(.83,1.7,day))*(.18+1.15*depth);
	float angle=seed*6.283185 + (1.0-sweep)*(3.9+1.6*hue);
	vec2 d=vec2(cos(angle),sin(angle));
	float span=max(uRes.x,uRes.y);
	vec2 offset=(radius*span+side*(.4+1.35*hue)*max(1.0,span/1600.0))*d;
	gl_Position=vec4(2.0*(uEclipse.xy+offset/uRes)-1.0,0.,1.);
	vec3 warm=mix(vec3(1.,.41,.12),vec3(1.,.94,.78),hue);
	vec3 cold=mix(vec3(.41,.51,.84),vec3(.94,.89,1.),hue);
	vec3 color=mix(warm,cold,smoothstep(.28,.85,t));
	vLight=vec4(color,sin(p*3.14159)*(.24+.64*hue));
	vEdge=vec2(along,side);
}`;

const CORONA_FS = `#version 300 es
precision highp float;
in vec4 vLight;
in vec2 vEdge;
out vec4 fragColor;
void main(){
	float alpha=vLight.a*pow(vEdge.x,1.7)*(1.0-abs(vEdge.y));
	fragColor=vec4(vLight.rgb,alpha);
}`;

const MAX_WAVES = 24;
const WAVE_SECONDS = 1.5;

const PT_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosFrom;
layout(location = 1) in vec3 aPosTo;
layout(location = 2) in vec4 aRand;

uniform float uTime;
uniform float uMorph;
uniform vec2 uRes;
uniform vec2 uMouseNDC;
uniform vec2 uMouseVel;
uniform vec3 uCam;
uniform vec2 uOrbit;
uniform float uScroll;
uniform float uFluid;
uniform float uDpr;
uniform vec4 uPlate; // viewport centre, scale and blend
uniform float uTurn;
uniform vec3 uShape; // infinity, trefoil, orbital shell
uniform vec4 uEclipse;
uniform int uWaveCount;
uniform vec3 uWaves[${MAX_WAVES}]; // centre in NDC and age in seconds


out vec4 vRand;
out float vEnergy;
out float vDepth;
out float vTwinkle;

mat2 rot(float a) {
	float c = cos(a), s = sin(a);
	return mat2(c, -s, s, c);
}

void main() {
	// Per-particle staggered smooth cubic morph with delicate orbital swirl arc
	float localM = clamp((uMorph - aRand.x * 0.24) / 0.76, 0.0, 1.0);
	float easeM = localM * localM * (3.0 - 2.0 * localM);
	vec3 pos = mix(aPosFrom, aPosTo, easeM);
	float arc = sin(easeM * 3.14159265);
	pos.xz = rot(arc * (0.55 + aRand.y * 0.65)) * pos.xz;
	pos.y += arc * (aRand.z - 0.5) * 0.38;

	float angY = uTime * 0.13 + uMouseNDC.x * 0.26 + uOrbit.x + uScroll * 0.48;
	float angX = uMouseNDC.y * 0.18 + uOrbit.y;
	pos.xz = rot(angY) * pos.xz;
	pos.yz = rot(angX) * pos.yz;
	pos.y += sin(uTime * 0.65 + aRand.x * 6.2831) * 0.024;

	vec3 camPos = uCam + vec3(0.0, -uScroll * 0.28, uScroll * 0.72);
	vec3 viewPos = pos - camPos;
	float fov = 1.65;
	float aspect = uRes.x / max(uRes.y, 1.0);
	float zSafe = min(-0.6, viewPos.z);
	vec2 ndc = vec2((viewPos.x * fov) / (-zSafe * aspect), (viewPos.y * fov) / (-zSafe));


	// Parametric filaments. Keep each seed on its strand as the figure changes.
	float plate = uPlate.w;
	float glint = 0.0;
	if (plate > 0.001) {
		float t = aRand.x * 6.283185 + uTime * (0.20 + 0.025 * floor(aRand.y * 4.0));
		float strand = floor(aRand.w * 11.0) * 0.5712;
		float phase = strand + 3.0 * t + uTime * 0.27;
		float w = 0.12 + 0.044 * sin(t * 4.0 + strand) + (aRand.z - 0.5) * 0.045;
		if (aRand.y < 0.13) w *= 1.3 + aRand.x * 1.3;
		vec3 band = vec3(cos(t), 0.48 * sin(2.0*t), 0.34*sin(t));
		vec2 normal = normalize(vec2(cos(2.0*t)*0.96, sin(t)));
		band.xy += normal * cos(phase)*w;
		band.z += sin(phase)*w;
		vec3 knot = vec3(sin(t)+2.0*sin(2.0*t), cos(t)-2.0*cos(2.0*t), -sin(3.0*t))*0.256;
		knot += 0.68*w*vec3(cos(phase),sin(phase),cos(phase+t));
		vec3 shell = vec3(cos(t), sin(t), 0.0)*(0.82+w*0.23);
		shell.yz = rot(strand + 0.42*sin(uTime*0.48)) * shell.yz;
		shell.xz = rot(0.8 + 0.34*cos(strand)) * shell.xz;
		vec3 figure = band*uShape.x + knot*uShape.y + shell*uShape.z;
		figure.xz = rot(uTurn+0.25*sin(uTime*0.41)+uMouseNDC.x*0.22) * figure.xz;
		figure.yz = rot(uMouseNDC.y*0.27) * figure.yz;
		figure.xy = rot(-0.14 + sin(uTime*0.34)*0.08) * figure.xy;
		ndc = mix(ndc, uPlate.xy + figure.xy*uPlate.z*vec2(1.0/aspect,1.0), plate);
		zSafe = mix(zSafe, -4.7+figure.z*2.1,plate);
		glint = pow(max(0.0,cos(t*2.0-uTime*1.35)),10.0)*plate;
	}

	vec2 diff = ndc - uMouseNDC;
	diff.x *= aspect;
	float d = length(diff);
	float influence = 1.0 - smoothstep(0.0,0.32,d);
	float inf = influence*influence*uFluid;
	float velMag = min(length(uMouseVel)*12.0, 1.65);
	vec2 dir = diff / max(d,0.024);
	vec2 swirl = vec2(-dir.y,dir.x);
	vec2 disp = (dir*(0.052+velMag*0.086)+swirl*(0.042+velMag*0.068)) * inf * (0.48+aRand.w);
	float wave=0.0;
	vec2 ripple=vec2(0.0);
	for (int i=0; i<uWaveCount; ++i) {
		vec3 impact=uWaves[i];
		vec2 delta=(ndc-impact.xy)*vec2(aspect,1.0);
		float radius=length(delta);
		float front=(radius-impact.z*0.83)*11.0;
		if (abs(front)>3.0) continue;
		float amplitude=exp(-front*front)*(1.0-smoothstep(0.05,${WAVE_SECONDS},impact.z));
		ripple+=delta/max(radius,0.035)*amplitude;
		wave+=amplitude;
	}
	// Preserve a single crest and gently compress coincident ones.
	disp+=ripple*(0.036+0.046*aRand.x)/(1.0+0.7*max(0.0,wave-1.0));
	wave=min(wave,1.35);
	ndc += vec2(disp.x / aspect, disp.y);
	if (uEclipse.z < 1.0) {
		vec2 sun = 2.0*uEclipse.xy-1.0;
		vec2 offset=(ndc-sun)*vec2(aspect,1.0);
		float distanceToSun=length(offset)/max(1.0,aspect);
		float phase=mix(1.0-uEclipse.z,uEclipse.z,uEclipse.w);
		float impulse=sin(3.14159*uEclipse.z)*exp(-abs(distanceToSun-1.8*phase)*3.2);
		offset=rot(impulse*(0.08+0.14*aRand.w))*offset;
		ndc=sun+offset*(1.0+impulse*0.038)/vec2(aspect,1.0);
		wave+=impulse;
	}

	gl_Position = vec4(ndc, clamp((-zSafe - 0.6) / 14.0, 0.0, 1.0) * 2.0 - 1.0, 1.0);
	float baseSize = mix(1.48,4.25,aRand.y*aRand.y) * mix(1.0,0.79,plate);
	gl_PointSize = clamp((baseSize*(4.5/-zSafe)+inf*1.25+arc+wave*2.25+glint*0.7)*uDpr,1.25,13.0);

	vRand = aRand;
	vEnergy = clamp(inf*0.66 + wave + glint*0.54 + arc*0.32,0.0,1.0);
	vDepth = clamp(1.0 - (-zSafe - 1.5) / 7.2, 0.14, 1.0);
	vTwinkle = 0.78 + 0.22 * sin(uTime * (1.6 + aRand.w * 2.4) + aRand.x * 31.4);
}`;

const PT_FS = `#version 300 es
precision highp float;
in vec4 vRand;
in float vEnergy;
in float vDepth;
in float vTwinkle;
out vec4 fragColor;

uniform vec3 uTint;
uniform float uPaper;
uniform float uDim;

void main() {
	float r = length(gl_PointCoord - 0.5) * 2.0;
	if (r > 1.0) discard;
	float core = exp(-r * r * mix(7.4,4.8,vDepth));
	float halo = pow(1.0 - r, 2.3) * 0.42;
	float alpha = (core + halo) * vDepth * uDim * mix(1.0, vTwinkle, step(0.62, vRand.z));

	vec3 colB = vec3(0.867, 0.718, 0.533);
	vec3 darkCol = mix(uTint, colB, step(0.78, vRand.z));
	darkCol = mix(darkCol, vec3(0.96, 0.97, 0.96), core * 0.65 + vEnergy * 0.52);

	vec3 klein = vec3(0.078, 0.247, 0.776);
	vec3 ink = vec3(0.095, 0.115, 0.145);
	vec3 vermilion = vec3(0.910, 0.290, 0.153);
	vec3 paperBasePt = mix(ink, klein, step(0.42, vRand.w));
	vec3 paperCol = mix(paperBasePt, vermilion, clamp(step(0.84, vRand.z) + vEnergy * 0.68, 0.0, 1.0));
	vec3 finalCol = mix(darkCol, paperCol, uPaper);
	fragColor = vec4(finalCol, clamp(alpha * mix(0.84, 0.64, uPaper), 0.0, 1.0));
}`;

const canvas = document.querySelector<HTMLCanvasElement>("#folio-gl");
if (canvas && !window.__folioGL) {
	const gl = canvas.getContext("webgl2", {
		antialias: true,
		alpha: false,
		powerPreference: "high-performance",
	});
	const root = document.documentElement;
	let activeScene = (root.dataset.scene as SceneKey) || "home";
	const preset = PRESETS[activeScene] || PRESETS.home;
	const initialTint = root.dataset.tint || "#8da8bd";
	const initialPaper = root.dataset.polarity === "paper";
	const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
	let reduced = motionPreference.matches;
	motionPreference.addEventListener("change", () => {
		reduced = motionPreference.matches;
	});
	const count = innerWidth < 768 ? 6500 : 13500;

	const formations = new Map<SceneKey, Float32Array>();
	const getFormation = (key: SceneKey): Float32Array => {
		let data = formations.get(key);
		if (!data) {
			data = buildFormation(key, count);
			formations.set(key, data);
		}
		return data;
	};

	const state = {
		tint: hexToRgb01(initialTint),
		targetTint: hexToRgb01(initialTint),
		paper: initialPaper ? 1 : 0,
		targetPaper: initialPaper ? 1 : 0,
		rib: preset.rib,
		targetRib: preset.rib,
		fluid: preset.fluid,
		targetFluid: preset.fluid,
		dim: preset.dim,
		targetDim: preset.dim,
		cam: [...preset.cam] as [number, number, number],
		targetCam: [...preset.cam] as [number, number, number],
		orbit: [0, 0] as [number, number],
		targetOrbit: [0, 0] as [number, number],
		scroll: 0,
		targetScroll: 0,
		morph: 1,
		mx: 0.5,
		my: 0.5,
		smx: 0.5,
		smy: 0.5,
		vx: 0,
		vy: 0,
		t: 0,
	};

	let glW = innerWidth;
	let glH = innerHeight;
	let dpr = Math.min(devicePixelRatio || 1, 2);
	let uploadMorph: ((from: Float32Array, to: Float32Array) => void) | null =
		null;

	const project3D = (pos3: [number, number, number]): [number, number] => {
		const angY =
			state.t * 0.13 +
			(state.smx * 2 - 1) * 0.26 +
			state.orbit[0] +
			state.scroll * 0.48;
		const angX = (1 - state.smy * 2) * 0.18 + state.orbit[1];
		const [x, y, z] = pos3;
		const cy = Math.cos(angY);
		const sy = Math.sin(angY);
		const x1 = x * cy - z * sy;
		const z1 = x * sy + z * cy;
		const cx = Math.cos(angX);
		const sx = Math.sin(angX);
		const y2 = y * cx - z1 * sx;
		const z2 = y * sx + z1 * cx;

		const vx = x1 - state.cam[0];
		const vy = y2 - (state.cam[1] - state.scroll * 0.28);
		const vz = Math.min(-0.6, z2 - (state.cam[2] + state.scroll * 0.72));
		const fov = 1.65;
		const aspect = glW / Math.max(glH, 1);
		const ndcX = (vx * fov) / (-vz * aspect);
		const ndcY = (vy * fov) / -vz;
		return [(ndcX * 0.5 + 0.5) * glW, (0.5 - ndcY * 0.5) * glH];
	};

	const transit = new Float32Array([0, 0, 1, 0]);
	let eclipseStart = -Infinity;
	window.__folioGL = {
		eclipse(x, y, day) {
			if (reduced) return;
			transit.set([x, y, 0, day ? 1 : 0]);
			eclipseStart = performance.now();
		},
		setScene(nextScene: SceneKey, tintHex?: string) {
			const nextPreset = PRESETS[nextScene] || PRESETS.home;
			state.targetRib = nextPreset.rib;
			state.targetFluid = nextPreset.fluid;
			state.targetDim = nextPreset.dim;
			state.targetCam = [...nextPreset.cam];
			state.targetOrbit = [0, 0];
			state.targetScroll = 0;
			if (tintHex) state.targetTint = hexToRgb01(tintHex);

			if (nextScene !== activeScene) {
				const fromData = getFormation(activeScene);
				const toData = getFormation(nextScene);
				activeScene = nextScene;
				if (uploadMorph) uploadMorph(fromData, toData);
				state.morph = reduced ? 1 : 0;
			}
		},
		setTint(hex: string) {
			state.targetTint = hexToRgb01(hex);
		},
		setPaper(isPaper: boolean) {
			state.targetPaper = isPaper ? 1 : 0;
			if (root.dataset.eclipse || reduced) state.paper=state.targetPaper;
		},
		setCam(cam: [number, number, number]) {
			state.targetCam = [...cam];
		},
		setFluid(strength: number) {
			state.targetFluid = strength;
		},
		setScroll(ratio: number) {
			state.targetScroll = Math.min(1, Math.max(0, ratio));
		},
		addOrbit(dx: number, dy: number) {
			state.targetOrbit[0] += dx;
			state.targetOrbit[1] = Math.max(
				-0.85,
				Math.min(0.85, state.targetOrbit[1] + dy),
			);
		},
		project3D,
	};

	if (gl) {
		const compile = (type: number, src: string) => {
			const s = gl.createShader(type)!;
			gl.shaderSource(s, src);
			gl.compileShader(s);
			return s;
		};
		const link = (vs: string, fs: string) => {
			const p = gl.createProgram()!;
			gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
			gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
			gl.linkProgram(p);
			return p;
		};

		const bgProg = link(BG_VS, BG_FS);
		const ptProg = link(PT_VS, PT_FS);
		const corona = link(CORONA_VS, CORONA_FS);
		const coronaRes = gl.getUniformLocation(corona, "uRes");
		const coronaPhase = gl.getUniformLocation(corona, "uEclipse");
		const bgPhase = gl.getUniformLocation(bgProg, "uEclipse");
		const ptPhase = gl.getUniformLocation(ptProg, "uEclipse");
		const ready = gl.getProgramParameter(ptProg, gl.LINK_STATUS);
		const bgVao = gl.createVertexArray();
		const ptVao = gl.createVertexArray();
		gl.bindVertexArray(ptVao);

		const initialData = getFormation(activeScene);
		const posFromBuf = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, posFromBuf);
		gl.bufferData(gl.ARRAY_BUFFER, initialData, gl.DYNAMIC_DRAW);
		gl.enableVertexAttribArray(0);
		gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

		const posToBuf = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, posToBuf);
		gl.bufferData(gl.ARRAY_BUFFER, initialData, gl.DYNAMIC_DRAW);
		gl.enableVertexAttribArray(1);
		gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

		const randData = new Float32Array(count * 4);
		for (let i = 0; i < randData.length; i++) randData[i] = Math.random();
		const randBuf = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, randBuf);
		gl.bufferData(gl.ARRAY_BUFFER, randData, gl.STATIC_DRAW);
		gl.enableVertexAttribArray(2);
		gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
		gl.bindVertexArray(null);

		uploadMorph = (from: Float32Array, to: Float32Array) => {
			gl.bindBuffer(gl.ARRAY_BUFFER, posFromBuf);
			gl.bufferSubData(gl.ARRAY_BUFFER, 0, from);
			gl.bindBuffer(gl.ARRAY_BUFFER, posToBuf);
			gl.bufferSubData(gl.ARRAY_BUFFER, 0, to);
		};

		const bgLoc = {
			res: gl.getUniformLocation(bgProg, "uRes"),
			time: gl.getUniformLocation(bgProg, "uTime"),
			mouse: gl.getUniformLocation(bgProg, "uMouse"),
			tint: gl.getUniformLocation(bgProg, "uTint"),
			paper: gl.getUniformLocation(bgProg, "uPaper"),
			rib: gl.getUniformLocation(bgProg, "uRib"),
		};
		const ptLoc = {
			turn: gl.getUniformLocation(ptProg, "uTurn"),
			plate: gl.getUniformLocation(ptProg, "uPlate"),
			shape: gl.getUniformLocation(ptProg, "uShape"),
			waves: gl.getUniformLocation(ptProg, "uWaves[0]"),
			waveCount: gl.getUniformLocation(ptProg, "uWaveCount"),
			time: gl.getUniformLocation(ptProg, "uTime"),
			morph: gl.getUniformLocation(ptProg, "uMorph"),
			res: gl.getUniformLocation(ptProg, "uRes"),
			mouseNDC: gl.getUniformLocation(ptProg, "uMouseNDC"),
			mouseVel: gl.getUniformLocation(ptProg, "uMouseVel"),
			cam: gl.getUniformLocation(ptProg, "uCam"),
			orbit: gl.getUniformLocation(ptProg, "uOrbit"),
			scroll: gl.getUniformLocation(ptProg, "uScroll"),
			fluid: gl.getUniformLocation(ptProg, "uFluid"),
			dpr: gl.getUniformLocation(ptProg, "uDpr"),
			tint: gl.getUniformLocation(ptProg, "uTint"),
			paper: gl.getUniformLocation(ptProg, "uPaper"),
			dim: gl.getUniformLocation(ptProg, "uDim"),
		};

		const resize = () => {
			dpr = Math.min(devicePixelRatio || 1, 2);
			glW = innerWidth;
			glH = innerHeight;
			canvas.width = Math.max(1, Math.floor(glW * dpr));
			canvas.height = Math.max(1, Math.floor(glH * dpr));
			gl.viewport(0, 0, canvas.width, canvas.height);
		};
		window.addEventListener("resize", resize, { passive: true });
		resize();

		window.addEventListener(
			"pointermove",
			(e: PointerEvent) => {
				const nx = e.clientX / Math.max(glW, 1);
				const ny = e.clientY / Math.max(glH, 1);
				state.vx = (nx - state.mx) * 2.4;
				state.vy = -(ny - state.my) * 2.4;
				state.mx = nx;
				state.my = ny;
			},
			{ passive: true },
		);

		const shape = [1, 0, 0];
		let turn = 0;
		const plate = new Float32Array(4);
		const waves = new Float32Array(MAX_WAVES * 3);
		const starts = new Float64Array(MAX_WAVES);
		let waveCount = 0;
		function dropOldest(n: number) {
			waves.copyWithin(0, n * 3, waveCount * 3);
			starts.copyWithin(0, n, waveCount);
			waveCount -= n;
		}
		let specimen: HTMLElement | null = null;
		function locate() {
			if (ready && root.dataset.particles !== "ready")
				root.dataset.particles = "ready";
			specimen = document.querySelector<HTMLElement>("[data-specimen]");
			if (!specimen) return;
			const rect = specimen.getBoundingClientRect();
			plate[0] = (2 * rect.left + rect.width) / glW - 1;
			plate[1] = 1 - (2 * rect.top + rect.height) / glH;
			plate[2] = Math.min(rect.width * 0.77, rect.height * 1.06) / glH;
		}
		locate();
		document.addEventListener("astro:after-swap", locate);
		document.addEventListener("astro:page-load", locate);
		document.fonts.ready.then(locate);
		window.addEventListener("scroll", locate, { passive: true });
		window.addEventListener("resize", locate, { passive: true });
		window.addEventListener(
			"pointerdown",
			(e) => {
				if (
					reduced ||
					!e.isPrimary ||
					e.button !== 0 ||
					(e.target as Element).closest(
						"a, input, textarea, button:not([data-specimen])",
					)
				)
					return;
				if (waveCount === MAX_WAVES) dropOldest(1);
				waves[waveCount * 3] = (2 * e.clientX) / glW - 1;
				waves[waveCount * 3 + 1] = 1 - (2 * e.clientY) / glH;
				starts[waveCount++] = performance.now();
			},
			{ passive: true },
		);
		const t0 = performance.now();
		let prevFrame = t0;
		const render = (now: number) => {
			const dt = Math.min(0.1, Math.max(0.001, (now - prevFrame) * 0.001));
			prevFrame = now;

			if (!document.hidden) {
				if (!reduced) state.t += dt;
				if (state.morph < 1) {
					state.morph = Math.min(1, state.morph + dt / 0.88);
				}
				const k = 1 - Math.exp(-dt * 4.5);
				for (let i = 0; i < 3; i++) {
					state.tint[i] += (state.targetTint[i] - state.tint[i]) * k;
					state.cam[i] += (state.targetCam[i] - state.cam[i]) * k;
				}
				if (reduced || now - eclipseStart >= (transit[3] ? 30 : 155))
					state.paper +=
						(state.targetPaper - state.paper) *
						(reduced ? 1 : 1 - Math.exp(-dt * 6));
				state.rib += (state.targetRib - state.rib) * k;
				state.dim += (state.targetDim - state.dim) * k;
				state.fluid += (state.targetFluid - state.fluid) * k;
				state.orbit[0] +=
					(state.targetOrbit[0] - state.orbit[0]) * (1 - Math.exp(-dt * 7.5));
				state.orbit[1] +=
					(state.targetOrbit[1] - state.orbit[1]) * (1 - Math.exp(-dt * 7.5));
				state.scroll += (state.targetScroll - state.scroll) * k;
				const follow = 1 - Math.exp(-dt * 7);
				state.smx = reduced ? 0.5 : state.smx + (state.mx - state.smx) * follow;
				state.smy = reduced ? 0.5 : state.smy + (state.my - state.smy) * follow;
				state.vx *= 1 - follow;
				state.vy *= 1 - follow;
				const blend = reduced ? 1 : 1 - Math.exp(-dt * 6.5);
				plate[3] += ((specimen ? 1 : 0) - plate[3]) * blend;
				const choice = Number(specimen?.dataset.specimen || 0);
				for (let j = 0; j < 3; j++) {
					shape[j] += ((choice === j ? 1 : 0) - shape[j]) * blend;
				}
				if (reduced) waveCount = 0;
				let expired = 0;
				while (expired < waveCount && now - starts[expired] >= WAVE_SECONDS * 1000) {
					expired++;
				}
				if (expired) dropOldest(expired);
				for (let i = 0; i < waveCount; i++) {
					waves[i * 3 + 2] = Math.max(0, now - starts[i]) / 1000;
				}

				gl.disable(gl.BLEND);
				transit[2] = reduced
					? 1
					: Math.min(
							1,
							Math.max(0, (now - eclipseStart) / 1300),
						);
				gl.useProgram(bgProg);
				gl.uniform4fv(bgPhase, transit);
				gl.bindVertexArray(bgVao);
				gl.uniform2f(bgLoc.res, canvas.width, canvas.height);
				gl.uniform1f(bgLoc.time, state.t);
				gl.uniform2f(bgLoc.mouse, state.smx, 1 - state.smy);
				gl.uniform3fv(bgLoc.tint, state.tint);
				gl.uniform1f(bgLoc.paper, state.paper);
				gl.uniform1f(bgLoc.rib, state.rib);
				gl.drawArrays(gl.TRIANGLES, 0, 3);

				gl.enable(gl.BLEND);
				if (state.paper > 0.5)
					gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
				else gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

				gl.useProgram(ptProg);
				gl.uniform4fv(ptPhase, transit);
				gl.bindVertexArray(ptVao);
				turn += (Number(specimen?.dataset.turn || 0) - turn) * blend;
				gl.uniform1f(ptLoc.turn, turn);
				gl.uniform4fv(ptLoc.plate, plate);
				gl.uniform3fv(ptLoc.shape, shape);
				gl.uniform1i(ptLoc.waveCount, waveCount);
				if (waveCount) gl.uniform3fv(ptLoc.waves, waves, 0, waveCount * 3);
				gl.uniform1f(ptLoc.time, state.t);
				gl.uniform1f(ptLoc.morph, state.morph);
				gl.uniform2f(ptLoc.res, canvas.width, canvas.height);
				gl.uniform2f(ptLoc.mouseNDC, state.smx * 2 - 1, 1 - state.smy * 2);
				gl.uniform2f(ptLoc.mouseVel, state.vx, state.vy);
				gl.uniform3fv(ptLoc.cam, state.cam);
				gl.uniform2fv(ptLoc.orbit, state.orbit);
				gl.uniform1f(ptLoc.scroll, state.scroll);
				gl.uniform1f(ptLoc.fluid, reduced ? 0 : state.fluid);
				gl.uniform1f(ptLoc.dpr, dpr);
				gl.uniform3fv(ptLoc.tint, state.tint);
				gl.uniform1f(ptLoc.paper, state.paper);
				gl.uniform1f(ptLoc.dim, state.dim);
				gl.drawArrays(gl.POINTS, 0, count);
				if (transit[2] > 0 && transit[2] < 1) {
					gl.useProgram(corona);
					gl.bindVertexArray(bgVao);
					gl.uniform2f(coronaRes, canvas.width, canvas.height);
					gl.uniform4fv(coronaPhase, transit);
					gl.blendFunc(
						gl.SRC_ALPHA,
						state.paper > 0.5 ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE,
					);
					gl.drawArraysInstanced(
						gl.TRIANGLE_STRIP,
						0,
						10,
						glW < 768 ? 700 : 1700,
					);
				}
				gl.bindVertexArray(null);
			}
			requestAnimationFrame(render);
		};
		requestAnimationFrame(render);
	}
}

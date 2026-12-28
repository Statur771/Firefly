// Persistent Hybrid Music Search + Streaming + Ambient Synth Engine for Statur
// - Online search & streaming via /api/music/* (NetEase / Meting / Audius / Deezer)
// - Native HTMLAudioElement for external streams (zero CORS-tainting silence)
// - Synced LRC lyric parsing, seekable progress bar, album art, and 3 built-in ambient soundscapes
// - Persists seamlessly across Astro ClientRouter transitions without cutout

import { type AudioTrack, audioConfig } from "@/config/audioConfig";

export interface OnlineTrack {
	id: string;
	songId: string;
	picId?: string;
	title: string;
	artist: string;
	album: string;
	cover: string;
	coverMirrors?: string[];
	duration: number;
	source: string;
	trial?: boolean;
	url: string;
	lrcUrl: string;
}

export type AudioTab = "featured" | "search" | "ambient";
export type ChannelKey = "lofi" | "ambient" | "piano" | "electronic";
export type SearchSource = "netease" | "joox" | "bilibili" | "audius";

export interface AudioStateSnapshot {
	playing: boolean;
	mode: "online" | "ambient";
	title: string;
	artist: string;
	album: string;
	cover: string;
	coverMirrors: string[];
	lyric: string;
	hasLyric: boolean;
}

export interface FolioAudioController {
	play: () => void;
	pause: () => void;
	toggle: () => void;
	next: () => void;
	prev: () => void;
	selectAmbient: (index: number, autoPlay?: boolean) => void;
	playOnline: (track: OnlineTrack, queue?: OnlineTrack[]) => void;
	searchMusic: (query: string, source?: string) => Promise<void>;
	openPanel: (tab?: AudioTab, channel?: ChannelKey) => void;
	openAndSearch: (query: string, source?: string) => void;
	playFeaturedChannel: (channel?: ChannelKey) => Promise<void>;
	setVolume: (vol: number) => void;
	seek: (ratio: number) => void;
	isPlaying: () => boolean;
	getState: () => AudioStateSnapshot;
}

declare global {
	interface Window {
		__folioAudio?: FolioAudioController;
	}
}

interface LrcLine {
	time: number;
	text: string;
}

const VOL_KEY = "statur-audio-vol";
const TRACK_KEY = "statur-audio-track";
const PREF_KEY = "statur-audio-pref";

const CHORDS: Record<"nocturne" | "rain" | "pulse", number[][]> = {
	nocturne: [
		[146.83, 220.0, 277.18, 329.63, 369.99],
		[123.47, 185.0, 220.0, 277.18, 329.63],
		[98.0, 146.83, 220.0, 246.94, 369.99],
		[110.0, 164.81, 220.0, 293.66, 329.63],
	],
	rain: [
		[130.81, 196.0, 246.94, 293.66, 329.63],
		[110.0, 164.81, 196.0, 246.94, 293.66],
		[87.31, 130.81, 164.81, 220.0, 261.63],
		[98.0, 146.83, 196.0, 246.94, 329.63],
	],
	pulse: [
		[82.41, 164.81, 196.0, 246.94, 369.99],
		[130.81, 196.0, 246.94, 329.63],
		[146.83, 220.0, 246.94, 369.99],
		[123.47, 185.0, 220.0, 293.66],
	],
};

const BELL_NOTES: Record<"nocturne" | "rain" | "pulse", number[]> = {
	nocturne: [587.33, 659.25, 739.99, 880.0, 1108.73, 1174.66],
	rain: [523.25, 587.33, 659.25, 783.99, 987.77],
	pulse: [329.63, 392.0, 493.88, 587.33, 739.99, 987.77],
};

function fmtTime(sec: number): string {
	if (!Number.isFinite(sec) || sec < 0) return "00:00";
	const m = Math.floor(sec / 60);
	const s = Math.floor(sec % 60);
	return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function parseLrc(raw: string): LrcLine[] {
	const lines: LrcLine[] = [];
	const re = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
	for (const row of raw.split(/\r?\n/)) {
		const times: number[] = [];
		let match: RegExpExecArray | null = re.exec(row);
		while (match) {
			const min = Number(match[1]);
			const sec = Number(match[2]);
			const frac = match[3]
				? Number(match[3].padEnd(3, "0")) / 1000
				: 0;
			times.push(min * 60 + sec + frac);
			match = re.exec(row);
		}
		re.lastIndex = 0;
		const text = row.replace(re, "").trim();
		if (text && times.length) {
			for (const t of times) lines.push({ time: t, text });
		}
	}
	lines.sort((a, b) => a.time - b.time);
	return lines;
}

if (!window.__folioAudio) {
	const ambientTracks: AudioTrack[] = audioConfig.tracks;
	let activeMode: "online" | "ambient" = "ambient";
	let ambientIdx = 0;
	let volume = audioConfig.defaultVolume;
	let playing = false;

	// Online search & curated free channel state
	let onlineQueue: OnlineTrack[] = [];
	let onlineIdx = -1;
	const channelCache = new Map<ChannelKey, OnlineTrack[]>();
	const channelInflight = new Map<ChannelKey, Promise<OnlineTrack[]>>();
	let activeChannel: ChannelKey = "lofi";
	let searchResults: OnlineTrack[] = [];
	let searchSource: SearchSource = "netease";
	let activeTab: AudioTab = "featured";
	let lrcLines: LrcLine[] = [];
	let activeLyric = "";
	let statusNotice = "";
	let consecutiveErrors = 0;

	try {
		const rawVol = localStorage.getItem(VOL_KEY);
		if (rawVol !== null && rawVol !== "") {
			const savedVol = Number(rawVol);
			if (!Number.isNaN(savedVol) && savedVol >= 0 && savedVol <= 1) {
				volume = savedVol;
			}
		}
		const savedId = localStorage.getItem(TRACK_KEY);
		const found = ambientTracks.findIndex((t) => t.id === savedId);
		if (found >= 0) ambientIdx = found;
	} catch {}

	// Native HTML5 Audio element for online MP3 / file playback (un-tainted, 100% CORS-safe)
	const streamAudio = new Audio();
	streamAudio.preload = "auto";
	streamAudio.volume = volume;

	// Web Audio API handles for built-in generative ambient soundscapes
	let ctx: AudioContext | null = null;
	let mixBus: GainNode | null = null;
	let masterGain: GainNode | null = null;
	let analyser: AnalyserNode | null = null;
	let delayNode: DelayNode | null = null;
	let padTimer = 0;
	let chimeTimer = 0;
	let chordStep = 0;
	let noiseSource: AudioBufferSourceNode | null = null;
	let noiseGain: GainNode | null = null;
	let activeOscs: OscillatorNode[] = [];

	let vizRaf = 0;
	let freqData: Uint8Array<ArrayBuffer> | null = null;

	function ensureContext(): AudioContext | null {
		if (ctx) {
			if (ctx.state === "suspended") void ctx.resume();
			return ctx;
		}
		try {
			const AudioCtor =
				window.AudioContext ||
				(window as unknown as { webkitAudioContext?: typeof AudioContext })
					.webkitAudioContext;
			if (!AudioCtor) return null;
			ctx = new AudioCtor();

			mixBus = ctx.createGain();
			mixBus.gain.value = 1;

			masterGain = ctx.createGain();
			masterGain.gain.value = 0.0001;

			analyser = ctx.createAnalyser();
			analyser.fftSize = 64;
			analyser.smoothingTimeConstant = 0.82;
			freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

			delayNode = ctx.createDelay(1.2);
			delayNode.delayTime.value = 0.42;
			const delayFeedback = ctx.createGain();
			delayFeedback.gain.value = 0.34;
			const delayFilter = ctx.createBiquadFilter();
			delayFilter.type = "lowpass";
			delayFilter.frequency.value = 1650;
			const delayWet = ctx.createGain();
			delayWet.gain.value = 0.28;

			delayNode.connect(delayFilter);
			delayFilter.connect(delayFeedback);
			delayFeedback.connect(delayNode);
			delayFilter.connect(delayWet);
			delayWet.connect(mixBus);

			mixBus.connect(analyser);
			mixBus.connect(masterGain);
			masterGain.connect(ctx.destination);
			return ctx;
		} catch {
			return null;
		}
	}

	function stopAmbientSynth() {
		clearInterval(padTimer);
		clearInterval(chimeTimer);
		padTimer = 0;
		chimeTimer = 0;

		if (noiseSource) {
			try {
				noiseSource.stop();
				noiseSource.disconnect();
			} catch {}
			noiseSource = null;
		}
		if (noiseGain) {
			try {
				noiseGain.disconnect();
			} catch {}
			noiseGain = null;
		}
		for (const osc of activeOscs) {
			try {
				osc.stop();
				osc.disconnect();
			} catch {}
		}
		activeOscs = [];
	}

	function triggerPadChord(preset: "nocturne" | "rain" | "pulse") {
		if (!ctx || !mixBus || !delayNode || !playing || activeMode !== "ambient") return;
		const list = CHORDS[preset];
		const chord = list[chordStep % list.length];
		chordStep++;

		const now = ctx.currentTime;
		const dur = preset === "pulse" ? 5.2 : 7.8;

		const filter = ctx.createBiquadFilter();
		filter.type = "lowpass";
		filter.frequency.setValueAtTime(
			preset === "rain" ? 720 : preset === "pulse" ? 960 : 880,
			now,
		);
		filter.frequency.linearRampToValueAtTime(
			preset === "rain" ? 1150 : 1420,
			now + dur * 0.45,
		);
		filter.frequency.linearRampToValueAtTime(640, now + dur);

		const voiceGain = ctx.createGain();
		voiceGain.gain.setValueAtTime(0.0001, now);
		voiceGain.gain.linearRampToValueAtTime(0.16 / Math.sqrt(chord.length), now + 1.8);
		voiceGain.gain.setValueAtTime(0.14 / Math.sqrt(chord.length), now + dur - 2.1);
		voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.4);

		filter.connect(voiceGain);
		voiceGain.connect(mixBus);
		voiceGain.connect(delayNode);

		for (const freq of chord) {
			const osc = ctx.createOscillator();
			osc.type = preset === "pulse" ? "triangle" : "sine";
			osc.frequency.setValueAtTime(freq, now);
			osc.detune.setValueAtTime((Math.random() - 0.5) * 9, now);
			osc.connect(filter);
			osc.start(now);
			osc.stop(now + dur + 0.5);
			activeOscs.push(osc);
			osc.onended = () => {
				activeOscs = activeOscs.filter((o) => o !== osc);
			};
		}
	}

	function triggerCrystalNote(preset: "nocturne" | "rain" | "pulse") {
		if (!ctx || !mixBus || !delayNode || !playing || activeMode !== "ambient") return;
		if (preset !== "pulse" && Math.random() < 0.34) return;
		const notes = BELL_NOTES[preset];
		const freq = notes[Math.floor(Math.random() * notes.length)];
		const now = ctx.currentTime;
		const dur = preset === "pulse" ? 0.95 : 2.3;

		const osc = ctx.createOscillator();
		osc.type = "sine";
		osc.frequency.setValueAtTime(freq, now);

		const g = ctx.createGain();
		g.gain.setValueAtTime(0.0001, now);
		g.gain.linearRampToValueAtTime(preset === "pulse" ? 0.08 : 0.072, now + 0.03);
		g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

		osc.connect(g);
		g.connect(mixBus);
		g.connect(delayNode);
		osc.start(now);
		osc.stop(now + dur + 0.05);
		activeOscs.push(osc);
		osc.onended = () => {
			activeOscs = activeOscs.filter((o) => o !== osc);
		};
	}

	function startRainBed() {
		if (!ctx || !mixBus) return;
		const bufLen = ctx.sampleRate * 3;
		const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
		const data = buf.getChannelData(0);
		let b0 = 0;
		let b1 = 0;
		let b2 = 0;
		for (let i = 0; i < bufLen; i++) {
			const white = Math.random() * 2 - 1;
			b0 = 0.99765 * b0 + white * 0.099046;
			b1 = 0.963 * b1 + white * 0.2965164;
			b2 = 0.57 * b2 + white * 1.0526913;
			data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.045;
		}
		const src = ctx.createBufferSource();
		src.buffer = buf;
		src.loop = true;

		const bp = ctx.createBiquadFilter();
		bp.type = "bandpass";
		bp.frequency.value = 1100;
		bp.Q.value = 0.65;

		const g = ctx.createGain();
		g.gain.value = 0.32;

		src.connect(bp);
		bp.connect(g);
		g.connect(mixBus);
		src.start();
		noiseSource = src;
		noiseGain = g;
	}

	function startAmbientPlayback() {
		streamAudio.pause();
		activeMode = "ambient";
		lrcLines = [];
		activeLyric = "";
		statusNotice = "";

		const track = ambientTracks[ambientIdx];
		if (!track) return;

		if (track.mode === "file" && track.src) {
			stopAmbientSynth();
			streamAudio.loop = true;
			streamAudio.src = track.src;
			streamAudio.volume = volume;
			void streamAudio.play().catch(() => {});
			return;
		}

		const c = ensureContext();
		if (!c || !masterGain || !mixBus) return;
		stopAmbientSynth();

		const now = c.currentTime;
		masterGain.gain.cancelScheduledValues(now);
		masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
		masterGain.gain.linearRampToValueAtTime(Math.max(0.001, volume), now + 0.55);

		const preset = track.preset || "nocturne";
		chordStep = 0;
		triggerPadChord(preset);
		if (preset === "rain") startRainBed();
		padTimer = window.setInterval(
			() => triggerPadChord(preset),
			preset === "pulse" ? 4400 : 6600,
		);
		chimeTimer = window.setInterval(
			() => triggerCrystalNote(preset),
			preset === "pulse" ? 560 : 1850,
		);
	}

	async function fetchLyric(track: OnlineTrack) {
		lrcLines = [];
		activeLyric = "";
		if (!track.lrcUrl) {
			syncAudioUI();
			return;
		}
		try {
			let rawLrc = "";
			const res = await fetch(track.lrcUrl);
			if (res.ok) {
				const ct = res.headers.get("content-type") || "";
				if (ct.includes("json")) {
					const d = (await res.json()) as { lrc?: string };
					rawLrc = d.lrc || "";
				} else {
					rawLrc = await res.text();
				}
			} else if (track.source === "netease" && track.songId) {
				const direct = await fetch(
					`https://api.injahow.cn/meting/?server=netease&type=lrc&id=${encodeURIComponent(track.songId)}`,
				);
				if (direct.ok) rawLrc = await direct.text();
			}
			// Guard against stale response if user switched track
			if (onlineQueue[onlineIdx]?.id !== track.id) return;
			lrcLines = parseLrc(rawLrc);
			activeLyric = lrcLines[0]?.text || "";
			syncAudioUI();
		} catch {}
	}

	async function fetchLazyGdCover(track: OnlineTrack) {
		if (track.cover || !track.picId) return;
		if (track.source !== "joox" && track.source !== "bilibili" && track.source !== "netease") {
			return;
		}
		try {
			const res = await fetch(
				`/api/music/gdpic?source=${encodeURIComponent(track.source)}&id=${encodeURIComponent(track.picId)}`,
			);
			if (!res.ok) return;
			const data = (await res.json()) as { url?: string };
			if (data.url) {
				track.cover = data.url;
				if (onlineQueue[onlineIdx]?.id === track.id) {
					syncAudioUI();
				}
			}
		} catch {}
	}

	function startOnlinePlayback(track: OnlineTrack) {
		stopAmbientSynth();
		activeMode = "online";
		statusNotice = "正在连接音源…";
		lrcLines = [];
		activeLyric = "";

		streamAudio.loop = false;
		streamAudio.src = track.url;
		streamAudio.volume = volume;
		void streamAudio.play().catch(() => {
			statusNotice = "请点击 PLAY 开始播放";
			syncAudioUI();
		});
		void fetchLyric(track);
		void fetchLazyGdCover(track);
		syncAudioUI();
	}

	function getState(): AudioStateSnapshot {
		if (activeMode === "online" && onlineQueue[onlineIdx]) {
			const t = onlineQueue[onlineIdx];
			const fallbackLine = t.trial
				? `${t.album || "华语网易云"} · 试听片段`
				: `${t.album || "Full Track"} · 免费完整音轨`;
			return {
				playing,
				mode: "online",
				title: t.title,
				artist: t.artist,
				album: t.album,
				cover: t.cover,
				coverMirrors: t.coverMirrors || [],
				lyric: activeLyric || statusNotice || fallbackLine,
				hasLyric: Boolean(activeLyric),
			};
		}
		const amb = ambientTracks[ambientIdx] || ambientTracks[0];
		return {
			playing,
			mode: "ambient",
			title: `${amb.code} // ${amb.title}`,
			artist: amb.subtitle,
			album: "氛围音景",
			cover: "",
			coverMirrors: [],
			lyric: playing ? "环境音景实时合成中" : "已暂停 · 可搜歌或播放氛围音景",
			hasLyric: false,
		};
	}

	function attachMirrorFallback(
		img: HTMLImageElement,
		mirrors: string[] | undefined,
		onExhausted: () => void,
	) {
		const queue = Array.isArray(mirrors) ? [...mirrors] : [];
		img.onerror = () => {
			const next = queue.shift();
			if (next) {
				img.src = next;
			} else {
				img.onerror = null;
				onExhausted();
			}
		};
	}

	function updateSeekBar() {
		const seekEl = document.querySelector<HTMLInputElement>("#f-audio-seek");
		const curEl = document.querySelector<HTMLElement>("#f-audio-cur");
		const durEl = document.querySelector<HTMLElement>("#f-audio-dur");
		const seekRow = document.querySelector<HTMLElement>("#f-audio-seek-row");
		if (!seekEl || !curEl || !durEl || !seekRow) return;

		if (activeMode === "online") {
			seekRow.hidden = false;
			const dur =
				Number.isFinite(streamAudio.duration) && streamAudio.duration > 0
					? streamAudio.duration
					: onlineQueue[onlineIdx]?.duration || 0;
			const cur = streamAudio.currentTime || 0;
			curEl.textContent = fmtTime(cur);
			durEl.textContent = dur > 0 ? fmtTime(dur) : "--:--";
			seekEl.value = dur > 0 ? String(Math.round((cur / dur) * 1000)) : "0";
		} else {
			seekRow.hidden = true;
		}
	}

	function drawVisualizer() {
		vizRaf = 0;
		const canvas = document.querySelector<HTMLCanvasElement>("#f-audio-viz");
		const panel = document.querySelector<HTMLElement>("#folio-audio-panel");
		if (!canvas || !panel || panel.hidden) return;
		const c2d = canvas.getContext("2d");
		if (!c2d) return;

		const w = canvas.width;
		const h = canvas.height;
		c2d.clearRect(0, 0, w, h);

		const style = getComputedStyle(document.documentElement);
		const amber = style.getPropertyValue("--f-amber").trim() || "#ddb788";
		const sky = style.getPropertyValue("--f-sky").trim() || "#8da8bd";

		const bars = 20;
		const gap = 3;
		const bw = Math.max(2, (w - gap * (bars - 1)) / bars);

		if (activeMode === "ambient" && analyser && freqData && playing) {
			analyser.getByteFrequencyData(freqData);
		}
		const t = performance.now() * 0.005;

		for (let i = 0; i < bars; i++) {
			let raw = 0.08;
			if (playing && volume > 0) {
				if (activeMode === "ambient" && freqData) {
					const bin = freqData[Math.min(freqData.length - 1, i)] / 255;
					raw = Math.min(1, bin * 1.65 + 0.08);
				} else {
					const wave =
						0.45 +
						0.32 * Math.sin(t * 1.6 + i * 0.55) +
						0.23 * Math.cos(t * 2.7 - i * 0.85);
					raw = Math.min(1, Math.max(0.14, wave));
				}
			}
			const barH = Math.max(3, raw * (h - 4));
			c2d.fillStyle = i % 3 === 0 ? amber : sky;
			c2d.globalAlpha = playing && volume > 0 ? 0.58 + raw * 0.42 : 0.26;
			c2d.fillRect(i * (bw + gap), h - barH, bw, barH);
		}
		c2d.globalAlpha = 1;

		if (playing && !panel.hidden) {
			vizRaf = requestAnimationFrame(drawVisualizer);
		}
	}

	function syncAudioUI() {
		const snap = getState();
		document.documentElement.classList.toggle("audio-on", playing);

		document.querySelectorAll<HTMLButtonElement>("[data-audio-toggle]").forEach((btn) => {
			btn.setAttribute("aria-pressed", String(playing));
			btn.setAttribute(
				"aria-label",
				playing ? "暂停音乐（M）" : "播放音乐（M）",
			);
		});

		const titleEl = document.querySelector<HTMLElement>("#f-audio-title");
		const subEl = document.querySelector<HTMLElement>("#f-audio-sub");
		const lyricEl = document.querySelector<HTMLElement>("#f-audio-lyric");
		const coverEl = document.querySelector<HTMLImageElement>("#f-audio-cover");
		const coverWrap = document.querySelector<HTMLElement>("#f-audio-cover-wrap");
		const footLabel = document.querySelector<HTMLElement>("#f-footer-audio-label");
		const playBtn = document.querySelector<HTMLButtonElement>("#f-audio-play");
		const volInput = document.querySelector<HTMLInputElement>("#f-audio-vol");
		const volPct = document.querySelector<HTMLElement>("#f-audio-vol-pct");

		if (titleEl) titleEl.textContent = snap.title;
		if (subEl) subEl.textContent = snap.artist;
		if (lyricEl) lyricEl.textContent = snap.lyric;
		if (coverEl && coverWrap) {
			if (snap.cover) {
				if (coverEl.dataset.primarySrc !== snap.cover) {
					coverEl.dataset.primarySrc = snap.cover;
					attachMirrorFallback(coverEl, snap.coverMirrors, () => {
						coverEl.hidden = true;
						coverWrap.classList.remove("has-cover");
					});
					coverEl.src = snap.cover;
				}
				coverEl.hidden = false;
				coverWrap.classList.add("has-cover");
			} else {
				coverEl.dataset.primarySrc = "";
				coverEl.hidden = true;
				coverWrap.classList.remove("has-cover");
			}
		}
		if (footLabel) {
			footLabel.textContent = playing
				? `♪ ${snap.title.replace(/^\d+\s*\/\/\s*/, "").slice(0, 18)}`
				: "♪ MUSIC OFF";
		}
		if (playBtn) playBtn.textContent = playing ? "PAUSE ❚❚" : "PLAY ▶";
		if (volInput) volInput.value = String(Math.round(volume * 100));
		if (volPct) volPct.textContent = `${Math.round(volume * 100)}%`;

		document.querySelectorAll<HTMLButtonElement>("[data-track-idx]").forEach((el) => {
			el.classList.toggle(
				"is-active",
				activeMode === "ambient" && Number(el.dataset.trackIdx) === ambientIdx,
			);
		});

		const activeId = activeMode === "online" ? onlineQueue[onlineIdx]?.id : "";
		document.querySelectorAll<HTMLButtonElement>("[data-online-id]").forEach((el) => {
			el.classList.toggle("is-active", !!activeId && el.dataset.onlineId === activeId);
		});

		updateSeekBar();
		cancelAnimationFrame(vizRaf);
		drawVisualizer();
		window.dispatchEvent(new CustomEvent("folio-audio-change", { detail: snap }));
	}

	// Render searchable / hot online tracks into a list container
	function renderOnlineList(container: HTMLElement | null, list: OnlineTrack[], emptyMsg: string) {
		if (!container) return;
		container.innerHTML = "";
		if (!list.length) {
			const empty = document.createElement("div");
			empty.className = "f-music-empty f-mono";
			empty.textContent = emptyMsg;
			container.append(empty);
			return;
		}
		const activeId = activeMode === "online" ? onlineQueue[onlineIdx]?.id : "";
		for (const track of list) {
			const btn = document.createElement("button");
			btn.type = "button";
			btn.className = `f-music-row${track.id === activeId ? " is-active" : ""}`;
			btn.dataset.onlineId = track.id;

			const thumb = document.createElement("span");
			thumb.className = "f-music-thumb";
			if (track.cover) {
				const img = document.createElement("img");
				attachMirrorFallback(img, track.coverMirrors, () => {
					img.remove();
					thumb.textContent = "♪";
				});
				img.src = track.cover;
				img.alt = "";
				img.loading = "lazy";
				thumb.append(img);
			} else {
				thumb.textContent = "♪";
			}

			const meta = document.createElement("span");
			meta.className = "f-music-meta";
			const name = document.createElement("strong");
			name.textContent = track.title;
			const sub = document.createElement("small");
			sub.textContent = `${track.artist}${track.trial ? " · 试听" : ""}`;
			meta.append(name, sub);

			const dur = document.createElement("span");
			dur.className = "f-music-dur f-mono";
			dur.textContent = track.duration > 0 ? fmtTime(track.duration) : "▶";

			btn.append(thumb, meta, dur);
			btn.addEventListener("click", () => {
				controller.playOnline(track, list);
			});
			container.append(btn);
		}
	}

	async function loadFeaturedChannel(cat: ChannelKey = activeChannel): Promise<OnlineTrack[]> {
		activeChannel = cat;
		document.querySelectorAll<HTMLButtonElement>("[data-channel-cat]").forEach((b) => {
			b.setAttribute("aria-pressed", String(b.dataset.channelCat === cat));
		});
		const box = document.querySelector<HTMLElement>("#f-music-featured-list");
		const cached = channelCache.get(cat);
		if (cached && cached.length) {
			renderOnlineList(box, cached, "暂无推荐曲目");
			return cached;
		}
		const existing = channelInflight.get(cat);
		if (existing) {
			if (box) {
				box.innerHTML = `<div class="f-music-empty f-mono">LOADING FREE FULL TRACKS...</div>`;
			}
			const list = await existing;
			if (activeChannel === cat) {
				renderOnlineList(box, list, "暂未获取到该频道曲目，可切换其他频道或氛围音景");
			}
			return list;
		}
		if (box) {
			box.innerHTML = `<div class="f-music-empty f-mono">LOADING FREE FULL TRACKS...</div>`;
		}
		const task = (async (): Promise<OnlineTrack[]> => {
			try {
				let tracks: OnlineTrack[] = [];
				const res = await fetch(`/api/music/channel?cat=${encodeURIComponent(cat)}`);
				if (res.ok && (res.headers.get("content-type") || "").includes("json")) {
					const data = (await res.json()) as { tracks?: OnlineTrack[] };
					tracks = data.tracks || [];
				}
				if (!tracks.length) {
					const fallbackQuery =
						cat === "ambient"
							? "ambient space"
							: cat === "piano"
								? "piano instrumental"
								: cat === "electronic"
									? "electronic chill"
									: "lofi chill";
					const direct = await fetch(
						`https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(fallbackQuery)}&limit=24`,
					);
					if (direct.ok) {
						const data = (await direct.json()) as {
							data?: {
								id: string;
								title: string;
								duration?: number;
								genre?: string;
								is_streamable?: boolean;
								is_stream_gated?: boolean;
								user?: { name?: string };
								artwork?: { "480x480"?: string; "150x150"?: string; mirrors?: string[] };
							}[];
						};
						tracks = (data.data || [])
							.filter(
								(t) =>
									t.is_streamable !== false &&
									!t.is_stream_gated &&
									(t.duration || 0) >= 45 &&
									(t.duration || 0) <= 600,
							)
							.slice(0, 16)
							.map((t) => ({
								id: `au-${t.id}`,
								songId: t.id,
								title: t.title,
								artist: t.user?.name || "Independent",
								album: t.genre || "Full Track",
								cover: t.artwork?.["480x480"] || t.artwork?.["150x150"] || "",
								duration: t.duration || 0,
								source: "audius",
								trial: false,
								url: `https://api.audius.co/v1/tracks/${encodeURIComponent(t.id)}/stream`,
								lrcUrl: "",
							}));
					}
				}
				if (tracks.length) channelCache.set(cat, tracks);
				return tracks;
			} catch {
				return [];
			} finally {
				channelInflight.delete(cat);
			}
		})();

		channelInflight.set(cat, task);
		const tracks = await task;
		if (activeChannel === cat) {
			renderOnlineList(
				box,
				tracks,
				tracks.length ? "" : "暂未获取到该频道曲目，可切换其他频道或氛围音景",
			);
		}
		return tracks;
	}

	async function performSearch(query: string, source: SearchSource = searchSource) {
		const q = query.trim();
		const box = document.querySelector<HTMLElement>("#f-music-results");
		if (!q) {
			renderOnlineList(box, [], "输入歌名、歌手或风格（如 邓紫棋 / 周杰伦 / lofi）");
			return;
		}
		if (box) {
			box.innerHTML = `<div class="f-music-empty f-mono">SEARCHING "${q}"...</div>`;
		}
		try {
			let tracks: OnlineTrack[] = [];
			let isBusy = false;
			const res = await fetch(
				`/api/music/search?q=${encodeURIComponent(q)}&source=${encodeURIComponent(source)}`,
			);
			if (res.ok && (res.headers.get("content-type") || "").includes("json")) {
				const data = (await res.json()) as { tracks?: OnlineTrack[]; busy?: boolean };
				tracks = data.tracks || [];
				isBusy = Boolean(data.busy);
			} else {
				// Direct CORS fallback for static local preview (Audius public REST API)
				const au = await fetch(
					`https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(q)}&limit=12`,
				);
				if (au.ok) {
					const data = (await au.json()) as {
						data?: {
							id: string;
							title: string;
							duration?: number;
							genre?: string;
							user?: { name?: string };
							artwork?: { "480x480"?: string; "150x150"?: string };
						}[];
					};
					tracks = (data.data || []).map((t) => ({
						id: `au-${t.id}`,
						songId: t.id,
						title: t.title,
						artist: t.user?.name || "Independent",
						album: t.genre || "Audius",
						cover: t.artwork?.["480x480"] || t.artwork?.["150x150"] || "",
						duration: t.duration || 0,
						source: "audius",
						trial: false,
						url: `https://api.audius.co/v1/tracks/${encodeURIComponent(t.id)}/stream`,
						lrcUrl: "",
					}));
				}
			}
			searchResults = tracks;
			const emptyHint = isBusy
				? "GD音乐台公益服当前繁忙（503/限频），请稍后再试或切换其他音源"
				: `未找到「${q}」相关曲目，可切换曲库源再试`;
			renderOnlineList(box, searchResults, emptyHint);
		} catch {
			renderOnlineList(box, [], "搜索失败，请检查网络或切换曲库源");
		}
	}

	// Native <audio> events
	streamAudio.addEventListener("playing", () => {
		consecutiveErrors = 0;
		statusNotice = "";
		if (!playing) playing = true;
		syncAudioUI();
	});

	streamAudio.addEventListener("timeupdate", () => {
		if (activeMode !== "online") return;
		updateSeekBar();
		if (lrcLines.length) {
			const cur = streamAudio.currentTime;
			let idx = 0;
			for (let i = 0; i < lrcLines.length; i++) {
				if (lrcLines[i].time <= cur + 0.15) idx = i;
				else break;
			}
			const nextLine = lrcLines[idx]?.text || "";
			if (nextLine !== activeLyric) {
				activeLyric = nextLine;
				const lyricEl = document.querySelector<HTMLElement>("#f-audio-lyric");
				if (lyricEl) lyricEl.textContent = activeLyric;
				window.dispatchEvent(new CustomEvent("folio-audio-change", { detail: getState() }));
			}
		}
	});

	streamAudio.addEventListener("ended", () => {
		if (activeMode === "online" && onlineQueue.length > 1) {
			controller.next();
		} else {
			playing = false;
			syncAudioUI();
		}
	});

	streamAudio.addEventListener("error", () => {
		if (activeMode !== "online" || !playing) return;
		consecutiveErrors++;
		const cur = onlineQueue[onlineIdx];
		statusNotice =
			cur && cur.source !== "audius"
				? "GD 音源当前繁忙或暂不可播，可稍后重试或切其他源"
				: "该曲目暂不可播，正在尝试下一首";
		syncAudioUI();
		if (onlineQueue.length > 1 && consecutiveErrors < 2 && cur?.source === "audius") {
			window.setTimeout(() => {
				if (playing && activeMode === "online") controller.next();
			}, 900);
		} else {
			playing = false;
			syncAudioUI();
		}
	});

	function setTab(tab: AudioTab, channel?: ChannelKey) {
		activeTab = tab;
		if (channel) activeChannel = channel;
		document.querySelectorAll<HTMLButtonElement>("[data-audio-tab]").forEach((btn) => {
			btn.setAttribute("aria-selected", String(btn.dataset.audioTab === tab));
		});
		document.querySelectorAll<HTMLElement>("[data-audio-pane]").forEach((pane) => {
			pane.hidden = pane.dataset.audioPane !== tab;
		});
		if (tab === "featured" && panel && !panel.hidden) {
			void loadFeaturedChannel(channel || activeChannel);
		}
	}

	const panel = document.querySelector<HTMLElement>("#folio-audio-panel");
	function setPanel(open: boolean, tab?: AudioTab, channel?: ChannelKey) {
		if (!panel) return;
		panel.hidden = !open;
		document.querySelectorAll<HTMLButtonElement>("[data-audio-panel-toggle]").forEach((btn) => {
			btn.setAttribute("aria-expanded", String(open));
		});
		if (tab) {
			setTab(tab, channel);
		} else if (open && activeTab === "featured") {
			void loadFeaturedChannel(channel || activeChannel);
		}
		if (open) {
			drawVisualizer();
		} else {
			cancelAnimationFrame(vizRaf);
		}
	}

	const controller: FolioAudioController = {
		play() {
			if (playing) return;
			playing = true;
			try {
				localStorage.setItem(PREF_KEY, "on");
			} catch {}
			if (activeMode === "online" && onlineQueue[onlineIdx]) {
				if (streamAudio.src) void streamAudio.play().catch(() => {});
				else startOnlinePlayback(onlineQueue[onlineIdx]);
			} else {
				startAmbientPlayback();
			}
			syncAudioUI();
		},
		pause() {
			if (!playing) return;
			playing = false;
			try {
				localStorage.setItem(PREF_KEY, "off");
			} catch {}
			if (activeMode === "online") {
				streamAudio.pause();
			} else if (ctx && masterGain) {
				const now = ctx.currentTime;
				masterGain.gain.cancelScheduledValues(now);
				masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
				masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.35);
				window.setTimeout(() => {
					if (!playing) stopAmbientSynth();
				}, 380);
			} else {
				stopAmbientSynth();
			}
			syncAudioUI();
		},
		toggle() {
			if (playing) controller.pause();
			else controller.play();
		},
		next() {
			if (activeMode === "online" && onlineQueue.length) {
				onlineIdx = (onlineIdx + 1) % onlineQueue.length;
				playing = true;
				startOnlinePlayback(onlineQueue[onlineIdx]);
			} else {
				controller.selectAmbient((ambientIdx + 1) % ambientTracks.length, true);
			}
		},
		prev() {
			if (activeMode === "online" && onlineQueue.length) {
				onlineIdx = (onlineIdx - 1 + onlineQueue.length) % onlineQueue.length;
				playing = true;
				startOnlinePlayback(onlineQueue[onlineIdx]);
			} else {
				controller.selectAmbient(
					(ambientIdx - 1 + ambientTracks.length) % ambientTracks.length,
					true,
				);
			}
		},
		selectAmbient(index: number, autoPlay = true) {
			ambientIdx = ((index % ambientTracks.length) + ambientTracks.length) % ambientTracks.length;
			try {
				localStorage.setItem(TRACK_KEY, ambientTracks[ambientIdx].id);
			} catch {}
			activeMode = "ambient";
			if (autoPlay) {
				playing = true;
				try {
					localStorage.setItem(PREF_KEY, "on");
				} catch {}
				startAmbientPlayback();
			} else if (playing) {
				startAmbientPlayback();
			}
			syncAudioUI();
		},
		playOnline(track: OnlineTrack, queue?: OnlineTrack[]) {
			if (queue && queue.length) {
				onlineQueue = [...queue];
				onlineIdx = onlineQueue.findIndex((t) => t.id === track.id);
				if (onlineIdx < 0) {
					onlineQueue.unshift(track);
					onlineIdx = 0;
				}
			} else {
				onlineQueue = [track];
				onlineIdx = 0;
			}
			consecutiveErrors = 0;
			playing = true;
			try {
				localStorage.setItem(PREF_KEY, "on");
			} catch {}
			startOnlinePlayback(track);
		},
		async searchMusic(query: string, source?: string) {
			if (
				source === "netease" ||
				source === "joox" ||
				source === "bilibili" ||
				source === "audius"
			) {
				searchSource = source;
				document.querySelectorAll<HTMLButtonElement>("[data-music-source]").forEach((b) => {
					b.setAttribute("aria-pressed", String(b.dataset.musicSource === searchSource));
				});
			}
			await performSearch(query, searchSource);
		},
		openPanel(tab?: AudioTab, channel?: ChannelKey) {
			setPanel(true, tab, channel);
		},
		openAndSearch(query: string, source?: string) {
			setPanel(true, "search");
			const input = document.querySelector<HTMLInputElement>("#f-music-input");
			if (input) input.value = query;
			const hasCjk = /[\u4e00-\u9fff]/.test(query);
			const autoSource = source || (hasCjk ? "netease" : "audius");
			void controller.searchMusic(query, autoSource);
		},
		async playFeaturedChannel(channel: ChannelKey = activeChannel) {
			const list = await loadFeaturedChannel(channel);
			if (list.length) {
				controller.playOnline(list[0], list);
			} else {
				controller.selectAmbient(0, true);
			}
		},
		setVolume(vol: number) {
			volume = Math.min(1, Math.max(0, vol));
			streamAudio.volume = volume;
			try {
				localStorage.setItem(VOL_KEY, String(volume));
			} catch {}
			if (ctx && masterGain && playing && activeMode === "ambient") {
				masterGain.gain.setTargetAtTime(Math.max(0.001, volume), ctx.currentTime, 0.08);
			}
			syncAudioUI();
		},
		seek(ratio: number) {
			if (activeMode !== "online") return;
			const dur = streamAudio.duration;
			if (Number.isFinite(dur) && dur > 0) {
				streamAudio.currentTime = Math.min(dur, Math.max(0, ratio * dur));
				updateSeekBar();
			}
		},
		isPlaying() {
			return playing;
		},
		getState,
	};

	window.__folioAudio = controller;

	// Bind Persistent Audio Console UI Controls
	document.querySelectorAll<HTMLButtonElement>("[data-audio-toggle]").forEach((btn) => {
		btn.addEventListener("click", () => controller.toggle());
	});
	document.querySelectorAll<HTMLButtonElement>("[data-audio-panel-toggle]").forEach((btn) => {
		btn.addEventListener("click", (e) => {
			e.stopPropagation();
			setPanel(Boolean(panel?.hidden));
		});
	});
	document.querySelector("#f-audio-play")?.addEventListener("click", () => controller.toggle());
	document.querySelector("#f-audio-prev")?.addEventListener("click", () => controller.prev());
	document.querySelector("#f-audio-next")?.addEventListener("click", () => controller.next());
	document.querySelector("#f-audio-close")?.addEventListener("click", () => setPanel(false));

	document.querySelector<HTMLInputElement>("#f-audio-vol")?.addEventListener("input", (e) => {
		controller.setVolume(Number((e.target as HTMLInputElement).value) / 100);
	});
	document.querySelector<HTMLInputElement>("#f-audio-seek")?.addEventListener("input", (e) => {
		controller.seek(Number((e.target as HTMLInputElement).value) / 1000);
	});

	document.querySelectorAll<HTMLButtonElement>("[data-audio-tab]").forEach((btn) => {
		btn.addEventListener("click", () => {
			const t = btn.dataset.audioTab as AudioTab;
			if (t) setTab(t);
		});
	});

	document.querySelectorAll<HTMLButtonElement>("[data-channel-cat]").forEach((btn) => {
		btn.addEventListener("click", () => {
			const cat = btn.dataset.channelCat as ChannelKey;
			if (cat) void loadFeaturedChannel(cat);
		});
	});

	document.querySelectorAll<HTMLButtonElement>("[data-music-source]").forEach((btn) => {
		btn.addEventListener("click", () => {
			const s = btn.dataset.musicSource;
			if (s !== "netease" && s !== "joox" && s !== "bilibili" && s !== "audius") return;
			searchSource = s;
			document.querySelectorAll<HTMLButtonElement>("[data-music-source]").forEach((b) => {
				b.setAttribute("aria-pressed", String(b.dataset.musicSource === searchSource));
			});
			const q = document.querySelector<HTMLInputElement>("#f-music-input")?.value.trim();
			if (q) void performSearch(q, searchSource);
		});
	});

	const searchForm = document.querySelector<HTMLFormElement>("#f-music-form");
	const searchInput = document.querySelector<HTMLInputElement>("#f-music-input");
	searchForm?.addEventListener("submit", (e) => {
		e.preventDefault();
		void performSearch(searchInput?.value || "", searchSource);
	});

	document.querySelectorAll<HTMLButtonElement>("[data-music-chip]").forEach((btn) => {
		btn.addEventListener("click", () => {
			const q = btn.dataset.musicChip || "";
			const src = btn.dataset.chipSource as SearchSource | undefined;
			if (searchInput) searchInput.value = q;
			if (src) {
				searchSource = src;
				document.querySelectorAll<HTMLButtonElement>("[data-music-source]").forEach((b) => {
					b.setAttribute("aria-pressed", String(b.dataset.musicSource === searchSource));
				});
			}
			void performSearch(q, searchSource);
		});
	});

	document.querySelectorAll<HTMLButtonElement>("[data-track-idx]").forEach((btn) => {
		btn.addEventListener("click", () => {
			controller.selectAmbient(Number(btn.dataset.trackIdx), true);
		});
	});

	document.addEventListener("click", (e) => {
		if (!panel || panel.hidden) return;
		const target = e.target as Element | null;
		if (
			target?.closest("#folio-audio-panel") ||
			target?.closest("[data-audio-panel-toggle]") ||
			target?.closest("[data-open-music]")
		)
			return;
		setPanel(false);
	});

	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape" && panel && !panel.hidden) {
			setPanel(false);
			return;
		}
		const typing = !!(e.target as Element)?.closest("input,textarea,[contenteditable]");
		if (
			typing ||
			document.querySelector("dialog[open]") ||
			document.documentElement.dataset.boot === "active" ||
			e.ctrlKey ||
			e.metaKey ||
			e.altKey
		)
			return;
		if (e.key.toLowerCase() === "m") {
			controller.toggle();
		}
	});

	setTab("featured");
	syncAudioUI();
}

export interface AudioTrack {
	id: string;
	code: string;
	title: string;
	subtitle: string;
	mode: "synth" | "file";
	/** Built-in generative soundscape preset when mode === "synth" */
	preset?: "nocturne" | "rain" | "pulse";
	/** Put custom .mp3 / .ogg / .m4a files in public/audio/ and set mode: "file" */
	src?: string;
}

export const audioConfig: {
	defaultVolume: number;
	tracks: AudioTrack[];
} = {
	defaultVolume: 0.36,
	tracks: [
		{
			id: "nocturne",
			code: "01",
			title: "ORBITAL NOCTURNE",
			subtitle: "深空夜曲 · 环境和弦",
			mode: "synth",
			preset: "nocturne",
		},
		{
			id: "rain",
			code: "02",
			title: "ARCHIVAL RAIN",
			subtitle: "石纸微雨 · 专注阅读",
			mode: "synth",
			preset: "rain",
		},
		{
			id: "pulse",
			code: "03",
			title: "CLEANROOM PULSE",
			subtitle: "洁净室脉冲 · 空间琶音",
			mode: "synth",
			preset: "pulse",
		},
		// 如需添加自己的 MP3，把文件放到 public/audio/ 后取消下面注释即可：
		// {
		// 	id: "custom-01",
		// 	code: "04",
		// 	title: "MY TRACK",
		// 	subtitle: "自定义曲目",
		// 	mode: "file",
		// 	src: "/audio/my-track.mp3",
		// },
	],
};

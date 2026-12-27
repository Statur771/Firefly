---
title: 你好，世界！这里是 Statur
published: 2026-12-26T14:31:50+08:00
category: 技术笔记
tags: [建站, Astro, Cloudflare]
image: /folio/hero_helical_spine.webp
description: 从一个域名到海边的小站，聊聊这篇文章是怎么出现在你眼前的。
---

欢迎来到 Statur。你看到的这篇文章，在电脑里只是一个名叫 `hello-statur.md` 的文本文件。它从本地走到浏览器，中间要经过几站。

## 一个名字，两个地址

这个站的域名是 `statur.top`，在 Spaceship 注册。博客的地址是 `blog.statur.top`。前面的 `blog` 是子域名，给博客单独留个位置，以后有了别的小项目，也可以给它们取自己的名字。

这个地址交给 Cloudflare 管理。打开博客时，浏览器请求的页面来自名为 Firefly 的 Worker。

## 从一份 Markdown 开始

文章开头有一小段信息。比如，当前这一篇的标题、日期和分类是这样写的：

```yaml
title: 你好，世界！这里是 Statur
published: 2026-12-26
category: 技术笔记
```

首页卡片、归档和订阅源都从同一个文件里取标题。改一次标题，下一次生成网站时，这几个地方就会一起更新。

## 把文字变成网页

本站从 [Firefly](https://github.com/CuteLeaf/Firefly) 起步。Astro 负责把 Markdown 和页面布局组合起来，生成能直接打开的 HTML。提交到 GitHub 主分支后，Cloudflare 会运行构建命令，再把生成的静态文件部署出去。

从桌面上的文件，到你正在读的这一页，整个过程里最值得花时间的，大概还是写下第一句话。

如果你也想试试，可以从[这个搭建博客的视频](https://www.bilibili.com/video/BV1hX9XBKEhm/)开始。

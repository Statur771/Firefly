# Statur 博客维护

博客源码位于 Statur771/Firefly，生产分支为 master。两个域名共用同一个网站，文章规范链接和 RSS 使用 https://blog.statur.top/ 。

## 写文章

在项目根目录运行 `pnpm new-post my-note`，然后编辑 `src/content/posts/my-note.md`。文件名会出现在网址里，推荐用简短的英文和连字符。示例文章可以参考 `src/content/posts/hello-statur.md`。

- title 为文章标题，published 为发布日期，description 为首页摘要。
- category 填一个分类，tags 可填写多个标签。
- image 可以写 `/pixel/desk.webp`，对应 `public/pixel/desk.webp`，也可填写文章旁的相对图片路径。
- draft 设为 true 时，生产构建会跳过该文章。公开仓库中请勿提交私密草稿。

## 预览和发布

1. 在项目目录运行 `pnpm dev` 预览编辑中的页面。
2. 用 `pnpm check`、`pnpm type-check` 和 `pnpm build` 检查，构建后可以通过 `pnpm preview` 查看发布版本。
3. 提交改动并推送到 GitHub 的 master 分支，会触发 Cloudflare 的 firefly Worker 构建和部署。完成后分别访问两个域名检查更新。

## 改文字或图片

- 个人签名与链接在 `src/config/profileConfig.ts`，站点信息在 `src/config/siteConfig.ts`。
- 关于页在 `src/content/spec/about.md`。首页大图、猫咪标识和封面在 `public/pixel`。
- 首页在 `src/pages/[...page].astro`，通用布局在 `src/layouts/CoastLayout.astro`，样式在 `src/styles/coast.css`。
- 标题和导航使用 [缝合像素字体](https://github.com/TakWolf/fusion-pixel-font)，字体与许可证放在 `public/pixel/font`。
- 原 Firefly 示例文章保存在 `src/content/examples/posts`，未使用的演示素材收在 `examples/public`。这些目录不会发布为静态页面。

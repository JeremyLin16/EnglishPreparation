# English Daily · 剑桥英语每日 20 分钟

一个装在手机桌面上的网页 App（PWA），陪你在 2027 年底前考下 **Cambridge B2 First**，冲 **C1 Advanced**。

- **今天**：每天自动排好约 20 分钟的通勤任务（单词 + 两项轮换练习），做完自动打勾、记连胜。
- **计划**：全年 5 个阶段、每周主题、考试日期倒计时、考试介绍。
- **资源**：做完任务想多学时用。包括播客（App 内播放，息屏 / 后台继续）、单词、语法、Use of English、阅读、听写、写作、口语、模考和水平测试。
- **我的**：错题本、写作和录音记录、模考成绩、提醒、轻量周、备份。

不需要账号，也没有服务器。所有记录都存在你手机的浏览器里。

---

## 1. 放到网上（只需一次，约 10 分钟）

手机要能「安装」这个 App，它必须放在一个 **https** 网址上。下面三种方法任选一种，都免费。

### 方法 A：GitHub Pages（推荐，网址长期不变）

1. 注册或登录 GitHub，新建一个仓库，例如 `english-daily`。设为 **Public**；免费账号的 Pages 需要公开仓库。
2. 在仓库页面点 **Add file → Upload files**，把 `english-daily` 文件夹**里面的所有文件和文件夹**拖进去（`index.html` 要在最外层），然后点 **Commit changes**。
3. 打开 **Settings → Pages**：Source 选 **Deploy from a branch**，Branch 选 `main`、文件夹选 `/ (root)`，点 **Save**。
4. 等 1–2 分钟，网址是 `https://你的用户名.github.io/english-daily/`。

> 仓库公开只意味着别人能看到 App 的代码和题目。你的学习记录只在手机上，不会上传。

### 方法 B：Netlify Drop（最快）

打开 <https://app.netlify.com/drop>，把整个 `english-daily` 文件夹拖进网页，马上会得到一个 https 网址。不登录的话网址只保留很短时间，注册并登录（免费）后才会长期保留。

### 方法 C：Cloudflare Pages

控制台里进入 Workers & Pages → 创建 → Pages → **直接上传（Upload assets）**，上传这个文件夹即可。

---

## 2. 装到 POCO F7（HyperOS）

1. 用 **Chrome** 打开上面的网址。这个 App 是按 Chrome 设计和测试的，小米自带浏览器对安装、后台播放和通知的支持不一定完整。
2. 点右上角 **⋮ → 添加到主屏幕 → 安装**。桌面上会出现 English Daily 图标，打开后是全屏的，和普通 App 一样。
3. **让它在后台不被杀掉**（息屏听播客、收提醒都靠这一步）：
   - 设置 → 应用设置 → 应用管理 → **English Daily** → 省电策略选 **无限制**，打开 **自启动**。
   - 对 **Chrome** 也做同样的设置（网页 App 实际上跑在 Chrome 里）。
   - 打开最近任务，把 English Daily 的卡片**下拉锁定**。
4. 第一次打开时允许**通知**，然后去「我的 → 学习提醒」打开每日提醒。
5. **长按桌面图标**会出现「今日任务 / 播客 / 单词」三个快捷入口。

App 里「我的 → 安装到手机」有同样的图文步骤。

---

## 3. 提醒和「桌面小组件」：能做到什么

- **Android 不允许网页 App 做桌面小组件**，只有原生 App 可以。最接近的替代办法是在「我的 → 学习提醒」里点 **加到 Google 日历**（或下载 .ics），再把 **Google 日历的桌面小组件**放到桌面。这样每天的学习事项会显示在桌面上，到点还会响铃。
- App 自己的提醒：只要 App 在后台（比如正在放播客），到了提醒时间还没学，就会像 Duolingo 一样发通知。如果 App 被完全关掉，Chrome 大约每天唤醒它一次来检查，**时间不保证准**。
- 所以想每天准点提醒，最可靠的组合是 **日历提醒 + App 通知**。

---

## 4. 日常使用

- **通勤路上**：打开 App →「今天」→ 按顺序点开 3 项。听力可以锁屏听，听满 70% 自动打勾。
- **还有时间**：看「今天」页底部的「还想多学？」，或者去「资源」。
- **写作 / 口语**：写完或录完以后点 **Claude 批改**。App 会把题目和你的答案整理成提示词，打开 claude.ai，按剑桥评分标准打分、改错、给升级表达。
- **期末 / 假期**：在「我的 → 轻量周」设日期，那几天每天只要 10 分钟。
- **阶段测评（2027 年 3 月 22–28 日）**：App 会自动换成测评安排，周日根据分数帮你选路线：先 B2 再 C1、直接冲 C1，或者稳拿 B2。
- 配套的 Excel（`英语备考学习表_2026_2027_新版.xlsx`）是全年概览，和 App 里的计划一致。

---

## 5. 备份

记录存在 Chrome 的网站数据里。**清除 Chrome 数据或卸载会把进度一起删掉。** 建议每个月去「我的 → 备份与恢复 → 导出」存一份 .json 文件；换手机时导入这份文件就能恢复。

---

## 6. 修改和更新（可选）

- 改了任何文件以后，把 `sw.js` 第 3 行的 `VERSION` 改成一个新值（例如 `ed-2027-01-10-1`），再重新上传。手机上打开 App 会提示「有新版本」，点一下就更新。
- 预览某一天的样子：在网址后面加 `?today=2027-03-24`。这只影响显示，不会改你的记录。
- 文件结构：

  ```
  index.html            入口
  sw.js                 离线缓存 + 后台提醒
  manifest.webmanifest  安装信息、图标、长按快捷方式
  css/app.css           苹果风格界面
  js/core.js            存储、工具、朗读
  js/engine.js          计划引擎：今天该做什么
  js/player.js          播客和播放器（锁屏控制）
  js/activities.js      各种练习页面
  js/screens.js         四个标签页
  js/main.js            提醒、安装、备份、启动
  js/data/*.js          计划、题库、词库、阅读、写作、口语、模考
  ```

---

## 7. 内容来源和许可

- **播客**：从 Apple Podcasts 目录和各节目的官方 RSS 实时读取，音频直接从 BBC、TED、NPR 等发布方播放，App 不存储音频。
- **词库**：B2/C1 话题词、短语动词和搭配是为本 App 整理的。扩展的「考试词汇」词库由 [ECDICT](https://github.com/skywind3000/ECDICT) 生成（MIT License，许可全文见 `js/data/ECDICT-LICENSE.txt`）。
- **阅读**：Wikipedia 今日特色条目（CC BY-SA）、The Guardian Open Platform（默认使用公共测试 key，可在「我的 → 阅读来源」换成你自己的免费 key）。
- **查词**：Free Dictionary API（dictionaryapi.dev）、MyMemory 翻译。
- **字体**：Inter（SIL Open Font License，见 `fonts/OFL-Inter.txt`）。
- **题目**：语法、Use of English、阅读、写作题目、范文、口语题和模考都是**按剑桥题型原创的练习**，不是真题。
- Cambridge English、B2 First、C1 Advanced 是 Cambridge University Press & Assessment 的商标。本 App 是个人学习工具，与剑桥没有关联。

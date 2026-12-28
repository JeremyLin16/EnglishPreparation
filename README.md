# English Daily

每天 30 分钟，准备剑桥 B2 First 和 C1 Advanced 的手机网页 App。界面是中文，学的是英语。

打开就能用：**https://jeremylin16.github.io/EnglishPreparation/**

没有账号，没有服务器，也没有广告。学习记录只存在你手机的浏览器里。

## 里面有什么

- **今天**：一条线路，约 30 分钟。平日分两段：路上 20 分钟，坐下来 10 分钟。时间不够可以缩短，只走完路上那段也算一天。
- **只用耳朵听**：手机把当天的内容拼成一整段音频，锁屏放进口袋也能学。先听中文，停几秒让你说英语，再放答案，中间有广播剧、跟读和问答。
- **广播剧**：为这个 App 写的 32 集连续剧，约 50 分钟，每集教 8 个短语。文字稿跟着声音走，点哪句放哪句。
- **短语**：1036 个，都带例句、中文和声音，什么时候复习由 FSRS 算法决定。其中 342 个来自阅读和听力题，做完那一篇才会出现。
- **听力题**：21 套，四种考试题型，每段放两遍。答完看理由，逐句重听原话。
- **考试练习**：Reading and Use of English 的各种题型、34 个语法主题、36 篇阅读、42 道写作题（都有范文）、口语、听写、水平测试和模考。
- **真实材料**：8 个播客节目，在 App 里直接播放；还有 Wikipedia 和 The Guardian 的文章，点单词就能查。
- **进度**：从今天到考试那天的全程图、连续天数、四种练习的比例。

为什么这样教，每条方法的证据有多强，写在 App 的「设置 → 这个 App 怎么教」里。

## 一周怎么排

| | 路上，约 20 分钟 | 坐下来，约 10 分钟 |
|---|---|---|
| 周一、周四 | 复习，听新的一集，精听，练习 | 写作，一篇分两次写完 |
| 周二、周五 | 复习，阅读、听力题、完形或真实文章，练习 | 跟读这一集，用新短语回答一个问题 |
| 周三 | 复习，语法，重听一集，练习 | 口语考试题，每道说两遍 |
| 周六 | 复习，阅读或口语模拟，听写，重听一集，练习 | 不分段 |
| 周日 | 复习，播客或文章，复述三遍，重听一集，练习 | 不分段 |

每天有几道练习题，按你做题的速度算，好让一天正好 30 分钟左右。期末周和假期不学新的。考前两到四周的周六换成模考或限时写作，40 到 50 分钟。广播剧大约 5 月听完，之后周一周四改听播客或读文章，周二周五跟读旧的一集。排法在 `app/route.js` 开头写得更细。

## 装到手机上

用 Android 手机的 **Chrome** 打开上面的网址。

1. 点右上角的三个点，选「添加到主屏幕」，再点「安装」。
2. 小米手机（HyperOS）还要做一步，否则锁屏后声音会断：系统设置 → 应用管理 → Chrome，打开「自启动」，省电策略选「无限制」。English Daily 自己的图标也这样设置一次。

第一次打开后，文字教材和今明两天的声音会自动存到手机里，没信号也能学。全部声音约 64 MB，连上 Wi-Fi 时自动下载，也可以在「设置」里手动下载或删除。播客、维基和新闻需要联网。

## 桌面小组件和提醒

网页放不了 Android 桌面小组件，所以另外有一个很小的原生 App（64 KB），显示今天的线路、连续天数和考试倒计时。当天没学完的话，它在你定的时间发通知，比网页通知准时得多。

在 App 里打开「设置 → 桌面小组件」，按页面上的步骤下载、安装、连接。已经装过旧版的，直接安装新版就行，不用先卸载。

它不联网，数据由 English Daily 交给它：每天走完线路，关掉「今天到站了」时自动更新一次，屏幕会闪一下。一次带上 14 天的内容，几天没打开也不会显示错。

源代码和构建方法在 [`android-widget/`](android-widget/README.md)。

## 备份

清除 Chrome 的网站数据，学习记录也会一起删掉。每个月在「设置 → 备份」存一份文件，换手机时用「恢复」读回来。第一版的备份文件也能用。

## 修改和更新

没有构建步骤，改完文件直接就是网站。每次改完做三件事：

1. 重新生成离线文件清单。手机靠它发现新版本。

   ```bash
   node tools/build_sw.mjs
   ```

2. 跑一遍学习引擎的测试，几秒钟。

   ```bash
   node tests/engine.test.mjs
   ```

3. 在真的浏览器里把所有页面走一遍，约 4 分钟，需要装好 Playwright。后面加几个字可以只跑名字里有这些字的测试。

   ```bash
   node tests/e2e.mjs
   ```

推送到 `main` 后一两分钟网站就更新。手机上再打开 App 会提示「有新版本」，点「更新」。

想看某一天的样子，在网址后面加 `?today=2027-03-24`。

教材不直接改 `data/` 里的文件，改 `content/` 里的文本再生成：

| 改什么 | 源文件 | 生成 |
|---|---|---|
| 广播剧和短语 | `content/story/`、`content/cards/` | 先用 `python3 tools/story.py` 检查剧本，再用 `tools/audio/` 里的 `synth.py` 和 `build.py` 生成声音和数据（需要 Kokoro 模型） |
| 听力题 | `content/listening/` | 先用 `python3 tools/listening.py` 检查稿子和答案，声音的做法同上 |
| 题目、阅读、写作、口语 | `content/banks/`、`content/legacy/` | `node tools/build_banks.mjs` |
| 离线词典 | ECDICT 的 CSV 文件 | `python3 tools/build_dict.py` |

## 文件

```
index.html, manifest.webmanifest, sw.js   入口、安装信息、离线缓存（sw.js 是生成的）
app/                                      程序：route.js 排每天的线路，fsrs.js 算复习日期，
                                          ears.js 和 audio.js 拼通勤音频，screens/ 是各个页面
data/                                     教材（生成的）
audio/                                    广播剧、短语和听力题的声音，约 64 MB，用到时才下载
content/                                  教材的源文本
tools/                                    生成教材、声音、图标和 sw.js 的脚本
tests/                                    引擎测试和浏览器测试
downloads/                                小组件安装包
android-widget/                           小组件的 Java 源代码和测试
docs/DESIGN.md                            设计说明
```

## 来源和许可

- 广播剧、例句、练习题、听力题、阅读、写作题和范文是为这个 App 写的，按剑桥考试的格式编写，**不是官方题**。
- 声音由 [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) 合成（Apache 2.0），不是真人录音。
- 词典来自 [ECDICT](https://github.com/skywind3000/ECDICT)（MIT，全文见 `data/ECDICT-LICENSE.txt`）。
- 短语难度参考了 [CEFR-J 和 Octanove 词表](https://github.com/openlanguageprofiles/olp-en-cefrj)（Octanove 部分为 CC BY-SA 4.0）。
- 复习算法 [FSRS](https://github.com/open-spaced-repetition)，界面库 [Preact 和 htm](https://github.com/developit/htm)（MIT、Apache 2.0），英文字体 [Literata](https://github.com/googlefonts/literata)（SIL OFL 1.1）。
- 播客来自 Apple Podcasts 目录和各节目的公开订阅，由发布方的服务器播放，这里不存。Wikipedia 文章是 CC BY-SA 4.0，新闻来自 The Guardian Open Platform，英文释义来自 Free Dictionary API。
- Cambridge English、B2 First 和 C1 Advanced 是 Cambridge University Press & Assessment 的商标。这个项目和剑桥没有关系。

# English Daily 小组件（Android）

English Daily 网页 App 的原生伴侣 App：桌面小组件 + 准时的每日提醒。纯 Java，只用 Android 框架 API，没有第三方库，安装包 64 KB。

## 它怎么拿到数据

小组件 App 读不到网页 App 的存储，所以由网页 App 把数据交给它。网页 App 在你点击时打开一个 intent 链接：

```
intent://sync?d=<JSON>#Intent;scheme=englishdaily;package=app.englishdaily.companion;S.browser_fallback_url=…;end
```

`SyncActivity` 是透明的，收到后保存数据、刷新小组件和闹钟，然后马上关闭。JSON 的格式见 `Core.Payload`，网页那边的代码在 `../app/remind.js`。里面带着之后 14 天的线路，所以几天不同步也不影响显示。走完路上那段、还剩坐下来那段时，`hd` 写着这一天：小组件显示还剩几站，晚上提醒一次，但不会说「今天还没学」。2.1 以前的版本不认识这个字段，网页 App 会直接告诉它今天已经完成。如果手机上没装小组件 App，Chrome 会打开 `?go=widget&missing=1`，网页 App 会提示先安装。

反过来，从小组件打开网页 App 用的是普通链接：`?go=today`、`?go=ears`、`?go=podcasts` 或 `?go=library`，再带上 `w=<版本号>`。网页 App 靠这个数字判断要不要提示下载新版。

## 文件

| 文件 | 作用 |
|---|---|
| `Core.java` | 纯逻辑：日期、连续天数（含保护卡）、考试倒计时、提醒文案、解析数据。可以在普通 JVM 上测试 |
| `WidgetProvider.java` | 小组件：2×2 一种，4×2 按高度分四种，矮的时候先去掉第二行字，再去掉站名，按钮永远在（Android 12+ 用 RemoteViews 尺寸映射） |
| `Alarms.java` / `AlarmReceiver.java` | 每日提醒（精确闹钟）、已经连续学习时 2 小时后的第二次提醒、「1 小时后提醒」（不会拖到第二天）、零点刷新、通知按钮 |
| `SyncActivity.java` | 接收网页 App 的数据 |
| `LaunchActivity.java` | 打开网页 App（优先打开已安装的 Chrome WebAPK） |
| `MainActivity.java` | 设置页：状态、添加小组件、通知权限、HyperOS 提示 |
| `SystemReceiver.java` | 重启、更新、改时间或时区后重新设置闹钟 |

## 构建

Ubuntu 24.04 上不用 Gradle，也不用 Android SDK 管理器：

```bash
sudo apt-get install aapt apksigner zipalign dalvik-exchange android-framework-res openjdk-21-jdk-headless
```

```bash
curl -O https://repo.maven.apache.org/maven2/org/robolectric/android-all/15-robolectric-12650502/android-all-15-robolectric-12650502.jar
```

```bash
ANDROID_ALL=$PWD/android-all-15-robolectric-12650502.jar ./build.sh ../downloads/english-daily-widget.apk
```

签名密钥默认是 `~/.android/english-daily.jks`，不在仓库里。**换了密钥签名的新版本不能直接覆盖安装**，要先卸载旧版。卸载不会丢失学习数据：学习记录都在网页 App 里，下次同步就会恢复。

**发布新版本**：改 `AndroidManifest.xml` 里的 `versionCode` 和 `versionName`，用原来的密钥构建，再把 `../app/remind.js` 里的 `NOW` 改成同一个 `versionCode`。

图标由 `../tools/make_icons.mjs` 画出来，和网页 App 用同一个图形。

## 测试

```bash
ANDROID_ALL=$PWD/android-all-15-robolectric-12650502.jar test/run-tests.sh
```

- `CoreTest`：94 项逻辑检查，包括日期（含夏令时、闰年）、连续天数和保护卡、只走完一段的日子、考试倒计时、两次提醒的时间和文案、数据解析。
- `check_android.py`：小组件布局只能用 RemoteViews 允许的控件；代码里用到的每个 view id 都要在对应布局里存在，否则桌面上会显示「无法加载小组件」；所有资源引用都要存在。

```bash
ANDROID_ALL=$PWD/android-all-15-robolectric-12650502.jar test/framework/run.sh ../downloads/english-daily-widget.apk
```

- `FlowTest`：在真实的 Android 15 框架代码里（Robolectric，不用模拟器）走一遍同步、小组件、闹钟、通知按钮、重启和跳转。
- `RenderTest`：把每种尺寸的小组件和设置页画成图片，浅色和深色各一套，改完布局先看图。

这些测试都不是在真机上跑的。HyperOS 桌面实际给多大的格子、后台会不会拦闹钟，只有手机上才知道。

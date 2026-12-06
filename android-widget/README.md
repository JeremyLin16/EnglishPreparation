# English Daily 小组件（Android）

English Daily 网页 App 的原生伴侣 App：桌面小组件 + 准时的每日提醒。纯 Java，只用 Android 框架 API，没有第三方库，安装包约 96 KB。

## 它怎么拿到数据

小组件 App 读不到网页 App 的存储，所以由网页 App 把数据交给它。网页 App 在你点击时打开一个 intent 链接：

```
intent://sync?d=<JSON>#Intent;scheme=englishdaily;package=app.englishdaily.companion;S.browser_fallback_url=…;end
```

`SyncActivity` 是透明的，收到后保存数据、刷新小组件和闹钟，然后马上关闭。JSON 的格式见 `Core.Payload`，网页那边的代码在 `../js/widget.js`。里面带着之后 14 天的任务，所以几天不同步也不影响显示。如果手机上没装小组件 App，Chrome 会打开 `?go=widget&missing=1`，网页 App 会提示先安装。

## 文件

| 文件 | 作用 |
|---|---|
| `Core.java` | 纯逻辑：日期、连胜（含保护卡）、考试倒计时、提醒文案、解析数据。可以在普通 JVM 上测试 |
| `WidgetProvider.java` | 小组件：4×2 / 2×2 自适应（Android 12+ 用 RemoteViews 尺寸映射） |
| `Alarms.java` / `AlarmReceiver.java` | 每日提醒（精确闹钟）、有连胜时 2 小时后的第二次提醒、「1 小时后提醒」（不会拖到第二天）、零点刷新、通知按钮 |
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

## 测试

```bash
ANDROID_ALL=$PWD/android-all-15-robolectric-12650502.jar test/run-tests.sh
```

- `CoreTest`：62 项逻辑检查，包括日期（含夏令时、闰年）、连胜和保护卡、考试倒计时、两次提醒的时间和文案、数据解析。
- `check_android.py`：小组件布局只能用 RemoteViews 允许的控件；代码里用到的每个 view id 都要在对应布局里存在，否则桌面上会显示「无法加载小组件」；所有资源引用都要存在。

这些测试在 JVM 上运行，没有在真机或模拟器上跑过。

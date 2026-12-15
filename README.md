# 班主任工作台 · Class Master

在自己的电脑上管理一个班。把 Excel 成绩表拖进工作台，核对后一次录入全班成绩，查看各科热力图，再一键导出含统计的 Excel。也可以用 Codex 直接生成成绩分析表，无需先建班。

**[下载完整 ZIP](https://github.com/2657405497-coder/class-master-skill/archive/refs/heads/main.zip)**　·　[查看 Skill](skills/class-master/SKILL.md)　·　[下载 Node.js](https://nodejs.org/zh-cn/download)

![演示班的成绩热力图，所有姓名和分数均为虚构](docs/grades.png)

## 第一次试用

下载 ZIP 并**全部解压**。电脑需要 Node.js 22 或更新版本，已包含界面与 Excel 处理程序，日常使用无需运行 npm 命令，也无需配置 API 密钥。

| 我想做什么 | Windows 双击 | macOS / Linux 在解压目录运行 |
| --- | --- | --- |
| 先看虚拟班级 | `demo.cmd` | `node skills/class-master/scripts/workbench.mjs --demo` |
| 使用自己的班级 | `start.cmd` | `node skills/class-master/scripts/workbench.mjs` |
| 装进 Codex（可选） | `install-skill.cmd` | `node install-skill.mjs` |

**不使用 Codex 也可以打开工作台。** 演示班内有 24 位虚拟同学、5 科和一个空白成绩。试试点分数修改，再点右上角的「导出 Excel」。请勿在演示班录入真实资料。正式班与演示班分别保存，重新打开后各自保留上次的修改。

如果浏览器没有自动打开，请使用启动窗口提示的本机地址。使用期间保持窗口开启，退出前等页面显示「已存至本机」，再按 Ctrl+C 结束。未导出的行政文书草稿只保存在当前页面内存中。

## 把成绩录到正式班

1. 运行 `start.cmd`。第一次进入「数据与设置」，填写班名并保存。
2. 在「学生档案 → 导入」粘贴带表头的 Excel 名单，建议保留姓名、性别和学号三列。也可以下载花名册模板，填好后上传 CSV。学号有前导零时请用文本格式。
3. 在「教学与成长 → 成绩管理」选择或新建考试，拖入 .xlsx 或 .xls。可下载带本班名册的空模板。分科数据在多张表里时选择「合并多张工作表」。
4. 核对学生匹配、科目、异常行和覆盖数。默认保留已有成绩，空白或缺考不会覆盖旧分。确认导入后查看热力图，点「导出 Excel」得到成绩表、各科统计、成绩热力图三个工作表。

| 学号 | 姓名 | 语文 | 数学 | 英语 |
| --- | --- | ---: | ---: | ---: |
| S001 | 同学01 | 89 | 100 | 59 |
| S002 | 同学02 | 76 | 缺考 | 82 |

也支持「学号、姓名、科目、成绩」逐行排列。**当前支持 0 到 100 分、最大 20 MB 的 Excel 文件**。零分参与统计，空白和缺考均按未录入显示，不计均分，科目齐全才算总分和并列排名。含公式的文件请先在表格软件中重算并保存。多个班级或多次考试请先分开。

## 在 Codex 中使用

运行安装脚本后重启 Codex，在新会话中试试下面的请求。安装目录为 `$CODEX_HOME/skills/class-master`，未配置时为 `~/.codex/skills/class-master`。已有同名技能时会停止，请在更新前把旧版移到 skills 目录外备份。

> 用 $class-master 打开演示班，带我看看热力图。

> 用 $class-master 把这份期中成绩表做成带热力图的 Excel，单独输出，保留原文件。

> 用 $class-master 打开学生谈话记录模板，帮我把准备好的文字整理得简洁一些。

单次分析可以完全在电脑上执行。下面的命令只创建一个新文件，不会修改班级数据。用实际文件路径替换示例路径。

```sh
node skills/class-master/scripts/scores.cjs "原成绩.xlsx" --list-sheets
node skills/class-master/scripts/scores.cjs "原成绩.xlsx" "分析结果.xlsx" --sheet "期中成绩" --exam "期中考试"
```

## 班务与文书

- 「我的教室」可动态查看座位、点名与课表。首次使用可在首页编辑课表，在「座位与值日」排座。
- 「行政文书」提供 33 份通用模板，包括班会、家校联系和学生谈话等。填入自己的内容后可本机优化语句，核对预览，再导出 Word。学校要求指定格式时请核对本校原表。
- 考勤、作业、家校记录、评语和报告都由老师核对后使用。评语和规划仅供起草，校内流程按所在学校的要求执行。

## 数据放在哪里

正式班在当前电脑用户主目录的 `.class-master/data`，演示班在 `.class-master/demo`。每个系统账号共用一份正式班数据，重复下载程序不会新建班级。工作台支持最近 30 份历史版本。换电脑前在「数据与设置」导出完整备份，到新电脑预览确认后再恢复。

- 班级文件和备份包含个人信息，采用本地普通文件存储。请使用自己的系统账号。共用电脑建议分账号登录。仅向同行转发本仓库链接或原始 ZIP，请勿上传真实名册、成绩、备份、截图或校内文书。
- 正式班和演示班默认仅监听本机，端口分别为 4526 和 4527。手机分享默认关闭。如需协作，只在可信局域网内手动开启，持链接者可查看在读姓名、座位、当日考勤和未结作业，并登记考勤和收交状态。连接为 HTTP，两小时后失效，可提前关闭。
- 直接运行工作台或命令行工具会在本机处理文件。主动把附件或内容发给 AI 服务时，另受该服务的数据处理方式约束。尽量使用脱敏资料。

## 维护与自检

发布版即下即用。完整 Skill 位于 [skills/class-master](skills/class-master)，前端和成绩工具源码位于 [app](app)。可用以下命令在临时目录自检，不读取已有班级。

```sh
node skills/class-master/scripts/workbench.mjs --check
node skills/class-master/scripts/workbench.mjs --demo --check
```

需要从源码重建时使用 Node.js 22.18 或更高版本，进入 `app` 后依次运行 `npm ci`、`npm test`、`npm run lint` 和 `npm run build`。依赖来源包含 npm 和 SheetJS 官方分发站。构建会更新 Skill 内的前端及成绩工具。

第三方组件的许可见 [前端依赖说明](skills/class-master/assets/web/THIRD-PARTY.txt)、[命令行依赖说明](skills/class-master/assets/CLI-NOTICES.txt) 和 [随附许可文件](skills/class-master/assets/web)。早期班务场景参考了 class-teacher-skills，分享版使用独立实现的通用文书、评语、作业提醒和报告。

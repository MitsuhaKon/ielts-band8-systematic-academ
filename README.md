# IELTS 8.0 学术重塑院 — 从高中基础重塑到雅思 8.0 系统化本地学习平台

> **专为多年未碰英语、高中学历起点的学习者量身打造** —— 先说人话讲透底层逻辑，再循序渐进攀登雅思 **8.0** 学术高峰。
> **100% 纯本地运行 · 零第三方 npm 依赖 · 零外部 CDN 阻塞（国内断网亦可秒开） · 基于 GitHub 权威开源词库与真实语料驱动**

---

## 一、快速启动（无需 `npm install`，一键即用）

只要电脑已安装 **Node.js (v18 / v20+)**，无需安装任何第三方依赖包即可直接运行：

### 方式 1：macOS 启动（原生适配 Mac mini M4 / Apple Silicon）
本项目无任何 C++ 原生编译依赖，在 **Mac mini (M4 / M1~M4 全系 Apple Silicon)** 上以原生 `arm64` 极速运行：
1. 确保已安装 **Node.js (v18 / v20+ ARM64 版)**（可从 [nodejs.org](https://nodejs.org/) 下载 `macOS ARM64 .pkg` 安装，或终端执行 `brew install node`）。
2. 克隆仓库并一键启动：
   ```bash
   git clone https://github.com/MitsuhaKon/ielts-band8-systematic-academ.git
   cd ielts-band8-systematic-academ
   ./start.sh
   ```
   - **访达 (Finder) 双击启动**：你也可以直接在 Finder 中双击 **[`start.command`](./start.command)**（若首次双击 macOS 提示安全拦截，在终端执行一次 `xattr -cr . && chmod +x start.sh start.command` 即可永久双击即开），脚本会自动识别 `/opt/homebrew/bin`、`nvm`、`fnm` 环境并自动在 Safari/Chrome 打开 **`http://localhost:3080`**！

### 方式 2：Windows 双击启动
直接双击项目根目录下的 **[`start.bat`](./start.bat)**（或右键使用 PowerShell 运行 **[`start.ps1`](./start.ps1)**），脚本会自动启动本地服务器并在浏览器打开：
- 访问地址：**`http://localhost:3080`**

### 方式 3：通用命令行启动（macOS / Windows / Linux）
```bash
node server/index.js
# 或自定义端口：
# PORT=3090 ./start.sh
```

### 数据完整性校验（可选）
```bash
npm run verify
```

---

## 二、为什么高中起点也能科学冲击雅思 8.0？

很多多年未学英语的朋友一上来就刷剑桥真题、死背晦涩语法术语，结果三周就放弃。本平台遵循**“黄金科学配分 + 六阶重塑路径”**：

- **雅思 8.0 黄金科学配分公式**：
  $$\text{听力 } 8.5 + \text{阅读 } 8.5 + \text{写作 } 7.5 + \text{口语 } 7.5 = \text{平均 } 8.0 \quad (\text{注：均分 } 7.75 \text{ 即官方进位为 } 8.0!)$$
- **教学第一原则 ——「先说人话，再上学术」**：
  每一节系统课均配备**大白话原理解析**、**中英思维对比**、**英/美双音色发音示范**、**中国考生高频避坑指南**与**随堂互动测验**。

---

## 三、八大核心交互学习舱

| 序号 | 模块名称 | 核心功能亮点 |
| :--- | :--- | :--- |
| **1** | **学习总控台** | 8.0 黄金配分蓝图、今日可执行打卡清单、六阶进度总览、连续学习天数、GitHub 开源词库与语料溯源面板 |
| **2** | **入学摸底与规划** | 30 题五梯度自适应摸底测试（`A2 高中` → `C2 雅思8分`），生成五维能力图谱、推荐起始阶段及 **6 / 9 / 12 个月**每日作息表 |
| **3** | **六阶系统课程** | `Stage 0` 地基唤醒 → `Stage 5` 全真冲刺，涵盖音标连读、五大句型与三大从句、听说读写题型方法论、8分高阶修辞逻辑 |
| **4** | **开源词库与记忆中心** | **13 本分级开源词书**检索 + **FSRS 间隔重复闪卡** + **王陆语料库 1.0x/1.25x/1.5x 变速听写舱** + **120+ 同义替换竞技场** + **生词/错词本导出** |
| **5** | **长难句手术室** | 一键高亮切换 **[主句主干 S-V-O]** 与 **[从句/分词后置修饰]**，配精准译文、8分写作句式提炼与主干理解快测 |
| **6** | **阅读真题机考舱** | 1:1 还原 CD-IELTS **左文右题分屏机考界面**，支持荧光笔高亮、20 分钟倒计时、`TFNG/MCQ/GAP/HEADING` 自动判分、段落证据定位与同义替换复盘表 |
| **7** | **听力精听与模考舱** | Part 1–4 多角色分音色连续播报、四档倍速调节、填空与单选判分、**考官干扰项陷阱解析**、盲听遮罩与逐句点读精听 |
| **8** | **写作8分工坊 & 口语舱** | **写作**：Task 1 动态内联 SVG 图表渲染 + **本地四维考官诊断引擎 (TR/CC/LR/GRA)** + Chinglish 低分词高亮升格 + **6.0 / 7.5 / 8.0+ 三档同题范文对比**；**口语**：**8 大万能串题故事母题** + Part 1/2/3 倒计时模考 + **浏览器麦克风真实录音自检** + 开源考官真实评分样本库 |

> 💡 **全局划词秒查黑科技**：在课程、长难句、阅读篇章或范文中的**任意英文单词上双击（或划选）**，即可秒弹聚合词典卡片（支持英/美发音与一键加入生词本 / 错词本）！

---

## 四、13 本分级开源词书体系（Stage 0 → Stage 4）

1. `stage0_highschool` — **高中核心唤醒词库**（唤醒基础 3500 核心词，双音标 + 短语 + 例句）
2. `stage1_cet4` — **四级桥梁核心词库**（夯实日常生活与基础书面表达）
3. `stage1_cet6_highfreq` — **六级高频进阶词库**（迈向学术英语阅读门槛）
4. `stage1_phrases` — **四六级及核心短语词组库**（扫清固定搭配理解盲区）
5. `stage2_ielts_bible` — **雅思词汇真经核心库**（雅思核心场景与高频词群）
6. `stage2_listening_807` — **王陆 807 雅思听力核心词**（听力填空必背核心拼写词）
7. `stage2_listening_scenes` — **雅思听力十大高频场景词**（租房、医疗、图书馆、学术研讨等场景全覆盖）
8. `stage2_oral_900` — **雅思口语高频 900 句与地道表达**（告别哑巴英语与生硬翻译腔）
9. `stage3_reading_538` — **刘洪波雅思阅读 538 考点词**（直击剑桥阅读同义替换命门）
10. `stage3_wanglu_corpus` — **雅思王听力语料库核心拼写词库**（支持变速听写魔鬼训练）
11. `stage3_awl_academic` — **AWL 学术英语 570 核心词族**（阅读 C1 学术篇章与写作 7.5+ 必修词族）
12. `stage4_ielts_real_high` — **雅思真题高频核心词**（剑桥真题高频复现核心词）
13. `stage4_ielts_7000_adv` — **冲击 8.0 分雅思 7000 全覆盖高阶词库**（C1–C2 高阶精准词汇全面覆盖）

---

## 五、开源数据致谢与许可证声明

本平台词库、学术词表与真实评分基准样本整合自以下优秀 GitHub 开源项目（详见平台内「开源语料溯源面板」及 `data/github_sources.json`）：

- **KyleBing/english-vocabulary** (`BSD-3-Clause`) — 高中、四级、六级、托福双语释义、短语搭配与例句语料
- **RealKai42/qwerty-learner** (`GPL-3.0`) — 雅思词汇真经、王陆 807、听力语料库、刘洪波阅读 538 考点词、口语 900 句、AWL 等结构化词表
- **lpmi-13/machine_readable_wordlists** (`CC0-1.0`) — Averil Coxhead Academic Word List (AWL Sublists 1–10) 机器可读学术词族表
- **learning-zone/ielts-materials** (`MIT`) & **LynnShaw/vocabulary_for_ielts** — 雅思四科核心备考材料参考与章节分类词表
- **PipiTang233/wanglu-dictation-app** — 雅思王听力语料库变速听写交互训练参考
- **LuchoBazz/ielts-ai-dataset** & **adrianfacerr/ielts-speaking-ai-accuracy** (`CC BY 4.0`) — 开源学术阅读/听力练习语料与真实考官发布口语评分对齐样本

---

## 六、目录结构与个人学习记录备份

```text
x:\IELTS
├── server/
│   ├── index.js             # 零依赖 Node.js HTTP 与 REST API 服务 (默认端口 3080)
│   ├── fsrs.js              # FSRS 间隔重复记忆调度算法引擎
│   └── writing_analyzer.js  # 本地雅思 8.0 四维写作智能诊断与 Chinglish 升格引擎
├── public/
│   ├── index.html           # 单页应用主壳与全局划词弹窗
│   ├── css/styles.css       # 现代学术风响应式主题样式（含日间/夜间模式）
│   └── js/
│       ├── app.js               # 路由、Web Speech 多音色语音引擎、全局划词查词、Markdown 渲染
│       ├── views_dashboard.js   # 学习总控台 + 30题五阶摸底测试与学习规划
│       ├── views_curriculum.js  # 六阶系统课程深度阅读器与随堂测验
│       ├── views_vocab.js       # 13本开源词书、FSRS闪卡、王陆变速听写舱、同义替换竞技场、生词错词本
│       └── views_simulators.js  # 长难句手术室、阅读分屏机考舱、听力精听舱、写作8分工坊 & 口语模考舱
├── data/
│   ├── user_state.json      # 【个人学习存档】自动保存背词进度、错词本、完课记录与作文草稿
│   ├── vocab_catalog.json   # 13本分级词书目录
│   ├── synonyms_master.json # 120+ 组 Band 6 → 7.5 → 8.5 同义替换链
│   ├── vocab/               # 13本分级 JSON 词库
│   ├── curriculum/          # 六阶系统课程路线图与分阶详案
│   └── labs/                # 摸底测试、长难句、阅读、听力、写作、口语实训题库
├── start.sh                 # macOS (Mac mini M4) / Linux 终端一键启动脚本
├── start.command            # macOS 访达 (Finder) 双击启动脚本
├── start.bat                # Windows 双击一键启动脚本
└── start.ps1                # Windows PowerShell 启动脚本
```

> **备份提示**：您所有的背词记忆曲线、生词本/错词本、完课进度、摸底成绩和作文草稿均保存在本地 `data/user_state.json` 文件中。重装系统或迁移电脑时，只需复制该文件即可完整恢复学习进度！

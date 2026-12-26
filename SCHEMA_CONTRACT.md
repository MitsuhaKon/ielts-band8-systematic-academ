# IELTS 8.0 系统化本地学习平台 — 全局数据与接口契约 (SCHEMA_CONTRACT.md)

本文件是所有多级子代理（Tier-1 负责人与 Tier-2 专家代理）的唯一数据与接口标准。所有模块必须严格遵循以下路径和字段规范，严禁擅自更改字段名。

---

## 1. 目标用户画像与教学原则
- **用户起点**：多年未学英语、高中学历群众（词汇遗忘严重、音标生疏、语法碎片化、对雅思考试规则和学术英语零基础）。
- **终极目标**：**雅思总分 8.0**（黄金科学配分：**听力 8.5 + 阅读 8.5 + 写作 7.0~7.5 + 口语 7.5 = 总分 8.0**，同时提供四科全面冲击 8.0 的高阶路径）。
- **教学语言风格**：**先说人话、再上学术**。绝不用晦涩术语糊弄初学者；每一个概念必须有“大白话原理解析 + 中英思维对比 + 真题级例句 + 避坑指南 + 随堂互动检测”。

---

## 2. 目录与文件所有权边界（防止多代理冲突）

1. **`data/github_sources.json`、`data/vocab_catalog.json`、`data/vocab/*.json`、`data/synonyms_master.json`、`scripts/build_vocab.py`**
   - 归属：`tier1_data_lead` 及其下属子代理
2. **`data/curriculum/roadmap.json`、`data/curriculum/stage0_foundation.json` ~ `stage5_sprint.json`**
   - 归属：`tier1_curriculum_lead` 及其下属子代理
3. **`data/labs/diagnostic_test.json`、`data/labs/sentence_surgery.json`、`data/labs/reading_mocks.json`、`data/labs/listening_mocks.json`、`data/labs/writing_studio.json`、`data/labs/speaking_bank.json`**
   - 归属：`tier1_labs_lead` 及其下属子代理
4. **`server/*.js`、`public/**`、`start.bat`、`start.ps1`、`README.md`**
   - 归属：`tier1_webapp_lead` 及其下属子代理 / 主控汇总

---

## 3. 数据文件 JSON Schema 规范

### 3.1 `data/github_sources.json`
```json
{
  "generatedAt": "ISO-8601",
  "totalUniqueWords": 15000,
  "totalEntriesAcrossBooks": 35000,
  "repositories": [
    {
      "id": "kylebing-english-vocabulary",
      "repo": "KyleBing/english-vocabulary",
      "url": "https://github.com/KyleBing/english-vocabulary",
      "license": "BSD-3-Clause",
      "stars": 2335,
      "usage": "高中、四级、六级、托福词汇释义、经典短语搭配与双语例句数据源",
      "localRawPath": "raw_github/kylebing_vocab"
    }
  ]
}
```

### 3.2 `data/vocab_catalog.json` 与 `data/vocab/<bookId>.json`
`data/vocab_catalog.json`:
```json
{
  "books": [
    {
      "id": "stage0_highschool",
      "title": "高中核心唤醒词库",
      "stage": 0,
      "targetBand": "4.0 → 5.0",
      "category": "foundation",
      "sourceRepo": "KyleBing/english-vocabulary + RealKai42/qwerty-learner",
      "description": "唤醒沉睡的高中3500核心词，配双音标、常用短语与例句",
      "wordCount": 3500,
      "file": "data/vocab/stage0_highschool.json"
    }
  ]
}
```
每个 `data/vocab/<bookId>.json` 为数组：
```json
[
  {
    "id": "stage0_highschool_0001",
    "word": "abandon",
    "ukphone": "[əˈbændən]",
    "usphone": "[əˈbændən]",
    "trans": ["v. 放弃，遗弃；n. 放任"],
    "pos": "v./n.",
    "phrases": [
      { "en": "abandon oneself to", "zh": "沉溺于" }
    ],
    "sentences": [
      { "en": "Never abandon hope even in the darkest hour.", "zh": "即使在最黑暗的时刻也不要放弃希望。" }
    ],
    "tags": ["高中唤醒", "高频"],
    "chapter": "Unit 1"
  }
]
```
必须生成的 13 本分级词书 `bookId` 列表：
1. `stage0_highschool`（高中核心唤醒词库）
2. `stage1_cet4`（四级桥梁核心词库）
3. `stage1_cet6_highfreq`（六级高频进阶词库）
4. `stage1_phrases`（四六级及核心短语词组库）
5. `stage2_ielts_bible`（雅思词汇真经核心库）
6. `stage2_listening_807`（王陆807雅思听力核心词）
7. `stage2_listening_scenes`（雅思听力十大高频场景词）
8. `stage2_oral_900`（雅思口语高频900句与表达）
9. `stage3_reading_538`（刘洪波雅思阅读538考点词 + 阅读考点词）
10. `stage3_wanglu_corpus`（雅思王听力语料库核心横向/纵向拼写词库 Ch.3/4/5/11）
11. `stage3_awl_academic`（AWL 学术英语 570 核心词族 Sublist 1-10，整合 `lpmi-13/machine_readable_wordlists` 与 `awl.json`）
12. `stage4_ielts_real_high`（雅思真题高频核心词 + 听力高频词）
13. `stage4_ielts_7000_adv`（冲击8.0分 雅思7000全覆盖高阶词库）

### 3.3 `data/synonyms_master.json`
用于“同义替换竞技场”及阅读/写作升格查询（不少于 120 组高含金量同义替换链）：
```json
{
  "groups": [
    {
      "id": "syn_001",
      "category": "阅读考点 & 写作升格",
      "basicWord": "important",
      "meaning": "重要的，关键的",
      "band6": ["significant", "vital", "essential"],
      "band75": ["crucial", "pivotal", "indispensable"],
      "band85": ["paramount", "imperative", "of overarching importance"],
      "cambridgeParaphrase": {
        "questionText": "play a key role in...",
        "passageText": "is pivotal to / acts as a cornerstone of..."
      },
      "usageNote": "paramount 多用于 is of paramount importance；imperative 强调紧迫必要性。"
    }
  ]
}
```

### 3.4 `data/curriculum/roadmap.json` 与 `data/curriculum/stage0_foundation.json` ~ `stage5_sprint.json`
`roadmap.json`:
```json
{
  "title": "从高中基础重塑到雅思 8.0 六阶通关体系",
  "scoreBlueprint": {
    "overall": 8.0,
    "listening": 8.5,
    "reading": 8.5,
    "writing": 7.5,
    "speaking": 7.5,
    "rationale": "雅思总分7.75即进位为8.0！中国考生最稳健的8分路径是：听力与阅读输入项冲8.5-9.0，写作与口语输出项稳7.0冲7.5。"
  },
  "stages": [
    {
      "stageId": 0,
      "code": "STAGE 0",
      "file": "stage0_foundation.json",
      "title": "唤醒与地基重塑期",
      "subtitle": "音标连读 + 说人话的核心语法 + 高中3500词唤醒",
      "targetBand": "起点 → 5.0",
      "recommendedWeeks": 4,
      "dailyMinutes": 90,
      "milestones": ["掌握48个国际音标与连读弱读规则", "吃透五大句型与三大从句骨架", "唤醒高中核心词汇至85%识别率"],
      "recommendedBooks": ["stage0_highschool"]
    }
  ],
  "studyPlans": [
    {
      "planId": "plan_9m_steady",
      "name": "9个月在职稳健冲8方案（推荐：每天1.5~2小时）",
      "totalWeeks": 36,
      "targetUser": "工作繁忙、多年未碰英语、希望稳扎稳打一次上岸8.0的群众",
      "weeklySchedule": [
        {
          "phase": "第 1-4 周（Stage 0 地基唤醒）",
          "dailyRoutine": [
            { "slot": "早晨/通勤 25min", "task": "FSRS 间隔重复刷《高中核心唤醒词库》60词 + 跟读音标" },
            { "slot": "晚间核心 45min", "task": "学习 Stage 0 语音/语法重塑课程 1 节 + 完成随堂检测" },
            { "slot": "睡前复盘 20min", "task": "错词本听音拼写 + 朗读 5 个核心句型例句" }
          ]
        }
      ]
    }
  ]
}
```
每个 `stageX_*.json`:
```json
{
  "stageId": 0,
  "title": "Stage 0：唤醒与地基重塑期",
  "overview": "...",
  "modules": [
    {
      "moduleId": "s0_m1",
      "title": "模块一：国际音标与真实听力连读密码",
      "lessons": [
        {
          "lessonId": "s0_m1_l1",
          "title": "第1课：为什么你看得懂却听不懂？48个音标与易混音急救",
          "durationMinutes": 35,
          "skill": "phonetics",
          "summary": "...",
          "plainExplanation": "给多年未学英语朋友的大白话导读...",
          "sections": [
            {
              "heading": "1. 单元音长短之争（不是单纯长短，而是肌肉松紧！）",
              "contentMarkdown": "支持丰富的 Markdown 表格、对比框、发音口型秘诀...",
              "examples": [
                { "en": "sheep /ʃiːp/ vs ship /ʃɪp/", "zh": "绵羊 vs 轮船（/iː/嘴角咧开微笑，/ɪ/下巴放松短促）", "ttsText": "sheep, ship. Look at that sheep on the ship." }
              ]
            }
          ],
          "keyFormulas": [
            "核心口诀1：...",
            "核心口诀2：..."
          ],
          "commonPitfalls": [
            { "wrong": "用汉字谐音标英语（如把 thank 读成 '三克'）", "right": "舌尖轻触上下齿间吐气发 /θ/：/θæŋk/", "why": "雅思口语发音项（Pronunciation）6分与8分的第一道分水岭就是齿间音 /θ/ /ð/ 和元音饱满度。" }
          ],
          "quiz": [
            {
              "qId": "s0_m1_l1_q1",
              "question": "在快速自然的英式听力中，'not at all' 通常会发生什么语音现象？",
              "options": [
                "每个词断开重读：not / at / all",
                "辅元连读变成类似 /ˈnɒtəˈtɔːl/",
                "all 不发音",
                "not 变成 no"
              ],
              "answerIndex": 1,
              "explanation": "前词词尾辅音 /t/ 遇到后词词首元音 /æ/ 和 /ɔː/ 会自然连读，听起来像 no-ta-tall，这就是很多同学背了单词却听不出来的原因。"
            }
          ]
        }
      ]
    }
  ]
}
```

### 3.5 `data/labs/` 专项实训与模考数据结构

1. **`data/labs/diagnostic_test.json`**：
   - 包含 `questions` 数组（共 30~32 题，覆盖 5 个梯度：`A2_HighSchool`, `B1_CET4`, `B2_IELTS6`, `C1_IELTS7`, `C2_IELTS8`，涵盖词汇辨析、核心语法、长难句逻辑、微型学术阅读、同义替换识别）。
   - 包含 `bandMapping` 数组：按完整卷得分推荐课程起点与练习方案，不折算雅思成绩。

2. **`data/labs/sentence_surgery.json`**：
   - 包含 `sentences` 数组（至少 25~30 句精选自雅思阅读C1-C2长难句与8分写作句型）：
   ```json
   {
     "sentences": [
       {
         "id": "ss_01",
         "difficulty": "Stage 1 入门 → 雅思 6.5",
         "sourceTopic": "环境与生态学",
         "english": "Although urban expansion has undeniably boosted economic productivity, the ecological toll exacted on surrounding wetlands remains a pressing concern that policymakers can no longer afford to ignore.",
         "trunk": {
           "subject": "the ecological toll",
           "verb": "remains",
           "objectOrComplement": "a pressing concern",
           "trunkTranslation": "生态代价仍然是一个紧迫的担忧。"
         },
         "clauses": [
           { "type": "让步状语从句", "text": "Although urban expansion has undeniably boosted economic productivity", "zh": "尽管城市扩张不可否认地促进了经济生产力" },
           { "type": "过去分词后置定语", "text": "exacted on surrounding wetlands", "zh": "对周边湿地所造成的（代价）" },
           { "type": "定语从句", "text": "that policymakers can no longer afford to ignore", "zh": "政策制定者再也无法承受去忽视的（担忧）" }
         ],
         "fullTranslation": "尽管城市扩张不可否认地提升了经济生产力，但其对周边湿地造成的生态代价，仍是政策制定者再也无法忽视的紧迫隐患。",
         "writingTakeaway": "写作8分句式模板：Although [让步事实], the [核心名词] + [过去分词后置修饰] + remains a pressing concern that [定语从句].",
         "checkQuestion": {
           "question": "这句话真正的主句主语（Subject）是谁？",
           "options": ["urban expansion", "economic productivity", "the ecological toll", "policymakers"],
           "answerIndex": 2,
           "explanation": "Although 引导的是从句，逗号后面的 the ecological toll 才是整个句子的核心主语，exacted on surrounding wetlands 是修饰它的后置定语。"
         }
       }
     ]
   }
   ```

3. **`data/labs/reading_mocks.json`**：
   - 整合 `raw_github/ielts-ai-dataset` 中的开源阅读篇章并深度精校扩充（至少 6 篇完整高质量学术阅读模拟篇章，涵盖历史考古、自然科学、心理学、人工智能、环境保护、社会教育，难度覆盖 Band 6.0 → 8.5）。
   - 每篇包含：`id`, `title`, `topic`, `targetBand`, `recommendedMinutes`, `sourceAttribution`, `paragraphs`（分段数组 `{ "label": "A", "en": "...", "zh": "..." }`）, `paraphraseTable`（本题核心同义替换表 `[{ "inQuestion": "...", "inPassage": "...", "meaning": "..." }]`）, `questions`（支持 `TFNG` 判断题、`MCQ` 单选题、`GAP` 摘要填空题、`HEADING` 段落匹配题，每题含 `id`, `type`, `prompt`, `options` (可选), `answer`, `locateParagraph`, `evidenceQuote`, `explanationZh`）。

4. **`data/labs/listening_mocks.json`**：
   - 整合 `raw_github/ielts-ai-dataset` 与王陆场景听力体系（至少 6 套覆盖 Part 1 生活对话、Part 2 导览独白、Part 3 学术研讨、Part 4 大学讲座的完整精听与做题单元）。
   - 每套包含：`id`, `part` (1~4), `title`, `scenario`, `targetBand`, `sourceAttribution`, `transcript`（分句数组：`[{ "speaker": "Advisor", "accent": "en-GB", "en": "...", "zh": "...", "keySignal": "注意转折词 However 后的真实答案" }]`，前端通过 Web Speech API 多音色分角色连续朗读并高亮当前句！）, `questions`（含 `GAP` 填空题与 `MCQ` 选择题，含 `answer`, `acceptedAnswers`, `explanationZh`, `trapNote`）。

5. **`data/labs/writing_studio.json`**：
   - 包含 `task1Prompts`（至少 6 道，覆盖动态折线图、静态柱状/表格图、饼图、流程图、地图变迁题，附带 SVG/数据表结构 `chartData` 供前端直接渲染图表！以及 **6.0分 vs 7.5分 vs 8.5分** 同题对比范文 + 中文考官逐段点评）
   - 包含 `task2Prompts`（至少 10 道，覆盖 Agree/Disagree、Discuss Both Views、Advantages/Disadvantages、Problem/Solution、Two-Part Question 五大母题，每题均提供审题逻辑拆解、正反论点词伙库、**6.0分基础版 vs 7.0分进阶版 vs 8.0+考官级范文**三档同题对比、四维评分解析 TR/CC/LR/GRA！）
   - 包含 `chinglishUpgrades`（至少 50 条中国考生高频低分表达 → 雅思 8.0 学术地道升级规则，供后端写作智能诊断引擎实时扫描用户作文并给出高亮升级建议！）。

6. **`data/labs/speaking_bank.json`**：
   - 整合 `raw_github/ielts-speaking-ai-accuracy/samples.json`（真实 CC BY 4.0 开源考官评分样本，翻译并补充中文提分拆解）
   - 包含 `storyAnchors`（**8大万能串题故事母题**：一位敬佩的长辈/跨文化人物、一次克服困难的经历、一本改变认知的书/电影、一项想学的新技能、一个安静治愈的地方、一件珍贵的旧物、一次难忘的旅行、一项环保/社区行动 —— 教你如何用8个故事串讲50+道 Part 2 题卡，专为多年未学英语的成年人定制接地气、不背假大空模板的真实故事！）
   - 包含 `topicSets`（至少 15 套完整 Part 1 + Part 2 + Part 3 题库，每题含 6.5分实用回答 vs 8.0分地道高分回答、高分习语/词伙标注、发音语调提示）。

---

## 4. 后端 REST API 规范 (`server/index.js`, 默认端口 `3080`)
- `GET /api/overview`：返回平台总览、GitHub开源数据源统计、课程总节数、词库总词量、用户当前学习进度摘要。
- `GET /api/sources`：返回 `data/github_sources.json`。
- `GET /api/curriculum`：返回 `roadmap.json` 及所有阶段的目录树与用户已完成课时列表。
- `GET /api/curriculum/stage/:stageId`：返回对应 `stageX_*.json` 完整课程内容。
- `GET /api/vocab/catalog`：返回 13 本词书目录及每本词书的用户掌握进度（新词/学习中/待复习/已掌握）。
- `GET /api/vocab/book/:bookId?page=1&pageSize=50&q=&filter=all`：分页/搜索返回词书词条及当前用户的 FSRS 记忆状态。
- `GET /api/vocab/review-queue?bookId=...&limit=30`：基于 FSRS/艾宾浩斯间隔重复算法，返回今日待复习 + 新学词队列。
- `POST /api/vocab/review`：提交单词记忆反馈 `{ word, bookId, grade: "again" | "hard" | "good" | "easy" }`，更新复习间隔与错词本。
- `GET /api/vocab/lookup?word=xxx`：全局划词秒查接口（跨 13 本 GitHub 开源词库 + 同义替换库聚合查询音标、释义、短语、例句、同义升格词！）。
- `GET /api/synonyms`：返回 `data/synonyms_master.json`。
- `GET /api/labs/:labName`：`labName` 支持 `diagnostic`, `sentence-surgery`, `reading`, `listening`, `writing`, `speaking`。
- `POST /api/writing/analyze` 检查字数、题目相关线索、篇章结构、重复、拼写和语法线索。输入 `{ taskType, promptId, text, firstDraft?, preview? }`。每份文本不超过 30000 个字符。`preview: true` 不改写用户草稿。返回的 `assessment` 包含原句、修改动作和规则边界。原 `scores` 字段为兼容保留，不能作为真实预测。
- `GET /api/user/state` 返回当前学习者的档案，`?view=app` 用精简视图，去掉词卡全量记录与词书映射。单词汇总从 `/api/overview` 的 `stats` 获取。
- `POST /api/user/progress` 继续接收课程、计划、摸底、任务与草稿等动作。学习者档案保存在 `data/users/` 下。访客只在本设备的浏览器身份下继续使用。历史单人存档 `data/user_state.json` 不纳入公开读取、构建或验收。

## 5. 短练、复测和学习记录

- `data/practice_sets.json` 的 `sets[]` 含 `id, dimension, tag, rule, tasks`。每组两题，分别为 `a` 和 `b`，记录 `id, prompt, cue, answers[], why`。共五个维度，与摸底题 `dimension` 对应。通过 `GET /api/labs/practice-sets` 读取。
- 课程每课新增 `application`，含 `goal, model, checks[2]`。应用任务的英文草稿仅留在当前视图，练习记录不发送这些句子。
- `POST /api/user/practice` 接收 `{ id, skill, unitId, items?, tag?, retry?, review?, seconds?, words?, focus?, batch?, unitSize? }`。客观题 `items[]` 使用 `{ id, tag, correct, dimension? }`，一次最多 100 道不重复的题。短练的 `batch` 表示三对题的组号，支持当天从未完成的问题继续。`retry` 表示重做，`review` 表示错题专项复习。词汇由词卡系统单独调度。
- 同一接口支持 `{action:"minutes",minutes:15|30|60}` 和 `{action:"diagnosticDraft",answers}`。前者仅选择每日练习量，不替换长期计划。后者的答案索引对应原始选项，-1 表示暂时不会。正式交卷后清除草稿。
- 学习档案 `learning` 保存 `minutes`、最近 400 条 `events` 和最多 1600 条题目记录 `attempts`。按科目、单元和题号标识同一道题。记录首次独立作答、最近一次答错日期和下次复测日。首次答错后隔天复测，连续通过后间隔 3 天和 7 天。到期答错会重新排期，同日重复做对不提前晋级。日历以服务所在时区为准。
- `data/checkpoints.json` 包含八套独立小测 `forms[]`，每套含六题。`GET /api/user/checkpoints` 列出测验和个人首次结果；用 `?id=A` 等选择试卷。提交前仅返回题面。`POST /api/user/checkpoints` 以 `{id,answers,seconds}` 提交，按选项原文或填空答案判定，`?` 表示暂时不会。重复提交只返回原结果，复测不改首答。
- 完整作文的初稿与当前稿分别为 `essayDrafts[promptId].firstDraft` 和 `.text`。口语只保存练习维度、时长和自评摘要，不发送录音。口语话题的 `unitId` 加 `tag` 可用于回到同一部分和问题。

## 6. 词汇和专项材料增量

- `data/vocab_contexts.json` 按词条索引两道原创语境练习，字段为 `en, zh, note`。首条可带 `use: {task,example}` 用于造句自查。
- `/api/vocab/review-queue` 支持 `newLimit`（跨词书的每日新词上限）、`drill=1`（允许额外练习）和词书 `_contexts`。响应记录 `contexts`、`practiceOnly` 和 `stats.introducedToday / nextReviewAt` 等信息。提交复习可带 `lastReviewedAt`，`applied:false` 表示本次没有更新日程。每张卡用 `firstReviewedAt` 标记首次学习。
- `data/paraphrase_drills.json` 的 `contrastSets` 和 `wordPairs` 由 `GET /api/synonyms` 和原有 `groups` 一起返回。独立文件不会被旧的词组构建脚本重写。
- 阅读、听力可用 `unitId` 和 `reviewId` 直接定位一道题，`remaining=1` 继续未做部分。听力题的 `evidenceTurns` 按 1 起算。内置音频在 `transcript[].audio` 指向站内 MP3，未设置时使用设备语音。听写与辅助阅读不覆盖盲听成绩。
- 阅读与听力的 `setId, setTitle, setPart` 表示可连续练习的原创卷。口语练习和写作改写分别支持 `mode=transfer` 和 `mode=rewrite`。

## 7. 独立测量

- `GET /api/user/benchmarks` 与 `POST /api/user/benchmarks` 均返回 `{ records, today }`。记录字段为 `id, source, skill, date, score, focus`。按日期倒序排列，同一天、同来源、同科目保留一个观测值，最多 100 条。
- `add`、`edit`、`remove` 分别新增、更正和移除。`paper` 是 40 题完整听力或学术阅读的正确数。`teacher` 对应教师评阅的写作或口语。`official` 对应单项正式成绩。后两者以 0.5 分为步长。
- 练习记录、课程完成和外部成绩相互独立，不把任务完成次数换算为分数，也不把录入成绩算成当日答题。

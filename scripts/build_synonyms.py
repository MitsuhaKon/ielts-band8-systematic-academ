#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Generator and validator for x:\\IELTS\\data\\synonyms_master.json.
Synthesizes high-value IELTS synonym & paraphrase chains from:
  - raw_github/ielts-materials/vocabulary.md (and reading.md / writing.md / assets/Vocabulary)
  - raw_github/qwerty_dicts/IELTSLiuHongbo538.json
  - raw_github/qwerty_dicts/IELTS_reading_test_points.json
Tailored for high-school background adult learners aiming for IELTS 8.0.
"""

import json
import os
import sys

GROUPS = [
    # =========================================================================
    # 1. 高频形容词升格 (syn_001 - syn_022)
    # =========================================================================
    {
        "id": "syn_001",
        "category": "高频形容词升格",
        "basicWord": "important",
        "meaning": "重要的，关键的",
        "band6": ["significant", "vital", "essential"],
        "band75": ["crucial", "pivotal", "indispensable"],
        "band85": ["paramount", "imperative", "of overarching importance"],
        "cambridgeParaphrase": {
            "questionText": "Clean water plays an important role in preventing infectious diseases.",
            "passageText": "Access to uncontaminated water is pivotal to — indeed, an indispensable cornerstone of — public disease prevention."
        },
        "usageNote": "大白话区分：important 太万金油，考官看腻了。想强调“缺它不可”用 indispensable；强调“核心转折点”用 pivotal（常搭配 pivotal to）；8.5分大招 paramount 多作表语（is of paramount importance），而 imperative 带有“火烧眉毛、必须马上做”的紧迫感（It is imperative that...）。"
    },
    {
        "id": "syn_002",
        "category": "高频形容词升格",
        "basicWord": "good",
        "meaning": "有益的，积极的，有利的",
        "band6": ["beneficial", "helpful", "positive"],
        "band75": ["advantageous", "favorable", "constructive"],
        "band85": ["conducive", "salutary", "instrumentally beneficial"],
        "cambridgeParaphrase": {
            "questionText": "Regular outdoor exercise is good for children's mental health.",
            "passageText": "Consistent exposure to outdoor physical activity proves highly conducive to youngsters' psychological well-being."
        },
        "usageNote": "大白话避坑：大作文千万别通篇 good！表达“对……有好处”时，6-7分稳用 be beneficial to；冲8分必背黄金词伙 be conducive to（有助于促成某种好结果，注意这里的 to 是介词，后面只能接名词或动名词 -ing，绝不能接动词原形！）。"
    },
    {
        "id": "syn_003",
        "category": "高频形容词升格",
        "basicWord": "bad",
        "meaning": "有害的，不利的，恶劣的",
        "band6": ["harmful", "negative", "damaging"],
        "band75": ["detrimental", "adverse", "destructive"],
        "band85": ["deleterious", "pernicious", "inimical"],
        "cambridgeParaphrase": {
            "questionText": "Long working hours can have a bad effect on family relationships.",
            "passageText": "Prolonged working schedules exert a pernicious and detrimental influence on domestic harmony."
        },
        "usageNote": "大白话区分：bad 太口语化。写作讲“有害的”首选 be detrimental to（替掉 be bad for）；讲“不良影响/副作用”最地道搭配是 adverse effects；8.5分词 pernicious 特指“潜移默化、慢慢侵蚀的恶果”（如短视频成瘾、慢性污染），用出来考官眼前一亮。"
    },
    {
        "id": "syn_004",
        "category": "高频形容词升格",
        "basicWord": "big",
        "meaning": "巨大的，庞大的，可观的",
        "band6": ["huge", "enormous", "massive"],
        "band75": ["substantial", "considerable", "vast"],
        "band85": ["immense", "colossal", "astronomical"],
        "cambridgeParaphrase": {
            "questionText": "The government spent a big amount of money on space exploration.",
            "passageText": "Astronomical sums of public revenue were allocated to aerospace expeditions."
        },
        "usageNote": "大白话搭配指南：huge/massive 偏口语或物理体积大；学术写作修饰“数量、变化、资金大”最稳的是 substantial 和 considerable（如 substantial investment）。别把 considerate（体贴的）和 considerable（相当大的）拼混！astronomical 专修“天文数字般的开销或价格”。"
    },
    {
        "id": "syn_005",
        "category": "高频形容词升格",
        "basicWord": "small",
        "meaning": "微小的，微不足道的，少量的",
        "band6": ["tiny", "slight", "minor"],
        "band75": ["minimal", "marginal", "modest"],
        "band85": ["negligible", "minuscule", "infinitesimal"],
        "cambridgeParaphrase": {
            "questionText": "The new policy had only a very small impact on carbon emissions.",
            "passageText": "The newly enacted regulation yielded a negligible reduction in overall carbon output."
        },
        "usageNote": "大白话区分：小作文写“小幅增长”用 a modest/marginal increase（千万别写 a small up）；大作文或阅读里表示“小到可以忽略不计”的王牌词是 negligible（比如副作用极小、误差极小），阅读判断题常把 negligible 改写成 almost no 来考同义替换。"
    },
    {
        "id": "syn_006",
        "category": "高频形容词升格",
        "basicWord": "many",
        "meaning": "许多的，大量的",
        "band6": ["numerous", "plenty of", "a large number of"],
        "band75": ["a multitude of", "a wide array of", "scores of"],
        "band85": ["myriad", "a plethora of", "a proliferation of"],
        "cambridgeParaphrase": {
            "questionText": "Many species of insects live in the tropical canopy.",
            "passageText": "The tropical forest canopy harbors myriad insect species."
        },
        "usageNote": "大白话避坑：先分清可数不可数！numerous / a multitude of 只修饰可数名词复数。8.5分词 myriad 既能直接当形容词（myriad problems，不加 of），也能说 a myriad of problems；而 a plethora of 略带“多到过剩、泛滥”的意味（如网络上虚假信息泛滥 a plethora of misinformation）。"
    },
    {
        "id": "syn_007",
        "category": "高频形容词升格",
        "basicWord": "common",
        "meaning": "普遍的，盛行的，随处可见的",
        "band6": ["widespread", "universal", "frequent"],
        "band75": ["prevalent", "prevailing", "customary"],
        "band85": ["ubiquitous", "pervasive", "omnipresent"],
        "cambridgeParaphrase": {
            "questionText": "Smartphones have become very common in modern daily life.",
            "passageText": "Mobile digital devices have become ubiquitous across contemporary society."
        },
        "usageNote": "大白话区分：prevalent 指在特定人群或时期“流行、盛行”（如近视在青少年中很普遍 myopia is prevalent among teenagers）；8.5分神词 ubiquitous 指“无处不在的”（修饰科技、塑料、广告极佳）；pervasive 则常带一点负面或深层渗透感（如无孔不入的焦虑 pervasive anxiety）。"
    },
    {
        "id": "syn_008",
        "category": "高频形容词升格",
        "basicWord": "difficult",
        "meaning": "困难的，艰巨的，棘手的",
        "band6": ["challenging", "tough", "demanding"],
        "band75": ["formidable", "arduous", "daunting"],
        "band85": ["insurmountable", "herculean", "intractable"],
        "cambridgeParaphrase": {
            "questionText": "Crossing the desert on foot was an extremely difficult journey.",
            "passageText": "Traversing the arid expanse on foot proved an arduous and daunting expedition."
        },
        "usageNote": "大白话选词技巧：工作学习“要求高、费神”用 demanding；爬山、改革这种“费劲劳累的苦差事”用 arduous；让人一看就“发怵、望而生畏的任务”用 a daunting/formidable task；而 intractable 专指贫困、腐败等“顽固棘手、久治不愈的难题”。"
    },
    {
        "id": "syn_009",
        "category": "高频形容词升格",
        "basicWord": "easy",
        "meaning": "简单的，容易理解的，不费力的",
        "band6": ["simple", "accessible", "clear"],
        "band75": ["straightforward", "uncomplicated", "effortless"],
        "band85": ["self-explanatory", "elementary", "unencumbered"],
        "cambridgeParaphrase": {
            "questionText": "The instructions for assembling the device are quite easy to follow.",
            "passageText": "The assembly guidelines are remarkably straightforward and self-explanatory."
        },
        "usageNote": "大白话避坑：在学术写作里写 easy 会显得很幼稚。表示“步骤不绕弯子、清晰好懂”最地道的是 straightforward；如果指书籍、博物馆或技术对普通大众“通俗易懂、门槛低”，剑桥真题最爱用 accessible（如 make science accessible to the public）。"
    },
    {
        "id": "syn_010",
        "category": "高频形容词升格",
        "basicWord": "obvious",
        "meaning": "明显的，显而易见的",
        "band6": ["clear", "apparent", "visible"],
        "band75": ["evident", "distinct", "pronounced"],
        "band85": ["conspicuous", "manifest", "unmistakable"],
        "cambridgeParaphrase": {
            "questionText": "There is an obvious difference between urban and rural lifestyles.",
            "passageText": "A pronounced disparity is evident between metropolitan and rural modes of living."
        },
        "usageNote": "大白话用法：写作开头句少写 It is obvious that（显得武断），换成 It is evident/apparent that 更客观学术。修饰“差距、变化很显著”用 pronounced（注意它作形容词是“显著的”，不是发音！）；修饰“因为显眼而引人注意”用 conspicuous（如 conspicuous consumption 炫耀性消费）。"
    },
    {
        "id": "syn_011",
        "category": "高频形容词升格",
        "basicWord": "complex",
        "meaning": "复杂的，错综复杂的",
        "band6": ["complicated", "detailed", "mixed"],
        "band75": ["sophisticated", "intricate", "multifaceted"],
        "band85": ["convoluted", "labyrinthine", "byzantine"],
        "cambridgeParaphrase": {
            "questionText": "Bees use a complex dance system to share the location of food.",
            "passageText": "Honeybees employ an intricate choreography to communicate foraging coordinates."
        },
        "usageNote": "大白话褒贬红线：complicated 常带“麻烦、乱”的负面感；sophisticated 是大褒义词，指机器“精密高端”或人“见多识广”；intricate 强调“结构精巧细腻”（如生物机制、花纹）；大作文分析社会问题必用 multifaceted（多维度的、盘根错节的，如 a multifaceted issue）。"
    },
    {
        "id": "syn_012",
        "category": "高频形容词升格",
        "basicWord": "new",
        "meaning": "新颖的，创新的，前所未有的",
        "band6": ["fresh", "modern", "up-to-date"],
        "band75": ["novel", "innovative", "cutting-edge"],
        "band85": ["groundbreaking", "unprecedented", "pioneering"],
        "cambridgeParaphrase": {
            "questionText": "Scientists proposed a completely new method for recycling plastics.",
            "passageText": "Researchers put forward a novel and groundbreaking approach to polymer reclamation."
        },
        "usageNote": "大白话阅读考点：看到 novel 千万别只想到“小说”！雅思阅读里 90% 的 novel 都是形容词“新颖独特的”（a novel approach）。修饰尖端科技用 cutting-edge；强调“史无前例、以前从未有过”用 unprecedented（写疫情、AI爆发、极端气候的满分标配词）。"
    },
    {
        "id": "syn_013",
        "category": "高频形容词升格",
        "basicWord": "outdated",
        "meaning": "过时的，陈旧的，被淘汰的",
        "band6": ["old-fashioned", "out of date", "dated"],
        "band75": ["obsolete", "outmoded", "antiquated"],
        "band85": ["archaic", "anachronistic", "superseded"],
        "cambridgeParaphrase": {
            "questionText": "Digital streaming has made DVD players almost completely outdated.",
            "passageText": "The rise of cloud-based streaming platforms has rendered optical disc players virtually obsolete."
        },
        "usageNote": "大白话区分：old-fashioned 只是“款式老派”（甚至可能有点复古韵味）；obsolete 则是彻底“被时代淘汰、没法再用了”（黄金搭配 render sth. obsolete 使某物彻底淘汰）；antiquated 和 archaic 常用来批评“陈腐僵化的旧制度、旧观念”（如 antiquated teaching methods）。"
    },
    {
        "id": "syn_014",
        "category": "高频形容词升格",
        "basicWord": "fast",
        "meaning": "迅速的，急剧的，敏捷的",
        "band6": ["rapid", "quick", "speedy"],
        "band75": ["swift", "accelerated", "brisk"],
        "band85": ["precipitous", "exponential", "breakneck"],
        "cambridgeParaphrase": {
            "questionText": "Technology is developing at a very fast speed in the 21st century.",
            "passageText": "Technological innovation is advancing at an exponential, almost breakneck pace."
        },
        "usageNote": "大白话搭配指南：英语里“速度快”不说 fast speed，地道说法是 at a rapid/breakneck pace！swift 常用于“迅速果断的行动”（swift action）；exponential 原指数学“指数级的”，写作中形容科技发展或人口“呈几何级数狂飙”（exponential growth）极有学术分量。"
    },
    {
        "id": "syn_015",
        "category": "高频形容词升格",
        "basicWord": "expensive",
        "meaning": "昂贵的，代价高昂的",
        "band6": ["costly", "high-priced", "dear"],
        "band75": ["exorbitant", "extravagant", "steep"],
        "band85": ["prohibitive", "prohibitively expensive", "astronomically priced"],
        "cambridgeParaphrase": {
            "questionText": "Housing in big cities has become too expensive for young graduates.",
            "passageText": "Metropolitan property prices have become prohibitive for recent university graduates."
        },
        "usageNote": "大白话高分逻辑：costly 既能指“花钱多”，也能指“代价惨重”（a costly mistake）。8.5分考官最爱用 prohibitive（源自 prohibit 禁止）——字面意思是“贵到相当于禁止你买”，即“令人望而却步的高价”（prohibitive housing costs），比 too expensive 高级十倍！"
    },
    {
        "id": "syn_016",
        "category": "高频形容词升格",
        "basicWord": "dangerous",
        "meaning": "危险的，有严重隐患的",
        "band6": ["risky", "unsafe", "threatening"],
        "band75": ["hazardous", "perilous", "menacing"],
        "band85": ["precarious", "treacherous", "fraught with peril"],
        "cambridgeParaphrase": {
            "questionText": "Factory workers were exposed to dangerous chemicals without protection.",
            "passageText": "Industrial laborers were subjected to hazardous chemical agents lacking adequate safeguards."
        },
        "usageNote": "大白话场景匹配：化学物质、垃圾、环境对健康有危害，必用 hazardous（如 hazardous waste）；路途、天气凶险莫测用 treacherous；而 precarious 特指“摇摇欲坠、朝不保夕的不安全状态”（比如打零工的 precarious employment 或濒危物种的处境）。"
    },
    {
        "id": "syn_017",
        "category": "高频形容词升格",
        "basicWord": "famous",
        "meaning": "著名的，享誉盛名的",
        "band6": ["well-known", "celebrated", "noted"],
        "band75": ["renowned", "prominent", "distinguished"],
        "band85": ["illustrious", "eminent", "acclaimed"],
        "cambridgeParaphrase": {
            "questionText": "The city is famous for its ancient architectural heritage.",
            "passageText": "The municipality is internationally renowned for its centuries-old architectural legacy."
        },
        "usageNote": "大白话褒贬避坑：renowned / acclaimed / eminent 全是褒义词，适合夸学者、景点、大师（be renowned for...）。千万小心阅读与写作大陷阱 notorious（臭名昭著的）！很多同学背词只记“出名的”，结果写出 China is notorious for pandas，这就闹出天大笑话了！"
    },
    {
        "id": "syn_018",
        "category": "高频形容词升格",
        "basicWord": "boring",
        "meaning": "枯燥乏味的，单调沉闷的",
        "band6": ["dull", "tiring", "uninteresting"],
        "band75": ["tedious", "monotonous", "repetitive"],
        "band85": ["mundane", "humdrum", "mind-numbing"],
        "cambridgeParaphrase": {
            "questionText": "Robots can take over boring factory tasks from human workers.",
            "passageText": "Automated machinery can relieve human labor of tedious, monotonous assembly-line routines."
        },
        "usageNote": "大白话精准选词：口语和写作告别 boring！如果因为“又长又繁琐”而无聊（比如填表、背枯燥数据）用 tedious；因为“千篇一律没变化”而单调（如流水线工作）用 monotonous；指“柴米油盐、平淡世俗的日常琐事”用 mundane（mundane daily chores）。"
    },
    {
        "id": "syn_019",
        "category": "高频形容词升格",
        "basicWord": "rich",
        "meaning": "富裕的，经济优渥的",
        "band6": ["wealthy", "well-off", "prosperous"],
        "band75": ["affluent", "privileged", "flourishing"],
        "band85": ["opulent", "well-heeled", "economically endowed"],
        "cambridgeParaphrase": {
            "questionText": "People in rich countries often consume far more energy per person.",
            "passageText": "Citizens residing in affluent nations typically exhibit disproportionately high per-capita energy consumption."
        },
        "usageNote": "大白话搭配：大作文写“富国/富人”千万别总写 rich countries / rich people，直接升级为 affluent nations / affluent households 或 socioeconomically privileged groups。opulent 强调“奢华阔绰的”（多修饰豪宅、排场），口语里形容有钱人可以说 well-off 或 well-heeled。"
    },
    {
        "id": "syn_020",
        "category": "高频形容词升格",
        "basicWord": "poor",
        "meaning": "贫穷的，匮乏的，弱势的",
        "band6": ["needy", "low-income", "underdeveloped"],
        "band75": ["impoverished", "underprivileged", "deprived"],
        "band85": ["destitute", "indigent", "economically marginalized"],
        "cambridgeParaphrase": {
            "questionText": "Free school meals help children from poor families concentrate in class.",
            "passageText": "Subsidized nutrition programs enable pupils from underprivileged and impoverished backgrounds to maintain classroom focus."
        },
        "usageNote": "大白话得体表达：学术英语非常讲究体面与精确。写“贫困地区/家庭”用 impoverished regions / deprived communities；写教育公平话题的“弱势群体学生”用 underprivileged children；destitute 则指“一贫如洗、连温饱住所都没有的赤贫状态”，程度最重。"
    },
    {
        "id": "syn_021",
        "category": "高频形容词升格",
        "basicWord": "controversial",
        "meaning": "有争议的，引发分歧的",
        "band6": ["debatable", "disputed", "questionable"],
        "band75": ["contentious", "divisive", "hotly debated"],
        "band85": ["polarizing", "fraught with controversy", "deeply contested"],
        "cambridgeParaphrase": {
            "questionText": "Using animals in medical experiments remains a controversial topic.",
            "passageText": "Animal testing in biomedical research remains a deeply contentious and polarizing issue."
        },
        "usageNote": "大白话神级替身：Task 2 双边讨论题（Discuss both views）开头第一句，大家都会写 controversial，想拿 7.5+ 就换成 contentious（争论激烈的）或 polarizing（让公众观点两极分化的，比如人工智能监控、基因编辑都是 a polarizing issue）。"
    },
    {
        "id": "syn_022",
        "category": "高频形容词升格",
        "basicWord": "feasible",
        "meaning": "可行的，切实有效的，行得通的",
        "band6": ["possible", "practical", "workable"],
        "band75": ["viable", "realistic", "achievable"],
        "band85": ["practicable", "economically viable", "pragmatically sound"],
        "cambridgeParaphrase": {
            "questionText": "Solar power is now a feasible alternative to coal in many regions.",
            "passageText": "Photovoltaic energy now represents an economically viable substitute for fossil fuels across numerous territories."
        },
        "usageNote": "大白话阅读与写作必考词：刘洪波538核心考点词！阅读里看到 viable alternative 就等于 feasible/practical choice（切实可行的替代方案）。注意区分 practical（实用的/务实的，可修人也可修方案）和 practicable（仅指计划/方案在现实操作中“行得通的”）。"
    },

    # =========================================================================
    # 2. 学术动词精准替换 (syn_023 - syn_044)
    # =========================================================================
    {
        "id": "syn_023",
        "category": "学术动词精准替换",
        "basicWord": "improve",
        "meaning": "改善，提升，增强",
        "band6": ["promote", "boost", "upgrade"],
        "band75": ["enhance", "elevate", "strengthen"],
        "band85": ["augment", "bolster", "ameliorate"],
        "cambridgeParaphrase": {
            "questionText": "Green spaces in cities can improve residents' quality of life.",
            "passageText": "Urban parkland serves to enhance civic well-being and ameliorate harsh living conditions."
        },
        "usageNote": "大白话精准搭配：enhance 适合搭配“能力、效率、体验、声誉”（enhance efficiency）；bolster 像垫枕头一样“巩固、提振”（bolster public confidence 提振公众信心）；8.5分词 ameliorate 专门用来“改善糟糕的局面”（如贫困、病痛、恶劣环境），别拿去修饰本就很好的东西！"
    },
    {
        "id": "syn_024",
        "category": "学术动词精准替换",
        "basicWord": "solve",
        "meaning": "解决，应对，处理（问题）",
        "band6": ["deal with", "handle", "settle"],
        "band75": ["tackle", "address", "combat"],
        "band85": ["rectify", "remedy", "redress"],
        "cambridgeParaphrase": {
            "questionText": "Governments must work together to solve global warming.",
            "passageText": "International authorities must collaborate to address and combat climate change."
        },
        "usageNote": "大白话避坑指南：现实社会大问题（如老龄化、贫富差距）很难彻底“一劳永逸地 solve”，所以母语考官最爱用 address the issue（着手应对）和 tackle the problem（合力攻克）。如果是“纠正错误/缺陷”用 rectify；“矫正不公平/失衡”用 redress socioeconomic imbalances。"
    },
    {
        "id": "syn_025",
        "category": "学术动词精准替换",
        "basicWord": "think",
        "meaning": "认为，主张，持……观点",
        "band6": ["believe", "argue", "claim"],
        "band75": ["maintain", "contend", "assert"],
        "band85": ["posit", "postulate", "subscribe to the view"],
        "cambridgeParaphrase": {
            "questionText": "Some economists think that automation will create more jobs than it destroys.",
            "passageText": "Proponents of automation contend that technological displacement will ultimately yield a net gain in employment."
        },
        "usageNote": "大白话写作提分点：Task 2 引述双方观点时，彻底戒掉 some people think！正方“力主、坚称”用 contend 或 maintain（Some critics contend that...）；学者“提出理论假设”用 posit；表达“我赞同某观点”用 I subscribe to the view that...，瞬间拉满学术腔调。"
    },
    {
        "id": "syn_026",
        "category": "学术动词精准替换",
        "basicWord": "show",
        "meaning": "表明，证明，揭示，体现",
        "band6": ["indicate", "reveal", "display"],
        "band75": ["demonstrate", "illustrate", "manifest"],
        "band85": ["exemplify", "corroborate", "attest to"],
        "cambridgeParaphrase": {
            "questionText": "Recent brain scans show how sleep affects memory storage.",
            "passageText": "Contemporary neuroimaging studies demonstrate and corroborate the role of sleep in memory consolidation."
        },
        "usageNote": "大白话大小作文通吃：小作文写“图表显示”用 illustrate / indicate；大作文写“研究证明”用 demonstrate；如果是“新证据印证、坐实了之前的结论”用 corroborate；“是……的典型例证”用 exemplify（This is vividly exemplified by...）。注意以上动词在主动语态后直接跟宾语！"
    },
    {
        "id": "syn_027",
        "category": "学术动词精准替换",
        "basicWord": "use",
        "meaning": "使用，利用，调动（资源/技术）",
        "band6": ["employ", "apply", "adopt"],
        "band75": ["utilize", "exploit", "tap into"],
        "band85": ["harness", "leverage", "deploy"],
        "cambridgeParaphrase": {
            "questionText": "Coastal countries can use wave power to produce clean electricity.",
            "passageText": "Maritime nations have the capacity to harness tidal energy to generate sustainable power."
        },
        "usageNote": "大白话选词秘诀：employ 后接方法/策略时不是“雇佣”，而是“采用”（employ a strategy）！harness 原指给马套缰绳，现专指“驾驭并利用自然力、潜能或新技术”（harness solar energy / harness AI）；exploit 在阅读里如果是利用资源是中性词（exploit wind power），接人则是贬义“剥削”。"
    },
    {
        "id": "syn_028",
        "category": "学术动词精准替换",
        "basicWord": "get",
        "meaning": "获得，习得，取得",
        "band6": ["obtain", "gain", "receive"],
        "band75": ["acquire", "attain", "secure"],
        "band85": ["procure", "garner", "reap"],
        "cambridgeParaphrase": {
            "questionText": "Children get social skills through playing team games.",
            "passageText": "Youngsters acquire interpersonal competencies by engaging in collaborative play."
        },
        "usageNote": "大白话彻底告别 get：get 是英语里最口语的词，正式写作一律换掉！学知识、练技能必用 acquire（acquire knowledge/skills）；经过努力“达成目标/学位”用 attain；“赢得广泛支持或赞誉”用 garner public support；“收获好处/回报”用黄金搭配 reap the benefits of..."
    },
    {
        "id": "syn_029",
        "category": "学术动词精准替换",
        "basicWord": "give",
        "meaning": "提供，给予，赋予，拨给",
        "band6": ["provide", "offer", "supply"],
        "band75": ["allocate", "grant", "render"],
        "band85": ["confer", "impart", "furnish"],
        "cambridgeParaphrase": {
            "questionText": "Teachers should not only give facts to students, but also teach them how to think.",
            "passageText": "Educators ought not merely to impart factual information, but to cultivate critical inquiry."
        },
        "usageNote": "大白话精准搭配：老师“传授知识/价值观”用 impart knowledge to students（比 give/teach 高级太多！）；政府“拨款、分配资源”用 allocate funds to...；法律或学位“赋予某人权利/优势”用 confer an advantage on sb.；家具/设备配套“提供”可用 furnish sb. with sth."
    },
    {
        "id": "syn_030",
        "category": "学术动词精准替换",
        "basicWord": "keep",
        "meaning": "保持，保留，保护，维持",
        "band6": ["maintain", "save", "hold"],
        "band75": ["preserve", "retain", "sustain"],
        "band85": ["conserve", "safeguard", "perpetuate"],
        "cambridgeParaphrase": {
            "questionText": "Minority communities are trying hard to keep their traditional languages.",
            "passageText": "Indigenous populations are striving to preserve and safeguard their ancestral tongues."
        },
        "usageNote": "大白话四兄弟辨析：preserve 强调“原封不动地保存好，防损坏消失”（如古迹、传统文化）；conserve 强调“节约使用有限资源”（conserve water/wildlife）；retain 是“留住不流失”（retain talented staff / retain moisture）；perpetuate 常带贬义，指“使坏事延续固化”（perpetuate inequality）。"
    },
    {
        "id": "syn_031",
        "category": "学术动词精准替换",
        "basicWord": "change",
        "meaning": "改变，调整，重塑，彻底变革",
        "band6": ["alter", "modify", "shift"],
        "band75": ["transform", "reshape", "revise"],
        "band85": ["revolutionize", "overhaul", "metamorphose"],
        "cambridgeParaphrase": {
            "questionText": "The internet has completely changed how people shop and communicate.",
            "passageText": "Digital connectivity has fundamentally revolutionized consumer behavior and interpersonal communication."
        },
        "usageNote": "大白话轻重梯度：小修小改（如改条款、微调基因）用 modify 或 alter；外观或性质“大变样”用 transform / reshape；如果是互联网、AI 带来的“翻天覆地的颠覆性变革”用 revolutionize；如果是对漏洞百出的医疗/教育制度进行“全面大修、彻底整改”，用 overhaul（overhaul the curriculum）！"
    },
    {
        "id": "syn_032",
        "category": "学术动词精准替换",
        "basicWord": "stop",
        "meaning": "遏制，阻止，限制，叫停",
        "band6": ["prevent", "limit", "halt"],
        "band75": ["curb", "restrain", "inhibit"],
        "band85": ["stem", "arrest", "stifle"],
        "cambridgeParaphrase": {
            "questionText": "Strict laws are needed to stop the spread of false news online.",
            "passageText": "Stringent legislation is required to curb and stem the proliferation of digital misinformation."
        },
        "usageNote": "大白话考官级搭配：控制坏趋势（如通胀、碳排放、犯罪）别用 stop，用 curb（curb emissions，源自勒住马嚼子）！arrest 作动词除了“逮捕”，在8分写作里表示“遏制恶化进程”（arrest the decline of biodiversity）；而 stifle 带贬义，指“扼杀创造力/言论”（stifle creativity）。"
    },
    {
        "id": "syn_033",
        "category": "学术动词精准替换",
        "basicWord": "encourage",
        "meaning": "鼓励，培养，激发，促进",
        "band6": ["promote", "inspire", "motivate"],
        "band75": ["foster", "cultivate", "stimulate"],
        "band85": ["incentivize", "galvanize", "nurture"],
        "cambridgeParaphrase": {
            "questionText": "Tax cuts can encourage companies to switch to clean energy.",
            "passageText": "Fiscal rebates can effectively incentivize corporations to transition toward renewable energy."
        },
        "usageNote": "大白话场景分类：教育类话题讲“从小培养孩子的独立性/创造力”，foster、cultivate、nurture 三剑客随便换；经济政策类话题讲“用奖金或减税去激励某行为”，必用 incentivize sb. to do sth.；而 galvanize 指“像通了电一样激起人们立刻行动”（galvanize public action）。"
    },
    {
        "id": "syn_034",
        "category": "学术动词精准替换",
        "basicWord": "destroy",
        "meaning": "破坏，摧毁，侵蚀，重创",
        "band6": ["damage", "ruin", "wreck"],
        "band75": ["devastate", "impair", "undermine"],
        "band85": ["ravage", "decimate", "erode"],
        "cambridgeParaphrase": {
            "questionText": "Constant criticism can slowly destroy a child's self-confidence.",
            "passageText": "Persistent negative feedback can gradually erode and undermine a youngster's self-esteem."
        },
        "usageNote": "大白话程度避坑：不是所有破坏都是“炸成废墟（destroy）”！听力视力或认知功能“受损变差”用 impair（impair cognitive development）；信任、健康、社会凝聚力被“暗中削弱、动摇根基”用 undermine 或 erode（侵蚀）；战争灾害“大面积重创”才用 devastate 或 ravage。"
    },
    {
        "id": "syn_035",
        "category": "学术动词精准替换",
        "basicWord": "ignore",
        "meaning": "忽视，轻视，对……视而不见",
        "band6": ["neglect", "miss", "pass over"],
        "band75": ["overlook", "disregard", "dismiss"],
        "band85": ["turn a blind eye to", "give short shrift to", "gloss over"],
        "cambridgeParaphrase": {
            "questionText": "Early researchers ignored the influence of diet on gut bacteria.",
            "passageText": "Pioneering investigators largely overlooked the impact of nutrition on intestinal microflora."
        },
        "usageNote": "大白话细微差别：ignore 是“明明知道却故意不理”；neglect 是“该照顾/维修却疏忽冷落”（neglect children / neglect infrastructure）；overlook 是“没注意到、漏看了”（学术阅读最高频！）；dismiss 是“不屑一顾地驳回、不当回事”（dismiss the warning as exaggeration）。"
    },
    {
        "id": "syn_036",
        "category": "学术动词精准替换",
        "basicWord": "support",
        "meaning": "支持，拥护，提倡，赞成",
        "band6": ["back", "favor", "approve of"],
        "band75": ["advocate", "endorse", "uphold"],
        "band85": ["champion", "espouse", "spearhead"],
        "cambridgeParaphrase": {
            "questionText": "Many health experts support a higher tax on sugary drinks.",
            "passageText": "Numerous public health specialists advocate imposing a steeper levy on sweetened beverages."
        },
        "usageNote": "大白话语法大坑：advocate（提倡/主张）后面直接跟名词或动名词 advocate doing sth.，绝对不能写 advocate to do sth.！名人或机构“公开站台背书”用 endorse；“捍卫法律、正义或传统原则”用 uphold；像先锋冠军一样“带头力挺某项事业”用动词 champion（champion equal rights）。"
    },
    {
        "id": "syn_037",
        "category": "学术动词精准替换",
        "basicWord": "oppose",
        "meaning": "反对，抵制，批驳，抗拒",
        "band6": ["object to", "disagree with", "reject"],
        "band75": ["resist", "condemn", "refute"],
        "band85": ["denounce", "rebut", "take issue with"],
        "cambridgeParaphrase": {
            "questionText": "Local residents strongly opposed the plan to build a third runway.",
            "passageText": "Neighborhood inhabitants vehemently objected to and denounced the proposed runway expansion."
        },
        "usageNote": "大白话搭配避坑：oppose 是及物动词（oppose the plan），或者用被动式 be opposed to doing sth.（注意这里的 to 是介词！）；object to 也是介词 to（object to building...）。如果是在学术辩论中“用证据反驳、驳倒对方的谬论”，精准用词是 refute 或 rebut！"
    },
    {
        "id": "syn_038",
        "category": "学术动词精准替换",
        "basicWord": "make",
        "meaning": "产生，创造，催生，带来",
        "band6": ["create", "produce", "form"],
        "band75": ["generate", "yield", "bring about"],
        "band85": ["engender", "spawn", "precipitate"],
        "cambridgeParaphrase": {
            "questionText": "Tourism can make a lot of income and jobs for local communities.",
            "passageText": "Eco-tourism can generate substantial revenue and spawn employment opportunities for host regions."
        },
        "usageNote": "大白话告别万能 make：发电、创收、制造垃圾/噪音，统统用 generate（generate revenue/electricity）；实验或投资“产出结果/回报”用 yield positive outcomes；政策“促成、激发社会信任或敌意等抽象情感”用 8.5分词 engender（如 engender social cohesion）。"
    },
    {
        "id": "syn_039",
        "category": "学术动词精准替换",
        "basicWord": "reduce",
        "meaning": "减少，缓解，减轻（痛苦/危害）",
        "band6": ["cut down", "lessen", "lower"],
        "band75": ["alleviate", "mitigate", "diminish"],
        "band85": ["attenuate", "assuage", "curtail"],
        "cambridgeParaphrase": {
            "questionText": "Planting trees along highways helps reduce noise and air pollution.",
            "passageText": "Roadside afforestation serves to mitigate acoustic disturbance and alleviate atmospheric contamination."
        },
        "usageNote": "大白话写作双子星：减贫、减轻疼痛/交通拥堵，首选 alleviate（alleviate poverty / traffic congestion）；减轻气候变化、灾害的“负面冲击和风险”，首选 mitigate（mitigate the adverse effects of...）；如果是“大幅削减预算、缩减开支或工时”，用 curtail（curtail public spending）。"
    },
    {
        "id": "syn_040",
        "category": "学术动词精准替换",
        "basicWord": "need",
        "meaning": "需要，要求，使……成为必要",
        "band6": ["require", "call for", "demand"],
        "band75": ["necessitate", "entail", "warrant"],
        "band85": ["mandate", "render imperative", "be predicated on"],
        "cambridgeParaphrase": {
            "questionText": "Switching to electric cars will need huge investment in charging stations.",
            "passageText": "Transitioning to electric mobility will necessitate massive capital expenditure on charging infrastructure."
        },
        "usageNote": "大白话主语升级思维：初学英语总爱写 We need to...（人作主语）；雅思8分思维是用“事物作主语”+ necessitate / entail！例如：Achieving fluency entails consistent practice（实现流利必然伴随/需要持续练习）；情况严重到“值得、需要采取行动”用 warrant immediate attention。"
    },
    {
        "id": "syn_041",
        "category": "学术动词精准替换",
        "basicWord": "help",
        "meaning": "帮助，促进，为……提供便利",
        "band6": ["assist", "aid", "back up"],
        "band75": ["facilitate", "contribute to", "empower"],
        "band85": ["catalyze", "expedite", "be instrumental in"],
        "cambridgeParaphrase": {
            "questionText": "Translation apps help tourists communicate easily in foreign countries.",
            "passageText": "Instant translation software facilitates cross-linguistic communication for international travelers."
        },
        "usageNote": "大白话超级易错点：facilitate（使便利、促进）的宾语只能是“事/过程”，绝对不能是“人”！不能写 ❌ facilitate students to learn，正确写法是 ✅ facilitate language learning！想接“人”做宾语表示“赋能某人去做某事”，请用 empower sb. to do sth.！"
    },
    {
        "id": "syn_042",
        "category": "学术动词精准替换",
        "basicWord": "study",
        "meaning": "研究，调查，分析，探明",
        "band6": ["examine", "research", "explore"],
        "band75": ["investigate", "analyze", "probe"],
        "band85": ["scrutinize", "ascertain", "delve into"],
        "cambridgeParaphrase": {
            "questionText": "Scientists studied the fossils carefully to find out the dinosaur's diet.",
            "passageText": "Paleontologists scrutinized the fossilized remains to ascertain the creature's dietary habits."
        },
        "usageNote": "大白话阅读高频对应：examine/investigate 是一般“调查研究”；scrutinize 是拿着放大镜“细致入微地审视、核查”（scrutinize the data）；delve into 是“深入钻研探讨”；ascertain 则强调通过研究“查明、弄清真相”（ascertain the true cause）。注意 research 作动词后不加 on！"
    },
    {
        "id": "syn_043",
        "category": "学术动词精准替换",
        "basicWord": "adapt",
        "meaning": "适应，调整，使契合新环境",
        "band6": ["adjust", "fit in", "get used to"],
        "band75": ["accommodate", "acclimate", "tailor"],
        "band85": ["acclimatize", "recalibrate", "attune"],
        "cambridgeParaphrase": {
            "questionText": "Courses should be adapted to meet the needs of adult learners.",
            "passageText": "Curricula ought to be tailored and recalibrated to accommodate mature students' schedules."
        },
        "usageNote": "大白话拼写与搭配提醒：先把 adapt（适应）和 adopt（采纳/收养）分清——中间是 a 想象成“按环境调整适应”，中间是 o 是“双手捧过来采纳”。“量身定制某物以适应需求”用 tailor sth. to...（来自裁缝剪裁衣服）；生物或人“适应气候与新环境”用 acclimatize to。"
    },
    {
        "id": "syn_044",
        "category": "学术动词精准替换",
        "basicWord": "emphasize",
        "meaning": "强调，突显，着重指出",
        "band6": ["stress", "focus on", "point out"],
        "band75": ["highlight", "underline", "place emphasis on"],
        "band85": ["underscore", "foreground", "accentuate"],
        "cambridgeParaphrase": {
            "questionText": "The report emphasized the urgent need for cybersecurity training.",
            "passageText": "The commission's findings underscored the pressing necessity of digital security preparedness."
        },
        "usageNote": "大白话阅读主旨题密码：阅读选择题问“作者举某例是为了什么”，正确选项十有八九藏着 highlight 或 underscore（在底下画线=突显、强调）！注意 stress / emphasize / highlight / underscore 全是及物动词，后面直接加宾语，千万别画蛇添足加 on！"
    },
    # =========================================================================
    # 3. 趋势与数据变化(Task 1) (syn_045 - syn_062)
    # =========================================================================
    {
        "id": "syn_045",
        "category": "趋势与数据变化(Task 1)",
        "basicWord": "increase rapidly",
        "meaning": "急剧上升，激增，飙升",
        "band6": ["rise sharply", "grow dramatically", "jump"],
        "band75": ["surge", "soar", "escalate"],
        "band85": ["skyrocket", "experience an exponential surge", "register a meteoric rise"],
        "cambridgeParaphrase": {
            "questionText": "Online shopping sales increased rapidly from 15% to 68% in five years.",
            "passageText": "E-commerce market share soared from 15% to 68%, registering a meteoric rise over the five-year span."
        },
        "usageNote": "大白话小作文避坑：surge / soar / skyrocket 本身就已经包含了“急剧、猛烈”的意思，千万别再画蛇添足写 ❌ soar rapidly（语义重复扣分）！另外记住：所有表示自然涨跌的不及物动词（rise, soar, surge）绝对没有被动语态，不能写 ❌ was surged！"
    },
    {
        "id": "syn_046",
        "category": "趋势与数据变化(Task 1)",
        "basicWord": "increase steadily",
        "meaning": "稳步增长，持续温和上升",
        "band6": ["rise gradually", "grow steadily", "climb slowly"],
        "band75": ["experience a steady upward trend", "climb incrementally", "maintain consistent growth"],
        "band85": ["follow a sustained upward trajectory", "edge upward consistently", "exhibit incremental appreciation"],
        "cambridgeParaphrase": {
            "questionText": "The proportion of elderly citizens increased steadily between 1990 and 2020.",
            "passageText": "The demographic share of senior citizens followed a sustained upward trajectory from 1990 to 2020."
        },
        "usageNote": "大白话句式变换秘诀：小作文拿 7.5+ 的核心不是背怪词，而是“动副结构”和“There be / witness 名词结构”交替用！前一句写了 Sales rose steadily，下一句就换成 The decade witnessed a sustained upward trajectory in sales，句型丰富度（GRA）立刻拉满。"
    },
    {
        "id": "syn_047",
        "category": "趋势与数据变化(Task 1)",
        "basicWord": "decrease sharply",
        "meaning": "急剧下降，暴跌，骤降",
        "band6": ["fall dramatically", "drop steeply", "decline rapidly"],
        "band75": ["plummet", "plunge", "slump"],
        "band85": ["nosedive", "witness a precipitous decline", "tumble"],
        "cambridgeParaphrase": {
            "questionText": "Coal consumption decreased sharply after strict environmental laws were passed.",
            "passageText": "Coal utilization plummeted — witnessing a precipitous decline — following the enactment of stringent emission rules."
        },
        "usageNote": "大白话画面感记忆：plummet（像铅锤一样垂直往下掉）和 plunge（高台跳水）都是小作文写“断崖式下跌”的王牌词，后面加 to 接跌到的终点数值（plummeted to 12%），加 by 接净跌幅度（plummeted by 40%）。同样切记：绝不加 sharply，也绝不用被动语态！"
    },
    {
        "id": "syn_048",
        "category": "趋势与数据变化(Task 1)",
        "basicWord": "decrease gradually",
        "meaning": "逐渐下降，温和回落，慢慢缩减",
        "band6": ["fall slowly", "decline slightly", "go down"],
        "band75": ["dwindle", "dip modestly", "taper off"],
        "band85": ["experience a gentle downward drift", "wane progressively", "subside incrementally"],
        "cambridgeParaphrase": {
            "questionText": "Newspaper readership decreased gradually over the 20-year period.",
            "passageText": "Print newspaper circulation dwindled and tapered off progressively across the two-decade period."
        },
        "usageNote": "大白话精准区分：dip 常指“小幅下探（往往后面还会回升）”；dwindle 指数量、库存或人口“日渐萎缩变少”（dwindling resources）；taper off 像蜡烛头一样“越往后越细、逐步收窄递减”，非常适合描述折线图尾段平缓下滑的走势。"
    },
    {
        "id": "syn_049",
        "category": "趋势与数据变化(Task 1)",
        "basicWord": "fluctuate",
        "meaning": "波动，上下起伏，震荡",
        "band6": ["go up and down", "vary", "change repeatedly"],
        "band75": ["fluctuate wildly", "oscillate", "hover"],
        "band85": ["exhibit erratic fluctuations", "undulate between... and...", "experience marked volatility"],
        "cambridgeParaphrase": {
            "questionText": "Gold prices fluctuated between $1,200 and $1,500 throughout the decade.",
            "passageText": "Bullion prices exhibited marked volatility, oscillating between $1,200 and $1,500 across the ten-year timeframe."
        },
        "usageNote": "大白话两大铁律：第一，连续涨跌至少两三次才叫 fluctuate，如果只是“先升后降”那叫 rose before falling，不叫波动！第二，常用黄金介词搭配：fluctuate around 50%（在50%上下波动，也可用 hover around 50%），或者 fluctuate between A and B（在A与B之间起伏）。"
    },
    {
        "id": "syn_050",
        "category": "趋势与数据变化(Task 1)",
        "basicWord": "remain stable",
        "meaning": "保持稳定，持平，基本不变",
        "band6": ["stay the same", "remain unchanged", "keep steady"],
        "band75": ["stabilize", "remain constant", "stay static"],
        "band85": ["plateau", "remain virtually invariant", "hover at a steady level"],
        "cambridgeParaphrase": {
            "questionText": "The unemployment rate remained stable at around 5% for six years.",
            "passageText": "Joblessness figures plateaued and remained virtually static at approximately 5% over a six-year stretch."
        },
        "usageNote": "大白话小作文神词：plateau 原意是“青藏高原”的高原，在图表题里作动词（过去式 plateaued）专指“上升之后进入平台期、高位持平”（rose to 45% and then plateaued）。如果数据从头到尾像死水一样一动不动，最地道的词是 remained static at..."
    },
    {
        "id": "syn_051",
        "category": "趋势与数据变化(Task 1)",
        "basicWord": "reach a peak",
        "meaning": "达到顶峰，攀至最高点",
        "band6": ["hit the highest point", "reach the top", "peak at"],
        "band75": ["culminate in", "crest at", "reach an all-time high of"],
        "band85": ["reach its zenith at", "attain an apex of", "culminate at a pinnacle of"],
        "cambridgeParaphrase": {
            "questionText": "Electricity demand reached a peak of 80 gigawatts in August.",
            "passageText": "Power consumption peaked at — reaching its seasonal zenith of — 80 gigawatts during August."
        },
        "usageNote": "大白话介词铁律：peak 当动词用时，搭配介词 at（peaked at 80%）；当名词用时，搭配介词 of（reached a peak of 80%）！千万别写成 ❌ reached a peak at 80%。8.5分词 zenith / apex 只用于整张图最耀眼的那个绝对最高点，别一处小凸起就乱用。"
    },
    {
        "id": "syn_052",
        "category": "趋势与数据变化(Task 1)",
        "basicWord": "hit the lowest point",
        "meaning": "跌至谷底，触及最低点",
        "band6": ["fall to the bottom", "reach the lowest level", "drop to a minimum"],
        "band75": ["bottom out at", "hit a trough of", "sink to an all-time low of"],
        "band85": ["reach its nadir at", "plunge to a rock-bottom figure of", "register a historical trough at"],
        "cambridgeParaphrase": {
            "questionText": "Birth rates hit the lowest point of 1.1% in 2015 before rising slightly.",
            "passageText": "Fertility rates bottomed out at a historical trough of 1.1% in 2015 prior to staging a modest recovery."
        },
        "usageNote": "大白话反义词配对记：山峰是 peak / zenith，山谷就是 trough（波谷，发音 /trɒf/）和 nadir（最低谷）。如果折线跌到底之后“触底反弹、不再往下跌了”，最传神的动词短语是 bottomed out at 1.1%！"
    },
    {
        "id": "syn_053",
        "category": "趋势与数据变化(Task 1)",
        "basicWord": "account for",
        "meaning": "占（……比例或份额）",
        "band6": ["make up", "take up", "represent"],
        "band75": ["constitute", "comprise", "occupy"],
        "band85": ["command a share of", "claim a proportion of", "represent a hefty"],
        "cambridgeParaphrase": {
            "questionText": "Food and housing accounted for 60% of total household spending.",
            "passageText": "Groceries and accommodation constituted a hefty 60% of aggregate domestic expenditure."
        },
        "usageNote": "大白话饼图救命避坑：饼图/表格必用“占比”四剑客：account for / make up / constitute / comprise。注意：①它们全用主动语态（A accounts for 30% of B）；②comprise 主动就是“包含/占”，如果写整体在前，A comprises B and C = A is composed of B and C，千万别写出 ❌ is comprised of（考官极反感的语法病句）！"
    },
    {
        "id": "syn_054",
        "category": "趋势与数据变化(Task 1)",
        "basicWord": "overtake",
        "meaning": "超过，反超（在动态变化中后来居上）",
        "band6": ["pass", "go beyond", "exceed"],
        "band75": ["surpass", "outstrip", "eclipse"],
        "band85": ["outpace", "supersede as the dominant...", "leapfrog"],
        "cambridgeParaphrase": {
            "questionText": "In 2018, renewable energy overtook coal to become the main power source.",
            "passageText": "By 2018, renewables had surpassed and eclipsed coal as the preeminent source of electricity."
        },
        "usageNote": "大白话交叉点描写神器：两条折线“交叉反超”是剑桥图表题必考采分点！过去式别拼错：overtake → overtook → overtaken。outpace 强调“增长速度甩开对手”；eclipse 原指日食月食，引申为“光芒盖过、大幅超越对手成为第一”。"
    },
    {
        "id": "syn_055",
        "category": "趋势与数据变化(Task 1)",
        "basicWord": "double",
        "meaning": "翻倍，成倍增长",
        "band6": ["increase two times", "grow to twice as much", "triple"],
        "band75": ["more than double", "register a twofold increase", "increase threefold"],
        "band85": ["multiply nearly fourfold", "surge by a factor of three", "quadruple"],
        "cambridgeParaphrase": {
            "questionText": "The number of international students doubled from 20,000 to 40,000.",
            "passageText": "International student enrollment registered a twofold increase, doubling from 20,000 to 40,000."
        },
        "usageNote": "大白话倍数满分公式：double（翻两倍）、triple（翻三倍）、quadruple（翻四倍）本身可以直接当动词用（The figure doubled）！想换成名词/副词结构，记住 -fold 后缀：a twofold/threefold increase（形容词），或者 increased threefold（副词）。"
    },
    {
        "id": "syn_056",
        "category": "趋势与数据变化(Task 1)",
        "basicWord": "recover",
        "meaning": "回升，反弹，复苏（下跌后重新上涨）",
        "band6": ["go back up", "pick up", "climb back"],
        "band75": ["rebound", "bounce back", "revive"],
        "band85": ["stage a marked recovery", "rally to...", "experience a resurgence"],
        "cambridgeParaphrase": {
            "questionText": "After falling in 2020, tourist numbers recovered strongly in 2022.",
            "passageText": "Following the 2020 slump, international arrivals rebounded sharply, staging a marked recovery by 2022."
        },
        "usageNote": "大白话图表叙事感：折线“先跌后涨”（V型反转）如果写成 fell and then increased 就只有 6 分；写成 plummeted in 2020 before rebounding / staging a robust recovery to... 直接跃升 8 分！因为 rebound 自带“跌下去又弹回来”的前后逻辑衔接。"
    },
    {
        "id": "syn_057",
        "category": "趋势与数据变化(Task 1)",
        "basicWord": "level off",
        "meaning": "趋于平稳（经历涨跌后稳定在某水平）",
        "band6": ["become steady", "stop changing", "flatten"],
        "band75": ["level out at", "stabilize at", "flatten out"],
        "band85": ["settle onto a plateau at", "reach equilibrium around", "cease its upward momentum to stabilize at"],
        "cambridgeParaphrase": {
            "questionText": "Smartphone sales grew fast at first, then leveled off at 90 million units.",
            "passageText": "Following an initial surge, handset shipments flattened out and stabilized at 90 million units."
        },
        "usageNote": "大白话区分 remain stable 与 level off：如果从起点开始就是平线，用 remain stable；如果是前面先猛涨或猛跌，后来才“消停下来变成平线”，用 level off / flatten out at + 数值 最地道精准！"
    },
    {
        "id": "syn_058",
        "category": "趋势与数据变化(Task 1)",
        "basicWord": "be expected to",
        "meaning": "预计将，预测未来会……",
        "band6": ["be predicted to", "be likely to", "will probably"],
        "band75": ["be projected to", "be forecast to", "be set to"],
        "band85": ["be poised to", "be slated to", "projections indicate that... will"],
        "cambridgeParaphrase": {
            "questionText": "Solar capacity is expected to reach 500 gigawatts by 2035.",
            "passageText": "Photovoltaic capacity is projected to — and poised to — reach 500 gigawatts by 2035."
        },
        "usageNote": "大白话将来时避坑：小作文只要看到 2030、2050 等未来年份，绝对不能通篇傻写 will increase！必须换成预测句型：is projected to / is forecast to（注意 forecast 的过去分词还是 forecast，不加 ed 更地道！）；8.5分短语 be poised to 意为“蓄势待发、极有望达到”。"
    },
    {
        "id": "syn_059",
        "category": "趋势与数据变化(Task 1)",
        "basicWord": "outnumber",
        "meaning": "在数量上多于，人数压过",
        "band6": ["be more than", "have a larger number than", "exceed in number"],
        "band75": ["outnumber... by two to one", "dwarf", "exceed... by a wide margin"],
        "band85": ["vastly outnumber", "eclipse... in sheer volume", "outstrip... by a ratio of three to one"],
        "cambridgeParaphrase": {
            "questionText": "In nursing courses, female students outnumbered male students by three times.",
            "passageText": "Within nursing faculties, female enrollees outnumbered their male counterparts by a ratio of three to one."
        },
        "usageNote": "大白话静态柱状图大招：比较两组人数多少时，初学写法是 There were more women than men；8分写法是 Women outnumbered men by 3 to 1（女性人数以3比1超过男性）！如果差距悬殊，还可以用 A dwarfed B（A让B显得像小矮人一样微不足道）。"
    },
    {
        "id": "syn_060",
        "category": "趋势与数据变化(Task 1)",
        "basicWord": "lag behind",
        "meaning": "落后于，排在末尾，数值垫底",
        "band6": ["fall behind", "be the lowest", "rank last"],
        "band75": ["trail behind", "occupy the bottom position", "record the lowest figure"],
        "band85": ["languish at the bottom", "trail considerably behind its counterparts", "account for a paltry"],
        "cambridgeParaphrase": {
            "questionText": "Rail freight lagged far behind road transport throughout the period.",
            "passageText": "Rail cargo trailed considerably behind road haulage, languishing at the bottom across the entire period."
        },
        "usageNote": "大白话写最后一名：柱状图和表格写完第一名，总要交代垫底的最后一名。除了 the lowest，用 trail behind（远远跟在后面）或 languish at the bottom at a mere 4%（以区区4%排在垫底位置），画面感和词汇分瞬间起飞。"
    },
    {
        "id": "syn_061",
        "category": "趋势与数据变化(Task 1)",
        "basicWord": "make up the majority",
        "meaning": "占绝大多数，占据主导份额",
        "band6": ["take the biggest part", "be the largest group", "form most of"],
        "band75": ["constitute the vast majority of", "dominate", "account for the lion's share of"],
        "band85": ["command a predominant share of", "represent the overwhelming bulk of", "hold sway as the primary component"],
        "cambridgeParaphrase": {
            "questionText": "Services made up the majority of the country's GDP at 74%.",
            "passageText": "The tertiary sector accounted for the lion's share — representing the overwhelming bulk — of national GDP at 74%."
        },
        "usageNote": "大白话饼图第一名写法：当某一项占了 60%-80% 的绝对大头时，写 accounted for the lion's share of...（占了狮子般的最大份额，非常地道的英语习语，小作文完全可用）或 constituted the overwhelming bulk of...（占据压倒性主体），考官超级买账。"
    },
    {
        "id": "syn_062",
        "category": "趋势与数据变化(Task 1)",
        "basicWord": "show a similar pattern",
        "meaning": "呈现相似趋势，走势高度吻合",
        "band6": ["have the same trend", "move in the same way", "change similarly"],
        "band75": ["follow a broadly similar trajectory", "mirror the trend of", "move in tandem"],
        "band85": ["closely parallel the trajectory of", "exhibit a strikingly analogous pattern", "track each other in lockstep"],
        "cambridgeParaphrase": {
            "questionText": "Canada and Australia showed a very similar pattern of urban growth.",
            "passageText": "Canada and Australia exhibited a strikingly analogous urbanization pattern, moving largely in tandem."
        },
        "usageNote": "大白话小作文合并同类项秘诀：图表里有4条线，千万别一条条写成流水账！把走势相近的两条线“打包合并”是 Task Achievement（任务完成度）上7分的关键：Line A closely mirrored / paralleled the trajectory of Line B（A线与B线的轨迹如出一辙）。"
    },

    # =========================================================================
    # 4. 因果与逻辑关系 (syn_063 - syn_080)
    # =========================================================================
    {
        "id": "syn_063",
        "category": "因果与逻辑关系",
        "basicWord": "cause",
        "meaning": "导致，引发，触发（前因→后果）",
        "band6": ["lead to", "result in", "bring about"],
        "band75": ["give rise to", "trigger", "induce"],
        "band85": ["precipitate", "catalyze", "culminate in"],
        "cambridgeParaphrase": {
            "questionText": "Sudden temperature drops can cause crop failure across large regions.",
            "passageText": "Abrupt thermal plunges can trigger and precipitate widespread agricultural failure."
        },
        "usageNote": "大白话因果方向铁律：这组词全都是【前因 + 动词 + 后果】！trigger 像扣动扳机一样“突然触发”；give rise to 偏中性学术“引起、滋生”；8.5分词 precipitate 专指“加速促成坏事突然爆发”（如经济危机、冲突），千万别用去写好事！"
    },
    {
        "id": "syn_064",
        "category": "因果与逻辑关系",
        "basicWord": "result from",
        "meaning": "源于，由……引起（后果←前因）",
        "band6": ["come from", "arise from", "be caused by"],
        "band75": ["stem from", "derive from", "originate in"],
        "band85": ["emanate from", "be rooted in", "be attributable to"],
        "cambridgeParaphrase": {
            "questionText": "Many modern illnesses result from lack of physical exercise.",
            "passageText": "Numerous contemporary ailments stem from — and are deeply rooted in — sedentary lifestyles."
        },
        "usageNote": "大白话阅读生死陷阱：result in（导致：因→果）和 result from（源于：果←因）只差一个介词，因果方向彻底颠倒！剑桥阅读 T/F/NG 最喜欢原文写 A stems from B（A源于B），题目改成 A leads to B（A导致B），答案直接就是 FALSE！背词诀窍：from 是“来自源头”，所以后面跟原因。"
    },
    {
        "id": "syn_065",
        "category": "因果与逻辑关系",
        "basicWord": "because of",
        "meaning": "由于，归因于（后接名词短语）",
        "band6": ["due to", "owing to", "thanks to"],
        "band75": ["as a consequence of", "on account of", "by virtue of"],
        "band85": ["attributable to", "in light of", "stemming from"],
        "cambridgeParaphrase": {
            "questionText": "Flight delays happened because of extreme winter weather.",
            "passageText": "Aviation disruptions occurred on account of — and were directly attributable to — severe winter conditions."
        },
        "usageNote": "大白话语法与感情色彩红线：① because 是连词，后面跟完整句子（主+谓）；because of / due to / owing to 后面只能跟名词或动名词短语，绝不能直接跟句子！② thanks to 带有“多亏了”的庆幸色彩，写灾难罪行千万别写 ❌ Thanks to the earthquake, 100 people died！"
    },
    {
        "id": "syn_066",
        "category": "因果与逻辑关系",
        "basicWord": "therefore",
        "meaning": "因此，所以，由此产生的结果是",
        "band6": ["so", "as a result", "thus"],
        "band75": ["consequently", "accordingly", "hence"],
        "band85": ["thereby", "as a corollary", "by implication"],
        "cambridgeParaphrase": {
            "questionText": "Wetlands were drained for farming, and therefore many bird species lost their homes.",
            "passageText": "Marshlands were reclaimed for agriculture, thereby depriving numerous avian species of vital habitat."
        },
        "usageNote": "大白话标点符号扣分重灾区：therefore / consequently / thus 是【副词】，不是连词！两个句子中间绝对不能只用逗号连：❌ It rained, therefore we stayed home（典型逗号粘连错句）。正确写法：① 句号断开：. Therefore, ... ② 分号连接：; therefore, ... ③ 最推荐8分大招：逗号 + thereby + doing（, thereby reducing costs 从而降低成本）！"
    },
    {
        "id": "syn_067",
        "category": "因果与逻辑关系",
        "basicWord": "however",
        "meaning": "然而，尽管如此（强转折）",
        "band6": ["yet", "still", "even so"],
        "band75": ["nevertheless", "nonetheless", "that said"],
        "band85": ["notwithstanding this", "be that as it may", "all the same"],
        "cambridgeParaphrase": {
            "questionText": "Electric cars cost more upfront; however, their running costs are much lower.",
            "passageText": "Electric vehicles entail steeper upfront expenditure; nevertheless, their operational outlays remain markedly lower."
        },
        "usageNote": "大白话听力阅读第一路标：不管是王陆听力还是刘洪波阅读，听到/看到 however、nevertheless、yet，前面的铺垫全是虚晃一枪，**转折词后面才是考官真正设答案的地方**！口语里想自然转折，少背书面词，一句 Having said that, 或 That said,（话虽如此）考官直接给流利衔接高分。"
    },
    {
        "id": "syn_068",
        "category": "因果与逻辑关系",
        "basicWord": "although",
        "meaning": "尽管，虽然（让步关系）",
        "band6": ["though", "even though", "while"],
        "band75": ["despite the fact that", "granted that", "albeit"],
        "band85": ["notwithstanding", "in spite of", "much as"],
        "cambridgeParaphrase": {
            "questionText": "Although the new medicine is effective, it has several side effects.",
            "passageText": "Notwithstanding its clinical efficacy, the novel pharmaceutical carries notable adverse effects."
        },
        "usageNote": "大白话千古铁律：① 汉语爱说“虽然……但是……”，英语里 although 和 but 水火不容，一句里只能留一个！② although / while 接完整句子；despite / in spite of / notwithstanding 接名词短语（Notwithstanding its high cost,...）。③ 8分微词 albeit（尽管）后面只接形容词或短语，不接完整主谓句（a useful, albeit expensive, tool）。"
    },
    {
        "id": "syn_069",
        "category": "因果与逻辑关系",
        "basicWord": "in addition",
        "meaning": "此外，而且，更进一步说",
        "band6": ["besides", "also", "plus"],
        "band75": ["furthermore", "moreover", "additionally"],
        "band85": ["coupled with this", "by the same token", "what is equally noteworthy is that"],
        "cambridgeParaphrase": {
            "questionText": "Public transport cuts pollution; in addition, it reduces traffic jams.",
            "passageText": "Mass transit curtails emissions; coupled with this, it substantially alleviates urban gridlock."
        },
        "usageNote": "大白话大作文避坑：besides 和 plus 太口语随意，写进 Task 2 会拉低语域分（Lexical Resource）！还要小心：机械地在每段开头堆砌 Firstly, Secondly, Moreover 会被考官判定为“机械使用连接词”（CC项卡在6分）。高级衔接是用指代词合并：Coupled with this environmental benefit,...（把上一段的环保好处自然勾连过来）。"
    },
    {
        "id": "syn_070",
        "category": "因果与逻辑关系",
        "basicWord": "on the contrary",
        "meaning": "恰恰相反（先否定前者，再亮出相反真相）",
        "band6": ["quite the opposite", "instead", "rather"],
        "band75": ["conversely", "to the contrary", "far from doing..., ..."],
        "band85": ["antithetically", "in stark contradiction to this", "quite the reverse holds true"],
        "cambridgeParaphrase": {
            "questionText": "Remote work did not lower productivity; on the contrary, output rose by 12%.",
            "passageText": "Far from eroding efficiency, telecommuting yielded a 12% productivity gain — quite the reverse of early fears."
        },
        "usageNote": "大白话超级高频误区：90%中国考生把 on the contrary 和 by contrast 用混！记住：on the contrary 必须前一句先有“否定”（它并没有降低效率；恰恰相反，它提高了效率）。如果只是对比两件不同事（男人爱看球，反观女人爱逛街），绝不能用 on the contrary，要用 by contrast 或 conversely！"
    },
    {
        "id": "syn_071",
        "category": "因果与逻辑关系",
        "basicWord": "for example",
        "meaning": "例如，以……为例",
        "band6": ["for instance", "such as", "like"],
        "band75": ["to illustrate", "a case in point is", "notably"],
        "band85": ["this is vividly exemplified by", "a compelling illustration of this is", "as evidenced by"],
        "cambridgeParaphrase": {
            "questionText": "Many cities charge drivers to enter downtown; for example, London introduced a congestion fee.",
            "passageText": "Municipal congestion pricing has proven effective; a compelling illustration of this is London's Ultra Low Emission scheme."
        },
        "usageNote": "大白话标点与正式度：① 学术写作尽量别用 like 举例（显得太口语），换成 such as（后面直接跟名词，不加逗号！）。② 另起一句举完整例子时，用 A prime case in point is... 或 This phenomenon is vividly exemplified by...，彻底告别千篇一律的 For example！"
    },
    {
        "id": "syn_072",
        "category": "因果与逻辑关系",
        "basicWord": "in conclusion",
        "meaning": "总之，综上所述，归根结底",
        "band6": ["to sum up", "overall", "in short"],
        "band75": ["ultimately", "on balance", "taking everything into account"],
        "band85": ["all things considered", "in the final analysis", "weighing the competing arguments"],
        "cambridgeParaphrase": {
            "questionText": "In conclusion, although AI brings risks, its benefits are far greater.",
            "passageText": "On balance — and in the final analysis — while AI poses regulatory challenges, its transformative merits prevail."
        },
        "usageNote": "大白话结尾段考官偏好：Task 2 结尾段第一词写 In conclusion 完全正确且清晰（绝对别写乱七八糟的 In a nutshell 或 Last but not least！In a nutshell 太口语，Last but not least 是列举最后一个论点，不是总结全文！）。如果在权衡利弊后给出最终定论，On balance,（权衡之下）最具考官风范。"
    },
    {
        "id": "syn_073",
        "category": "因果与逻辑关系",
        "basicWord": "enable",
        "meaning": "使能够，赋予……能力或条件",
        "band6": ["allow", "permit", "let"],
        "band75": ["empower", "equip", "render... capable of"],
        "band85": ["capacitate", "afford... the opportunity to", "pave the way for... to"],
        "cambridgeParaphrase": {
            "questionText": "Online courses enable rural students to access top university lectures.",
            "passageText": "Digital learning platforms empower learners in remote regions, affording them access to elite academic instruction."
        },
        "usageNote": "大白话戒掉 make/let：书面语写“让某人能做某事”别写 let sb. do 或 make sb. can do（病句！）。标准高分结构是 enable / allow / empower sb. to do sth.，或者双宾语高阶句式：afford sb. the opportunity to do sth.（给某人提供做某事的宝贵机会，这里的 afford 不是买得起，而是“提供/给予”！）。"
    },
    {
        "id": "syn_074",
        "category": "因果与逻辑关系",
        "basicWord": "prevent from",
        "meaning": "阻止，威慑，妨碍……做某事",
        "band6": ["stop from", "keep from", "block"],
        "band75": ["deter from", "hinder from", "discourage from"],
        "band85": ["preclude from", "impede", "act as a deterrent against"],
        "cambridgeParaphrase": {
            "questionText": "Heavy fines can prevent drivers from speeding in school zones.",
            "passageText": "Stiff financial penalties effectively deter motorists from exceeding speed limits near educational premises."
        },
        "usageNote": "大白话犯罪与法律话题王牌：讲惩罚“震慑、吓阻人们不敢犯罪”，最地道动词是 deter sb. from doing sth.，名词是 act as a strong deterrent to crime（充当强有力的犯罪威慑）。8.5分词 preclude sb. from doing 指客观条件直接“排除了某种可能性、使根本无法做”。"
    },
    {
        "id": "syn_075",
        "category": "因果与逻辑关系",
        "basicWord": "depend on",
        "meaning": "取决于，依赖，维系于",
        "band6": ["rely on", "count on", "be based on"],
        "band75": ["hinge on", "rest upon", "be dependent on"],
        "band85": ["be contingent upon", "be predicated on", "pivot on"],
        "cambridgeParaphrase": {
            "questionText": "Economic recovery depends heavily on consumer confidence.",
            "passageText": "Macroeconomic revival is largely contingent upon — and hinges on — the restoration of consumer confidence."
        },
        "usageNote": "大白话形象记忆：hinge 是门上的“合页/铰链”，整扇门能不能转全看它，所以 hinge on/upon 就是“成败全系于……”；8.5分学术词伙 be contingent upon（视……而定、以……为先决条件）和 be predicated on（建立在……前提之上）在阅读 Passage 3 和大作文论证中含金量极高！"
    },
    {
        "id": "syn_076",
        "category": "因果与逻辑关系",
        "basicWord": "correlate with",
        "meaning": "与……相关，存在密切关联",
        "band6": ["connect with", "relate to", "be linked to"],
        "band75": ["be associated with", "be closely tied to", "go hand in hand with"],
        "band85": ["exhibit a strong correlation with", "be inextricably linked to", "be intertwined with"],
        "cambridgeParaphrase": {
            "questionText": "Poor sleep quality correlates strongly with heart disease risk.",
            "passageText": "Chronic sleep deprivation exhibits a robust correlation with — and is closely associated with — cardiovascular morbidity."
        },
        "usageNote": "大白话严谨学术思维：科学报告里不能随便下绝对定论说 A causes B，考官更欣赏严谨表达 A is strongly associated with B；如果想强调两件事“密不可分、盘根错节绑在一起”（如经济发展与环境保护、语言与文化），背死这个8.5分黄金词伙：A is inextricably linked to B！"
    },
    {
        "id": "syn_077",
        "category": "因果与逻辑关系",
        "basicWord": "outweigh",
        "meaning": "大于，压过，比……更重要（利弊权衡）",
        "band6": ["be greater than", "be more important than", "exceed"],
        "band75": ["far outweigh", "overshadow", "take precedence over"],
        "band85": ["eclipse", "tip the scales against", "override"],
        "cambridgeParaphrase": {
            "questionText": "Do the advantages of nuclear energy outweigh the disadvantages?",
            "passageText": "To what extent do the merits of atomic power eclipse and override its potential hazards?"
        },
        "usageNote": "大白话利弊题第一大坑：outweigh 本身就是个【及物动词】（A outweighs B = A的分量重过B）！千万别写成 ❌ A is outweigh than B 或 ❌ A outweighs than B！另外在讲“某事优先级高于另一件事”（如公共安全高于商业利润）时，用 take precedence over 极其地道。"
    },
    {
        "id": "syn_078",
        "category": "因果与逻辑关系",
        "basicWord": "by contrast",
        "meaning": "相比之下，反观（两类事物横向对比）",
        "band6": ["in contrast", "on the other hand", "meanwhile"],
        "band75": ["conversely", "whereas", "while"],
        "band85": ["in stark contrast", "by way of contrast", "juxtaposed against this"],
        "cambridgeParaphrase": {
            "questionText": "Northern cities lost population; by contrast, southern coastal towns grew fast.",
            "passageText": "Northern industrial hubs suffered depopulation, whereas southern coastal municipalities expanded rapidly by way of contrast."
        },
        "usageNote": "大白话大小作文通用王牌：横向对比两组不同对象（比如20岁群体 vs 60岁群体）时：① 两句断开用 By contrast, / In stark contrast,（形成鲜明对比的是）；② 合在一句话里对比，最优雅的连词是句中加逗号 + whereas（A spent 40% on food, whereas B allocated merely 15%）。"
    },
    {
        "id": "syn_079",
        "category": "因果与逻辑关系",
        "basicWord": "otherwise",
        "meaning": "否则，不然的话（反面结果推导）",
        "band6": ["or else", "if not", "without this"],
        "band75": ["failing this", "in the absence of...", "were this not the case"],
        "band85": ["absent such measures", "barring timely intervention", "should authorities fail to act"],
        "cambridgeParaphrase": {
            "questionText": "Wetlands must be protected now; otherwise, flood damage will worsen.",
            "passageText": "Wetland conservation must be prioritized immediately; failing this — and barring timely intervention — flood devastation will intensify."
        },
        "usageNote": "大白话论证加分技：写大作文主体段时，正面讲完“这样做有什么好处”，紧接着用反面假设“否则/如果不这样做会怎样”来深化论证（TR项直接提分）！把单调的 Otherwise, 换成 Failing this,（若未能做到这一点）或 In the absence of stringent regulation,（在缺乏严格监管的情况下），逻辑严密极了。"
    },
    {
        "id": "syn_080",
        "category": "因果与逻辑关系",
        "basicWord": "at the same time",
        "meaning": "与此同时（补充另一面的伴随情况）",
        "band6": ["meanwhile", "in the meantime", "together with this"],
        "band75": ["simultaneously", "concurrently", "alongside this"],
        "band85": ["concomitantly", "in tandem with this", "by the same token"],
        "cambridgeParaphrase": {
            "questionText": "Urbanization boosts GDP; at the same time, it puts pressure on housing.",
            "passageText": "Urban expansion fuels economic output; concomitantly, it places immense strain on residential infrastructure."
        },
        "usageNote": "大白话区分时间与逻辑：in the meantime 多指“在等待某事发生的这段空档期里”；而在议论文里表示“一件事带来A结果，与此同时还伴随产生B现象”，最学术的副词是 simultaneously / concurrently，冲击8.5分用 concomitantly（相伴随地）。"
    },
    # =========================================================================
    # 5. 剑桥阅读高频同义改写 (syn_081 - syn_102)
    # =========================================================================
    {
        "id": "syn_081",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "resemble",
        "meaning": "像，与……相似（刘洪波538第一考点词）",
        "band6": ["look like", "be similar to", "take after"],
        "band75": ["bear a resemblance to", "mirror", "parallel"],
        "band85": ["bear a striking resemblance to", "closely approximate", "be akin to"],
        "cambridgeParaphrase": {
            "questionText": "The early camera resembled the structure of a human eye.",
            "passageText": "The internal layout of the prototype apparatus bore a striking resemblance to the anatomy of the human eye."
        },
        "usageNote": "大白话阅读与语法双避坑：刘洪波538榜首词！阅读题目看到 look like / similar to，立刻回原文扫视 resemble 或 akin to。写作千万记住两条铁律：① resemble 是及物动词，直接说 A resembles B，绝对不加 like 或 with！② resemble 没有被动语态，也没有进行时（不说 is resembling）！"
    },
    {
        "id": "syn_082",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "vanish",
        "meaning": "消失，绝迹，灭绝",
        "band6": ["disappear", "die out", "fade away"],
        "band75": ["go extinct", "perish", "cease to exist"],
        "band85": ["be wiped out", "be eradicated", "fade into oblivion"],
        "cambridgeParaphrase": {
            "questionText": "Several native bird species vanished soon after settlers arrived.",
            "passageText": "Numerous endemic avian populations died out — and were virtually wiped out — shortly following colonial settlement."
        },
        "usageNote": "大白话阅读 T/F/NG 经典陷阱：仔细核对“彻底消失”还是“濒临消失”！如果原文说 on the brink of extinction（濒临灭绝）或 dwindled sharply（数量锐减），题目却写成 vanished / went extinct（已经灭绝），那是程度偷换，答案必选 FALSE！"
    },
    {
        "id": "syn_083",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "prior to",
        "meaning": "在……之前（阅读时间先后考点）",
        "band6": ["before", "ahead of", "earlier than"],
        "band75": ["preceding", "in advance of", "leading up to"],
        "band85": ["antecedent to", "predating", "as a precursor to"],
        "cambridgeParaphrase": {
            "questionText": "Pottery was invented prior to the development of farming in that valley.",
            "passageText": "Ceramic craftsmanship in the region predated the emergence of settled agriculture by nearly two millennia."
        },
        "usageNote": "大白话阅读定位神技：考古历史类阅读必考“谁先谁后”！题目里的 before 90% 会在原文变成 prior to、preceding 或动词 predate（A predates B = A比B年代更早）。反义词组顺手记牢：“在……之后” = subsequent to / following / in the wake of。"
    },
    {
        "id": "syn_084",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "simultaneous",
        "meaning": "同时发生的，同步的",
        "band6": ["happening together", "at the same moment", "parallel"],
        "band75": ["concurrent", "coinciding", "synchronous"],
        "band85": ["contemporaneous", "coincident with", "occurring in unison"],
        "cambridgeParaphrase": {
            "questionText": "Volcanic eruptions and climate cooling were simultaneous events.",
            "passageText": "Major volcanic episodes coincided with — and were contemporaneous with — periods of abrupt atmospheric cooling."
        },
        "usageNote": "大白话剑桥改写密码：题目问两件事是不是 at the same time / simultaneous，回原文千万别傻找 time，要找动词词组 coincide with（与……同时发生/巧合重叠）或形容词 concurrent / contemporaneous（同一时期的）！"
    },
    {
        "id": "syn_085",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "inevitable",
        "meaning": "不可避免的，必然发生的",
        "band6": ["unavoidable", "certain", "sure to happen"],
        "band75": ["bound to happen", "inescapable", "destined"],
        "band85": ["inexorable", "ineluctable", "a foregone conclusion"],
        "cambridgeParaphrase": {
            "questionText": "The decline of traditional newspapers was seen as inevitable.",
            "passageText": "Industry analysts regarded the contraction of print journalism as an inexorable and unavoidable trend."
        },
        "usageNote": "大白话拼写与考点提醒：别把 inevitable（不可避免的）和 evitable 搞混（前缀 in- 表示否定“不可”）。阅读判断题常把“势不可挡的趋势（an inexorable trend）”和题目里的 cannot be avoided 对应选 TRUE；写作里写“老龄化不可避免”用 an inexorable demographic shift 超显功底。"
    },
    {
        "id": "syn_086",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "skeptical",
        "meaning": "怀疑的，持质疑态度的（观点态度题核心词）",
        "band6": ["doubtful", "unconvinced", "unsure"],
        "band75": ["dubious", "questioning", "unpersuaded"],
        "band85": ["incredulous", "cynical", "harboring reservations"],
        "cambridgeParaphrase": {
            "questionText": "Most geologists were initially skeptical about Wegener's continental drift theory.",
            "passageText": "The geological establishment initially remained deeply dubious of — and harbored strong reservations toward — Wegener's hypothesis."
        },
        "usageNote": "大白话阅读态度题必考：英式拼写常作 sceptical。学者对新理论“持科学质疑态度（没看到铁证前不轻信）”用 skeptical / dubious / harbor reservations（保留意见）；注意别轻易选 indifferent（漠不关心）或 hostile（敌视攻击），科学家的态度90%是客观严谨的 skeptical！"
    },
    {
        "id": "syn_087",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "flourish",
        "meaning": "繁荣，兴旺，茁壮成长",
        "band6": ["grow well", "prosper", "succeed"],
        "band75": ["thrive", "boom", "blossom"],
        "band85": ["burgeon", "proliferate", "experience a golden age"],
        "cambridgeParaphrase": {
            "questionText": "Trade flourished along the Silk Road during peaceful periods.",
            "passageText": "Commercial exchange thrived and burgeoned across Silk Road corridors throughout eras of political stability."
        },
        "usageNote": "大白话一词通吃自然与人文：thrive 和 flourish 既能写动植物在某种环境下“茁壮生长”（Coral reefs thrive in warm shallow waters），也能写艺术、贸易、文明“蓬勃繁荣”。8.5分词 burgeon（迅速萌芽壮大，常见 burgeoning middle class 迅速壮大的中产阶级）出镜率极高。"
    },
    {
        "id": "syn_088",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "reluctant",
        "meaning": "不情愿的，勉强的，迟疑的",
        "band6": ["unwilling", "hesitant", "slow to"],
        "band75": ["disinclined", "averse", "loath"],
        "band85": ["reticent", "recalcitrant", "balking at"],
        "cambridgeParaphrase": {
            "questionText": "Farmers were reluctant to adopt the untested seed variety.",
            "passageText": "Agriculturalists proved disinclined to embrace — and balked at planting — the unverified cultivar."
        },
        "usageNote": "大白话拼写与介词避坑：① loath（不情愿的，形容词：be loath to do）别跟动词 loathe（厌恶痛恨）搞混；② be reluctant to do 接动词原形，但 be averse to（反感/不愿做……，如 risk-averse 厌恶风险的）里的 to 是介词，后面必须接名词或 -ing！阅读里 balk at（畏缩不肯做）常替换 reluctant。"
    },
    {
        "id": "syn_089",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "mimic",
        "meaning": "模仿，仿效，复制（仿生学与心理学高频）",
        "band6": ["copy", "imitate", "follow"],
        "band75": ["replicate", "simulate", "emulate"],
        "band85": ["biomimic", "duplicate with precision", "ape"],
        "cambridgeParaphrase": {
            "questionText": "Engineers designed the train nose to mimic a kingfisher's beak.",
            "passageText": "Aerodynamicists modeled the locomotive's nose cone to replicate the streamlined geometry of a kingfisher's bill."
        },
        "usageNote": "大白话精准区分：mimic/imitate 指模仿外形、声音或动作（注意 mimic 的过去式和分词要加 k：mimicked / mimicking！）；replicate 指科学实验或机制“精确复现、复制”（replicate the experiment）；emulate 是褒义词“向榜样看齐并努力赶超”；simulate 是计算机“模拟”环境。"
    },
    {
        "id": "syn_090",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "endanger",
        "meaning": "危及，威胁，使陷入险境",
        "band6": ["threaten", "put at risk", "harm"],
        "band75": ["jeopardize", "imperil", "compromise"],
        "band85": ["place in jeopardy", "pose an existential threat to", "menace"],
        "cambridgeParaphrase": {
            "questionText": "Melting sea ice is endangering polar bear populations.",
            "passageText": "Retreating Arctic pack ice is jeopardizing — and placing in grave jeopardy — the survival of polar bears."
        },
        "usageNote": "大白话阅读熟词僻义警报：看到 compromise 千万别只认识“妥协”！在剑桥阅读和医学科技类文章里，compromise 作及物动词高频表示“损害、危及、连累”（如 Lack of sleep compromises the immune system 睡眠不足危及免疫系统），直接同义替换 endanger / impair！"
    },
    {
        "id": "syn_091",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "vulnerable",
        "meaning": "脆弱的，易受伤害或感染的",
        "band6": ["weak", "fragile", "exposed"],
        "band75": ["susceptible", "prone", "liable"],
        "band85": ["predisposed", "defenseless against", "at the mercy of"],
        "cambridgeParaphrase": {
            "questionText": "Elderly people are particularly vulnerable to heatwaves.",
            "passageText": "Senior citizens are acutely susceptible to — and physiologically predisposed to suffer from — extreme heat episodes."
        },
        "usageNote": "大白话黄金搭配一锅端：这一组全接介词 to（后面跟名词或 -ing）！be vulnerable to（易受攻击/伤害）、be susceptible to（易受疾病感染或外界影响）、be prone to（容易发生坏事，如 error-prone 容易出错的）、be at the mercy of nature（任由大自然摆布/毫无抵抗力）。"
    },
    {
        "id": "syn_092",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "erratic",
        "meaning": "不稳定的，毫无规律的，忽好忽坏的",
        "band6": ["irregular", "unpredictable", "uneven"],
        "band75": ["inconsistent", "volatile", "sporadic"],
        "band85": ["capricious", "fitful", "haphazard"],
        "cambridgeParaphrase": {
            "questionText": "Climate change has caused increasingly erratic rainfall in the region.",
            "passageText": "Global warming has induced progressively volatile and unpredictable precipitation patterns across the basin."
        },
        "usageNote": "大白话阅读气候与行为高频词：刘洪波考点词 erratically = unpredictably！形容天气“变化无常”用 erratic / capricious weather；形容某事件“零星散落、断断续续发生”用 sporadic（sporadic outbreaks）；形容计划或摆放“杂乱无章、随意拼凑”用 haphazard。"
    },
    {
        "id": "syn_093",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "consensus",
        "meaning": "共识，一致同意（科学界观点必考词）",
        "band6": ["agreement", "shared view", "common opinion"],
        "band75": ["general agreement", "unanimity", "accord"],
        "band85": ["scientific consensus", "broad unanimity", "convergent opinion"],
        "cambridgeParaphrase": {
            "questionText": "Scientists have not yet reached a consensus on why whales beach themselves.",
            "passageText": "Marine biologists remain divided, lacking unanimity regarding the precise causes of cetacean stranding."
        },
        "usageNote": "大白话阅读秒杀线索：剑桥阅读超爱考“科学家们达成一致了吗？”题目出现 reach a consensus / general agreement，如果原文说 opinions remain divided / hotly contested / little unanimity，那就是“没达成共识”，直接锁定 FALSE 或对应选项！注意别写重复病句 ❌ general consensus（consensus 本身就是共同意见，用 broad consensus）。"
    },
    {
        "id": "syn_094",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "subtle",
        "meaning": "微妙的，细微不易察觉的",
        "band6": ["slight", "faint", "delicate"],
        "band75": ["nuanced", "understated", "hardly noticeable"],
        "band85": ["imperceptible", "elusive", "barely discernible"],
        "cambridgeParaphrase": {
            "questionText": "Animals can pick up subtle changes in the Earth's magnetic field.",
            "passageText": "Migratory fauna can detect almost imperceptible — barely discernible — shifts in geomagnetic intensity."
        },
        "usageNote": "大白话发音与阅读陷阱：subtle 里的字母 b 完全不发音，读作 /ˈsʌtl/！阅读题里看到 subtle difference（微妙差别），原文常改写为 nuanced distinction 或 barely discernible shift（几乎察觉不到的变化），千万别误判成 no difference！"
    },
    {
        "id": "syn_095",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "indigenous",
        "meaning": "本土的，土著的，当地原生的",
        "band6": ["native", "local", "original"],
        "band75": ["aboriginal", "homegrown", "domestic"],
        "band85": ["endemic", "autochthonous", "native-born"],
        "cambridgeParaphrase": {
            "questionText": "Imported foxes threatened birds that were indigenous to the island.",
            "passageText": "Introduced predators decimated avian species endemic and native to the archipelago."
        },
        "usageNote": "大白话生态历史阅读必背：剑桥阅读动植物篇每三篇就有一篇考 indigenous to / native to / endemic to（某地原产/特有的物种）！它的死对头反义词也要一起背：exotic / alien / introduced / non-native species（外来引入物种）。看清主语是本土还是外来，判断题稳拿分！"
    },
    {
        "id": "syn_096",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "artificial",
        "meaning": "人造的，人工合成的（非天然的）",
        "band6": ["man-made", "fake", "manufactured"],
        "band75": ["synthetic", "simulated", "human-made"],
        "band85": ["anthropogenic", "fabricated", "ersatz"],
        "cambridgeParaphrase": {
            "questionText": "Artificial fertilizers boosted crop yields but polluted rivers.",
            "passageText": "Synthetic chemical nutrients dramatically elevated harvests while contaminating adjacent waterways."
        },
        "usageNote": "大白话阅读核心对应：材料化学篇里 artificial = man-made = synthetic（合成的，如合成纤维 synthetic fibers、化肥 synthetic fertilizers）。在气候环境高阶文章里，8.5分学术词 anthropogenic 特指“人为造成的”（anthropogenic climate change 人为气候变化，对应天然自然变化）。"
    },
    {
        "id": "syn_097",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "scarcity",
        "meaning": "缺乏，稀缺，供不应求",
        "band6": ["shortage", "lack", "want"],
        "band75": ["deficiency", "insufficiency", "inadequacy"],
        "band85": ["dearth", "paucity", "acute shortfall"],
        "cambridgeParaphrase": {
            "questionText": "There is a serious scarcity of reliable historical records from that era.",
            "passageText": "Historians confront an acute dearth — indeed, a frustrating paucity — of verifiable documentation from the period."
        },
        "usageNote": "大白话高阶阅读拦路虎：Passage 3 经常冒出 a dearth of evidence 或 a paucity of data，很多同学不认识以为是什么高深概念，其实就是 a lack of（缺乏）！另外注意：人体缺乏维生素/营养素固定叫 nutritional deficiency；财政粮食缺口叫 shortfall；资源稀缺叫 water scarcity。"
    },
    {
        "id": "syn_098",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "chronic",
        "meaning": "长期的，慢性的，积重难返的",
        "band6": ["long-lasting", "constant", "continuing"],
        "band75": ["persistent", "prolonged", "deep-rooted"],
        "band85": ["perennial", "inveterate", "entrenched"],
        "cambridgeParaphrase": {
            "questionText": "Many rapidly growing cities suffer from chronic housing shortages.",
            "passageText": "Numerous fast-expanding metropolises are plagued by perennial and persistent deficits in affordable housing."
        },
        "usageNote": "大白话反义配对秒懂：医学上 chronic 是“慢性的、长期缠人的”（chronic pain），反义词是 acute（急性的、剧烈的）。引申到社会经济问题，chronic unemployment / perennial funding shortages 就是“常年老大难的失业/经费短缺”，写作替代 long-time bad 地道百倍！"
    },
    {
        "id": "syn_099",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "deteriorate",
        "meaning": "恶化，退化，每况愈下",
        "band6": ["get worse", "worsen", "decline"],
        "band75": ["degrade", "degenerate", "go downhill"],
        "band85": ["exacerbate", "aggravate", "spiral downward"],
        "cambridgeParaphrase": {
            "questionText": "Air quality in the valley deteriorated rapidly during winter months.",
            "passageText": "Atmospheric conditions across the basin degraded markedly throughout the winter season."
        },
        "usageNote": "大白话及物不及物生死线：① deteriorate 是不及物动词，主语自己变糟：Air quality deteriorated（空气质量恶化了，绝不用被动！）。② exacerbate 和 aggravate 是【及物动词】，必须是“A使B雪上加霜/恶化”：Traffic emissions exacerbated air pollution（尾气加剧了空气污染）！"
    },
    {
        "id": "syn_100",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "lucrative",
        "meaning": "有利可图的，赚钱的，高回报的",
        "band6": ["profitable", "money-making", "well-paid"],
        "band75": ["remunerative", "financially rewarding", "high-yielding"],
        "band85": ["handsomely profitable", "commercially viable and lucrative", "gainful"],
        "cambridgeParaphrase": {
            "questionText": "The spice trade became an extremely lucrative business for Venice.",
            "passageText": "Maritime spice commerce evolved into an immensely profitable and remunerative enterprise for the Venetian republic."
        },
        "usageNote": "大白话阅读与口语双修词：历史商业阅读里看到 lucrative trade 就等于 profitable business（暴利买卖）。口语 Part 1/2 聊理想工作时，说 I'm hoping to land a lucrative career in IT（我想在IT业找份高薪职业），比 make big money 优雅得体太多了！"
    },
    {
        "id": "syn_101",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "innate",
        "meaning": "天生的，与生俱来的（先天vs后天母题）",
        "band6": ["inborn", "natural", "built-in"],
        "band75": ["inherent", "intrinsic", "instinctive"],
        "band85": ["hardwired", "congenital", "genetically programmed"],
        "cambridgeParaphrase": {
            "questionText": "Psychologists debated whether musical talent is innate or learned.",
            "passageText": "Researchers contested whether musicality is biologically hardwired from birth or acquired through environmental nurture."
        },
        "usageNote": "大白话心理学母题必背：雅思阅读和写作永远绕不开“先天还是后天（Nature vs. Nurture）”！先天与生俱来：innate / inborn / hardwired into the brain（像硬件焊在脑子里一样天生的）；后天习得培养：acquired / learned / nurtured。看清这两组词，心理学篇章直接秒懂！"
    },
    {
        "id": "syn_102",
        "category": "剑桥阅读高频同义改写",
        "basicWord": "unbiased",
        "meaning": "客观公正的，不带偏见的",
        "band6": ["fair", "objective", "neutral"],
        "band75": ["impartial", "even-handed", "prejudice-free"],
        "band85": ["dispassionate", "non-partisan", "value-neutral"],
        "cambridgeParaphrase": {
            "questionText": "Journalists have a duty to provide unbiased news reporting.",
            "passageText": "Media professionals bear an obligation to deliver impartial and dispassionate coverage of current affairs."
        },
        "usageNote": "大白话超级假朋友避坑：请死死记住 dispassionate 是大褒义词，意思是“冷静客观、不受个人情绪左右的”（dispassionate analysis），千万别猜成“没有激情的”！还有一个同胞兄弟 disinterested 在学术英语里也是“公正无私、没有利益牵扯的”，而 uninterested 才是“不感兴趣的”！"
    },

    # =========================================================================
    # 6. 社会/科技/环境核心名词 (syn_103 - syn_124)
    # =========================================================================
    {
        "id": "syn_103",
        "category": "社会/科技/环境核心名词",
        "basicWord": "problem",
        "meaning": "问题，难题，困境，隐患",
        "band6": ["issue", "challenge", "trouble"],
        "band75": ["obstacle", "dilemma", "setback"],
        "band85": ["predicament", "quandary", "plight"],
        "cambridgeParaphrase": {
            "questionText": "Many developing nations face the tough problem of balancing growth and ecology.",
            "passageText": "Numerous emerging economies confront the acute dilemma and predicament of reconciling industrial expansion with ecological preservation."
        },
        "usageNote": "大白话精准选名词：中立讨论的“议题”用 issue；需要克服的“阻力障碍”用 obstacle；进退两难的“两难抉择”用 dilemma（比如要经济还是要环保）；深陷其中难以脱身的“窘境、苦难处境”用 predicament 或 plight（如 the plight of endangered wildlife）。"
    },
    {
        "id": "syn_104",
        "category": "社会/科技/环境核心名词",
        "basicWord": "solution",
        "meaning": "解决办法，对策，良方",
        "band6": ["answer", "way out", "measure"],
        "band75": ["remedy", "countermeasure", "intervention"],
        "band85": ["panacea", "viable recourse", "multi-pronged strategy"],
        "cambridgeParaphrase": {
            "questionText": "Technology alone is not a magic solution to all environmental problems.",
            "passageText": "Technological innovation alone does not constitute a panacea for every ecological crisis."
        },
        "usageNote": "大白话8.5分万能否定金句：panacea 意为“包治百病的灵丹妙药”。大作文结尾或让步段写“没有任何单一措施能包治百病，必须多管齐下”：There is no single panacea for...; rather, it demands a multi-pronged strategy（多管齐下的策略）——考官看到直接拍案叫绝！注意 solution 和 key 后面都接介词 to！"
    },
    {
        "id": "syn_105",
        "category": "社会/科技/环境核心名词",
        "basicWord": "advantage",
        "meaning": "优点，好处，益处，长处",
        "band6": ["benefit", "strength", "good point"],
        "band75": ["merit", "upside", "edge"],
        "band85": ["boon", "virtue", "competitive dividend"],
        "cambridgeParaphrase": {
            "questionText": "High-speed rail has proved a huge advantage for regional tourism.",
            "passageText": "Bullet train networks have proven an immense boon to regional hospitality industries."
        },
        "usageNote": "大白话写作换词库：利弊题一段里往往要写三四次“好处”，千万别复读 advantage！第一处写 notable merits（显著优点），第二处写 tangible benefits（实实在在的益处），第三处写 a major boon to...（对……是一大福音/助力）；如果是比对手强的“竞争优势”，用 give sb. a competitive edge！"
    },
    {
        "id": "syn_106",
        "category": "社会/科技/环境核心名词",
        "basicWord": "disadvantage",
        "meaning": "缺点，弊端，短板，缺陷",
        "band6": ["weakness", "downside", "bad side"],
        "band75": ["drawback", "shortcoming", "flaw"],
        "band85": ["pitfall", "liability", "inherent limitation"],
        "cambridgeParaphrase": {
            "questionText": "One major disadvantage of solar energy is that it depends on sunny weather.",
            "passageText": "A principal drawback and inherent limitation of photovoltaic power lies in its intermittency during overcast conditions."
        },
        "usageNote": "大白话四词分清场景：drawback 和 downside 最适合大作文讨论政策技术的“弊端”；flaw 指制度、逻辑或设计上的“漏洞缺陷”（a fatal flaw 致命缺陷）；pitfall 指容易让人踩坑的“潜在陷阱/误区”（avoid the pitfalls of...）；liability 指从资产变成“累赘、负资产”。"
    },
    {
        "id": "syn_107",
        "category": "社会/科技/环境核心名词",
        "basicWord": "method",
        "meaning": "方法，途径，手段，机制",
        "band6": ["way", "means", "system"],
        "band75": ["approach", "technique", "mechanism"],
        "band85": ["methodology", "avenue", "modus operandi"],
        "cambridgeParaphrase": {
            "questionText": "Researchers tested new methods for removing salt from seawater.",
            "passageText": "Investigators evaluated novel methodologies and avenues for marine desalination."
        },
        "usageNote": "大白话介词搭配大坑：① way of doing / way to do；② method of doing；③ approach 后面必须接介词 to（an innovative approach to teaching，这里的 to 是介词，接名词或 -ing！）；④ means（手段/方式）单复数同形，a means of transport / all possible means 都有 s！"
    },
    {
        "id": "syn_108",
        "category": "社会/科技/环境核心名词",
        "basicWord": "effect",
        "meaning": "影响，结果，后果，连锁反应",
        "band6": ["impact", "result", "outcome"],
        "band75": ["consequence", "implication", "aftermath"],
        "band85": ["repercussion", "ramification", "ripple effect"],
        "cambridgeParaphrase": {
            "questionText": "Closing the factory had serious effects on the whole town's economy.",
            "passageText": "Shutting the plant triggered far-reaching economic ramifications and repercussions across the municipality."
        },
        "usageNote": "大白话褒贬与深度区分：affect 是动词，effect 是名词（have an effect on）。implication 常指“深远潜在的影响/言外之意”（profound implications for...）；8.5分双雄 ramification（像树枝分叉一样复杂的衍生影响）和 repercussion（多指负面深远的恶果回响），常以复数出现，气场极强！"
    },
    {
        "id": "syn_109",
        "category": "社会/科技/环境核心名词",
        "basicWord": "people",
        "meaning": "人们，公众，居民，个体",
        "band6": ["citizens", "individuals", "the public"],
        "band75": ["inhabitants", "residents", "the general populace"],
        "band85": ["the citizenry", "demographics", "members of society"],
        "cambridgeParaphrase": {
            "questionText": "City people often suffer from higher stress levels than country people.",
            "passageText": "Urban dwellers and metropolitan inhabitants typically experience heightened psychological strain compared with rural residents."
        },
        "usageNote": "大白话彻底治好 people 复读机：一篇280词大作文如果出现15个 people 绝对上不了7分！按身份精准替换：城市人用 urban dwellers / city residents；普通大众用 the general public；消费者用 consumers；纳税公民用 taxpayers / citizens；个体用 individuals！"
    },
    {
        "id": "syn_110",
        "category": "社会/科技/环境核心名词",
        "basicWord": "government",
        "meaning": "政府，当局，执政决策者",
        "band6": ["officials", "the state", "leaders"],
        "band75": ["authorities", "policymakers", "legislators"],
        "band85": ["regulatory bodies", "municipal authorities", "the administration"],
        "cambridgeParaphrase": {
            "questionText": "The government should build more bike lanes to reduce car use.",
            "passageText": "Municipal authorities and urban policymakers ought to expand cycling infrastructure to curb private vehicle dependency."
        },
        "usageNote": "大白话冠词救命提醒：很多同学起手就写 ❌ Government should...（漏冠词直接扣 GRA 语法分）！记住：要么加冠词 the government（单数特指），要么用复数 governments！想换词更简单，直接用复数不加冠词的 policymakers（政策制定者）、authorities（有关当局）或 legislators（立法者）！"
    },
    {
        "id": "syn_111",
        "category": "社会/科技/环境核心名词",
        "basicWord": "environment",
        "meaning": "环境，自然界，生态系统",
        "band6": ["nature", "the natural world", "surroundings"],
        "band75": ["ecosystem", "habitat", "the biosphere"],
        "band85": ["ecological equilibrium", "flora and fauna", "environmental stewardship"],
        "cambridgeParaphrase": {
            "questionText": "Oil spills cause long-term damage to the marine environment.",
            "passageText": "Petroleum leaks inflict enduring devastation upon fragile aquatic ecosystems and marine flora and fauna."
        },
        "usageNote": "大白话冠词与搭配铁律：指地球自然环境时必须加 the，即 the environment（不加冠词的 nature 则绝不加 the！）。写动植物保护时，把 plants and animals 升级成 8.5 分学术词伙 flora and fauna（植物群与动物群），把 protect the environment 升级成 maintain ecological equilibrium（维持生态平衡）。"
    },
    {
        "id": "syn_112",
        "category": "社会/科技/环境核心名词",
        "basicWord": "pollution",
        "meaning": "污染，污染物，有害排放",
        "band6": ["dirty air and water", "waste", "harmful gases"],
        "band75": ["contamination", "pollutants", "emissions"],
        "band85": ["environmental degradation", "toxic effluents", "anthropogenic emissions"],
        "cambridgeParaphrase": {
            "questionText": "Chemical factories released heavy pollution into nearby rivers.",
            "passageText": "Petrochemical plants discharged toxic effluents, causing severe contamination of adjacent waterways."
        },
        "usageNote": "大白话细分更专业：大气温室气体污染用 carbon/exhaust emissions；水源、土壤或食物“被化学物质/细菌弄脏染毒”必用 contamination（water contamination）；工厂排出的污水废液叫 toxic effluents；宏观的“环境退化恶化”叫 environmental degradation。"
    },
    {
        "id": "syn_113",
        "category": "社会/科技/环境核心名词",
        "basicWord": "technology",
        "meaning": "科技，技术突破，尖端创新",
        "band6": ["modern tools", "high-tech", "digital devices"],
        "band75": ["innovation", "technological advancement", "automation"],
        "band85": ["technological breakthrough", "disruptive technology", "cutting-edge apparatus"],
        "cambridgeParaphrase": {
            "questionText": "New medical technology has helped doctors detect diseases much earlier.",
            "passageText": "Recent diagnostic breakthroughs and cutting-edge medical innovations have enabled clinicians to identify pathologies at an early stage."
        },
        "usageNote": "大白话可数不可数避坑：technology 指“科技总称”时不可数（不加 a，直接说 Modern technology has...）；指某项具体技术时才可数。想冲 8 分，用 disruptive technology（颠覆性技术，如AI、流媒体）或 technological breakthroughs（重大技术突破）。注意 high-tech 是形容词，别直接当名词主语用！"
    },
    {
        "id": "syn_114",
        "category": "社会/科技/环境核心名词",
        "basicWord": "gap",
        "meaning": "差距，鸿沟，悬殊分化",
        "band6": ["difference", "divide", "distance"],
        "band75": ["disparity", "inequality", "imbalance"],
        "band85": ["chasm", "gulf", "socioeconomic polarization"],
        "cambridgeParaphrase": {
            "questionText": "The gap between rich and poor has grown wider in many countries.",
            "passageText": "Economic disparity — indeed, the widening gulf between affluent and impoverished strata — has intensified across numerous nations."
        },
        "usageNote": "大白话必背黄金词伙：写“贫富差距”用 wealth disparity；写“城乡差距”用 urban-rural divide；写“数字鸿沟（老年人不会用智能设备）”固定用 the digital divide！搭配动词记死一对反义词：“缩小差距” bridge/narrow the gap，“拉大差距” widen/exacerbate disparities！"
    },
    {
        "id": "syn_115",
        "category": "社会/科技/环境核心名词",
        "basicWord": "rule",
        "meaning": "规则，法律，法规监管",
        "band6": ["law", "order", "control"],
        "band75": ["regulation", "legislation", "policy"],
        "band85": ["statutory framework", "regulatory oversight", "mandate"],
        "cambridgeParaphrase": {
            "questionText": "Stricter rules are needed to protect user privacy on social media.",
            "passageText": "More stringent legislation and robust regulatory oversight are imperative to safeguard digital privacy."
        },
        "usageNote": "大白话不可数名词大坑：legislation（立法/法律总称）是**不可数名词**！绝对不能写 ❌ a legislation 或 ❌ legislations！想表达“一项新法律”，要写 a new piece of legislation 或 a new law / statute。动词搭配用 enact / enforce stringent legislation（颁布/执行严格法律）。"
    },
    {
        "id": "syn_116",
        "category": "社会/科技/环境核心名词",
        "basicWord": "job",
        "meaning": "工作，职业，就业岗位",
        "band6": ["work", "career", "post"],
        "band75": ["occupation", "profession", "employment"],
        "band85": ["vocation", "livelihood", "calling"],
        "cambridgeParaphrase": {
            "questionText": "Traditional craftspeople worry that machines will take away their jobs.",
            "passageText": "Artisans fear that industrial automation will erode their traditional livelihoods and vocations."
        },
        "usageNote": "大白话五词彻底分清：work 不可数（❌ a good work → ✅ a good job）；career 指一辈子的“职业生涯”；profession 指需要高学历执照的专业（医生、律师、教师）；livelihood 指赖以养家糊口的“生计”（destroy local fishermen's livelihoods）；vocation / calling 指带有使命感热爱的“天职/志业”。"
    },
    {
        "id": "syn_117",
        "category": "社会/科技/环境核心名词",
        "basicWord": "skill",
        "meaning": "技能，能力，核心素养，专长",
        "band6": ["ability", "talent", "know-how"],
        "band75": ["expertise", "proficiency", "capability"],
        "band85": ["competency", "acumen", "aptitude"],
        "cambridgeParaphrase": {
            "questionText": "Universities should equip students with practical workplace skills.",
            "passageText": "Tertiary institutions ought to furnish graduates with transferable professional competencies and technical expertise."
        },
        "usageNote": "大白话高分搭配指南：expertise（专业技能/知识）是**不可数名词**，绝不加 s！语言或软件“熟练精通”用 proficiency in English；天生的“学习潜质/天赋”用 aptitude for languages；商业洞察力用 business acumen；职场通用的“可迁移核心素养”用 transferable competencies。"
    },
    {
        "id": "syn_118",
        "category": "社会/科技/环境核心名词",
        "basicWord": "money",
        "meaning": "资金，预算经费，财政拨款",
        "band6": ["funds", "cash", "budget"],
        "band75": ["funding", "subsidy", "revenue"],
        "band85": ["fiscal allocation", "capital expenditure", "financial endowment"],
        "cambridgeParaphrase": {
            "questionText": "More public money should be spent on preventative healthcare.",
            "passageText": "Greater fiscal allocation and state funding ought to be earmarked for preventative medicine."
        },
        "usageNote": "大白话政府投资类大作文必背：大作文尽量别写 government money！政府的税收收入叫 tax revenue；政府发给农业/新能源的“补贴”叫 government subsidies；专门划拨给教育科研的“预算经费”叫 fiscal allocation（搭配动词 earmark funds for... 专款专用）。"
    },
    {
        "id": "syn_119",
        "category": "社会/科技/环境核心名词",
        "basicWord": "danger",
        "meaning": "危险，威胁，隐患，祸患",
        "band6": ["risk", "threat", "harm"],
        "band75": ["hazard", "peril", "jeopardy"],
        "band85": ["menace", "pitfall", "existential threat"],
        "cambridgeParaphrase": {
            "questionText": "Plastic waste in oceans poses a growing danger to sea turtles.",
            "passageText": "Marine plastic debris poses an escalating menace and mortal peril to sea turtle populations."
        },
        "usageNote": "大白话写作王牌动词词伙：表达“对……构成严重威胁”，千万别写 bring a big danger to，标准考官词伙是 **pose a grave threat / menace / hazard to...**！其中 hazard 特指具体的安全健康隐患（fire hazard 火灾隐患 / occupational hazard 职业病隐患）。"
    },
    {
        "id": "syn_120",
        "category": "社会/科技/环境核心名词",
        "basicWord": "trend",
        "meaning": "趋势，风潮，社会现象",
        "band6": ["fashion", "movement", "direction"],
        "band75": ["tendency", "phenomenon", "shift"],
        "band85": ["trajectory", "paradigm shift", "prevailing zeitgeist"],
        "cambridgeParaphrase": {
            "questionText": "Working from home has changed from a temporary fix into a lasting trend.",
            "passageText": "Remote employment has evolved from a stopgap arrangement into an enduring paradigm shift."
        },
        "usageNote": "大白话单复数超级考点：phenomenon（现象）是单数（This is a widespread phenomenon），它的复数形式不是加 s，而是不规则变化 **phenomena**（These social phenomena...）！如果是颠覆性的模式大转变（如从纸媒到AI时代），用 a fundamental paradigm shift（范式转移）。"
    },
    {
        "id": "syn_121",
        "category": "社会/科技/环境核心名词",
        "basicWord": "awareness",
        "meaning": "意识，认知，公众警觉",
        "band6": ["knowledge", "understanding", "attention"],
        "band75": ["consciousness", "recognition", "mindfulness"],
        "band85": ["civic consciousness", "heightened sensibility", "cognizance"],
        "cambridgeParaphrase": {
            "questionText": "Schools should run campaigns to increase students' awareness of recycling.",
            "passageText": "Educational campaigns ought to foster environmental consciousness and heighten civic awareness regarding waste reclamation."
        },
        "usageNote": "大白话解决措施段万能句：几乎所有环保、健康、网络安全大作文的“措施段”都能写“提高公众意识”！地道搭配是 **raise / heighten / foster public awareness of...** 或 cultivate civic consciousness（培养公民意识），注意别写成 ❌ improve awareness！"
    },
    {
        "id": "syn_122",
        "category": "社会/科技/环境核心名词",
        "basicWord": "heritage",
        "meaning": "遗产，传统瑰宝，历史传承",
        "band6": ["tradition", "history", "customs"],
        "band75": ["legacy", "cultural inheritance", "antiquity"],
        "band85": ["intangible cultural heritage", "ancestral patrimony", "enduring legacy"],
        "cambridgeParaphrase": {
            "questionText": "Tourism helps pay for the repair of ancient buildings and local heritage.",
            "passageText": "Visitor revenue helps finance the restoration of architectural antiquities and intangible cultural heritage."
        },
        "usageNote": "大白话文化类口语写作双杀：heritage 不可数，专指国家民族代代相传的“历史文化遗产”（如世界非物质文化遗产 intangible cultural heritage，口语聊剪纸、京剧、节日直接套用！）；legacy 则更灵活，还可指某项事件或伟人留给后世的“深远影响与精神遗产”（leave an enduring legacy）。"
    },
    {
        "id": "syn_123",
        "category": "社会/科技/环境核心名词",
        "basicWord": "reason",
        "meaning": "原因，驱动因素，诱因",
        "band6": ["cause", "factor", "motive"],
        "band75": ["driver", "determinant", "catalyst"],
        "band85": ["underlying impetus", "primary culprit", "precipitating factor"],
        "cambridgeParaphrase": {
            "questionText": "Habitat loss is the main reason behind the fall in amphibian numbers.",
            "passageText": "Habitat fragmentation acts as the primary driver — indeed, the chief culprit — behind amphibian decline."
        },
        "usageNote": "大白话按褒贬选“原因”：中性推动力（如经济增长的引擎）用 key driver 或 underlying impetus（内在推动力）；决定成败的核心要素用 primary determinant；如果是造成污染、肥胖、犯罪的“罪魁祸首、元凶”，直接甩出 8.5 分神词 **the primary culprit behind...**！"
    },
    {
        "id": "syn_124",
        "category": "社会/科技/环境核心名词",
        "basicWord": "goal",
        "meaning": "目标，宗旨，终极愿景",
        "band6": ["aim", "target", "purpose"],
        "band75": ["objective", "ambition", "aspiration"],
        "band85": ["overarching objective", "ultimate imperative", "raison d'être"],
        "cambridgeParaphrase": {
            "questionText": "The main goal of prison should be to reform offenders rather than punish them.",
            "passageText": "The overarching objective of the penal system ought to be offender rehabilitation rather than mere retribution."
        },
        "usageNote": "大白话写作精准替换：target 偏具体数字指标（emission targets 减排指标）；objective 偏正式规划目标（the overarching objective 核心总体目标）；aspiration 指个人或民族充满向往的“抱负与追求”（career aspirations 职业抱负）。搭配动词用 pursue / attain / fulfill an objective。"
    },

    # =========================================================================
    # 7. 口语地道程度副词 (syn_125 - syn_140)
    # =========================================================================
    {
        "id": "syn_125",
        "category": "口语地道程度副词",
        "basicWord": "very",
        "meaning": "非常，极其（口语摆脱 very 复读机）",
        "band6": ["super", "pretty", "awfully"],
        "band75": ["remarkably", "exceptionally", "incredibly"],
        "band85": ["exceedingly", "phenomenally", "nothing short of"],
        "cambridgeParaphrase": {
            "questionText": "The night view from the mountain top was very beautiful.",
            "passageText": "The panoramic night view from the summit was phenomenally breathtaking — nothing short of magical."
        },
        "usageNote": "大白话口语提分第一招：口语考官听到满嘴 very good, very busy 会立刻把词汇分锁在 5.5-6.0。想冲 7.5+，把 very 换成带重音感情的 remarkably / exceptionally / phenomenally！注意：像 breathtaking、exhausted 这种本身已经“到顶”的极限形容词，前面不能加 very，而要加 absolutely！"
    },
    {
        "id": "syn_126",
        "category": "口语地道程度副词",
        "basicWord": "really",
        "meaning": "真正地，由衷地，发自内心地",
        "band6": ["truly", "honestly", "surely"],
        "band75": ["genuinely", "wholeheartedly", "thoroughly"],
        "band85": ["unreservedly", "from the bottom of my heart", "in earnest"],
        "cambridgeParaphrase": {
            "questionText": "I really enjoyed the pottery workshop I took last weekend.",
            "passageText": "I genuinely and thoroughly enjoyed the hands-on ceramics workshop I attended last weekend."
        },
        "usageNote": "大白话地道口语黄金搭档：表达“真喜欢/真感激/真开心”，把烂大街的 I really like/enjoy 换成 **I genuinely appreciate...** 或 **I thoroughly enjoyed...**（thoroughly 搭配 enjoy 是母语者满分高频词伙！），听起来真诚又有文化素养。"
    },
    {
        "id": "syn_127",
        "category": "口语地道程度副词",
        "basicWord": "completely",
        "meaning": "完全地，彻头彻尾地",
        "band6": ["totally", "fully", "all the way"],
        "band75": ["entirely", "utterly", "thoroughly"],
        "band85": ["through and through", "lock, stock, and barrel", "down to the ground"],
        "cambridgeParaphrase": {
            "questionText": "After working overtime for a week, I was completely tired out.",
            "passageText": "After pulling overtime shifts all week, I was utterly wiped out — exhausted through and through."
        },
        "usageNote": "大白话口语重音魅力：utterly 是英式口语考官超爱的强调副词，专门搭配极端形容词：utterly exhausted（累瘫了）、utterly ridiculous（荒谬绝伦）、utterly captivating（迷人极了）。说某件事“完全适合我性格”，一句 It suits me down to the ground 直接拿捏 8.5 分习语！"
    },
    {
        "id": "syn_128",
        "category": "口语地道程度副词",
        "basicWord": "almost",
        "meaning": "几乎，差不多，简直等于",
        "band6": ["nearly", "about", "more or less"],
        "band75": ["virtually", "practically", "all but"],
        "band85": ["for all intents and purposes", "next to", "tantamount to"],
        "cambridgeParaphrase": {
            "questionText": "Finding a parking space downtown at rush hour is almost impossible.",
            "passageText": "Finding a downtown parking spot during peak commuter hours is virtually — indeed, next to — impossible."
        },
        "usageNote": "大白话千万别望文生义：① virtually 不是“虚拟地”，在 95% 语境下就是“几乎、实际上等于”（virtually impossible 几乎不可能）！② 阅读和口语超级陷阱 **all but**：all but disappeared 意思是“几乎完全消失了”（= almost），千万别翻译成“除了……全都”！"
    },
    {
        "id": "syn_129",
        "category": "口语地道程度副词",
        "basicWord": "often",
        "meaning": "经常，频繁地，隔三差五地",
        "band6": ["frequently", "regularly", "a lot"],
        "band75": ["routinely", "on a regular basis", "more often than not"],
        "band85": ["time and again", "habitually", "day in, day out"],
        "cambridgeParaphrase": {
            "questionText": "I often go jogging along the riverbank before breakfast.",
            "passageText": "More often than not, I go for a brisk jog along the riverfront on a regular basis before breakfast."
        },
        "usageNote": "大白话 Part 1 频率题神器：考官问 How often do you...? 别干巴巴回一句 I often...！换成地道短语 **More often than not, I...**（十有八九/通常情况下我会……）或者 on a daily/weekly basis（每天/每周定期）；如果抱怨每天重复干同一件事，用 day in, day out（日复一日）。"
    },
    {
        "id": "syn_130",
        "category": "口语地道程度副词",
        "basicWord": "rarely",
        "meaning": "很少，难得，千载难逢地",
        "band6": ["seldom", "hardly ever", "not often"],
        "band75": ["scarcely", "only occasionally", "few and far between"],
        "band85": ["once in a blue moon", "on rare occasions", "hardly at all"],
        "cambridgeParaphrase": {
            "questionText": "Because of my busy job, I rarely go to the cinema nowadays.",
            "passageText": "With my hectic work schedule, I only catch a movie in theaters once in a blue moon these days."
        },
        "usageNote": "大白话语域分界红线：**once in a blue moon**（千载难逢/极少，字面“出现蓝月亮才一次”）是口语 Part 1/2 冲 8 分的绝佳地道习语，但**绝对禁止写进学术大作文 Task 2**（大作文里用 rarely / seldom / scarcely，放在句首还能触发部分倒装 Seldom do citizens... 加语法分！）。"
    },
    {
        "id": "syn_131",
        "category": "口语地道程度副词",
        "basicWord": "mainly",
        "meaning": "主要地，大体上，占主导地",
        "band6": ["mostly", "largely", "chiefly"],
        "band75": ["primarily", "predominantly", "for the most part"],
        "band85": ["by and large", "first and foremost", "in large measure"],
        "cambridgeParaphrase": {
            "questionText": "My hometown's economy relies mainly on tea farming and tourism.",
            "passageText": "By and large, my hometown's economy relies predominantly on tea cultivation and cultural tourism."
        },
        "usageNote": "大白话口语写作双修：学术写作和小作文写“主要由……组成”用 predominantly（The workforce was predominantly female）；口语 Part 3 做宏观概括时说 **By and large,**（大体而言/总的来说）或 For the most part, 听起来从容不迫、特别自然地道。"
    },
    {
        "id": "syn_132",
        "category": "口语地道程度副词",
        "basicWord": "obviously",
        "meaning": "显然，毫无疑问，有目共睹地",
        "band6": ["clearly", "plainly", "of course"],
        "band75": ["undeniably", "evidently", "unquestionably"],
        "band85": ["indisputably", "without a shadow of a doubt", "self-evidently"],
        "cambridgeParaphrase": {
            "questionText": "Obviously, learning a second language takes patience and practice.",
            "passageText": "Undeniably — and without a shadow of a doubt — mastering a foreign tongue demands sustained patience."
        },
        "usageNote": "大白话口语避坑小贴士：在英语母语文化里，别人问你问题，你开头老说 Obviously,... 有时会让人觉得“这不废话吗、显得有点傲慢”！更得体又高分的替代是 **Undeniably,**（不可否认地）或 **There's no denying that...**，既肯定了事实，语气又礼貌沉稳。"
    },
    {
        "id": "syn_133",
        "category": "口语地道程度副词",
        "basicWord": "gradually",
        "meaning": "逐渐地，一点一滴地，循序渐进地",
        "band6": ["slowly", "little by little", "step by step"],
        "band75": ["steadily", "progressively", "bit by bit"],
        "band85": ["incrementally", "by degrees", "inch by inch"],
        "cambridgeParaphrase": {
            "questionText": "Practicing every morning helped me gradually lose my fear of speaking English.",
            "passageText": "Daily morning practice helped me incrementally — bit by bit — overcome my apprehension about speaking English."
        },
        "usageNote": "大白话口语讲故事利器：成年人考雅思口语 Part 2 讲“学会一项新技能/克服困难”时，不要说 step by step（太中式常规），换成口语感极强的 **bit by bit**（一点一滴地）或者高阶词 **incrementally**（像台阶一样一格格渐进地），地道感立竿见影。"
    },
    {
        "id": "syn_134",
        "category": "口语地道程度副词",
        "basicWord": "immediately",
        "meaning": "立刻，马上，毫不耽搁地",
        "band6": ["right away", "at once", "straight away"],
        "band75": ["instantly", "promptly", "without delay"],
        "band85": ["on the spot", "at the drop of a hat", "in a heartbeat"],
        "cambridgeParaphrase": {
            "questionText": "When I saw the puppy at the shelter, I decided to adopt it immediately.",
            "passageText": "The moment I spotted the rescue puppy, I made up my mind on the spot — in a heartbeat — to adopt it."
        },
        "usageNote": "大白话三大神级口语短语：当场决定/当场录用，用 **on the spot**（hired me on the spot）；毫不犹豫一秒答应，用 **in a heartbeat**（I'd do it again in a heartbeat）；随时一叫就动身，用 **at the drop of a hat**（礼帽一掉就出发）。Part 2 故事里塞进任意一个，词汇项直接加分！"
    },
    {
        "id": "syn_135",
        "category": "口语地道程度副词",
        "basicWord": "unexpectedly",
        "meaning": "出乎意料地，冷不防地，突然间",
        "band6": ["suddenly", "by surprise", "all of a sudden"],
        "band75": ["out of nowhere", "against all odds", "to my surprise"],
        "band85": ["out of the blue", "catch sb. off guard", "out of left field"],
        "cambridgeParaphrase": {
            "questionText": "An old high-school friend called me unexpectedly last night.",
            "passageText": "An old high-school classmate rang me completely out of the blue last night, catching me pleasantly off guard."
        },
        "usageNote": "大白话画面感记习语：**out of the blue** 源自“晴朗蓝天里突然劈下一道闪电（晴天霹雳/毫无征兆）”，但英语里好事坏事都能用！比如久未联系的老友突然来电、突然收到升职通知，说 It happened completely out of the blue，母语味十足。"
    },
    {
        "id": "syn_136",
        "category": "口语地道程度副词",
        "basicWord": "honestly",
        "meaning": "老实说，坦白讲（口语拖延思考救命词）",
        "band6": ["to be honest", "frankly", "truthfully"],
        "band75": ["quite frankly", "if I'm being completely honest", "candidly"],
        "band85": ["to be brutally honest", "in all candor", "not gonna lie"],
        "cambridgeParaphrase": {
            "questionText": "Honestly, I found modern abstract art quite hard to understand.",
            "passageText": "To be brutally honest, contemporary abstract installations went completely over my head."
        },
        "usageNote": "大白话口语救场王牌：考官突然问个冷门话题（如“你喜欢看芭蕾舞/收集邮票吗”），大脑空白时千万别“呃……啊……”卡壳！先自然笑一下抛出 **To be brutally honest, I've never really been big on...**（说句大实话，我一直对……不太感冒），既争取了2秒构思时间，又展示了满分话语标记语！"
    },
    {
        "id": "syn_137",
        "category": "口语地道程度副词",
        "basicWord": "considerably",
        "meaning": "大幅地，相当可观地（修饰比较级神词）",
        "band6": ["much", "a lot", "far"],
        "band75": ["substantially", "markedly", "significantly"],
        "band85": ["by a wide margin", "exponentially", "immeasurably"],
        "cambridgeParaphrase": {
            "questionText": "Taking the high-speed train is considerably faster than driving.",
            "passageText": "Commuting via bullet train is markedly faster — beating road travel by a wide margin."
        },
        "usageNote": "大白话比较级提分密码：千万别写出 ❌ more faster（语法重伤）！修饰比较级（faster, cheaper, more convenient）时，6分用 much / far，7.5分用 **markedly / substantially**（markedly more efficient 效率显著更高），8.5分在句尾补上 **by a wide margin**（以悬殊优势胜出）。"
    },
    {
        "id": "syn_138",
        "category": "口语地道程度副词",
        "basicWord": "temporarily",
        "meaning": "暂时地，权宜地，目前先这样",
        "band6": ["for now", "for a short time", "briefly"],
        "band75": ["for the time being", "on a temporary basis", "provisionally"],
        "band85": ["as a stopgap measure", "in the interim", "fleetingly"],
        "cambridgeParaphrase": {
            "questionText": "I am living in a rented flat temporarily while I save for a house.",
            "passageText": "I'm renting a studio apartment for the time being — just as a stopgap measure while saving for a down payment."
        },
        "usageNote": "大白话口语 Part 1 住房/工作必考：考官问“你以后还会一直住现在这儿吗”，一句 **I'm happy here for the time being, though eventually I'd love to...**（目前暂时住这儿挺好，不过最终我想……）瞬间把现在时和将来愿望无缝衔接！大作文批评治标不治本的权宜之计，用 a mere stopgap measure。"
    },
    {
        "id": "syn_139",
        "category": "口语地道程度副词",
        "basicWord": "especially",
        "meaning": "尤其，特别是，格外",
        "band6": ["particularly", "above all", "most of all"],
        "band75": ["notably", "specifically", "in particular"],
        "band85": ["doubly so", "par excellence", "first and foremost"],
        "cambridgeParaphrase": {
            "questionText": "Summers in southern China are hot, especially in July and August.",
            "passageText": "Summers across southern China are sweltering — doubly so during the peak months of July and August."
        },
        "usageNote": "大白话细微用法避坑：especially 强调“在一堆同类里这一个格外突出”；specifically 则强调“专门针对某一特定目的”（designed specifically for beginners 专门为初学者设计，不能换用 especially！）。口语里补一句 **...and doubly so when...**（当……的时候更是加倍如此），地道感爆棚！"
    },
    {
        "id": "syn_140",
        "category": "口语地道程度副词",
        "basicWord": "fortunately",
        "meaning": "幸运的是，好在，万幸",
        "band6": ["luckily", "thankfully", "happily"],
        "band75": ["mercifully", "by a stroke of luck", "as luck would have it"],
        "band85": ["fortuitously", "providentially", "to my immense relief"],
        "cambridgeParaphrase": {
            "questionText": "I missed the last bus, but fortunately a colleague drove past and gave me a lift.",
            "passageText": "I missed the last bus, but as luck would have it — and to my immense relief — a colleague drove by and offered me a lift."
        },
        "usageNote": "大白话 Part 2 故事转折高光词：讲“一次难忘经历/遇到麻烦”的故事进入化险为夷高潮时，别只会干巴巴说 Luckily！换成母语者超爱的故事腔 **As luck would have it,**（说来也巧/好在天无绝人之路）或者 **Mercifully,**（谢天谢地总算免受了折磨，如 Mercifully, the rain stopped），考官听得津津有味！"
    },
]

EXPECTED_CATEGORIES = {
    "高频形容词升格",
    "学术动词精准替换",
    "趋势与数据变化(Task 1)",
    "因果与逻辑关系",
    "剑桥阅读高频同义改写",
    "社会/科技/环境核心名词",
    "口语地道程度副词",
}

REQUIRED_KEYS = {
    "id",
    "category",
    "basicWord",
    "meaning",
    "band6",
    "band75",
    "band85",
    "cambridgeParaphrase",
    "usageNote",
}


def validate_groups(groups: list[dict]) -> dict[str, int]:
    if len(groups) < 130:
        raise ValueError(f"Expected >= 130 groups, got {len(groups)}")

    seen_ids = set()
    seen_basic_words = set()
    category_counts: dict[str, int] = {c: 0 for c in EXPECTED_CATEGORIES}

    for idx, item in enumerate(groups, start=1):
        expected_id = f"syn_{idx:03d}"
        missing = REQUIRED_KEYS - set(item.keys())
        extra = set(item.keys()) - REQUIRED_KEYS
        if missing or extra:
            raise ValueError(f"Item #{idx} key mismatch: missing={missing}, extra={extra}")

        gid = item["id"]
        if gid != expected_id:
            raise ValueError(f"Item #{idx} expected id {expected_id}, got {gid}")
        if gid in seen_ids:
            raise ValueError(f"Duplicate id: {gid}")
        seen_ids.add(gid)

        cat = item["category"]
        if cat not in EXPECTED_CATEGORIES:
            raise ValueError(f"{gid} has invalid category: {cat}")
        category_counts[cat] += 1

        bw = item["basicWord"].strip()
        if not bw:
            raise ValueError(f"{gid} has empty basicWord")
        bw_norm = bw.lower()
        if bw_norm in seen_basic_words:
            raise ValueError(f"Duplicate basicWord '{bw}' in {gid}")
        seen_basic_words.add(bw_norm)

        if not isinstance(item["meaning"], str) or not item["meaning"].strip():
            raise ValueError(f"{gid} has empty meaning")

        group_terms_seen = set()
        for band_key in ("band6", "band75", "band85"):
            arr = item[band_key]
            if not isinstance(arr, list) or not (2 <= len(arr) <= 4):
                raise ValueError(f"{gid}.{band_key} must be list of 2-4 strings, got {arr}")
            for term in arr:
                if not isinstance(term, str) or not term.strip():
                    raise ValueError(f"{gid}.{band_key} contains empty string")
                t_norm = term.strip().lower()
                if t_norm == bw_norm:
                    raise ValueError(f"{gid}.{band_key} duplicates basicWord '{bw}'")
                if t_norm in group_terms_seen:
                    raise ValueError(f"{gid} has duplicate synonym '{term}' across bands")
                group_terms_seen.add(t_norm)

        cp = item["cambridgeParaphrase"]
        if not isinstance(cp, dict) or set(cp.keys()) != {"questionText", "passageText"}:
            raise ValueError(f"{gid}.cambridgeParaphrase must have exact keys questionText & passageText")
        qt = cp["questionText"].strip()
        pt = cp["passageText"].strip()
        if not qt or not pt or qt == pt:
            raise ValueError(f"{gid}.cambridgeParaphrase has invalid or identical texts")

        note = item["usageNote"].strip()
        if not isinstance(note, str) or len(note) < 35:
            raise ValueError(f"{gid}.usageNote is too short or empty")

    for cat, count in category_counts.items():
        if count < 15:
            raise ValueError(f"Category '{cat}' has too few items: {count}")

    return category_counts


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    category_counts = validate_groups(GROUPS)

    out_path = os.path.abspath(
        os.path.join(os.path.dirname(__file__), "..", "data", "synonyms_master.json")
    )
    os.makedirs(os.path.dirname(out_path), exist_ok=True)

    payload = {"groups": GROUPS}
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
        f.write("\n")

    # Reload & verify from disk using json.load with utf-8
    with open(out_path, "r", encoding="utf-8") as f:
        reloaded = json.load(f)

    if not isinstance(reloaded, dict) or "groups" not in reloaded:
        raise AssertionError("Reloaded JSON missing top-level 'groups' key")

    reloaded_counts = validate_groups(reloaded["groups"])
    print(f"SUCCESS: Generated and validated {out_path}")
    print(f"Total groups: {len(reloaded['groups'])}")
    for cat, cnt in reloaded_counts.items():
        print(f"  - {cat}: {cnt}")


if __name__ == "__main__":
    main()

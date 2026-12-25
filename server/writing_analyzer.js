'use strict';

/**
 * IELTS 8.0 Academy — Local Band 8.0 4D Writing Diagnostic Engine
 * Evaluates Task 1 & Task 2 essays across TR/TA, CC, LR, and GRA with zero external dependencies.
 */

// 340+ Authentic AWL (Academic Word List) & Band 8.0 C1/C2 Academic Vocabulary Headwords
const BUILTIN_AWL_ARRAY = [
  'albeit', 'notwithstanding', 'paradigm', 'exacerbate', 'mitigate', 'proliferate', 'ubiquitous',
  'unprecedented', 'corroborate', 'discrepancy', 'trajectory', 'pivotal', 'paramount', 'indispensable',
  'ramification', 'repercussion', 'ameliorate', 'catalyst', 'detrimental', 'empirical', 'feasible',
  'fluctuate', 'inherent', 'inevitable', 'juxtapose', 'lucrative', 'marginalize', 'ostensibly',
  'pervasive', 'pragmatic', 'predominantly', 'prerequisite', 'propensity', 'resilient', 'scrutinize',
  'substantiate', 'sustainable', 'tangible', 'viable', 'volatile', 'abstract', 'accumulate',
  'accurate', 'acknowledge', 'acquire', 'adapt', 'adequate', 'adjacent', 'administrate',
  'advocate', 'aggregate', 'allocate', 'alter', 'alternative', 'ambiguous', 'amend', 'analogy',
  'analyze', 'anticipate', 'apparent', 'appreciate', 'appropriate', 'approximate', 'arbitrary',
  'assemble', 'assess', 'assign', 'assume', 'assure', 'attain', 'attribute', 'augment', 'authority',
  'automate', 'autonomous', 'bias', 'bolster', 'burgeoning', 'capacity', 'catalyze', 'cease',
  'circumstance', 'clarify', 'clause', 'coalesce', 'coherent', 'cohesion', 'coincide', 'collapse',
  'commence', 'commensurate', 'commission', 'commodity', 'compatible', 'compensate', 'compelling',
  'compile', 'complement', 'complex', 'component', 'compound', 'comprehensive', 'comprise',
  'compute', 'conceive', 'concentrate', 'concomitant', 'concurrent', 'conducive', 'confer',
  'confine', 'conform', 'configuration', 'consensus', 'consequent', 'consequently', 'considerable',
  'consistent', 'consolidate', 'constitute', 'constrain', 'construct', 'consult', 'consume',
  'contemporary', 'contentious', 'contingent', 'contradict', 'contrary', 'contribute', 'controversy',
  'conundrum', 'convene', 'converge', 'conversely', 'convert', 'coordinate', 'corporate',
  'correspond', 'criteria', 'criterion', 'crucial', 'culminate', 'curtail', 'deduce', 'definite',
  'deleterious', 'demonstrate', 'denote', 'deplete', 'derive', 'deteriorate', 'deviate', 'devote',
  'dichotomy', 'differentiate', 'dimension', 'diminish', 'disparity', 'discrete', 'discriminate',
  'displace', 'disproportionate', 'disseminate', 'distinct', 'distort', 'distribute', 'diverse',
  'divergent', 'domain', 'domestic', 'dominate', 'dominant', 'drastic', 'dynamic', 'efficacious',
  'efficacy', 'egalitarian', 'elicit', 'eliminate', 'embody', 'emerge', 'emphasize', 'encompass',
  'encounter', 'endow', 'enforce', 'engender', 'enhance', 'enormous', 'entail', 'entity',
  'ephemeral', 'epitomize', 'equate', 'equitable', 'equivalent', 'eradicate', 'erode', 'establish',
  'evaluate', 'eventual', 'evident', 'evolve', 'exceed', 'exclude', 'exemplify', 'exhibit',
  'expedite', 'explicit', 'exploit', 'extract', 'extrinsic', 'facilitate', 'facet', 'finite',
  'flexible', 'formidable', 'formulate', 'forthcoming', 'foster', 'foundation', 'framework',
  'fundamental', 'furthermore', 'galvanize', 'generate', 'guarantee', 'hamper', 'harness',
  'hegemony', 'hence', 'heterogeneous', 'hierarchy', 'homogeneous', 'hypothesis', 'identical',
  'ideology', 'illustrate', 'imminent', 'impair', 'impede', 'imperative', 'implement', 'implicate',
  'implication', 'implicit', 'imply', 'impose', 'inadvertently', 'incentive', 'incessant',
  'incidence', 'inclination', 'incorporate', 'incontrovertible', 'indigenous', 'induce',
  'inevitably', 'infer', 'infrastructure', 'inhibit', 'initial', 'initiate', 'inimical',
  'innovate', 'innovation', 'insight', 'instigate', 'institute', 'insurmountable', 'integral',
  'integrate', 'integrity', 'intensify', 'interact', 'intermediate', 'interpret', 'interplay',
  'intervene', 'intricate', 'intrinsic', 'inundate', 'investigate', 'invoke', 'irrevocable',
  'isolate', 'jeopardize', 'juxtaposition', 'justify', 'legislate', 'legitimate', 'levy',
  'likewise', 'linchpin', 'manifest', 'manifold', 'manipulate', 'maximize', 'mechanism', 'mediate',
  'meritocracy', 'methodology', 'meticulous', 'migrate', 'milieu', 'minimal', 'minimize', 'modify',
  'monitor', 'multifaceted', 'mutual', 'myriad', 'nascent', 'negate', 'negligible', 'nevertheless',
  'nonetheless', 'norm', 'notion', 'nuanced', 'objective', 'obsolete', 'obviate', 'offset',
  'omnipresent', 'onerous', 'ongoing', 'optimal', 'orient', 'ostensible', 'outstrip', 'outweigh',
  'overarching', 'overlap', 'overriding', 'panacea', 'paradoxical', 'parallel', 'parameter',
  'perceive', 'pernicious', 'perpetuate', 'persist', 'perspective', 'pertinent', 'phenomenon',
  'philosophy', 'plausible', 'plethora', 'plummet', 'polarize', 'postulate', 'potent', 'potential',
  'practitioner', 'precede', 'precedent', 'precipitate', 'precise', 'preclude', 'precursor',
  'predicament', 'preliminary', 'premise', 'presume', 'prevail', 'prevalent', 'principal',
  'principle', 'prioritize', 'proclivity', 'profound', 'prohibit', 'proliferation', 'prominent',
  'promote', 'proportion', 'propitious', 'prospect', 'protocol', 'provoke', 'pursue', 'qualitative',
  'quantitative', 'quintessential', 'radical', 'rational', 'reconcile', 'rectify', 'redress',
  'redundant', 'refine', 'regime', 'regulate', 'reinforce', 'relegate', 'reluctant', 'remedy',
  'remuneration', 'render', 'replenish', 'requisite', 'reside', 'resilience', 'resolve', 'restore',
  'restrain', 'restrict', 'retain', 'reveal', 'revenue', 'reverse', 'revise', 'rigorous',
  'safeguard', 'salient', 'salutary', 'sanction', 'scarcity', 'scenario', 'scope', 'sector',
  'significant', 'simulate', 'simultaneous', 'soar', 'solely', 'sophisticated', 'spearhead',
  'specify', 'sphere', 'spurious', 'stagnant', 'stagnate', 'stagnation', 'statistic', 'statute',
  'stimulate', 'stipulate', 'straightforward', 'strategy', 'stratum', 'stringent', 'subordinate',
  'subsequent', 'subsidy', 'substantial', 'substitute', 'subtle', 'subvert', 'succumb', 'suffice',
  'superficial', 'supersede', 'supplement', 'suppress', 'surmount', 'surpass', 'susceptible',
  'sustain', 'synergy', 'synthesis', 'systematic', 'systemic', 'tantamount', 'tentative', 'tenuous',
  'terminate', 'thereby', 'thesis', 'threshold', 'thrive', 'transcend', 'transform', 'transient',
  'transit', 'transmit', 'transparent', 'trigger', 'ultimate', 'ultimately', 'undergo', 'underlie',
  'undermine', 'underscore', 'undertake', 'unequivocal', 'uniform', 'unify', 'unilateral',
  'untenable', 'utilitarian', 'utilize', 'valid', 'validate', 'variable', 'verify', 'violate',
  'virtual', 'voluntary', 'warrant', 'watershed', 'welfare', 'whereas', 'whereby', 'widespread',
  'withstand', 'yield'
];

const BUILTIN_AWL_WORDS = new Set(BUILTIN_AWL_ARRAY);

// 45 Built-in Classic Chinglish & Low-Band IELTS Expressions -> Band 8.0 Academic Upgrades
const BUILTIN_CHINGLISH_RULES = [
  {
    lowBand: 'with the development of science and technology',
    replacements: ['amid rapid technological advancement', 'driven by breakthroughs in modern technology', 'as technological innovation proliferates'],
    explanation: '中国考生最经典的万能开头模板，考官审美疲劳严重；改用名词化短语或分词状语立显 8 分学术质感。',
    category: '套话模板去模板化'
  },
  {
    lowBand: 'with the development of',
    replacements: ['amid the rapid evolution of', 'accompanied by the advancement of', 'in tandem with the growth of'],
    explanation: '避免高频中式介词套话，改用 in tandem with / amid the advancement of 等地道学术衔接。',
    category: '套话模板去模板化'
  },
  {
    lowBand: 'every coin has two sides',
    replacements: ['this phenomenon entails both merits and drawbacks', 'this policy yields multifaceted ramifications', 'such a shift presents a complex interplay of benefits and risks'],
    explanation: '谚语式万能模板在雅思学术写作中会被归入 memorized cliché（背诵套话），直接拉低 LR 与 TR 分数。',
    category: '套话模板去模板化'
  },
  {
    lowBand: 'double-edged sword',
    replacements: ['a multifaceted phenomenon with competing implications', 'a development carrying both dividends and pitfalls'],
    explanation: '“双刃剑”在考官眼中属于过度滥用的陈词滥调，建议具体点明利弊属性。',
    category: '套话模板去模板化'
  },
  {
    lowBand: 'as far as i am concerned',
    replacements: ['I contend that', 'From an objective standpoint,', 'It is my firm contention that'],
    explanation: 'As far as I am concerned 偏口语且冗长；议论文表达立场可用 I contend that 或直接用客观主语切入。',
    category: '学术语域升格'
  },
  {
    lowBand: 'in my opinion',
    replacements: ['I contend that', 'I am inclined to believe that', 'Arguably,'],
    explanation: '减少基础口语式观点标记，使用 I contend that 或副词 Arguably 更显学术客观。',
    category: '学术语域升格'
  },
  {
    lowBand: 'last but not least',
    replacements: ['Equally imperative is the fact that', 'Finally, and perhaps most crucially,', 'Of equal significance,'],
    explanation: 'Last but not least 属于演讲/口语套语，在正式学术写作中应替换为倒装或高阶同位衔接。',
    category: '衔接词升格'
  },
  {
    lowBand: 'in a word',
    replacements: ['In conclusion,', 'Ultimately,', 'On balance,'],
    explanation: 'In a word 意为“用一句话/一个词概括”，中式英语常误用作“总之”；总结段应使用 In conclusion 或 On balance。',
    category: '衔接词升格'
  },
  {
    lowBand: 'all in all',
    replacements: ['In conclusion,', 'Taking all factors into account,', 'On balance,'],
    explanation: 'All in all 语域偏非正式口语，学术写作结尾推荐 On balance 或 In conclusion。',
    category: '衔接词升格'
  },
  {
    lowBand: 'more and more',
    replacements: ['an escalating number of', 'increasingly (+ adj./adv.)', 'a growing proportion of'],
    explanation: '基础重复比较级；修饰名词用 a growing/escalating number of，修饰形容词用 increasingly。',
    category: '低幼词汇升格'
  },
  {
    lowBand: 'a lot of',
    replacements: ['a multitude of', 'substantial (+ 不可数名词)', 'a plethora of', 'numerous'],
    explanation: 'a lot of 属于口语高频低分词；可数名词前用 numerous / a multitude of，不可数名词前用 substantial / considerable。',
    category: '低幼词汇升格'
  },
  {
    lowBand: 'lots of',
    replacements: ['numerous', 'substantial', 'a considerable array of'],
    explanation: 'lots of 比 a lot of 更偏口语，学术写作中严禁使用。',
    category: '低幼词汇升格'
  },
  {
    lowBand: 'plenty of',
    replacements: ['abundant', 'ample', 'a substantial body of'],
    explanation: 'plenty of 偏日常口语，替换为 ample / abundant 更具学术精确度。',
    category: '低幼词汇升格'
  },
  {
    lowBand: 'very important',
    replacements: ['pivotal', 'indispensable', 'of paramount importance', 'imperative'],
    explanation: '避免 very + 基础形容词的苍白组合，直接升级为精准高阶形容词 pivotal / indispensable / paramount。',
    category: '低幼词汇升格'
  },
  {
    lowBand: 'very good',
    replacements: ['exemplary', 'beneficial', 'conducive to', 'advantageous'],
    explanation: 'good 语义过于宽泛模糊；对某事有益用 conducive to，质量卓越用 exemplary。',
    category: '低幼词汇升格'
  },
  {
    lowBand: 'very bad',
    replacements: ['detrimental', 'deleterious', 'adverse', 'counterproductive'],
    explanation: '替换模糊的 very bad；“有害的”用 detrimental to，“适得其反的”用 counterproductive。',
    category: '低幼词汇升格'
  },
  {
    lowBand: 'very big',
    replacements: ['substantial', 'profound', 'monumental', 'formidable'],
    explanation: '形容影响深远用 profound，程度可观用 substantial，挑战艰巨用 formidable。',
    category: '低幼词汇升格'
  },
  {
    lowBand: 'big problem',
    replacements: ['pressing predicament', 'formidable challenge', 'acute societal issue'],
    explanation: '用 pressing predicament 或 acute issue 替代口语化的 big problem，精准传达问题的紧迫性。',
    category: '高分词伙搭配'
  },
  {
    lowBand: 'nowadays',
    replacements: ['In contemporary society,', 'In the current digital era,', 'At present,'],
    explanation: 'Nowadays 在中国考卷中出现频率极高且略偏口语，换用 In contemporary society 更稳重地道。',
    category: '学术语域升格'
  },
  {
    lowBand: 'play an important role',
    replacements: ['serve as a pivotal catalyst', 'exert a profound influence', 'play an indispensable role'],
    explanation: '在经典词伙中将 important 升级为 pivotal / indispensable，或改用 exert a profound influence。',
    category: '高分词伙搭配'
  },
  {
    lowBand: 'plays an important role',
    replacements: ['serves as a pivotal catalyst', 'plays an indispensable role', 'acts as a cornerstone'],
    explanation: '将普通词伙升级为 Band 8 核心学术搭配 acts as a cornerstone / plays an indispensable role。',
    category: '高分词伙搭配'
  },
  {
    lowBand: 'make full use of',
    replacements: ['harness the full potential of', 'capitalize on', 'leverage'],
    explanation: 'make full use of 偏直译，英语母语学术写作常用 harness / leverage / capitalize on。',
    category: '高分词伙搭配'
  },
  {
    lowBand: 'pay attention to',
    replacements: ['prioritize', 'attach paramount importance to', 'scrutinize', 'address'],
    explanation: '口语化短语；政府或社会“重视”某问题应使用 prioritize 或 attach great significance to。',
    category: '高分词伙搭配'
  },
  {
    lowBand: 'broaden our horizons',
    replacements: ['expand individuals\' intellectual perspectives', 'cultivate cross-cultural acumen', 'enrich cognitive breadth'],
    explanation: 'broaden our horizons 是中国学生万年高频套语，且第一人称 our 削弱客观性；建议具体化为拓宽视野/跨文化认知。',
    category: '套话模板去模板化'
  },
  {
    lowBand: 'broaden their horizons',
    replacements: ['expand their intellectual perspectives', 'foster broader cultural awareness'],
    explanation: '避免泛泛的套语，改用更具体的学术动宾词伙 expand intellectual perspectives。',
    category: '套话模板去模板化'
  },
  {
    lowBand: 'make people convenient',
    replacements: ['offer unprecedented convenience to citizens', 'streamline daily routines for individuals', 'render life markedly more convenient'],
    explanation: '严重中式语法错误！convenient 的主语只能是事物（It is convenient for sb.），绝对不能说 make sb. convenient！',
    category: '中式语法纠错'
  },
  {
    lowBand: 'make our life convenient',
    replacements: ['streamline daily routines', 'afford unprecedented convenience to modern life'],
    explanation: '升级为地道动宾词伙 streamline daily routines 或 afford convenience to。',
    category: '高分词伙搭配'
  },
  {
    lowBand: 'there are many people think',
    replacements: ['Numerous critics contend that', 'A substantial proportion of citizens maintain that', 'There are many individuals who argue that'],
    explanation: '典型汉语句式杂糅（There be 句型后直接跟动词原形 think）！必须加关系代词 who，或直接用主谓结构。',
    category: '中式语法纠错'
  },
  {
    lowBand: 'learn knowledge',
    replacements: ['acquire knowledge', 'assimilate specialized expertise', 'cultivate academic competence'],
    explanation: '中式动宾搭配错误！英语中不能说 learn knowledge，正确搭配是 acquire / gain / absorb knowledge。',
    category: '中式语法纠错'
  },
  {
    lowBand: 'improve our ability',
    replacements: ['hone practical competencies', 'enhance professional proficiency', 'cultivate critical capabilities'],
    explanation: '用 hone competencies / enhance proficiency 替代中式泛化词伙，并避免主语泛用 our。',
    category: '高分词伙搭配'
  },
  {
    lowBand: 'get a good job',
    replacements: ['secure lucrative employment', 'pursue a fulfilling career trajectory', 'enhance employability in a competitive labor market'],
    explanation: '口语大白话升级为地道职场学术表达 secure lucrative/rewarding employment。',
    category: '低幼词汇升格'
  },
  {
    lowBand: 'rich and colorful',
    replacements: ['diverse and enriching', 'vibrant and multifaceted'],
    explanation: '“丰富多彩”逐字直译为 rich and colorful 是典型 Chinglish；英语应表达为 vibrant and enriching。',
    category: '中式直译纠偏'
  },
  {
    lowBand: 'can not',
    replacements: ['cannot'],
    explanation: '正式学术英语中，情态动词否定式应连写为单个词 cannot（除非在 not only 结构如 can not only... 中）。',
    category: '学术语域升格'
  },
  {
    lowBand: 'good for',
    replacements: ['conducive to', 'beneficial to', 'instrumental in fostering'],
    explanation: 'be good for 过于口语基础，升级为 be conducive to (+ 名词/动名词) 是冲击 7.5+ 的黄金词伙。',
    category: '低幼词汇升格'
  },
  {
    lowBand: 'bad for',
    replacements: ['detrimental to', 'inimical to', 'corrosive to'],
    explanation: 'be bad for 过于口语基础，升级为 be detrimental to (+ 名词/动名词) 准确且学术。',
    category: '低幼词汇升格'
  },
  {
    lowBand: 'do harm to',
    replacements: ['inflict damage upon', 'pose a threat to', 'undermine', 'jeopardize'],
    explanation: '用一个精准的及物学术动词 undermine / jeopardize 替代啰嗦的 do harm to，文字立刻紧凑有力。',
    category: '高分词伙搭配'
  },
  {
    lowBand: 'solve the problem',
    replacements: ['alleviate this predicament', 'address the root causes of this issue', 'mitigate the crisis', 'rectify this disparity'],
    explanation: '社会问题往往无法彻底“一刀切解决 (solve)”，用 mitigate（缓解）/ address（应对）体现 8 分考生的严谨批判性思维！',
    category: '高分词伙搭配'
  },
  {
    lowBand: 'take measures',
    replacements: ['implement targeted interventions', 'enact stringent regulations', 'adopt pragmatic policies'],
    explanation: '将空洞的“采取措施”具体化为 implement targeted interventions / enact regulations。',
    category: '高分词伙搭配'
  },
  {
    lowBand: 'many people think',
    replacements: ['Proponents of this view maintain that', 'A prevailing viewpoint holds that', 'It is widely contended that'],
    explanation: '议论文引述观点黄金升格：用 Proponents maintain that 或 A prevailing viewpoint holds that 替代 many people think。',
    category: '学术语域升格'
  },
  {
    lowBand: 'some people think',
    replacements: ['Advocates of this stance argue that', 'Critics contend that', 'One school of thought maintains that'],
    explanation: '引述正反方观点时，用 Advocates / Critics / Proponents 替代模糊单调的 some people。',
    category: '学术语域升格'
  },
  {
    lowBand: 'have a good effect on',
    replacements: ['exert a salutary influence on', 'yield tangible dividends for', 'foster positive outcomes in'],
    explanation: '替换累赘的基础动词短语，改用 exert a positive/salutary influence on。',
    category: '高分词伙搭配'
  },
  {
    lowBand: 'cause bad effects',
    replacements: ['trigger adverse repercussions', 'engender detrimental ramifications', 'precipitate unintended consequences'],
    explanation: '升级为 C1/C2 级别因果词伙 trigger adverse repercussions / engender ramifications。',
    category: '高分词伙搭配'
  },
  {
    lowBand: 'sooner or later',
    replacements: ['ultimately', 'inevitably', 'in due course'],
    explanation: 'sooner or later 偏口语叙事，学术论述用 inevitably / ultimately 更简洁严谨。',
    category: '学术语域升格'
  },
  {
    lowBand: 'people\'s living standard',
    replacements: ['citizens\' quality of life', 'living standards across society', 'socioeconomic well-being'],
    explanation: '英语惯用复数 living standards 或 quality of life / socioeconomic well-being。',
    category: '中式直译纠偏'
  },
  {
    lowBand: 'surf the internet',
    replacements: ['navigate digital platforms', 'access online resources', 'engage with digital media'],
    explanation: 'surf the internet 是90年代过时教材表达，当代雅思学术写作应使用 navigate digital platforms / access online information。',
    category: '高分词伙搭配'
  }
];

const STOP_WORDS = new Set([
  'about', 'above', 'after', 'again', 'against', 'almost', 'along', 'already', 'also', 'although',
  'always', 'among', 'another', 'anyone', 'anything', 'around', 'because', 'become', 'becomes',
  'before', 'begin', 'being', 'below', 'between', 'beyond', 'both', 'bring', 'cannot', 'could',
  'despite', 'doing', 'during', 'each', 'either', 'enough', 'every', 'everyone', 'everything',
  'first', 'found', 'further', 'given', 'going', 'having', 'hence', 'however', 'indeed', 'instead',
  'itself', 'large', 'later', 'least', 'level', 'likely', 'little', 'making', 'means', 'might',
  'moreover', 'mostly', 'neither', 'never', 'nevertheless', 'nonetheless', 'nothing', 'often',
  'other', 'others', 'otherwise', 'ought', 'overall', 'perhaps', 'place', 'point', 'quite',
  'rather', 'really', 'right', 'second', 'seems', 'several', 'shall', 'should', 'since', 'small',
  'somehow', 'someone', 'something', 'sometimes', 'still', 'such', 'taken', 'taking', 'their',
  'theirs', 'them', 'themselves', 'thence', 'there', 'thereby', 'therefore', 'these', 'thing',
  'things', 'think', 'third', 'those', 'though', 'three', 'through', 'throughout', 'together',
  'toward', 'towards', 'under', 'unless', 'until', 'using', 'usually', 'various', 'whether',
  'which', 'while', 'whilst', 'whose', 'within', 'without', 'would', 'years'
]);

const DISCOURSE_CATEGORIES = {
  contrast: [
    'however', 'nevertheless', 'nonetheless', 'conversely', 'by contrast', 'in contrast',
    'on the contrary', 'whereas', 'whilst', 'yet', 'on the other hand'
  ],
  addition: [
    'furthermore', 'moreover', 'additionally', 'in addition', 'likewise', 'similarly',
    'equally important', 'not only', 'coupled with'
  ],
  causeEffect: [
    'consequently', 'therefore', 'thus', 'hence', 'thereby', 'as a result', 'accordingly',
    'stemming from', 'owing to', 'attributable to', 'due to the fact that'
  ],
  concession: [
    'admittedly', 'albeit', 'granted that', 'granted,', 'notwithstanding', 'despite',
    'in spite of', 'regardless of', 'while it is true that', 'even though'
  ],
  exemplification: [
    'for instance', 'for example', 'specifically', 'notably', 'a case in point',
    'to illustrate', 'particularly', 'as exemplified by'
  ],
  referencing: [
    'this trajectory', 'such a discrepancy', 'the former', 'the latter', 'these measures',
    'this phenomenon', 'such measures', 'this predicament', 'this paradigm', 'this trend',
    'in doing so', 'by doing so', 'such initiatives', 'this disparity'
  ]
};

/**
 * Clamps and rounds any numeric score to the nearest 0.5 IELTS band step in [3.5, 9.0].
 */
function roundToHalf(value) {
  if (!Number.isFinite(value)) return 3.5;
  const rounded = Math.round(value * 2) / 2;
  return Math.min(9.0, Math.max(3.5, rounded));
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Builds a merged Set of lowercase AWL & academic words.
 */
function buildAwlSet(dynamicAwlWords) {
  const merged = new Set(BUILTIN_AWL_WORDS);
  if (Array.isArray(dynamicAwlWords)) {
    for (const item of dynamicAwlWords) {
      const raw = typeof item === 'string' ? item : (item && typeof item.word === 'string' ? item.word : '');
      const clean = raw.trim().toLowerCase();
      if (clean && clean.length >= 3 && !clean.includes(' ')) {
        merged.add(clean);
      }
    }
  }
  return merged;
}

/**
 * Checks if a lowercase word or its morphological stem belongs to the AWL academic set.
 */
function matchAwlLemma(wordLower, awlSet) {
  if (wordLower.length < 3) return null;
  if (awlSet.has(wordLower)) return wordLower;

  const candidates = [];
  if (wordLower.endsWith('ies') && wordLower.length > 4) {
    candidates.push(wordLower.slice(0, -3) + 'y');
  }
  if (wordLower.endsWith('ied') && wordLower.length > 4) {
    candidates.push(wordLower.slice(0, -3) + 'y');
  }
  if (wordLower.endsWith('ally') && wordLower.length > 6) {
    candidates.push(wordLower.slice(0, -4));
    candidates.push(wordLower.slice(0, -2));
  }
  if (wordLower.endsWith('bly') && wordLower.length > 5) {
    candidates.push(wordLower.slice(0, -3) + 'ble');
  }
  if (wordLower.endsWith('ily') && wordLower.length > 5) {
    candidates.push(wordLower.slice(0, -3) + 'y');
  }
  if (wordLower.endsWith('ly') && wordLower.length > 4) {
    candidates.push(wordLower.slice(0, -2));
    candidates.push(wordLower.slice(0, -2) + 'e');
  }
  if (wordLower.endsWith('ation') && wordLower.length > 6) {
    candidates.push(wordLower.slice(0, -5) + 'e');
    candidates.push(wordLower.slice(0, -5));
    candidates.push(wordLower.slice(0, -3) + 'e');
  }
  if (wordLower.endsWith('itions') || wordLower.endsWith('ations')) {
    candidates.push(wordLower.slice(0, -1));
    candidates.push(wordLower.slice(0, -6) + 'e');
  }
  if (wordLower.endsWith('ment') && wordLower.length > 6) {
    candidates.push(wordLower.slice(0, -4));
  }
  if (wordLower.endsWith('ments') && wordLower.length > 7) {
    candidates.push(wordLower.slice(0, -5));
  }
  if (wordLower.endsWith('ity') && wordLower.length > 5) {
    candidates.push(wordLower.slice(0, -3));
    candidates.push(wordLower.slice(0, -3) + 'e');
  }
  if (wordLower.endsWith('ing') && wordLower.length > 5) {
    const stem = wordLower.slice(0, -3);
    candidates.push(stem);
    candidates.push(stem + 'e');
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
  }
  if (wordLower.endsWith('ed') && wordLower.length > 4) {
    const stem = wordLower.slice(0, -2);
    candidates.push(stem);
    candidates.push(stem + 'e');
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
  }
  if (wordLower.endsWith('es') && wordLower.length > 4) {
    candidates.push(wordLower.slice(0, -2));
    candidates.push(wordLower.slice(0, -1));
  }
  if (wordLower.endsWith('s') && !wordLower.endsWith('ss') && wordLower.length > 3) {
    candidates.push(wordLower.slice(0, -1));
  }

  for (const cand of candidates) {
    if (cand.length >= 3 && awlSet.has(cand)) {
      return cand;
    }
  }
  return null;
}

/**
 * Normalizes flexible Chinglish rule objects from data/labs/writing_studio.json and merges with built-in rules.
 */
function buildMergedChinglishRules(dynamicRules) {
  const ruleMap = new Map();

  function addNormalizedRule(rawRule, preferOverride) {
    if (!rawRule || typeof rawRule !== 'object') return;
    const rawPhrase =
      rawRule.lowBand ||
      rawRule.chinglish ||
      rawRule.original ||
      rawRule.pattern ||
      rawRule.phrase ||
      rawRule.bad ||
      rawRule.from ||
      rawRule.expression ||
      '';
    const lowBand = String(rawPhrase).trim();
    if (!lowBand || lowBand.length < 2) return;

    // Clean parenthetical hints if someone wrote e.g. "more and more (越来越多)"
    const cleanPattern = lowBand.replace(/\s*（[^）]*）\s*/g, '').replace(/\s*\([^)]*\)\s*/g, '').trim();
    if (!cleanPattern) return;

    const rawRep =
      rawRule.replacements ||
      rawRule.highBand ||
      rawRule.band8 ||
      rawRule.upgrade ||
      rawRule.upgrades ||
      rawRule.alternatives ||
      rawRule.better ||
      rawRule.to ||
      [];

    let replacements = [];
    if (Array.isArray(rawRep)) {
      replacements = rawRep
        .map(item => {
          if (typeof item === 'string') return item.trim();
          if (item && typeof item === 'object') {
            return String(item.phrase || item.word || item.text || item.en || '').trim();
          }
          return '';
        })
        .filter(Boolean);
    } else if (typeof rawRep === 'string' && rawRep.trim()) {
      replacements = rawRep
        .split(/\s*(?:\/|;|；|\|)\s*/)
        .map(s => s.trim())
        .filter(Boolean);
    }

    if (replacements.length === 0) return;

    const explanation = String(
      rawRule.explanation ||
      rawRule.why ||
      rawRule.note ||
      rawRule.reason ||
      rawRule.tip ||
      rawRule.comment ||
      '建议替换为更精准、地道的雅思 8.0 学术书面表达。'
    ).trim();

    const category = String(
      rawRule.category ||
      rawRule.type ||
      '学术表达升格'
    ).trim();

    const key = cleanPattern.toLowerCase();
    if (!ruleMap.has(key) || preferOverride) {
      ruleMap.set(key, {
        lowBand: cleanPattern,
        replacements: Array.from(new Set(replacements)).slice(0, 5),
        explanation,
        category
      });
    }
  }

  for (const r of BUILTIN_CHINGLISH_RULES) {
    addNormalizedRule(r, false);
  }
  if (Array.isArray(dynamicRules)) {
    for (const r of dynamicRules) {
      addNormalizedRule(r, true);
    }
  }

  // Sort longest phrases first so specific multi-word clichés match before shorter substrings
  return Array.from(ruleMap.values()).sort((a, b) => b.lowBand.length - a.lowBand.length);
}

/**
 * Splits essay text into paragraphs intelligently (supports double-newline or multi-line single-newline essays).
 */
function splitParagraphs(rawText) {
  const normalized = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const doubleNewlineParas = normalized
    .split(/\n\s*\n+/)
    .map(p => p.trim())
    .filter(Boolean);

  if (doubleNewlineParas.length > 1) {
    return doubleNewlineParas;
  }

  const singleNewlineParas = normalized
    .split(/\n+/)
    .map(p => p.trim())
    .filter(Boolean);

  return singleNewlineParas;
}

/**
 * Splits text into sentences while respecting decimals and common abbreviations.
 */
function splitSentences(rawText) {
  const normalized = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const protectedText = normalized
    .replace(/\b(e\.g|i\.e|etc|vs|Mr|Mrs|Ms|Dr|Prof|U\.S|U\.K)\./gi, '$1<DOT>')
    .replace(/(\d)\.(\d)/g, '$1<DOT>$2');

  const rawParts = protectedText
    .split(/(?:[.!?]+(?=\s|$|["'”’)])|\n+)/)
    .map(s => s.replace(/<DOT>/g, '.').trim())
    .filter(s => /[A-Za-z]/.test(s));

  return rawParts;
}

function extractWords(text) {
  const matches = String(text || '').match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g);
  return matches || [];
}

function getBandDescriptor(dimension, score) {
  if (score >= 8.0) {
    return {
      tr: '任务回应全面深刻，立场清晰连贯，论点展开充分且具思辨深度。',
      cc: '行文衔接自然流畅，善用指代与隐性逻辑推进，分段均衡合理。',
      lr: '词汇丰富精准，熟练运用高阶学术词伙（AWL），几乎无中式低幼表达。',
      gra: '句式结构灵活多变，从句、非谓语与学术语态运用自如且准确率极高。'
    }[dimension];
  }
  if (score >= 7.0) {
    return {
      tr: '完整回应题目核心任务，立场明确，主要论点得到有效拓展与例证支撑。',
      cc: '逻辑脉络清晰，过渡衔接词丰富恰当，每段聚焦单一中心主题。',
      lr: '具备良好的学术词汇广度与同义替换意识，偶有少量不够地道的选词。',
      gra: '能够自然结合多种复合句式与非谓语结构，绝大部分句子无语法瑕疵。'
    }[dimension];
  }
  if (score >= 6.0) {
    return {
      tr: '回应了题目主要部分，但部分论点展开略显泛化，让步或细节深度仍可加强。',
      cc: '整体有清晰的段落组织，但存在一定机械过渡词依赖，隐性指代衔接偏少。',
      lr: '词汇足以表达基本思想，但高阶学术词占比偏低，存在部分中式直译或高频口语词。',
      gra: '综合使用了简单句与复合句，但高阶语法结构覆盖不全，偶见语域或句法失误。'
    }[dimension];
  }
  return {
    tr: '字数或任务展开明显不足，核心论点缺乏充分论证或遗漏关键写作要素。',
    cc: '段落划分失衡或衔接生硬，句子之间缺乏严密的因果与递进推进链条。',
    lr: '基础口语词与中式套话出现较多，词汇重复率偏高，急需系统替换学术词伙。',
    gra: '句式较为单一，存在明显的基础句法、缩略语语域或中式双连词/存现句失误。'
  }[dimension];
}

/**
 * Main Band 8.0 4D Writing Diagnostic Engine
 */
function analyzeWriting({
  taskType = 'task2',
  promptId = null,
  text = '',
  chinglishUpgrades = [],
  awlWords = []
} = {}) {
  const normalizedTask = String(taskType || 'task2').toLowerCase() === 'task1' ? 'task1' : 'task2';
  const minWords = normalizedTask === 'task1' ? 150 : 250;
  const idealMinWords = normalizedTask === 'task1' ? 170 : 270;
  const idealMaxWords = normalizedTask === 'task1' ? 215 : 335;

  const rawText = String(text || '');
  const trimmedText = rawText.trim();

  const paragraphs = splitParagraphs(trimmedText);
  const sentences = splitSentences(trimmedText);
  const words = extractWords(trimmedText);

  const wordCount = words.length;
  const sentenceCount = sentences.length;
  const paragraphCount = paragraphs.length;

  // Handle empty essay gracefully without NaN
  if (wordCount === 0) {
    const emptyDim = (name) => ({
      score: 3.5,
      name,
      bandDescriptor: '尚未检测到有效英文正文，请输入或粘贴作文后开始诊断。',
      summary: '尚未检测到有效英文正文。',
      feedback: '尚未检测到有效英文正文。',
      strengths: [],
      weaknesses: [`当前字数为 0，${normalizedTask === 'task1' ? 'Task 1 至少需 150 词' : 'Task 2 至少需 250 词'}。`],
      improvements: [`请按标准分段完成至少 ${minWords} 词的英文写作后再运行四维诊断。`]
    });

    return {
      taskType: normalizedTask,
      promptId,
      scores: { overall: 3.5, tr: 3.5, cc: 3.5, lr: 3.5, gra: 3.5 },
      metrics: {
        wordCount: 0,
        minWords,
        sentenceCount: 0,
        paragraphCount: 0,
        avgSentenceLength: 0,
        sentenceLengthStdDev: 0,
        lexicalDiversity: 0,
        academicWordCount: 0,
        academicRatioPercent: 0,
        academicWordsFound: [],
        discourseMarkersFound: [],
        grammarStructuresFound: [],
        grammarStructuresMissing: [
          '让步/条件状语从句 (Subordinate Clauses)',
          '定语/名词性从句 (Relative & Nominal Clauses)',
          '非谓语分词结构 (Non-finite Participles)',
          '学术被动语态 (Passive Voice)',
          '倒装与强调句型 (Inversion & Cleft Sentences)',
          '虚拟语气与学术情态对冲 (Modals & Subjunctive Hedging)'
        ]
      },
      dimensions: {
        tr: emptyDim(normalizedTask === 'task1' ? 'Task Achievement (TA 任务完成度)' : 'Task Response (TR 任务回应度)'),
        cc: emptyDim('Coherence & Cohesion (CC 连贯与衔接)'),
        lr: emptyDim('Lexical Resource (LR 词汇资源)'),
        gra: emptyDim('Grammatical Range & Accuracy (GRA 语法广度与准确度)')
      },
      upgradeSuggestions: [],
      accuracyWarnings: [],
      repeatedWords: [],
      nextStepActionPlan: [
        `先完成至少 ${minWords} 词的完整文章（推荐黄金字数区间：${idealMinWords}–${idealMaxWords} 词）。`
      ]
    };
  }

  // Sentence length mean & standard deviation
  const sentenceWordCounts = sentences.map(s => extractWords(s).length).filter(n => n > 0);
  const avgSentenceLength = sentenceCount > 0
    ? Math.round((wordCount / sentenceCount) * 10) / 10
    : wordCount;

  let sentenceLengthStdDev = 0;
  if (sentenceWordCounts.length > 1) {
    const mean = sentenceWordCounts.reduce((acc, v) => acc + v, 0) / sentenceWordCounts.length;
    const variance = sentenceWordCounts.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / sentenceWordCounts.length;
    sentenceLengthStdDev = Math.round(Math.sqrt(variance) * 10) / 10;
  }

  // Lexical analysis & AWL academic word detection
  const awlSet = buildAwlSet(awlWords);
  const lowerWords = words.map(w => w.toLowerCase().replace(/['’]/g, "'"));
  const uniqueWordSet = new Set(lowerWords);
  const lexicalDiversity = Math.round((uniqueWordSet.size / wordCount) * 100) / 100;
  // Guiraud / CTTR index avoids penalizing 300-word essays relative to 120-word essays
  const guiraudIndex = uniqueWordSet.size / Math.sqrt(wordCount);

  const academicFoundSet = new Set();
  let academicTokenOccurrences = 0;
  const contentFreqMap = new Map();

  for (const w of lowerWords) {
    const cleanAlpha = w.replace(/[^a-z-]/g, '');
    if (!cleanAlpha) continue;
    const matchedAwl = matchAwlLemma(cleanAlpha, awlSet);
    if (matchedAwl) {
      academicTokenOccurrences += 1;
      academicFoundSet.add(cleanAlpha);
    }
    if (cleanAlpha.length > 4 && !STOP_WORDS.has(cleanAlpha)) {
      contentFreqMap.set(cleanAlpha, (contentFreqMap.get(cleanAlpha) || 0) + 1);
    }
  }

  const academicWordsFound = Array.from(academicFoundSet).sort();
  const academicWordCount = academicWordsFound.length;
  const academicRatioPercent = Math.round((academicTokenOccurrences / wordCount) * 1000) / 10;

  // Repeated words (>4 letters, >5 times)
  const repeatedWords = Array.from(contentFreqMap.entries())
    .filter(([, count]) => count > 5)
    .sort((a, b) => b[1] - a[1])
    .map(([word, count]) => ({
      word,
      count,
      suggestion: `高频词 "${word}" 重复出现了 ${count} 次，建议查阅【同义替换库】用同义词或上义词/代词（this phenomenon / the aforementioned issue）交替替换。`
    }));

  // Chinglish & low-band upgrade scanning (non-overlapping exact spans)
  const mergedRules = buildMergedChinglishRules(chinglishUpgrades);
  const occupiedSpans = [];
  const upgradeSuggestions = [];

  for (const rule of mergedRules) {
    const escaped = escapeRegex(rule.lowBand).replace(/\s+/g, '\\s+');
    const leftBoundary = /^[A-Za-z0-9_]/.test(rule.lowBand) ? '\\b' : '';
    const rightBoundary = /[A-Za-z0-9_]$/.test(rule.lowBand) ? '\\b' : '';
    let regex;
    try {
      regex = new RegExp(`${leftBoundary}${escaped}${rightBoundary}`, 'gi');
    } catch (_) {
      continue;
    }

    let match;
    while ((match = regex.exec(rawText)) !== null) {
      if (match[0].length === 0) {
        regex.lastIndex += 1;
        continue;
      }
      const start = match.index;
      const end = start + match[0].length;
      const overlaps = occupiedSpans.some(([s, e]) => !(end <= s || start >= e));
      if (!overlaps) {
        occupiedSpans.push([start, end]);
        upgradeSuggestions.push({
          matchedText: match[0],
          index: start,
          length: match[0].length,
          ruleLowBand: rule.lowBand,
          replacements: rule.replacements,
          explanation: rule.explanation,
          category: rule.category
        });
      }
    }
  }
  upgradeSuggestions.sort((a, b) => a.index - b.index);

  // Discourse markers & mechanical linker spam detection
  const textLower = trimmedText.toLowerCase();
  const discourseMarkersByCategory = {};
  const discourseMarkersSet = new Set();
  let activeDiscourseCategoryCount = 0;

  for (const [cat, markers] of Object.entries(DISCOURSE_CATEGORIES)) {
    discourseMarkersByCategory[cat] = [];
    for (const marker of markers) {
      const mRegex = new RegExp(`\\b${escapeRegex(marker).replace(/\s+/g, '\\s+')}\\b`, 'i');
      if (mRegex.test(textLower)) {
        discourseMarkersByCategory[cat].push(marker);
        discourseMarkersSet.add(marker);
      }
    }
    if (discourseMarkersByCategory[cat].length > 0) {
      activeDiscourseCategoryCount += 1;
    }
  }
  const discourseMarkersFound = Array.from(discourseMarkersSet);

  // Check mechanical linker spam
  const hasOrdinalSpam =
    /\bfirst(?:ly)?\s*,/i.test(trimmedText) &&
    /\bsecond(?:ly)?\s*,/i.test(trimmedText) &&
    /\bthird(?:ly)?\s*,/i.test(trimmedText);

  const additiveStarts = sentences.filter(s =>
    /^(?:moreover|furthermore|in addition|besides|additionally|what is more|what's more)\b/i.test(s.trim())
  ).length;

  const mechanicalSentenceStarts = sentences.filter(s =>
    /^(?:firstly|secondly|thirdly|moreover|furthermore|besides|in addition|last but not least|on the one hand|on the other hand)\b/i.test(s.trim())
  ).length;

  const hasMechanicalLinkerSpam =
    hasOrdinalSpam ||
    additiveStarts > 2 ||
    (sentenceCount >= 6 && mechanicalSentenceStarts / sentenceCount > 0.55);

  // Paragraph balance checks
  const paraSentenceCounts = paragraphs.map(p => splitSentences(p).length);
  const paraWordCounts = paragraphs.map(p => extractWords(p).length);
  const hasSingleSentencePara = paragraphCount > 1 && paraSentenceCounts.some(c => c <= 1);
  const hasMonolithicWall = (paragraphCount === 1 && wordCount >= 110) || paraWordCounts.some(w => w > 165);

  // Grammar structures detection (6 advanced Band 8 categories)
  const GRAMMAR_CHECKS = [
    {
      label: '让步/条件状语从句 (Subordinate Clauses)',
      tested: /\b(?:although|even though|whereas|whilst|while|provided that|providing that|unless|whereby|as long as|so that|insofar as)\b/i.test(trimmedText)
    },
    {
      label: '定语/名词性从句 (Relative & Nominal Clauses)',
      tested: /\b(?:which|whose|whereby|wherein|of which|in which|to which|for which|through which|what\s+[a-z]+\s+(?:is|are|was|were|has|can|should)|whoever|whatever)\b/i.test(trimmedText) ||
        /\b(?:fact|notion|contention|argument|belief|premise|assumption)\s+that\s+[a-z]/i.test(trimmedText)
    },
    {
      label: '非谓语分词结构 (Non-finite Participles)',
      tested: /(?:^|[.!?]\s+|\n\s*)(?:Having\s+[a-z]+(?:ed|en|n|t)|Faced\s+with|Driven\s+by|Coupled\s+with|Compared\s+(?:with|to)|Equipped\s+with|Rooted\s+in|Fuelled\s+by|Fueled\s+by|Left\s+unchecked| Bolstered\s+by|Prompted\s+by| Stemming\s+from| Drawing\s+upon| Recognizing\s+that| Given\s+the)\b/.test(trimmedText) ||
        /,\s*(?:thereby\s+[a-z]+ing|culminating\s+in|prompting\s+|resulting\s+in|enabling\s+|allowing\s+|rendering\s+|exacerbating\s+|mitigating\s+|fostering\s+|undermining\s+)/i.test(trimmedText)
    },
    {
      label: '学术被动语态 (Passive Voice)',
      tested: /\b(?:am|is|are|was|were|be|been|being)\s+(?:[a-z]+ly\s+)?(?:[a-z]{3,}ed|built|done|given|known|made|seen|shown|taken|taught|thought|written|driven|drawn|borne|held|kept|left|lost|meant|paid|put|sent|set|spent|told|understood|found|brought|bought|caught|chosen|forgotten|grown|hidden|laid|led|met|overcome|proven|risen|sold|spoken|struck|thrown|won)\b/i.test(trimmedText)
    },
    {
      label: '倒装与强调句型 (Inversion & Cleft Sentences)',
      tested: /\b(?:Not\s+only\s+(?:do|does|did|can|could|should|will|would|is|are|was|were|has|have)|(?:Seldom|Rarely|Scarcely|Hardly|Little|Never\s+before)\s+(?:do|does|did|can|could|should|will|would|is|are|has|have)|Only\s+(?:by|when|if|through|after|then)\b|Under\s+no\s+circumstances|Nor\s+(?:do|does|did|can|should|is|are))\b/i.test(trimmedText) ||
        /\bIt\s+(?:is|was)\s+(?:precisely\s+|not\s+until\s+|only\s+)?[^.!?]{3,65}\b(?:that|who)\s+[a-z]/i.test(trimmedText)
    },
    {
      label: '虚拟语气与学术情态对冲 (Modals & Subjunctive Hedging)',
      tested: /\b(?:tend(?:s)?\s+to|may\s+well|might\s+otherwise|would\s+otherwise|could\s+potentially|were\s+it\s+not\s+for|had\s+it\s+not\s+been\s+for|be\s+likely\s+to|is\s+likely\s+to|are\s+likely\s+to|appear(?:s)?\s+to|it\s+is\s+(?:imperative|essential|vital|crucial)\s+that\s+[a-z]+\s+(?:not\s+)?[a-z]+)\b/i.test(trimmedText)
    }
  ];

  const grammarStructuresFound = GRAMMAR_CHECKS.filter(g => g.tested).map(g => g.label);
  const grammarStructuresMissing = GRAMMAR_CHECKS.filter(g => !g.tested).map(g => g.label);

  // Accuracy red flags
  const accuracyWarnings = [];

  // 1. Lowercase sentence starts
  const lowercaseStartSentences = sentences.filter(s => /^[a-z]/.test(s.trim()));
  if (lowercaseStartSentences.length > 0) {
    accuracyWarnings.push({
      type: 'capitalization',
      severity: 'medium',
      matchedText: lowercaseStartSentences[0].slice(0, 38),
      message: `检测到 ${lowercaseStartSentences.length} 处句首字母未大写（如 "${lowercaseStartSentences[0].slice(0, 32)}..."）。`,
      suggestion: '正式英文写作每句句首首字母必须大写，考场机考细节失分非常可惜。'
    });
  }

  // 2. Missing terminal punctuation on paragraphs
  const unpunctuatedParas = paragraphs.filter(p => !/[.!?]["'”’)]?$/.test(p.trim()));
  if (unpunctuatedParas.length > 0) {
    accuracyWarnings.push({
      type: 'punctuation',
      severity: 'medium',
      matchedText: unpunctuatedParas[0].slice(-35),
      message: `检测到 ${unpunctuatedParas.length} 个自然段末尾缺少句号等结束标点。`,
      suggestion: '请确保每个自然段均以规范的英文半角句号 (.) 结尾。'
    });
  }

  // 3. Chinese existential error: "there are/is/have ... + bare/finite verb"
  const existentialMatch = trimmedText.match(
    /\bthere\s+(?:is|are|was|were|have|has)\s+(?:many|a\s+lot\s+of|lots\s+of|some|more\s+and\s+more|numerous|countless|a\s+number\s+of)?\s*(?:people|students|citizens|individuals|children|workers|experts|companies|countries|parents|teenagers)\s+(?:think|believe|argue|say|claim|hold|want|prefer|choose|use|like|agree|disagree|support|oppose|know|feel|live|work|spend|suffer)\b/i
  );
  const thereHaveMatch = trimmedText.match(/\bthere\s+(?:have|has)\s+(?!been\b)[a-z]+/i);
  if (existentialMatch) {
    accuracyWarnings.push({
      type: 'chinglish_existential',
      severity: 'high',
      matchedText: existentialMatch[0],
      message: `典型汉式存现句双谓语错误："${existentialMatch[0]}"（一个简单句内出现了 be 动词和实义动词两个谓语）。`,
      suggestion: '必须在名词后加关系代词 who 构成定语从句，或直接删除 There are 改为主谓结构（如 Numerous citizens contend that...）。'
    });
  } else if (thereHaveMatch) {
    accuracyWarnings.push({
      type: 'chinglish_there_have',
      severity: 'high',
      matchedText: thereHaveMatch[0],
      message: `中式存现句误用 "${thereHaveMatch[0]}"：英语表达“有……”是 There is/are 或 There has/have been，不能说 There have + 名词。`,
      suggestion: '请改为 There are / There exist / There have been。'
    });
  }

  // 4. Informal contractions warning (academic formal register)
  const contractionMatches = trimmedText.match(
    /\b(?:don['’]t|doesn['’]t|didn['’]t|can['’]t|won['’]t|isn['’]t|aren['’]t|wasn['’]t|weren['’]t|haven['’]t|hasn['’]t|hadn['’]t|couldn['’]t|wouldn['’]t|shouldn['’]t|mustn['’]t|I['’]m|they['’]re|we['’]re|you['’]re|it['’]s|that['’]s|there['’]s|what['’]s|let['’]s)\b/gi
  );
  if (contractionMatches && contractionMatches.length > 0) {
    const uniqueContractions = Array.from(new Set(contractionMatches.map(c => c.toLowerCase()))).slice(0, 5);
    accuracyWarnings.push({
      type: 'informal_contraction',
      severity: 'medium',
      matchedText: uniqueContractions.join(', '),
      message: `检测到非正式口语缩略形式（${uniqueContractions.join(', ')}，共 ${contractionMatches.length} 处），违反雅思学术写作正式语域规范。`,
      suggestion: '学术写作（Task 1 & Academic Task 2）严禁使用缩略形式，请全部展开为 do not / cannot / will not / it is。'
    });
  }

  // 5. Double conjunction errors (although...but / because...so) & uncountable plural errors
  const doubleConjMatch = trimmedText.match(/\b(?:although|though|even though)\b[^.!?]{3,120},\s*but\b|\bbecause\b[^.!?]{3,120},\s*so\b/i);
  if (doubleConjMatch) {
    accuracyWarnings.push({
      type: 'double_conjunction',
      severity: 'high',
      matchedText: doubleConjMatch[0],
      message: '母语负迁移高频语法红线：英文中 Although 与 but、Because 与 so 绝不能在同一个句子里连用！',
      suggestion: '保留从属连词 Although（删除 but），或改用 Admittedly, ...; nevertheless, ... 分句结构。'
    });
  }

  const uncountableMatch = trimmedText.match(/\b(?:informations|advices|knowledges|equipments|furnitures|homeworks|evidences|feedbacks|traffics)\b/i);
  if (uncountableMatch) {
    accuracyWarnings.push({
      type: 'uncountable_plural',
      severity: 'high',
      matchedText: uncountableMatch[0],
      message: `不可数名词误加复数词尾："${uncountableMatch[0]}" 是雅思语法考官最敏感的基础扣分点之一！`,
      suggestion: `请去掉词尾 -s（使用 ${uncountableMatch[0].toLowerCase().replace(/s$/, '')}），如需表达数量可用 a wealth of / pieces of。`
    });
  }

  const despiteOfMatch = trimmedText.match(/\bdespite\s+of\b/i);
  if (despiteOfMatch) {
    accuracyWarnings.push({
      type: 'preposition_error',
      severity: 'medium',
      matchedText: despiteOfMatch[0],
      message: '介词混用错误：despite 本身就是介词，后面绝不能加 of（in spite of 才加 of）。',
      suggestion: '改为 despite (+ 名词/动名词) 或 notwithstanding。'
    });
  }

  // ============================================================================
  // 4D IELTS Rubric Scoring Engine (TR/TA, CC, LR, GRA)
  // ============================================================================

  const trStrengths = [];
  const trWeaknesses = [];
  const trSuggestions = [];

  const ccStrengths = [];
  const ccWeaknesses = [];
  const ccSuggestions = [];

  const lrStrengths = [];
  const lrWeaknesses = [];
  const lrSuggestions = [];

  const graStrengths = [];
  const graWeaknesses = [];
  const graSuggestions = [];

  // ---- 1. TR / TA Scoring ----
  let trRaw = 6.0;

  if (wordCount >= idealMinWords && wordCount <= idealMaxWords + 45) {
    trRaw += 0.75;
    trStrengths.push(`字数达标且处于黄金展开区间（${wordCount} 词，最低要求 ${minWords} 词），论证篇幅充实。`);
  } else if (wordCount >= minWords) {
    trRaw += 0.45;
    trStrengths.push(`字数已达到官方最低线（${wordCount}/${minWords} 词）。`);
    if (wordCount < idealMinWords) {
      trSuggestions.push(`建议将篇幅进一步扩充至 ${idealMinWords}–${idealMaxWords} 词，为主体段补充更具体的因果机制或实证细节。`);
    }
  } else {
    const ratio = wordCount / minWords;
    if (ratio < 0.45) {
      trRaw -= 2.2;
    } else if (ratio < 0.75) {
      trRaw -= 1.4;
    } else {
      trRaw -= 0.75;
    }
    trWeaknesses.push(`字数未达标（当前 ${wordCount} 词，官方硬性底线 ${minWords} 词），在真实考场将触发 TR/TA 降档扣分。`);
    trSuggestions.push(`还需至少补充 ${minWords - wordCount} 词；在主体段运用“中心句 → 因果原理解释 → 具象案例 → 回扣结果”四步法扩展。`);
  }

  if (normalizedTask === 'task1') {
    const hasOverview = /\b(?:overall|in general|generally speaking|it is (?:clear|evident|apparent|noticeable) that|at first glance|a glance at|main trend|most striking feature)\b/i.test(trimmedText);
    const trendMarkers = trimmedText.match(
      /\b(?:outstripped|surpassed|plateaued|accounted for|respectively|fluctuated|peaked|plummeted|soared|witnessed|experienced|remained stable|by contrast|in comparison|compared with|proportion|percentage|twofold|threefold|upward|downward|exceeded)\b/gi
    ) || [];
    const hasDataFigures = /\b(?:\d+(?:\.\d+)?%?|one-(?:third|quarter|fifth)|half|majority|minority|double|triple)\b/i.test(trimmedText);

    if (paragraphCount >= 3 && paragraphCount <= 4) {
      trRaw += 0.5;
      trStrengths.push(`图表作文段落架构标准（${paragraphCount} 段式：改写引入 + 总体趋势 Overview + 核心特征分组对比）。`);
    } else {
      trRaw -= 0.4;
      trWeaknesses.push(`当前分为 ${paragraphCount} 段，Task 1 标准高分结构通常为 3–4 段。`);
      trSuggestions.push('推荐采用 4 段式架构：第 1 段改写题目，第 2 段独立写 Overall 宏观概述，第 3–4 段按极值/趋势分组对比数据。');
    }

    if (hasOverview) {
      trRaw += 0.75;
      trStrengths.push('明确检测到宏观概述段信号词（Overview / Overall），跨过 Task 1 冲击 7.0+ 的首要分水岭！');
    } else {
      trRaw = Math.min(trRaw, 5.8); // Official rubric: without clear overview, TA cannot exceed Band 5-6
      trWeaknesses.push('未检测到明确的宏观趋势概述信号（如 Overall, / It is evident that...）——雅思官方评分标准规定无 Overview 难以突破 6.0 分！');
      trSuggestions.push('务必在第二段开头用 "Overall, it is immediately apparent that..." 概括 2 个最显著的全局极值或升降趋势（且不要在概述段堆砌琐碎数字）。');
    }

    const uniqueTrendMarkers = new Set(trendMarkers.map(m => m.toLowerCase())).size;
    if (uniqueTrendMarkers >= 4) {
      trRaw += 0.65;
      trStrengths.push(`熟练使用了 ${uniqueTrendMarkers} 种高阶图表趋势与对比表达（如 ${Array.from(new Set(trendMarkers.map(m => m.toLowerCase()))).slice(0, 4).join(', ')}）。`);
    } else if (uniqueTrendMarkers >= 2) {
      trRaw += 0.25;
      trSuggestions.push('可引入更精准的数据对比动词，如 outstripped（超越）、plateaued at（在……企稳）、accounted for ... respectively（分别占比）。');
    } else {
      trRaw -= 0.3;
      trWeaknesses.push('缺少横向对比与动态极值描写词伙，容易流于流水账式报数字。');
      trSuggestions.push('切忌逐年罗列数字，重点使用 surpassed / plummeted / by contrast 提炼组间差距与拐点。');
    }

    if (hasDataFigures) {
      trRaw += 0.25;
    } else {
      trRaw -= 0.35;
      trWeaknesses.push('正文中几乎未引用具体数据/百分比支撑特征描述（Task 1 必须有关键极值数据佐证）。');
    }
  } else {
    // Task 2 evaluation
    const hasThesisSignal = /\b(?:i contend|i firmly believe|i argue|this essay argues|this essay will|it is my contention|i concur|outweigh|should be prioritized|both perspectives|from my standpoint|i maintain that|to a large extent)\b/i.test(trimmedText);
    const hasConcession = /\b(?:albeit|admittedly|granted that|granted,|while it is true that|although|even though|despite the fact that|conceding that|undeniably)\b/i.test(trimmedText);
    const hasRebuttal = /\b(?:nevertheless|nonetheless|notwithstanding|however|yet|this argument overlooks|fails to consider)\b/i.test(trimmedText);
    const hasConclusion = /\b(?:in conclusion|to conclude|ultimately|on balance|taking everything into account|to sum up|in final analysis)\b/i.test(trimmedText);
    const hasEvidence = /\b(?:for instance|for example|a case in point|empirically|specifically|such as|illustrated by)\b/i.test(trimmedText);

    if (paragraphCount >= 4 && paragraphCount <= 5) {
      trRaw += 0.55;
      trStrengths.push(`议论文采用标准 ${paragraphCount} 段式结构（引言亮明立场 + 主体深化与让步反驳 + 结论升华）。`);
    } else if (paragraphCount === 3 && wordCount >= minWords) {
      trRaw += 0.1;
      trSuggestions.push('当前为 3 段式，建议拆分为 4 段式（引言 + 主体段1 + 主体段2/让步反驳段 + 结论），逻辑层次更清晰。');
    } else {
      trRaw -= 0.5;
      trWeaknesses.push(`段落结构异常（当前 ${paragraphCount} 段），不符合学术议论文 4–5 段黄金布局。`);
      trSuggestions.push('严格执行 4 段式布局：引言段（背景改写+明确立场，45词）+ 两个核心主体段（各95-110词）+ 结论段（重申核心观点，40词）。');
    }

    if (hasThesisSignal) {
      trRaw += 0.4;
      trStrengths.push('立场声明清晰明确，回应了议论文对作者核心观点（Clear Position）的要求。');
    } else {
      trSuggestions.push('在首段末尾建议使用 "I contend that..." 或 "While..., I maintain that..." 一针见血亮明全文核心立场。');
    }

    if (hasConcession && hasRebuttal) {
      trRaw += 0.65;
      trStrengths.push('具备成熟的“让步—反驳”（Concession & Rebuttal）辩证论证闭环，极具 Band 8.0 批判性思维深度！');
    } else if (hasConcession || hasRebuttal) {
      trRaw += 0.25;
      trSuggestions.push('已具备初步转折意识；如能构建完整的 "Admittedly, [对方合理处]... Nevertheless, [釜底抽薪反驳]..." 让步段，TR 分数将稳步迈向 7.5–8.0。');
    } else {
      trWeaknesses.push('论证偏单向线性输出，缺乏对反方观点的审视与让步反驳（容易显得论证不够严密周全）。');
      trSuggestions.push('冲击写作 7.5+ 必备技巧：加入让步反驳逻辑（Granted that..., such a perspective overlooks the long-term ramifications...）。');
    }

    if (hasConclusion) {
      trRaw += 0.25;
    } else {
      trRaw -= 0.35;
      trWeaknesses.push('未检测到明确的结论段收束信号（如 In conclusion, / On balance,）。');
      trSuggestions.push('尾段务必以 In conclusion, 或 On balance, 开启，用同义改写重申核心立场，切勿引入全新分论点。');
    }

    if (hasEvidence) {
      trRaw += 0.25;
      trStrengths.push('主体段包含具象例证或细节支撑，避免了空洞喊口号。');
    } else {
      trSuggestions.push('主体段论证偏抽象说理，建议用 For instance, 或 A case in point is... 补充一个具体的社会/科技/政策实例。');
    }
  }

  // Cap TR realistically if severely under-length
  if (wordCount < minWords * 0.6) {
    trRaw = Math.min(trRaw, 5.0);
  } else if (wordCount < minWords) {
    trRaw = Math.min(trRaw, 6.5);
  }

  // ---- 2. CC Scoring ----
  let ccRaw = 5.8;

  if (activeDiscourseCategoryCount >= 4) {
    ccRaw += 1.1;
    ccStrengths.push(`逻辑衔接维度全面，覆盖了 ${activeDiscourseCategoryCount} 大类衔接手段（${discourseMarkersFound.slice(0, 6).join(', ')}）。`);
  } else if (activeDiscourseCategoryCount >= 2) {
    ccRaw += 0.55;
    ccStrengths.push(`使用了 ${discourseMarkersFound.length} 个逻辑过渡标记推进上下文。`);
  } else {
    ccRaw -= 0.4;
    ccWeaknesses.push('句子与段落间缺乏清晰的逻辑推进路标，行文略显断裂。');
  }

  if (discourseMarkersByCategory.referencing.length > 0) {
    ccRaw += 0.7;
    ccStrengths.push(`运用了高阶隐性词汇指代衔接（如 ${discourseMarkersByCategory.referencing.join(', ')}），这是考官区分 7 分与 8 分的核心标志！`);
  } else {
    ccSuggestions.push('尝试用“this/such + 抽象概括名词”（如 this trajectory / such a discrepancy / these interventions）替代句首生硬的副词连接词，实现 8 分无缝衔接。');
  }

  if (hasMechanicalLinkerSpam) {
    ccRaw -= 0.65;
    ccWeaknesses.push('检测到【机械连接词堆砌警告】（如 Firstly/Secondly/Thirdly 列表式罗列，或连续多句以 Moreover/Furthermore 开头）！');
    ccSuggestions.push('官方 8 分 CC 准则要求“衔接不留斧凿痕迹”：删除套路化的 Firstly/Secondly，改用主语指代承接（This predicament is further compounded by...）。');
  } else if (discourseMarkersFound.length >= 3) {
    ccRaw += 0.35;
  }

  if (hasMonolithicWall) {
    ccRaw -= 0.85;
    ccWeaknesses.push('存在“大段文字墙”（未分段或单段超过 165 词），严重损害视觉层次与段落中心句聚焦度。');
    ccSuggestions.push('遵循“一段一核（One Paragraph, One Central Idea）”原则，每段控制在 3–5 句话、80–115 词左右。');
  } else if (hasSingleSentencePara) {
    ccRaw -= 0.4;
    ccWeaknesses.push('检测到“单句成段”现象，雅思学术写作中单句话无法构成完整论证段落。');
    ccSuggestions.push('每个段落至少应包含“主题句 + 解释/例证拓展”两句以上，避免新闻体单句分段。');
  } else if (paragraphCount >= 3 && paragraphCount <= 5) {
    ccRaw += 0.45;
    ccStrengths.push('各自然段篇幅分配均衡，段落内部推进层次清晰。');
  }

  if (wordCount < 90) {
    ccRaw = Math.min(ccRaw, 5.0);
  }

  // ---- 3. LR Scoring ----
  let lrRaw = 5.6;

  if (guiraudIndex >= 8.2) {
    lrRaw += 0.9;
    lrStrengths.push(`词汇丰富度极佳（去重词占比 ${Math.round(lexicalDiversity * 100)}%，长度归一化多样性指数 ${guiraudIndex.toFixed(1)}），同义替换功底扎实。`);
  } else if (guiraudIndex >= 6.8) {
    lrRaw += 0.5;
    lrStrengths.push(`词汇多样性良好（去重词占比 ${Math.round(lexicalDiversity * 100)}%）。`);
  } else {
    lrRaw -= 0.3;
    lrWeaknesses.push('用词范围偏窄，相同基础词汇反复出现，缺乏跨词性同义改写。');
  }

  if (academicRatioPercent >= 9.0 && academicWordCount >= 10) {
    lrRaw += 1.25;
    lrStrengths.push(`AWL 学术核心词密度达到 ${academicRatioPercent}%（共检出 ${academicWordCount} 个不同高阶学术词：${academicWordsFound.slice(0, 8).join(', ')}），完全契合 Band 8.0 学术语域标准！`);
  } else if (academicRatioPercent >= 5.5 && academicWordCount >= 5) {
    lrRaw += 0.7;
    lrStrengths.push(`成功运用了 ${academicWordCount} 个 AWL 学术词汇（占比 ${academicRatioPercent}%：${academicWordsFound.slice(0, 6).join(', ')}）。`);
    lrSuggestions.push('距离 8.0 分词汇标准还差临门一脚：可将普通动词（make/cause/stop）精准升级为学术动词（foster/precipitate/curtail），目标将 AWL 占比提升至 9%+。');
  } else if (academicWordCount >= 2) {
    lrRaw += 0.15;
    lrWeaknesses.push(`高阶学术词汇偏少（仅检出 ${academicWordCount} 个，占比 ${academicRatioPercent}%），整体语体偏高中/四级日常英语。`);
    lrSuggestions.push('建议结合平台 Stage 3《AWL 学术英语 570 核心词库》与《同义替换竞技场》，重点强化高分动宾与形名搭配（Collocations）。');
  } else {
    lrRaw -= 0.55;
    lrWeaknesses.push('几乎未检出 AWL 学术核心词，全文高度依赖基础口语词汇。');
    lrSuggestions.push('切忌生搬硬套生僻大词，优先从核心学术高频词（如 mitigate, exacerbate, indispensable, conducive, viable）开始替换。');
  }

  if (upgradeSuggestions.length === 0 && wordCount >= 120) {
    lrRaw += 0.45;
    lrStrengths.push('零中式陈词滥调（Chinglish Clichés）！语言纯正地道，无万能模板痕迹。');
  } else if (upgradeSuggestions.length > 0) {
    const penalty = Math.min(1.3, upgradeSuggestions.length * 0.25);
    lrRaw -= penalty;
    lrWeaknesses.push(`扫描出 ${upgradeSuggestions.length} 处中式直译或高频低幼表达（如 "${upgradeSuggestions.slice(0, 3).map(u => u.matchedText).join('", "')}"）。`);
    lrSuggestions.push('请对照下方【Chinglish 实时高亮升格清单】，将口语化/模板化表达逐一替换为地道 8 分学术词伙。');
  }

  if (repeatedWords.length > 0) {
    lrRaw -= Math.min(0.6, repeatedWords.length * 0.2);
    lrWeaknesses.push(`核心实词重复过度：${repeatedWords.map(r => `${r.word} (${r.count}次)`).join('、')}。`);
    lrSuggestions.push('同一核心概念在全文出现超过 3–4 次时，应使用同义升格词、词性转换（名词化）或上义词指代进行替换。');
  }

  if (wordCount < 80) {
    lrRaw = Math.min(lrRaw, 5.5);
  }

  // ---- 4. GRA Scoring ----
  let graRaw = 5.6;

  const foundGrammarCount = grammarStructuresFound.length;
  if (foundGrammarCount >= 5) {
    graRaw += 1.5;
    graStrengths.push(`高阶句法结构覆盖极广（6 大高分句法家族已掌握 ${foundGrammarCount} 类），长短句与主从复合句驾驭游刃有余！`);
  } else if (foundGrammarCount >= 3) {
    graRaw += 0.85;
    graStrengths.push(`综合运用了 ${foundGrammarCount} 类进阶语法结构（${grammarStructuresFound.join('、')}）。`);
  } else if (foundGrammarCount >= 1) {
    graRaw += 0.2;
    graWeaknesses.push(`高阶句法类型较为单一（仅检出 ${foundGrammarCount}/6 类），简单并列句占比较高。`);
  } else {
    graRaw -= 0.6;
    graWeaknesses.push('全文几乎全为简单句平铺直叙，未检出从句、非谓语或被动语态等学术句法。');
  }

  if (grammarStructuresMissing.length > 0) {
    graSuggestions.push(`下一篇练习可有意识融入尚未使用的 8 分句式：${grammarStructuresMissing.slice(0, 2).join('、')}。`);
  }

  // Sentence length rhythm & variety
  if (avgSentenceLength >= 16 && avgSentenceLength <= 25 && sentenceLengthStdDev >= 4.5) {
    graRaw += 0.65;
    graStrengths.push(`句长节奏感极佳（平均句长 ${avgSentenceLength} 词，标准差 ${sentenceLengthStdDev}），既有严密长难句又有干脆短句强调核心论断。`);
  } else if (avgSentenceLength >= 13 && avgSentenceLength <= 27) {
    graRaw += 0.3;
    if (sentenceLengthStdDev < 3.5 && sentenceCount >= 4) {
      graSuggestions.push(`当前句子长度过于平均（标准差仅 ${sentenceLengthStdDev}），可在 25 词复合长句后穿插一个 10–12 词的精炼强调短句，提升行文呼吸感。`);
    }
  } else if (avgSentenceLength < 13) {
    graRaw -= 0.4;
    graWeaknesses.push(`平均句长偏短（仅 ${avgSentenceLength} 词），句子信息密度不足，略显零碎。`);
    graSuggestions.push('可前往【长难句手术室】练习使用过去分词后置定语、", thereby + V-ing" 结果状语将两个松散短句紧凑合并。');
  } else {
    graRaw -= 0.25;
    graWeaknesses.push(`平均句长过长（${avgSentenceLength} 词），部分超长句存在失控或逗点粘连（Comma Splice）风险。`);
    graSuggestions.push('单个英文句子一般不宜超过 35 词；超长句请适当拆分，确保主干谓语一目了然。');
  }

  if (accuracyWarnings.length === 0 && sentenceCount >= 5) {
    graRaw += 0.5;
    graStrengths.push('未检出明显的基础句法硬伤、口语缩略或中式存现句失误，书面语规范度高！');
  } else if (accuracyWarnings.length > 0) {
    const highCount = accuracyWarnings.filter(w => w.severity === 'high').length;
    const medCount = accuracyWarnings.length - highCount;
    graRaw -= Math.min(1.5, highCount * 0.5 + medCount * 0.25);
    graWeaknesses.push(`检出 ${accuracyWarnings.length} 类语法准确度或学术语域隐患，会直接限制 GRA 突破 7.0 分（详见下方语法纠偏提示）。`);
  }

  if (wordCount < 80) {
    graRaw = Math.min(graRaw, 5.5);
  }

  // Finalize 0.5-step scores
  const tr = roundToHalf(trRaw);
  const cc = roundToHalf(ccRaw);
  const lr = roundToHalf(lrRaw);
  const gra = roundToHalf(graRaw);
  const overall = roundToHalf((tr + cc + lr + gra) / 4);

  // Build prioritized Next-Step Action Plan (3-5 concrete steps)
  const nextStepActionPlan = [];
  if (wordCount < minWords) {
    nextStepActionPlan.push(
      `【字数急救】优先补足 ${minWords - wordCount} 词以跨过官方最低字数红线（目标黄金字数：${idealMinWords}–${idealMaxWords} 词）。`
    );
  }
  if (normalizedTask === 'task1' && trWeaknesses.some(w => w.includes('Overview'))) {
    nextStepActionPlan.push(
      '【TA 核心提分】立刻在第二段补写 "Overall, it is clear that..." 宏观趋势概述段，这是图表作文冲 7+ 的硬门票。'
    );
  }
  if (normalizedTask === 'task2' && trWeaknesses.some(w => w.includes('让步'))) {
    nextStepActionPlan.push(
      '【TR 思辨升级】在主体段加入 "Admittedly, ...; nevertheless, ..." 让步反驳闭环，展现 8 分全面辩证思维。'
    );
  }
  if (upgradeSuggestions.length > 0) {
    nextStepActionPlan.push(
      `【LR 去模板化】替换文中 ${upgradeSuggestions.length} 处中式低分词伙（重点替换：${upgradeSuggestions.slice(0, 3).map(u => `"${u.matchedText}"`).join('、')}）。`
    );
  }
  if (accuracyWarnings.length > 0) {
    nextStepActionPlan.push(
      `【GRA 零失误清扫】修正 ${accuracyWarnings.length} 处语法/语域红线（${accuracyWarnings[0].message}）。`
    );
  }
  if (hasMechanicalLinkerSpam || discourseMarkersByCategory.referencing.length === 0) {
    nextStepActionPlan.push(
      '【CC 隐性衔接】减少句首机械连接词（Firstly/Moreover），改用 "this trajectory / such measures" 指代前文核心概念。'
    );
  }
  if (academicRatioPercent < 8.0) {
    nextStepActionPlan.push(
      `【LR 学术词增密】当前 AWL 学术词占比 ${academicRatioPercent}%，目标提升至 9%–12%（用 mitigate/exacerbate/indispensable 替换基础词）。`
    );
  }
  if (grammarStructuresMissing.length > 0 && nextStepActionPlan.length < 5) {
    nextStepActionPlan.push(
      `【GRA 句式破局】尝试将其中 1–2 个普通句子改写为：${grammarStructuresMissing[0]}。`
    );
  }

  return {
    taskType: normalizedTask,
    promptId,
    scores: {
      overall,
      tr,
      cc,
      lr,
      gra
    },
    metrics: {
      wordCount,
      minWords,
      sentenceCount,
      paragraphCount,
      avgSentenceLength,
      sentenceLengthStdDev,
      lexicalDiversity,
      academicWordCount,
      academicRatioPercent,
      academicWordsFound,
      discourseMarkersFound,
      grammarStructuresFound,
      grammarStructuresMissing
    },
    dimensions: {
      tr: {
        score: tr,
        name: normalizedTask === 'task1' ? 'Task Achievement (TA 任务完成度)' : 'Task Response (TR 任务回应度)',
        bandDescriptor: getBandDescriptor('tr', tr),
        summary: getBandDescriptor('tr', tr),
        feedback: getBandDescriptor('tr', tr),
        strengths: trStrengths,
        weaknesses: trWeaknesses,
        improvements: trSuggestions
      },
      cc: {
        score: cc,
        name: 'Coherence & Cohesion (CC 连贯与衔接)',
        bandDescriptor: getBandDescriptor('cc', cc),
        summary: getBandDescriptor('cc', cc),
        feedback: getBandDescriptor('cc', cc),
        strengths: ccStrengths,
        weaknesses: ccWeaknesses,
        improvements: ccSuggestions
      },
      lr: {
        score: lr,
        name: 'Lexical Resource (LR 词汇资源)',
        bandDescriptor: getBandDescriptor('lr', lr),
        summary: getBandDescriptor('lr', lr),
        feedback: getBandDescriptor('lr', lr),
        strengths: lrStrengths,
        weaknesses: lrWeaknesses,
        improvements: lrSuggestions
      },
      gra: {
        score: gra,
        name: 'Grammatical Range & Accuracy (GRA 语法广度与准确度)',
        bandDescriptor: getBandDescriptor('gra', gra),
        summary: getBandDescriptor('gra', gra),
        feedback: getBandDescriptor('gra', gra),
        strengths: graStrengths,
        weaknesses: graWeaknesses,
        improvements: graSuggestions
      }
    },
    upgradeSuggestions,
    accuracyWarnings,
    repeatedWords,
    nextStepActionPlan: nextStepActionPlan.slice(0, 5)
  };
}

module.exports = {
  analyzeWriting,
  roundToHalf,
  BUILTIN_AWL_WORDS,
  BUILTIN_CHINGLISH_RULES
};

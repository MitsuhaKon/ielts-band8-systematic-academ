'use strict';

/**
 * Rule-based writing feedback for revision. Numeric fields are retained for older clients.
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
        fromStudio: preferOverride,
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

// These are revision prompts, not expected answers. A hit locates a clue for
// the learner to inspect, never a claim that the essay has answered the task.
const POSITION = /\b(?:i (?:would |largely |partly |strongly )?(?:argue|think|agree|disagree|dispute|believe|support|prefer|contend|maintain|favour|favor)|in my (?:opinion|view)|should|must|outweigh\w*|on balance|my position|more important|provided that)\b/i;
const GUIDES = {
  t1_01: [
    ['四国整体方向', /\b(?:rose|rising|increas\w*|growth|grew|climb\w*|upward|higher|gain\w*)\b/i, '先不列年份，用一句话交代四国占比的共同变化。'],
    ['领跑者与追赶者', /\b(?:norway|norwegian|german\w*|spain|spanish|australi\w*)\b/i, '谁一直领先，谁增幅最大？分别用期初和期末的占比核对。'],
    ['关键数据', /\b(?:68|92|5|56|14|51|8|34)\b/, '用两组首尾数据支撑概述，注意区分百分比和百分点。'],
    'Renewables accounted for 5% of German electricity in 1995 and 56% in 2025, a rise of 51 percentage points.'
  ],
  t1_02: [
    ['收入组对比', /\b(?:low\w*|high\w*|middle|rich\w*|poor\w*|wealth\w*)[- ](?:income|households?|families|earners?|groups?|brackets?)\b/i, '比较不同收入组的同一开支类别，避免把横截面对比写成时间变化。'],
    ['必需品与其他开支', /\b(?:housing|utilities|food|groceries|leisure|culture|savings?|healthcare)\b/i, '住得起、吃得起和休闲消费，哪类在高收入组占比更大？'],
    ['同一类别的两组数字', /\b(?:42|31|22|28|20|12|9|17|24|8|16|27)\b/, '为一类支出补两个组的百分比。占比低不代表支出金额低。'],
    'Low-income households spent 42% of their income on housing and utilities, compared with 22% for the highest income group.'
  ],
  t1_03: [
    ['地区差异', /\b(?:asia\w*|east|america\w*|europ\w*)\b/i, '先选用水结构差异最大的两个地区。'],
    ['分行业用水与用水总量', /\b(?:agricultur\w*|industry|industrial|withdraw\w*|domestic|farm\w*)\b/i, '区分行业占比和总取水量，给数值配好单位。'],
    ['单产', /\b(?:yields?|tonnes?|hectares?|productivity)\b/i, '对照单产列，避免把同一行里的差异写成因果关系。'],
    'South Asia allocated 89% of its water to agriculture, while Western Europe used just 22% for this purpose.'
  ],
  t1_04: [
    ['起点与分拣', /\b(?:collect\w*|sort\w*|bins?|bales?)\b/i, '从使用后的瓶子写起，交代回收和筛选顺序。'],
    ['材料形态的变化', /\b(?:shred\w*|flakes?|wash\w*|melt\w*|pellets?|extrud\w*)\b/i, '挑出两个相邻工序，说明上一道工序的产物如何进入下一步。'],
    ['产品与闭环', /\b(?:loop|cycle|circular|fibres?|fibers?|new (?:bottles?|products?)|reus\w*|remanufactur\w*)\b/i, '结尾交代颗粒变成哪些产品，说明新瓶如何回到循环。'],
    'Once the flakes have been washed and dried, they are melted and processed into pellets that can be used to make new bottles.'
  ],
  t1_05: [
    ['方位', /\b(?:north\w*|south\w*|west\w*|east\w*|centre|center|central)\b/i, '按方位把旧设施和新用途配对。'],
    ['改造前后', /\b(?:replac\w*|convert\w*|transform\w*|became|made way|now|redevelop\w*|turn\w* into|gave way)\b/i, '挑一处旧设施，写清同一地点今天的用途。'],
    ['保留的地标', /\b(?:unchanged|remain\w*|retained|preserv\w*|lighthouse|park)\b/i, '把东南角的公园和灯塔与改建区作对照。'],
    'In the west, the former warehouses now house galleries and cafés, while the park and lighthouse in the south-east remain unchanged.'
  ],
  t1_06: [
    ['远程办公比例', /\b(?:remote\w*|telework\w*|home|hybrid)\b/i, '先比较哪些行业的远程办公比例最高和最低。'],
    ['每周节省时长', /\b(?:hours?|hrs?|minutes?|commut\w*)\b/i, '图中第二组数值以 0.1 小时为单位。请把 68 换算为每周 6.8 小时。'],
    ['行业间对比', /\b(?:software|finance|legal|education|manufactur\w*|healthcare|retail)\b/i, '对同一对行业同时比较两项指标，避免推断因果。'],
    'In IT and software, 74% of staff worked remotely and the average weekly time saving was 6.8 hours.'
  ],
  t2_01: [
    ['自动化如何帮助劳动者', /\b(?:repetitive|routine|productivity|efficien\w*|monoton\w*|drudgery|hazard\w*|free\w*|liberat\w*|save\w* time)\b/i, '选一份具体工作，说明机器接手哪一步，人能把时间花在哪。'],
    ['谁承担就业风险', /\b(?:unemploy\w*|income|job\w*|displace\w*|inequal\w*|redundan\w*|layoffs?|lost work|replace\w*|disparit\w*|wage\w*)\b/i, '指出受冲击的岗位，解释失业或收入差距如何产生。'],
    ['自己的判断', POSITION, '比较两种影响，再写清在什么条件下你支持或反对自动化。'],
    'When software checks invoices, experienced staff can resolve disputes sooner, but a junior clerk may lose the very task that once offered a way into the profession.'
  ],
  t2_02: [
    ['职业准备', /\b(?:jobs?|employ\w*|careers?|practical|vocational|internships?|workplace)\b/i, '选一个岗位，说明大学期间练什么能帮助毕业生胜任工作。'],
    ['知识本身的价值', /\b(?:theor\w*|research|academic\w*|knowledge|inquiry|curiosity|scholarship)\b/i, '举一门暂时没有直接就业回报的学科，解释为什么值得学。'],
    ['大学的首要职责', POSITION, '假设只能增加一门课，说明你会优先选择哪一类，为什么。'],
    'A nursing placement teaches students to follow a protocol, while a course in statistics helps them question the evidence behind it.'
  ],
  t2_03: [
    ['人口老龄化的贡献', /\b(?:experien\w*|wisdom|mentor\w*|childcare|volunte\w*|contribut\w*|grandparents?)\b/i, '选家庭或社区，追问老人提供的帮助让谁受益。'],
    ['人口老龄化的负担', /\b(?:pensions?|costs?|health\w*|burden\w*|tax\w*|shortage\w*|dependen\w*|caregivers?)\b/i, '写出劳动力或公共服务承受压力的原因。'],
    ['利弊如何权衡', /\b(?:outweigh\w*|greater|heavier|more (?:significant|serious|important)|exceed\w*|on balance|overshadow\w*)\b/i, '用同一标准比较双方，例如持续时间、影响人数或公共成本。'],
    'Grandparents may reduce a family’s childcare bill, yet this saving can disappear when a parent cuts working hours to provide elder care.'
  ],
  t2_04: [
    ['税收的作用机制', /\b(?:tax\w*|lev\w*|pric\w*|charg\w*|duty|duties)\b/i, '从涨价到减少出行或燃料消耗，中间需要哪些条件？'],
    ['与其他政策比较', /\b(?:rail\w*|alternative\w*|subsid\w*|invest\w*|renewable\w*|transit|regulat\w*|standards?|public transport)\b/i, '题干强调“最有效”。选另一项政策，比较相同场景中的效果。'],
    ['同意程度', POSITION, '明确你对“最有效”这一判断的同意程度和适用范围。'],
    'A tax on short flights may shift passengers to rail, but on routes without trains it may simply raise travel costs.'
  ],
  t2_05: [
    ['居家办公对个人的影响', /\b(?:commut\w*|famil\w*|isolation|lonel\w*|flexib\w*|balance|time)\b/i, '用通勤时间、家庭空间或孤独感说明哪类员工受影响。'],
    ['社会层面的影响', /\b(?:emission\w*|traffic|cities|public|congestion|pollution|local|businesses|community|societ\w*|urban)\b/i, '从一个人的选择推到整个城市，交通或街区生意会发生什么变化？'],
    ['利弊孰重', /\b(?:outweigh\w*|on balance|more (?:important|serious|significant)|greater|exceed\w*|worth|offset\w*)\b/i, '说明为什么一种影响更持久或涉及更多人。'],
    'Remote workers save the fare to the office, but fewer weekday commuters may also leave neighbourhood cafés struggling to cover their rent.'
  ],
  t2_06: [
    ['文化趋同的原因', /\b(?:glob\w*|media|travel\w*|trade|brands?|internet|platforms?|market\w*)\b/i, '追踪某种穿着或生活方式如何传到另一个国家。'],
    ['对传统的影响', /\b(?:tradition\w*|cloth\w*|local|customs?|identity|culture\w*|heritage)\b/i, '选一个具体习俗，说明谁在延续或放弃它。'],
    ['正面还是负面', /\b(?:positive|negative|harm\w*|benefi\w*|loss|erod\w*|welcome\w*|undesirable|valuable)\b/i, '第二问需要价值判断。说明为什么便利或损失更值得重视。'],
    'When the same clothing brands reach small towns through online shops, younger customers may stop buying the fabric that local weavers depend on.'
  ],
  t2_07: [
    ['预防的回报', /\b(?:prevent\w*|vaccin\w*|screen\w*|educat\w*|awareness)\b/i, '给出一种预防措施，说明它可能减少哪项未来支出。'],
    ['挤占治疗经费的代价', /\b(?:treat\w*|patients?|hospitals?|surgery|emergenc\w*|acute|cure\w*)\b/i, '追问预算从哪里调出，哪些患者会首先受影响。'],
    ['预算应向哪边倾斜', POSITION, '区分支持预防和支持大幅转移预算，写清你能接受的边界。'],
    'Funding blood pressure checks may prevent strokes, but cutting emergency care to pay for them would put current patients at risk.'
  ],
  t2_08: [
    ['短视频与注意力', /\b(?:short[- ]form|videos?|social media|apps?|scroll\w*|feeds?|clips?)\b/i, '描述从短视频切回长文时的一次具体分心。'],
    ['学习后果', /\b(?:read\w*|stud\w*|focus|concentrat\w*|attention|learn\w*|comprehension|homework)\b/i, '说明失去注意力之后，做哪项学习任务会变得更难。'],
    ['措施如何解决问题', /\b(?:should|could|limit\w*|block\w*|restrict\w*|timers?|disable\w*|schedule\w*|encourag\w*|ban\w*)\b/i, '写明谁执行哪项措施，再解释它如何减少前文的干扰。'],
    'A student who keeps checking short videos can lose the thread of an argument. Putting the phone in another room removes the cue to switch tasks.'
  ],
  t2_09: [
    ['基础研究的回报周期', /\b(?:long[- ]term|uncertain\w*|profit\w*|return\w*|decades?|risk\w*|discover\w*)\b/i, '说明即时利润不确定时，长期收益可能来自哪里。'],
    ['政府为何出资', /\b(?:govern\w*|states?|taxpay\w*|public\w*|nations?)\b/i, '追问基础研究成果有哪些受益者难以直接付费。'],
    ['企业是否应承担大头', /\b(?:private|business\w*|firms?|industr\w*|corporat\w*|companies)\b/i, '明确回答企业是否应承担主要成本，区分基础研究和商业开发。'],
    'A public observatory can share its data with every university, whereas a firm paying most of the cost might restrict access to paying customers.'
  ],
  t2_10: [
    ['保护历史街区', /\b(?:heritage|histor\w*|preserv\w*|old|conserv\w*)\b/i, '具体指出拆掉哪种建筑会损失什么。'],
    ['住房压力', /\b(?:housing|homes?|rent\w*|afford\w*|displace\w*|families|residents?)\b/i, '说明限制建设如何影响租金或居民的选择。'],
    ['规划方案', /\b(?:plann\w*|convert\w*|renovat\w*|zoning|reuse|density|infill|redevelop\w*|repurpos\w*|subsid\w*)\b/i, '给出可以执行的规划方案，并检查它如何同时照顾保护和住房。'],
    'Converting the upper floors of historic shops into flats would add homes without changing the street frontage.'
  ]
};

// Used only to flag a possible topic mismatch. Distinct from the three
// instructional checks, which can match generic words like "should".
const TOPICS = {
  t1_01: /\b(?:renewabl\w*|electric\w*|norway|german\w*|spain|australi\w*)\b/i,
  t1_02: /\b(?:household\w*|incomes?|expenditur\w*|earnings?|housing)\b/i,
  t1_03: /\b(?:water|freshwater|irrigat\w*|yield\w*)\b/i,
  t1_04: /\b(?:plastic\w*|pet|bottles?|recycl\w*|pellets?)\b/i,
  t1_05: /\b(?:harbou?r\w*|seafront|docks?|pier|waterfront|lighthouse|marina|warehouses?)\b/i,
  t1_06: /\b(?:remote\w*|telework\w*|work\w* (?:from|at) home|commut\w*|software)\b/i,
  t2_01: /\b(?:ai|artificial intelligence|automat\w*|machines?|robot\w*|algorith\w*|software|technolog\w*)\b/i,
  t2_02: /\b(?:universit\w*|higher education|graduates?|students?|degree\w*|colleges?|academ\w*)\b/i,
  t2_03: /\b(?:age?ing|elder\w*|senior\w*|older|old age|retir\w*|pension\w*|grandparents?)\b/i,
  t2_04: /\b(?:climate|carbon|fuel\w*|aviation|flight\w*|emission\w*|air travel|pollution|warming)\b/i,
  t2_05: /\b(?:remote\w*|commut\w*|telework\w*|home|hybrid|office\w*)\b/i,
  t2_06: /\b(?:cultur\w*|tradition\w*|lifestyles?|clothes|clothing|customs?|globali\w*|homogen\w*)\b/i,
  t2_07: /\b(?:health\w*|hospitals?|patients?|illness\w*|disease\w*|medical|medicin\w*|vaccin\w*)\b/i,
  t2_08: /\b(?:video\w*|apps?|social media|tiktok|clips?|short[- ]form|scroll\w*|screen\w*|phone\w*)\b/i,
  t2_09: /\b(?:scien\w*|research\w*|financ\w*|exploration|space|physics|biolog\w*)\b/i,
  t2_10: /\b(?:histor\w*|heritage|housing|building\w*|preservation|neighbou?rhoods?|architecture)\b/i
};

function tokensForComparison(text) {
  return String(text).toLowerCase().match(/[a-z]+|\d+(?:\.\d+)?/g) || [];
}

// Count repeated sequences even when only punctuation or paragraph breaks change.
// Six-word runs ignore ordinary repetitions such as the name of a country.
function phrases(tokens, size = 6) {
  const list = [];
  for (let i = size; i <= tokens.length; i++) list.push(tokens.slice(i - size, i).join(' '));
  return list;
}

function locate(text, needle, startAfter = 0) {
  if (!needle) return null;
  const at = text.toLowerCase().indexOf(needle.toLowerCase(), startAfter);
  if (at === -1) return null;
  const line = text.slice(0, at).split(/[.!?]\s+|\n/).pop().trimStart();
  const start = at - Math.min(line.length, 55);
  const tail = text.slice(at + needle.length, at + needle.length + 90).split(/[.!?](?=\s|$)|\n/)[0];
  return { index: start, text: text.slice(start, at + needle.length + tail.length).slice(0, 180).trimEnd() };
}

// Only suggest a direct edit when the original words can be changed locally.
// A longer argument still needs the learner's own meaning and examples.
function suggestRepair(warning, evidence) {
  if (!evidence || !evidence.text.includes(warning.matchedText)) return '';
  const before = warning.matchedText;
  let after;
  switch (warning.type) {
    case 'double_conjunction': after = before.replace(/,\s*(?:but|so)$/i, ','); break;
    case 'uncountable_plural': after = before.slice(0, -1); break;
    case 'preposition_error': after = before.replace(/\s+of$/i, ''); break;
    case 'agreement':
      after = before.replace(/\b(is|has|does)$/i, word => ({ is: 'are', has: 'have', does: 'do' })[word.toLowerCase()]);
      break;
    case 'modal': after = before.replace(/\s+to\s+/i, ' '); break;
    case 'agree': after = before.replace(/\s+(am|are)\s+/i, ' '); break;
    case 'capitalization': after = before[0].toUpperCase() + before.slice(1); break;
    case 'punctuation': after = before + '.'; break;
    case 'chinglish_existential':
      after = before.replace(/^there\s+(?:are|is)\s+/i, '');
      if (/^There/.test(before)) after = after[0].toUpperCase() + after.slice(1);
      break;
    default: return '';
  }
  return before === after ? '' : evidence.text.replace(before, () => after);
}

function reviewDraft({ writingStudio, task, promptId, rawText, sentences, wordCount, minWords, lexicalDiversity,
                       academicRatioPercent, accuracyWarnings, hasMechanicalLinkerSpam, hasMonolithicWall }) {
  const prompts = writingStudio[task + 'Prompts'] || [];
  const prompt = prompts.find(p => p.id === promptId);
  const isChart = task === 'task1';
  const guide = prompt && Object.hasOwn(GUIDES, prompt.id) ? GUIDES[prompt.id] : null;
  const checks = guide ? guide.slice(0, -1).map(([title, regex, action]) => {
    const match = rawText.match(regex);
    return { title, action, evidence: match ? locate(rawText, match[0]) : null };
  }) : [];

  const issues = [];
  const flag = (code, title, note, action, phrase) => {
    const issue = { code, title, note, action, evidence: locate(rawText, phrase) };
    issues.push(issue);
    return issue;
  };
  const tokens = tokensForComparison(rawText);
  const runs = phrases(tokens);
  const uniqueRuns = new Set(runs);
  const repeatedShare = runs.length ? 1 - uniqueRuns.size / runs.length : 0;
  const overlap = source => {
    if (!source || !runs.length) return 0;
    const sourceRuns = new Set(phrases(tokensForComparison(source)));
    return runs.filter(run => sourceRuns.has(run)).length / runs.length;
  };
  const copiedShare = overlap(prompt && prompt.promptEn);
  let modelShare = 0;
  let sourceId = '';
  for (const item of prompts) {
    for (const model of Object.values(item.modelEssays || {})) {
      const ratio = overlap(model.text);
      if (ratio > modelShare) {
        modelShare = ratio;
        sourceId = item.id;
      }
    }
  }
  const sample = modelShare >= 0.55 && wordCount >= 12;
  if (sample) {
    flag('model', '范文对照练习', '与题库范文有较多连续重合的词组，本次只用于对照。', '先关掉范文，用自己的经历或观察重新写一段。');
  }
  const seen = new Set();
  const repeatedSentence = sentences.find(sentence => {
    const key = tokensForComparison(sentence).join(' ');
    if (key.length < 10) return false;
    if (seen.has(key)) return true;
    seen.add(key);
    return false;
  });
  if (repeatedSentence || repeatedShare >= 0.16) {
    const repeated = flag('repeat', '删去重复内容', repeatedSentence ? '发现重复的句子。' : '多处连续六个词重复出现。',
      isChart ? '合并同一特征，再从原图挑一处能形成对比的事实。' : '只留第一次表述，后一句改写成原因、结果或反例。', repeatedSentence || sentences[1]);
    if (repeatedSentence && repeated.evidence) {
      const second = locate(rawText, repeatedSentence, repeated.evidence.index + repeated.evidence.text.length);
      if (second) repeated.evidence = second;
    }
  }
  const openings = new Map();
  for (const sentence of sentences) {
    const words = tokensForComparison(sentence);
    if (words.length < 5) continue;
    const start = words.slice(0, 3).join(' ');
    openings.set(start, (openings.get(start) || 0) + 1);
  }
  const repetitiveOpening = [...openings].find(([, count]) => count >= 4 && count >= sentences.length * 0.55);
  if (repetitiveOpening) {
    flag('opening', '核对反复出现的句首', '有 ' + repetitiveOpening[1] + ' 句话以相同的三个词开头。',
      '把相同主语的句子放在一起，删去重复的判断，再解释其中一条的原因或举例。', repetitiveOpening[0]);
  }
  if (copiedShare >= 0.18 && wordCount >= 10) {
    flag('question', '核对是否照抄题干', '文中有多处连续词组和问题相同。',
      isChart ? '保留图名和单位，直接写图中最明显的差别。' : '关掉原题，用自己的话写出立场和一个理由。',
      sentences.find(s => overlap(s) > 0.25));
  }
  const template = rawText.match(/\b(?:with the development of|every coin has two sides|as the old saying goes|last but not least|from what has been discussed above|this essay (?:will|aims to)|it is universally acknowledged that|there is no denying that)\b/gi) || [];
  if (template.length || hasMechanicalLinkerSpam) {
    flag('template', '把套话换成信息', template.length ? '这句话可以套在许多不同题目上。' : '多句使用相似的连接词开头。',
      isChart ? '用图中的具体对象作主语，说明它发生了什么变化。' : '删去开场白或序号，写清谁受影响、为什么。读两句，确认前后关系仍然清楚。',
      template[0] || sentences.find(s => /^(?:first|second|third|moreover|furthermore|in addition)/i.test(s)));
  }
  const functionWords = tokens.filter(t => /^(?:the|a|an|on|in|of|to|for|that|as|at|with|by|which|if|is|are|was|were|from|than|can|could|have|has|will|would|may|should|this|it|they|we|he|she|i)$/.test(t)).length;
  const listLike = wordCount >= 15 && (functionWords < wordCount * 0.045 || academicRatioPercent > 58 || lexicalDiversity < 0.15);
  if (listLike) {
    flag('wordlist', '先写完整的句子', '词语分布接近列表或重复片段，暂时无法可靠分析篇章。',
      '用简单的主语和动词写清一件事，再补具体细节。术语数量不计分。', sentences[0]);
  }
  const clueCount = checks.filter(c => c.evidence).length;
  const missing = checks.find(c => !c.evidence);
  const offTopic = guide && !TOPICS[prompt.id].test(rawText);
  if (offTopic) {
    flag('topic', '核对题目与正文', '未找到与所选题目直接相关的主题词，也可能是因为用了其他表达。',
      '核对选题，在开头说明你讨论的对象，再展开一个与题目直接相关的细节。', sentences[0]);
  }
  if (promptId === 't1_06') {
    const wrongUnit = rawText.match(/\b(?:68|52|36|15|9)\s*(?:hrs?|hours?)\b/i);
    if (wrongUnit && rawText[wrongUnit.index - 1] !== '.') {
      flag('unit', '核对通勤时间单位', '本图的通勤时间以 0.1 小时为单位，原数值不能直接读作小时。',
        '若引用图中原始值，请除以 10，再配 hours。', wrongUnit[0]);
    }
  }
  if (missing) {
    flag('task', '回到题目 · ' + missing.title, '未找到明显的相关词语。若已用同义表达，请自行核对。',
      missing.action, sentences[0]);
  }
  if (accuracyWarnings.length) {
    const warning = accuracyWarnings.find(w => w.severity === 'high') || accuracyWarnings[0];
    const issue = flag('accuracy', '检查这一处表达', warning.message, warning.suggestion, warning.matchedText);
    issue.rewrite = warning.rewrite;
  }
  if (!isChart && !sample) {
    const broadClaim = sentences.find((sentence, idx) => {
      if (!/\b(?:is|are|was|were|be|seem|seems|become|becomes)\s+(?:(?:very|really|extremely|highly)\s+)?(?:important|good|bad|better|beneficial|harmful|useful|huge|terrible|a serious problem)\b/i.test(sentence)) return false;
      return extractWords(sentence).length <= 18 &&
        !/\b(?:because|since|for example|for instance|such as|when|if|by|so that|which|as a result|therefore)\b/i.test(sentence + ' ' + (sentences[idx + 1] || ''));
    });
    if (broadClaim) {
      flag('develop', '把判断写成读者看得见的结果', '这一句评价较宽泛，附近没有匹配到常见的解释线索。',
        '追问“对谁、在什么场景、发生了什么变化”。把答案写在原句后，再检查它是否支持你的判断。', broadClaim);
    }
  }
  if (hasMonolithicWall) {
    flag('paragraph', '为读者划出分界', '有一段文字较长。', '找到讨论对象发生变化的那一句，在它之前另起一段。', sentences[Math.floor(sentences.length / 2)]);
  }
  if (wordCount < minWords) {
    flag('length', '还可以补充哪些内容', '按英文单词估算，离练习目标还差 ' + (minWords - wordCount) + ' 词。',
      isChart ? '回到图中，为刚才的概述补一组具体的比较或相邻步骤。' : '找一个只有结论的句子，补上原因与真实可想象的例子。', sentences[1] || sentences[0]);
  }
  if (guide && !missing) {
    flag('verify', '核对段落是否真的回应题目', '找到了三个相关线索，仍需检查它们之间的关系。',
      isChart ? '把概述和细节逐句连起来，核对方向、先后顺序和单位。' : '圈出最重要的观点。读者能否从下一句看出它为什么成立？补上缺少的一步。',
      sentences[Math.floor(sentences.length / 2)]);
  }
  if (!guide) {
    flag('free', '自由写作', '未匹配题库题目，无法检查具体任务。', '对着原题列出每个问题，再定位自己的回答。', sentences[0]);
  }

  // Keep the existing numeric API for compatibility. These are conservative
  // rule-coverage values, with no points for rare words or a particular linker.
  const severeRepeat = repeatedShare >= 0.3 || (wordCount >= 35 && lexicalDiversity < 0.24);
  const padding = Boolean(template.length >= 3 || hasMechanicalLinkerSpam || repetitiveOpening);
  const invalid = listLike || severeRepeat || copiedShare >= 0.45 || (sample && sourceId !== promptId);
  let ceiling = 9;
  if (invalid) ceiling = 4;
  else if (offTopic || wordCount < minWords * 0.6 || sentences.length < 3 || padding) ceiling = 5;
  else if (wordCount < minWords || repeatedSentence || repeatedShare >= 0.16 || copiedShare >= 0.18 || !guide) ceiling = 6;
  else if (clueCount < checks.length || template.length > 1) ceiling = 7;
  return {
    kind: 'rule-check', disclaimer: '规则只检查词句和结构线索，不能判断论证质量、数据真伪或全部语法，也不预测雅思成绩。',
    checks, issues, example: guide ? guide.at(-1) : '', sample,
    allowPractice: !invalid && !sample && !offTopic && !padding && wordCount >= 15 && sentences.length >= 2,
    repeatedPercent: Math.round(repeatedShare * 100),
    ceiling
  };
}

function analyzeWriting({
  taskType = 'task2',
  promptId = null,
  text = '',
  writingStudio = require('../data/labs/writing_studio.json'),
  chinglishUpgrades = writingStudio.chinglishUpgrades || [],
  awlWords = []
} = {}) {
  const normalizedTask = String(taskType || 'task2').toLowerCase() === 'task1' ? 'task1' : 'task2';
  const minWords = normalizedTask === 'task1' ? 150 : 250;
  const rawText = String(text || '');
  const trimmedText = rawText.trim();

  const paragraphs = splitParagraphs(trimmedText);
  const sentences = splitSentences(trimmedText);
  const words = extractWords(trimmedText);

  const wordCount = words.length;
  const sentenceCount = sentences.length;
  const paragraphCount = paragraphs.length;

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
  const lexicalDiversity = wordCount ? Math.round((uniqueWordSet.size / wordCount) * 100) / 100 : 0;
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
  const academicRatioPercent = wordCount ? Math.round((academicTokenOccurrences / wordCount) * 1000) / 10 : 0;

  // Repeated words (>4 letters, >5 times)
  const repeatedWords = Array.from(contentFreqMap.entries())
    .filter(([, count]) => count > 5)
    .sort((a, b) => b[1] - a[1]).slice(0, 10)
    .map(([word, count]) => ({
      word,
      count,
      suggestion: `“${word}”出现了 ${count} 次。术语可以重复，先看相邻句子是否在重复同一个意思。`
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
    while (upgradeSuggestions.length < 40 && (match = regex.exec(rawText)) !== null) {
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
          explanation: rule.fromStudio ? rule.explanation : '结合原句核对含义、搭配与语法。下列选项只供改写练习，原表达也可能合适。',
          category: rule.category
        });
      }
    }
  }
  upgradeSuggestions.sort((a, b) => a.index - b.index);

  // Discourse markers & mechanical linker spam detection
  const textLower = trimmedText.toLowerCase();
  const discourseMarkersSet = new Set();
  for (const markers of Object.values(DISCOURSE_CATEGORIES)) {
    for (const marker of markers) {
      const markerPattern = new RegExp('\\b' + escapeRegex(marker).replace(/\s+/g, '\\s+') + '\\b', 'i');
      if (markerPattern.test(textLower)) discourseMarkersSet.add(marker);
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
  const paraWordCounts = paragraphs.map(p => extractWords(p).length);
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
      suggestion: '核对分句位置，把句首的首字母大写。'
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
  const thereHaveMatch = trimmedText.match(/\bthere\s+(?:have|has)\s+(?:a|an|many|some|several|the)\b/i);
  if (existentialMatch) {
    accuracyWarnings.push({
      type: 'chinglish_existential',
      severity: 'high',
      matchedText: existentialMatch[0],
      message: `典型汉式存现句双谓语错误："${existentialMatch[0]}"（一个简单句内出现了 be 动词和实义动词两个谓语）。`,
      suggestion: '若意思是“许多人认为”，可删除 There are，直接写 Many people think… 或在 people 后补 who。'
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
      matchedText: contractionMatches[0],
      message: `检测到非正式口语缩略形式（${uniqueContractions.join(', ')}，共 ${contractionMatches.length} 处），请检查语体。`,
      suggestion: '需要正式语气时，可按上下文展开缩写，如 do not、cannot 或 will not。'
    });
  }

  // 5. Double conjunction errors (although...but / because...so) & uncountable plural errors
  const doubleConjMatch = trimmedText.match(/\b(?:although|though|even though)\b[^.!?]{3,120},\s*but\b|\bbecause\b[^.!?]{3,120},\s*so\b/i);
  if (doubleConjMatch) {
    accuracyWarnings.push({
      type: 'double_conjunction',
      severity: 'high',
      matchedText: doubleConjMatch[0],
      message: '检查两个连词是否在同一层重复表达让步或因果。',
      suggestion: '若两词连接同一对分句，保留 although 并删除 but，或保留 because 并删除 so。'
    });
  }

  const uncountableMatch = trimmedText.match(/\b(?:informations|advices|knowledges|equipments|furnitures|homeworks|evidences|feedbacks|traffics)\b/i);
  if (uncountableMatch) {
    accuracyWarnings.push({
      type: 'uncountable_plural',
      severity: 'high',
      matchedText: uncountableMatch[0],
      message: `请检查 “${uncountableMatch[0]}” 在这里是否为不可数名词。`,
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
      suggestion: '删除 of，保留 despite 和后面的名词或动名词。'
    });
  }

  const localChecks = [
    ['agreement', /\b(?:people|children|workers|students)\s+(?:is|has|does)\b/i,
      '检查复数主语后的动词。', '若这里的主语是复数，分别用 are、have 或 do。'],
    ['agree', /\b(?:i am|we are|they are)\s+agree\b/i,
      'agree 自身是动词。', '删除前面的 be 动词，例如 I agree with this view.'],
    ['modal', /\b(?:can|could|should|must|will|would)\s+to\s+[a-z]+\b/i,
      '检查情态动词后是否多了 to。', '通常直接接动词原形，例如 Workers can learn new skills.']
  ];
  for (const [type, pattern, message, suggestion] of localChecks) {
    const found = rawText.match(pattern);
    if (found && type === 'agreement' &&
        /\b(?:of|for|by|with|among|to)\s+(?:[a-z-]+\s+){0,4}$/i.test(rawText.slice(0, found.index))) continue;
    if (found) accuracyWarnings.push({ type, severity: 'high', matchedText: found[0], message, suggestion });
  }

  for (const warning of accuracyWarnings) {
    warning.rewrite = suggestRepair(warning, locate(rawText, warning.matchedText));
  }

  const assessment = reviewDraft({
    writingStudio, task: normalizedTask, promptId, rawText, sentences, wordCount, minWords,
    lexicalDiversity, academicRatioPercent, accuracyWarnings, hasMechanicalLinkerSpam, hasMonolithicWall
  });
  const { checks, issues, ceiling } = assessment;
  const covered = checks.filter(check => check.evidence);
  const missing = checks.filter(check => !check.evidence);
  const hasRepeat = issues.some(issue => issue.code === 'repeat');
  const longSentence = sentenceWordCounts.findIndex(n => n > 38);
  const warningCount = accuracyWarnings.filter(w => w.severity === 'high').length;
  const capped = n => wordCount ? Math.min(ceiling, roundToHalf(n)) : 0;
  const tr = capped(5 + covered.length);
  const cc = capped(8 - Number(hasMonolithicWall) - Number(hasMechanicalLinkerSpam) - Number(hasRepeat));
  const lr = capped(8 - Number(hasRepeat) - Number(lexicalDiversity < 0.3) - Number(issues.some(i => i.code === 'template')));
  const gra = capped(8 - warningCount - (accuracyWarnings.length - warningCount) * 0.5 - Number(longSentence >= 0) * 0.5);
  const overall = wordCount ? roundToHalf((tr + cc + lr + gra) / 4) : 0;
  const scores = { overall, tr, cc, lr, gra };

  function dimension(score, name, summary, strengths, weaknesses, improvements) {
    return { score, name, summary, bandDescriptor: summary, feedback: summary, strengths, weaknesses, improvements };
  }

  const dimensions = {
    tr: dimension(tr, normalizedTask === 'task1' ? 'TA · 任务完成' : 'TR · 任务回应',
      checks.length ? '找到 ' + covered.length + ' / ' + checks.length + ' 组题目线索' : '请对照原题自查',
      covered.map(c => '有相关词语 · ' + c.title), missing.map(c => '待核对 · ' + c.title),
      missing.length ? missing.map(c => c.action) : [normalizedTask === 'task1' ? '检查概述有没有提炼最明显的特征。' : '确认每个观点都有解释或具体的例子支撑。']),
    cc: dimension(cc, 'CC · 连贯与衔接', paragraphCount + ' 段，共 ' + sentenceCount + ' 句',
      [], issues.filter(i => ['repeat', 'paragraph', 'template'].includes(i.code)).map(i => i.note),
      ['只读每段第一句，能串起思路吗？再把 this 或 it 换回所指的名词，检查是否有歧义。']),
    lr: dimension(lr, 'LR · 词汇运用', '不同词形 ' + uniqueWordSet.size + ' 种，学术词表命中 ' + academicWordCount + ' 种',
      [], repeatedWords.slice(0, 3).map(r => r.suggestion),
      ['找一个意思宽泛的动词，试着换成能说明具体动作的词。确认主语和宾语仍然合适。']),
    gra: dimension(gra, 'GRA · 语法与句式', '发现 ' + accuracyWarnings.length + ' 类待核对的形式',
      [], longSentence >= 0 ? ['第 ' + (longSentence + 1) + ' 句约 ' + sentenceWordCounts[longSentence] + ' 词，请先找出主语和谓语。'] : [],
      ['把每句主语和谓语单独读一遍，再检查单复数和时态。没有提示也可能有错误。'])
  };

  return {
    taskType: normalizedTask, promptId, scores, assessment,
    metrics: {
      wordCount, minWords, sentenceCount, paragraphCount, avgSentenceLength, sentenceLengthStdDev,
      lexicalDiversity, academicWordCount, academicRatioPercent, academicWordsFound, discourseMarkersFound,
      grammarStructuresFound, grammarStructuresMissing
    },
    dimensions, upgradeSuggestions, accuracyWarnings, repeatedWords,
    nextStepActionPlan: issues.slice(0, 5).map(i => i.action)
  };
}

module.exports = {
  analyzeWriting,
  roundToHalf,
  BUILTIN_AWL_WORDS,
  BUILTIN_CHINGLISH_RULES
};

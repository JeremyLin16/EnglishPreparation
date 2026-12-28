/* Writing: genre guides, Cambridge-style prompts (original) and model answers.
   B2 First: 140–190 words. C1 Advanced: 220–260 words. Prompt ids are stored in S.essays — append only. */
const GENRES = {
  essay: { name: '议论文 Essay', en: 'Essay',
    structure: [
      '① 开头（2–3 句）：用自己的话改写题目，说明你要讨论什么，可以先亮明立场。',
      '② 主体段 1：一个要点 + 理由 + 具体例子。',
      '③ 主体段 2：第二个要点 + 理由 + 例子。B2 必须写满题目给的 2 点 + 1 个你自己的观点。',
      '④ C1：只从 3 个方法里选 2 个深入讨论，并比较哪一个更重要 / 更有效。可以引用讨论里的观点，但要换成自己的话。',
      '⑤ 结论：总结、重申立场。不要在结论里加新论点。',
    ],
    phrases: ['It is often argued that…', 'There is no doubt that…', 'One of the main advantages of… is that…', 'On the other hand,…', 'Furthermore,…', 'What is more,…', 'For instance,…', 'This is mainly because…', 'As a result,…', 'Although it is true that…,', 'Nevertheless,…', 'In my view,…', 'It could be argued that…', 'Weighing up both methods,…', 'All things considered,…', 'To sum up,…'] },
  email: { name: '邮件 Email', en: 'Email / Letter',
    structure: [
      '称呼：朋友 Hi Sam, / 正式 Dear Mr Davies,',
      '第一段：感谢来信 / 说明写信目的。',
      '中间 2–3 段：逐个回答对方的问题，一个问题一段。漏答 = 扣内容分。',
      '结尾：一句收尾（期待回复 / 有问题再问）+ 落款。朋友 Best wishes, / 正式 Kind regards, Yours sincerely,',
    ],
    phrases: ['Thanks for your email – it was great to hear from you!', 'I’m writing to…', 'You asked me about…', 'As for…,', 'If I were you, I’d…', 'Why don’t you…', 'Another thing you might enjoy is…', 'Make sure you…', 'I would be grateful if you could…', 'Let me know if you need anything else.', 'I’m looking forward to hearing from you.', 'Best wishes,', 'Kind regards,'] },
  article: { name: '文章 Article', en: 'Article',
    structure: [
      '标题：短、有意思，可以是一个问题。',
      '开头：用问题、惊人事实或小故事吸引读者，直接用 you 跟读者说话。',
      '主体 2–3 段：回答题目里的每个问题，加个人经历和细节。',
      '结尾：总结 + 给读者一个建议或反问。语气可以轻松，但不要太口语。',
    ],
    phrases: ['Have you ever wondered…?', 'Imagine…', 'Believe it or not,…', 'Let me tell you about…', 'What I love most about it is…', 'The best thing is that…', 'Not only… but also…', 'To be honest,…', 'If you ask me,…', 'So, what are you waiting for?', 'Why not give it a try?'] },
  review: { name: '评论 Review', en: 'Review',
    structure: [
      '标题：名字 + 一句评价。',
      '开头：介绍对象（是什么、在哪里、谁做的），以及你为什么去 / 看 / 用。',
      '主体：描述 + 优点 + 缺点，每一点都给具体例子。',
      '结尾：推荐或不推荐，说明适合什么人。C1 要有更深的评价（价值、影响），不只是好不好。',
    ],
    phrases: ['…is set in…', 'What makes it stand out is…', 'One of the highlights is…', 'I was particularly impressed by…', 'The only drawback is that…', 'It falls short when it comes to…', 'It is well worth…', 'I would highly recommend it to anyone who…', 'If you are looking for…, look no further.', 'On the whole,…'] },
  report: { name: '报告 Report', en: 'Report',
    structure: [
      '标题 + 小标题（Introduction / 每个主题一个小标题 / Recommendations）。',
      'Introduction：报告的目的 + 信息来源（问卷、采访、自己的经历）。',
      '主体：每个小标题一段，客观陈述发现，可以用要点。',
      'Recommendations / Conclusion：具体建议 + 理由。语气正式，不用缩写。',
    ],
    phrases: ['The aim of this report is to…', 'This report is based on…', 'According to the students I spoke to,…', 'The majority of…', 'It was found that…', 'A significant number of…', 'On the positive side,…', 'However, there is room for improvement in…', 'It is recommended that…', 'I would therefore suggest that…', 'In conclusion,…'] },
  proposal: { name: '建议书 Proposal', en: 'Proposal',
    structure: [
      '标题 + 小标题，读者是领导 / 委员会，语气正式、有说服力。',
      'Introduction：这份建议书的目的。',
      '现状 / 问题：简短说明为什么需要改变。',
      '建议：每个建议一段，说明具体怎么做、谁来做。',
      '预期好处 + 结尾：说服对方采纳。和 report 的区别：report 讲「现在怎样」，proposal 讲「将来应该怎样」。',
    ],
    phrases: ['The purpose of this proposal is to…', 'At present,…', 'I propose that…', 'One option would be to…', 'It would be advisable to…', 'This could be achieved by…', 'The main benefit of this would be…', 'Not only would this…, but it would also…', 'In the long term,…', 'I am confident that…', 'I trust that the committee will…'] },
  letter: { name: '正式信 Letter', en: 'Letter',
    structure: [
      '称呼：不知道名字 Dear Sir or Madam, / 知道名字 Dear Ms Rivera,',
      '第一段：写信目的（回应什么 / 推荐谁 / 投诉什么）。',
      '主体 2–3 段：论点 + 例子；推荐信则写能力、性格、具体事例。',
      '结尾段：希望对方做什么。',
      '落款：Yours faithfully,（不知道名字）/ Yours sincerely,（知道名字）+ 全名。',
    ],
    phrases: ['I am writing in response to…', 'I am writing to express my concern about…', 'I have known… for…', 'I would like to draw your attention to…', 'It is my firm belief that…', 'While I appreciate that…,', 'I would therefore urge you to…', 'I have no hesitation in recommending…', 'I would be grateful if you could…', 'Yours faithfully,', 'Yours sincerely,'] },
};

const WRITING = {
  prompts: [
    /* ---------- B2 First · Part 1 essays ---------- */
    { id: 'b2e01', g: 'essay', lv: 'B2', part: 1, title: '去国外学习或工作一年',
      task: 'In your English class you have been talking about young people spending time abroad. Now your English teacher has asked you to write an essay.\nWrite an essay using all the notes and giving reasons for your point of view.\n\nShould every young person spend a year studying or working in another country?',
      notes: ['future career', 'language and culture', '(your own idea)'] },
    { id: 'b2e02', g: 'essay', lv: 'B2', part: 1, title: '科技让生活更复杂了吗',
      task: 'In your English class you have been talking about technology. Now your English teacher has asked you to write an essay.\nWrite an essay using all the notes and giving reasons for your point of view.\n\nSome people say that technology has made our lives more complicated, not easier. Do you agree?',
      notes: ['communication', 'work and study', '(your own idea)'] },
    { id: 'b2e03', g: 'essay', lv: 'B2', part: 1, title: '市中心禁止汽车',
      task: 'In your English class you have been talking about life in cities. Now your English teacher has asked you to write an essay.\nWrite an essay using all the notes and giving reasons for your point of view.\n\nShould cars be banned from city centres?',
      notes: ['the environment', 'shops and businesses', '(your own idea)'] },
    { id: 'b2e04', g: 'essay', lv: 'B2', part: 1, title: '在线学习 vs 课堂学习',
      task: 'In your English class you have been talking about education. Now your English teacher has asked you to write an essay.\nWrite an essay using all the notes and giving reasons for your point of view.\n\nIs learning online as effective as learning in a classroom?',
      notes: ['motivation', 'flexibility', '(your own idea)'] },
    { id: 'b2e05', g: 'essay', lv: 'B2', part: 1, title: '大学应该免费吗',
      task: 'In your English class you have been talking about universities. Now your English teacher has asked you to write an essay.\nWrite an essay using all the notes and giving reasons for your point of view.\n\nShould university education be free for everyone?',
      notes: ['equal opportunities', 'the cost to taxpayers', '(your own idea)'] },
    { id: 'b2e06', g: 'essay', lv: 'B2', part: 1, title: '名人对年轻人的影响',
      task: 'In your English class you have been talking about famous people. Now your English teacher has asked you to write an essay.\nWrite an essay using all the notes and giving reasons for your point of view.\n\nDo celebrities have a positive influence on young people?',
      notes: ['role models', 'lifestyle and spending', '(your own idea)'] },
    { id: 'b2e07', g: 'essay', lv: 'B2', part: 1, title: '少数好友还是很多朋友',
      task: 'In your English class you have been talking about friendship. Now your English teacher has asked you to write an essay.\nWrite an essay using all the notes and giving reasons for your point of view.\n\nIs it better to have a few close friends or a large number of friends?',
      notes: ['support in difficult times', 'social life', '(your own idea)'] },
    { id: 'b2e08', g: 'essay', lv: 'B2', part: 1, title: '少吃肉',
      task: 'In your English class you have been talking about food and the environment. Now your English teacher has asked you to write an essay.\nWrite an essay using all the notes and giving reasons for your point of view.\n\nShould people be encouraged to eat less meat?',
      notes: ['health', 'the environment', '(your own idea)'] },

    /* ---------- B2 First · Part 2 ---------- */
    { id: 'b2m01', g: 'email', lv: 'B2', part: 2, title: '朋友想来你的城市上语言课',
      task: 'You have received an email from your English-speaking friend, Sam:\n“I’m thinking of spending a month in your city next summer to do a Spanish course. When is the best time to come? What should I see and do in my free time? And is it easy to find somewhere to stay?”\nWrite your email.', notes: [] },
    { id: 'b2m02', g: 'email', lv: 'B2', part: 2, title: '申请国际夏令营工作',
      task: 'You see this advertisement on an international website:\n“Helpers wanted – International Summer Camp. We are looking for friendly young people to help run activities for 10–14-year-olds from around the world. Tell us which languages you speak, what experience you have with children and why you would be a good helper.”\nWrite your email to the camp director, Ms Rivera.', notes: [] },
    { id: 'b2a01', g: 'article', lv: 'B2', part: 2, title: '一个改变了你生活的 App',
      task: 'You see this announcement on an English-language website:\n“Articles wanted: The app that changed my life. Tell us about an app or piece of technology that has made a real difference to your daily life. How do you use it? Would you recommend it to other people? The best articles will be published next month.”\nWrite your article.', notes: [] },
    { id: 'b2a02', g: 'article', lv: 'B2', part: 2, title: '你所在城市最适合放松的地方',
      task: 'You see this announcement in an international students’ magazine:\n“Where do you go to relax? Tell us about your favourite place to relax in the town or city where you live. What is it like? Why does it help you to relax? We will publish the most interesting articles.”\nWrite your article.', notes: [] },
    { id: 'b2r01', g: 'review', lv: 'B2', part: 2, title: '一个让你学到东西的播客或频道',
      task: 'You see this announcement on a website for English learners:\n“Reviews wanted: we are looking for reviews of podcasts or YouTube channels that have taught you something useful. What is it about? What did you learn from it? Who would you recommend it to?”\nWrite your review.', notes: [] },
    { id: 'b2r02', g: 'review', lv: 'B2', part: 2, title: '学生性价比餐厅 / 咖啡馆',
      task: 'You see this announcement on an international students’ website:\n“Good food on a student budget! Write a review of a café or restaurant in your area that is popular with students. Describe the food, the atmosphere and the prices, and say whether you would recommend it.”\nWrite your review.', notes: [] },
    { id: 'b2p01', g: 'report', lv: 'B2', part: 2, title: '学校设施改进报告',
      task: 'The director of your college wants to improve the facilities for students. She has asked you to write a report. In your report, you should describe the facilities that students use most, explain which ones need improving and recommend how the money should be spent.\nWrite your report.', notes: [] },
    { id: 'b2p02', g: 'report', lv: 'B2', part: 2, title: '给国际学生的交通报告',
      task: 'An international student organisation wants to help new students get around your city. You have been asked to write a report on public transport. Describe the main types of transport available, say which are the most useful for students and give some advice about saving money.\nWrite your report.', notes: [] },

    /* ---------- C1 Advanced · Part 1 essays ---------- */
    { id: 'c1e01', g: 'essay', lv: 'C1', part: 1, title: '政府如何鼓励健康生活',
      task: 'Your class has attended a panel discussion on what governments can do to encourage people to live more healthily. You have made the notes below.\n\nWays governments could encourage healthier lifestyles:\n• taxes on unhealthy food\n• free sports facilities\n• education campaigns\n\nSome opinions expressed in the discussion:\n“People don’t change their habits just because something costs a bit more.”\n“If the gym were free, I’d definitely go more often.”\n“Most people already know what is healthy – that isn’t the problem.”\n\nWrite an essay discussing two of the ways in your notes. You should explain which way you think would be more effective, giving reasons in support of your answer. You may, if you wish, make use of the opinions expressed in the discussion, but you should use your own words as far as possible.',
      notes: ['taxes on unhealthy food', 'free sports facilities', 'education campaigns'] },
    { id: 'c1e02', g: 'essay', lv: 'C1', part: 1, title: '减少旅游业对城市的影响',
      task: 'Your class has watched a documentary about the impact of mass tourism on popular cities. You have made the notes below.\n\nWays to reduce the negative impact of tourism:\n• limiting visitor numbers\n• tourist taxes\n• promoting less famous destinations\n\nSome opinions expressed in the documentary:\n“Residents are being priced out of their own neighbourhoods.”\n“A small tax won’t stop anyone who has already paid for a flight.”\n“There are beautiful towns nobody has heard of.”\n\nWrite an essay discussing two of the ways in your notes. You should explain which way you think would be more effective, giving reasons in support of your answer. You may, if you wish, make use of the opinions expressed in the documentary, but you should use your own words as far as possible.',
      notes: ['limiting visitor numbers', 'tourist taxes', 'promoting less famous destinations'] },
    { id: 'c1e03', g: 'essay', lv: 'C1', part: 1, title: '大学如何帮学生做好工作准备',
      task: 'Your class has had a discussion about how universities can prepare students for the world of work. You have made the notes below.\n\nHow universities could prepare students for work:\n• compulsory internships\n• courses in communication and teamwork\n• links with local employers\n\nSome opinions expressed in the discussion:\n“You learn more in three months at a company than in a year of lectures.”\n“Employers keep saying graduates can’t work in teams.”\n“Universities should focus on knowledge, not on job training.”\n\nWrite an essay discussing two of the ways in your notes. You should explain which way you think would be more important, giving reasons in support of your answer. You may, if you wish, make use of the opinions expressed in the discussion, but you should use your own words as far as possible.',
      notes: ['compulsory internships', 'courses in communication and teamwork', 'links with local employers'] },
    { id: 'c1e04', g: 'essay', lv: 'C1', part: 1, title: '让城市更环保',
      task: 'Your class has attended a lecture on how cities can become more environmentally friendly. You have made the notes below.\n\nWays to make cities greener:\n• better public transport\n• more green spaces\n• stricter rules on waste and recycling\n\nSome opinions expressed in the lecture:\n“People will only leave their cars at home if the alternative is faster.”\n“Parks make cities cooler in summer as well as more pleasant.”\n“Rules don’t work unless they are enforced.”\n\nWrite an essay discussing two of the ways in your notes. You should explain which way you think would be more effective, giving reasons in support of your answer. You may, if you wish, make use of the opinions expressed in the lecture, but you should use your own words as far as possible.',
      notes: ['better public transport', 'more green spaces', 'stricter rules on waste and recycling'] },
    { id: 'c1e05', g: 'essay', lv: 'C1', part: 1, title: '减少年轻人的屏幕时间',
      task: 'Your class has had a discussion about the amount of time young people spend looking at screens. You have made the notes below.\n\nWays to reduce screen time:\n• rules at school\n• parental controls\n• awareness campaigns\n\nSome opinions expressed in the discussion:\n“Banning phones at school just moves the problem to the evening.”\n“Teenagers always find a way around parental controls.”\n“Most young people don’t realise how many hours they spend online.”\n\nWrite an essay discussing two of the ways in your notes. You should explain which way you think would be more effective, giving reasons in support of your answer. You may, if you wish, make use of the opinions expressed in the discussion, but you should use your own words as far as possible.',
      notes: ['rules at school', 'parental controls', 'awareness campaigns'] },

    /* ---------- C1 Advanced · Part 2 ---------- */
    { id: 'c1pr01', g: 'proposal', lv: 'C1', part: 2, title: '让校园更环保的建议书',
      task: 'The university where you study wants to make the campus more environmentally friendly and has invited students to send in proposals. In your proposal, you should briefly describe the current situation, suggest two or three changes that could be made, and explain how students could be encouraged to take part.\nWrite your proposal.', notes: [] },
    { id: 'c1pr02', g: 'proposal', lv: 'C1', part: 2, title: '为本地年轻人设施申请资金',
      task: 'Your local council has some money available to improve facilities for young people in your area. You decide to send in a proposal. In your proposal, you should explain what facilities are lacking at the moment, describe how you would spend the money, and say how young people and the wider community would benefit.\nWrite your proposal.', notes: [] },
    { id: 'c1rp01', g: 'report', lv: 'C1', part: 2, title: '语言交换项目评估报告',
      task: 'You recently took part in a language exchange programme organised by your university, in which students meet regularly to practise each other’s languages. The organisers have asked you to write a report. In your report, you should evaluate how well the programme worked, explain what participants found most and least useful, and recommend changes for next year.\nWrite your report.', notes: [] },
    { id: 'c1rp02', g: 'report', lv: 'C1', part: 2, title: '大学图书馆与自习空间',
      task: 'The student council at your university is reviewing study spaces on campus. You have been asked to write a report. In your report, you should describe how the library and other study areas are used at different times of the year, identify the main problems students face, and recommend improvements, explaining how they would help.\nWrite your report.', notes: [] },
    { id: 'c1rv01', g: 'review', lv: 'C1', part: 2, title: '一个改变你看法的作品',
      task: 'A cultural website has asked readers to send in reviews of a book, film or documentary that changed the way they think about an important issue. In your review, you should briefly describe the work, explain how it changed your thinking and evaluate whether it would have the same effect on other people.\nWrite your review.', notes: [] },
    { id: 'c1rv02', g: 'review', lv: 'C1', part: 2, title: '评价一门在线课程',
      task: 'An education website is collecting reviews of online courses. Write a review of an online course you have taken. You should describe what the course covered and how it was delivered, evaluate its strengths and weaknesses, and say what kind of learner it would suit best.\nWrite your review.', notes: [] },
    { id: 'c1l01', g: 'letter', lv: 'C1', part: 2, title: '写给报纸编辑：公园改建酒店',
      task: 'You have read an article in a local English-language newspaper about a plan to build a hotel on part of a popular park in your city. Write a letter to the editor. In your letter, you should explain why the park is important to local people, outline the likely effects of the plan and suggest an alternative solution.\nWrite your letter.', notes: [] },
    { id: 'c1l02', g: 'letter', lv: 'C1', part: 2, title: '为朋友写推荐信',
      task: 'A friend of yours has applied for a job as a guide with a company that organises cultural tours for international visitors. The company has asked you to write a reference. In your letter, you should describe how long and in what way you have known your friend, comment on their personal qualities and relevant skills, and explain why they would be suitable for the job.\nWrite your letter to Mr Grant, the manager.', notes: [] },
    /* ---------- added for the 30-minute plan: one piece of writing a week until the exam ---------- */
    { id: 'b2e09', g: 'essay', lv: 'B2', part: 1, title: '住城市还是住乡下',
      task: 'In your English class you have been talking about where people choose to live. Now your English teacher has asked you to write an essay.\nWrite an essay using all the notes and giving reasons for your point of view.\n\nIs it better to live in a city or in the countryside?', notes: ['things to do', 'health', '(your own idea)'] },
    { id: 'b2e10', g: 'essay', lv: 'B2', part: 1, title: '考试能看出学了什么吗',
      task: 'In your English class you have been talking about school and university. Now your English teacher has asked you to write an essay.\nWrite an essay using all the notes and giving reasons for your point of view.\n\nSome people say that exams are not a good way of finding out what students know. Do you agree?', notes: ['stress', 'preparing for real life', '(your own idea)'] },
    { id: 'b2e11', g: 'essay', lv: 'B2', part: 1, title: '中学生该不该打工',
      task: 'In your English class you have been talking about young people and work. Now your English teacher has asked you to write an essay.\nWrite an essay using all the notes and giving reasons for your point of view.\n\nIs it a good idea for teenagers to have a part-time job while they are still at school?', notes: ['money', 'school work', '(your own idea)'] },
    { id: 'b2e12', g: 'essay', lv: 'B2', part: 1, title: '动物园该不该关',
      task: 'In your English class you have been talking about animals. Now your English teacher has asked you to write an essay.\nWrite an essay using all the notes and giving reasons for your point of view.\n\nIs it wrong to keep animals in zoos?', notes: ['protecting rare animals', 'education', '(your own idea)'] },
    { id: 'b2e13', g: 'essay', lv: 'B2', part: 1, title: '纸质书会消失吗',
      task: 'In your English class you have been talking about reading. Now your English teacher has asked you to write an essay.\nWrite an essay using all the notes and giving reasons for your point of view.\n\nSome people think that printed books will soon disappear. Do you agree?', notes: ['convenience', 'the pleasure of reading', '(your own idea)'] },
    { id: 'b2m03', g: 'email', lv: 'B2', part: 2, title: '朋友要来你的国家留学',
      task: 'You have received an email from your English-speaking friend, Alex:\n“I’ve got some news: I’m moving to your country in September to study! I’m excited, but I’m a bit worried about making friends. How do people of our age usually meet? What should I do to learn the language quickly? And what should I bring with me?”\nWrite your email.', notes: [] },
    { id: 'b2m04', g: 'email', lv: 'B2', part: 2, title: '老师问班级出游的建议',
      task: 'You have received an email from your English teacher, Mrs Brown:\n“As you know, our course finishes next month, and I’d like to organise a day out for the class. Do you think we should go to the mountains or visit a museum in the city? What could we do there? And how could we make sure that everyone speaks English during the day?”\nWrite your email.', notes: [] },
    { id: 'b2a03', g: 'article', lv: 'B2', part: 2, title: '每个人都该学的一项本领',
      task: 'You see this announcement on an English-language website:\n“Articles wanted: A skill that everyone should learn. What skill do you think everybody should have? Why is it useful? How can people start learning it? We will publish the best articles on our website.”\nWrite your article.', notes: [] },
    { id: 'b2r03', g: 'review', lv: 'B2', part: 2, title: '一部适合学英语的电影或剧集',
      task: 'You see this announcement on a website for English learners:\n“Reviews wanted: films and series that are good for your English. Write a review of a film or series that you have watched in English. What is it about? How difficult is the language? Would you recommend it to other learners?”\nWrite your review.', notes: [] },
    { id: 'b2p03', g: 'report', lv: 'B2', part: 2, title: '本地节日活动报告',
      task: 'The tourist office in your area wants to attract more visitors to a local festival or event. You have been asked to write a report. In your report, you should describe the event, say what visitors enjoy most and suggest how it could be improved.\nWrite your report.', notes: [] },
    { id: 'c1e06', g: 'essay', lv: 'C1', part: 1, title: '帮助孤独的老人',
      task: 'Your class has listened to a radio discussion about how cities can help older people who feel lonely. You have made the notes below.\n\nWays to help older people who feel lonely:\n• community centres\n• homes shared with students\n• regular visits by volunteers\n\nSome opinions expressed in the discussion:\n“A centre is no use to somebody who can’t manage the stairs.”\n“Students need cheap rooms, and older people have empty ones.”\n“One visit a week is better than nothing, but not by much.”\n\nWrite an essay discussing two of the ways in your notes. You should explain which way you think would be more effective, giving reasons in support of your answer. You may, if you wish, make use of the opinions expressed in the discussion, but you should use your own words as far as possible.', notes: ['community centres', 'homes shared with students', 'regular visits by volunteers'] },
    { id: 'c1e07', g: 'essay', lv: 'C1', part: 1, title: '减少工作压力',
      task: 'Your class has watched a television debate about what companies can do to reduce stress at work. You have made the notes below.\n\nWays companies could reduce stress:\n• flexible working hours\n• no messages outside working hours\n• training for managers\n\nSome opinions expressed in the debate:\n“If I could start at ten, half my problems would disappear.”\n“My phone buzzes all evening, so I never really stop working.”\n“People don’t leave bad jobs. They leave bad bosses.”\n\nWrite an essay discussing two of the ways in your notes. You should explain which way you think would be more effective, giving reasons in support of your answer. You may, if you wish, make use of the opinions expressed in the debate, but you should use your own words as far as possible.', notes: ['flexible working hours', 'no messages outside working hours', 'training for managers'] },
    { id: 'c1e08', g: 'essay', lv: 'C1', part: 1, title: '留住传统手艺',
      task: 'Your class has visited an exhibition of traditional crafts, such as pottery, weaving and furniture making. You have made the notes below.\n\nWays to keep traditional crafts alive:\n• lessons in schools\n• money for young people who want to learn a craft\n• help with selling products online\n\nSome opinions expressed by other visitors:\n“My children had never held a hammer before today.”\n“Nobody can afford to spend three years learning a craft without a wage.”\n“People would buy these things if they knew where to find them.”\n\nWrite an essay discussing two of the ways in your notes. You should explain which way you think would be more effective, giving reasons in support of your answer. You may, if you wish, make use of the opinions expressed by the visitors, but you should use your own words as far as possible.', notes: ['lessons in schools', 'money for young people who want to learn a craft', 'help with selling products online'] },
  ],

  models: {
    b2e01: `More and more young people choose to spend a year abroad before they start working. In my opinion, it is a great opportunity, although it may not be the right choice for everyone.
Firstly, a year abroad can make a real difference to your career. Employers value people who have lived abroad because it shows that they are independent and adaptable. For instance, a friend of mine got her first job partly because she had worked in Ireland for a year.
Secondly, there is no better way to learn a language and understand a different culture. When you have to speak a foreign language every day, you improve much faster than in a classroom. What is more, you start to see your own country from a new point of view.
On the other hand, living abroad can be expensive, and not every family can afford it. This is why governments and universities should offer more grants.
To sum up, I think every young person should have the chance to spend a year abroad, as long as there is financial help for those who need it.`,
    b2e03: `Many cities around the world have started closing their centres to traffic. Although some people are against the idea, I believe that banning cars from city centres would make them better places to live.
The most obvious advantage is the environment. Cars are one of the main sources of air pollution and noise in cities. If they were banned, the air would be cleaner and people could walk or cycle safely. In Barcelona, for example, streets that were closed to cars are now full of children playing.
However, some shop owners are worried that customers will stop coming if they cannot drive and park nearby. This is an understandable concern, but studies show that people who walk past shops actually visit them more often than people who drive.
Another important point is that a car-free centre is only possible if public transport is good enough. Cities would need more buses, trams and bike lanes before introducing a ban.
All things considered, I am in favour of banning cars from city centres, as long as there are reliable alternatives for everyone, including elderly and disabled people.`,
    b2m01: `Hi Sam,
Thanks for your email – it’s great news that you’re thinking of coming to Barcelona! I’m sure you’ll love it.
You asked me about the best time to come. If I were you, I’d avoid August, because it gets really hot and the city is full of tourists. June or September would be much better, as the weather is still warm and the beaches are less crowded.
As for your free time, there’s so much to do! You should definitely see the Sagrada Família, but make sure you book your tickets online in advance. I’d also recommend walking around the Gràcia neighbourhood, which has lovely squares and cheap cafés. And of course, you can always go to the beach after class.
Finding somewhere to stay can be a bit difficult, to be honest. Rooms in shared flats are quite expensive, so it might be a good idea to ask your language school if they can arrange a host family for you.
Let me know when you’ve decided, and we can meet up!
Best wishes,
Mei`,
    b2a01: `The app that gave me back my mornings
Have you ever reached the end of the day and wondered where all the time went? That used to happen to me all the time – until I started using a simple habit-tracking app.
The idea is very straightforward. You choose a few small habits, such as reading for ten minutes or going to bed before midnight, and every time you do one, you tick it off. The app shows your progress as a chain of days, and believe it or not, you really don’t want to break the chain!
I use it mainly for studying English on the metro. Before, I used to spend my journey scrolling through social media without even noticing. Now, those twenty minutes are the most productive part of my day, and I can actually see my progress.
Would I recommend it? Absolutely, but with one piece of advice: start small. If you try to change everything at once, you will probably give up after a week.
So, what are you waiting for? Download a habit tracker and give it a try – your future self will thank you.`,
    b2r01: `6 Minute English – big lessons in a small package
If you need a podcast that fits into a busy life, look no further than the BBC’s 6 Minute English.
As the name suggests, each episode lasts only about six minutes. Two presenters chat about an interesting topic, such as why we procrastinate or whether robots will take our jobs, and along the way they teach six useful words or expressions. At the end, they go over the vocabulary again, which really helps you remember it.
What makes it stand out is that the conversations sound natural, even though the language is carefully chosen. I have learned dozens of useful phrases from it, like “a double-edged sword”, and I have even used some of them in my essays.
The only drawback is that the presenters speak a little slowly, so advanced learners might find it too easy. However, every episode has a transcript online, which is perfect for checking words you missed.
On the whole, I would highly recommend it to intermediate learners who want to improve their listening on the way to school or work.`,
    b2p01: `Improving student facilities
Introduction
The aim of this report is to describe the facilities that students use most, identify those that need improving and suggest how the money could be spent. It is based on a short survey of thirty students.
The most popular facilities
According to the survey, the library and the computer rooms are by far the most popular facilities. Most students use them every day, especially during the exam period. The cafeteria is also very popular at lunchtime.
Areas for improvement
Although the library is well equipped, it is often so crowded that students cannot find a seat. In addition, many students complained that the Wi-Fi in the computer rooms is too slow. Finally, the cafeteria offers very few healthy options.
Recommendations
I would suggest that most of the money should be spent on creating a new study area with more desks and power sockets. It would also be a good idea to upgrade the Wi-Fi network. If any money is left, the cafeteria could add more salads and fresh fruit to its menu.`,
    c1e01: `Governments around the world are facing rising rates of obesity and heart disease, and many are looking for ways to persuade people to adopt healthier habits. Two of the most frequently discussed approaches are taxing unhealthy food and providing free sports facilities.
Taxing products high in sugar or fat has the advantage of being relatively simple to introduce, and it can raise money for public health services. Moreover, there is evidence that such taxes encourage manufacturers to reduce the sugar content of their products. Critics argue, however, that a small increase in price is unlikely to change deeply ingrained habits, and that these taxes hit people on low incomes hardest, since they spend a larger proportion of their income on food.
Free sports facilities, by contrast, aim to remove a barrier rather than create one. For many people, especially young people and families, the cost of a gym membership or sports club is a genuine obstacle. Opening sports centres and outdoor facilities to everyone free of charge could make regular exercise part of daily life, and it would also bring communities together.
In my view, free sports facilities would be the more effective of the two measures. While taxes may discourage certain products, they do little to create positive habits, and they can easily be perceived as a punishment. Making exercise accessible and enjoyable, on the other hand, encourages people to change their behaviour voluntarily, which is far more likely to last. Ideally, of course, both approaches would form part of a wider strategy.`,
    c1pr01: `Proposal for a greener campus
Introduction
The purpose of this proposal is to suggest practical ways of making our campus more environmentally friendly and to outline how students could be encouraged to get involved.
The current situation
Although the university has made some progress, such as installing recycling bins in every building, a great deal of energy and material is still wasted. Lights and air conditioning are frequently left on in empty classrooms, and the cafeteria relies heavily on single-use plastic.
Recommendations
Firstly, I propose that motion sensors be installed in classrooms and corridors so that lights switch off automatically when rooms are not in use. Although this would require an initial investment, it would pay for itself within a few years through lower energy bills.
Secondly, the cafeteria could offer a discount to anyone who brings their own cup or container. A similar scheme at other universities has dramatically reduced plastic waste.
Finally, part of the unused land behind the sports hall could be turned into a community garden, where students could grow vegetables and learn about sustainability.
Involving students
Students are far more likely to take part if they feel ownership of the project. It would therefore be advisable to set up a volunteer “green team” in each faculty and to organise a friendly competition between faculties to see which can cut its energy use the most.
Conclusion
I am confident that these relatively simple measures would make a real difference, both to the environment and to the university’s reputation.`,
    c1rp01: `Language Exchange Programme: evaluation and recommendations
Introduction
This report evaluates the language exchange programme that ran this year, outlines participants’ views and makes recommendations for next year. It is based on my own experience and on informal interviews with twelve other participants.
How well the programme worked
Overall, the programme was a considerable success. Most participants attended regularly and felt that their speaking confidence had improved noticeably. The weekly format, in which each pair spent half an hour speaking each language, was generally considered fair and easy to follow.
Most useful aspects
The aspect that participants valued most was the opportunity to practise informal, everyday language that is rarely taught in class. Several people also mentioned that they had made genuine friendships, which made them more motivated to keep attending.
Least useful aspects
On the other hand, a number of participants felt that conversations tended to become repetitive after the first few weeks. Some pairs also found it difficult to arrange meetings, as no rooms were reserved for the programme.
Recommendations
I would therefore recommend that the organisers provide a short list of discussion topics for each week, which pairs could use if they ran out of ideas. It would also be advisable to book a room on campus at fixed times, so that meetings are easier to arrange. Finally, a social event at the start of the programme would help participants find partners with similar interests.
Conclusion
With these relatively minor changes, I am convinced that next year’s programme could be even more successful.`,
    c1l02: `Dear Mr Grant,
I am writing to recommend Marta López, who has applied for the position of tour guide with your company. I have known Marta for four years, first as a classmate at university and later as a colleague, when we both volunteered at the welcome office for international students.
Marta has an outstanding ability to communicate with people from different backgrounds. At the welcome office, she was often the person new students asked for, as she managed to make everyone feel at ease, even those who spoke very little Spanish or English. She is fluent in both languages and also speaks good French, which I am sure would be a considerable advantage in your line of work.
In addition, Marta is extremely well organised and remains calm under pressure. During the busiest weeks of the year, she was responsible for planning guided walks for groups of up to thirty students. Not only did these walks run smoothly, but they were also full of fascinating stories about the history of the city, which she had researched herself.
I should also mention her enthusiasm for culture and history. Marta reads widely, visits museums whenever she can and has a real gift for bringing the past to life, qualities which I believe are essential for a good guide.
For all these reasons, I have no hesitation in recommending Marta for this position. I am confident that she would be a valuable member of your team. Please contact me if you require any further information.
Yours sincerely,
Mei Chen`,
    b2e02: `Twenty years ago, people wrote letters, looked things up in books and got lost without a map. Today a phone does all of this for us. Nevertheless, many people feel that technology has made life more complicated, and I partly agree with them.
When it comes to communication, there is no doubt that technology has helped us. We can talk to relatives on the other side of the world for free. On the other hand, we now receive so many messages that it is difficult to answer them all, and friends may be offended if we do not reply within minutes.
The situation at work and at school is similar. Finding information has never been easier, and many tasks take less time than they used to. However, because we can be reached anywhere, the working day never really ends.
Finally, technology gives us too many choices. Even buying a kettle can mean reading a hundred reviews, which is hardly a simpler way to live.
In conclusion, technology itself is not the problem. Life becomes complicated when we let our devices decide how we spend our time.`,
    b2e04: `Online courses have become a normal part of education. Some people believe that they can replace traditional lessons, but I am not convinced that this is true for everyone.
The greatest strength of online learning is its flexibility. Students can watch a lesson whenever they like, stop it when they are tired and repeat the parts they did not understand. This is particularly useful for people who have a job or live far from a college.
Motivation, however, is a different matter. In a classroom, a teacher notices when you are not paying attention, and your classmates expect you to turn up. At home, nobody knows if you are looking at your phone. It is not surprising that so many people never finish the online courses they start.
It should be remembered that we learn a great deal from each other. Discussions and group work help us to remember what we have studied, and they are hard to recreate on a screen.
To sum up, online learning can be just as effective for people with strong self-discipline, but most students need a classroom, at least for part of the week.`,
    b2e05: `In some European countries, university students pay nothing at all, while in others they leave with enormous debts. In my opinion, university education should be free, although not without conditions.
The strongest argument is that free education gives everyone an equal opportunity. If courses are expensive, talented young people from poorer families may decide not to apply, and the whole of society loses a future doctor or engineer.
Of course, nothing is really free, because somebody has to pay. Critics say that it is unfair to ask taxpayers who never went to university to pay for those who did. This is a reasonable point, but graduates usually earn more and therefore pay more tax later.
What worries me more is that some students might not take their studies seriously if they did not have to pay. For this reason, I would offer free places only to students who pass their exams each year.
All things considered, I believe that free universities are an investment rather than a cost, as long as students are expected to work hard in return.`,
    b2e06: `Turn on your phone and you will probably see a famous face within seconds. Whether we like it or not, celebrities influence the way young people think and behave, and I believe that this influence can be both good and bad.
On the positive side, some celebrities are excellent role models. Many athletes, for example, come from poor families and have succeeded through years of hard work. When they talk openly about their failures, they teach young people not to give up.
When it comes to lifestyle, however, the picture is less positive. On social media we see only expensive clothes, perfect bodies and private planes. As a result, some teenagers feel unhappy with their own lives, or spend money they do not have on products that a star has been paid to advertise.
In addition, we should not forget that parents, teachers and friends still have far more influence than any singer.
To conclude, famous people can inspire us, but young people need to learn that what they see online is only part of the truth.`,
    b2e07: `Some people have a thousand friends online but nobody to call when their car breaks down. This raises the question of how many friends we really need. Personally, I would choose a few close friends every time.
The main reason is that close friends support us when life is difficult. When my grandfather was ill last year, most people I knew sent me a short message. Two friends came to my house, cooked dinner and stayed until midnight. I will never forget that.
It is true that a large group of friends makes our social life more interesting. There is always somebody who is free on a Saturday night, and we meet people with different hobbies and opinions.
However, friendship takes time. We all have the same twenty-four hours a day, and if we divide them between fifty people, nobody gets very much. We may end up knowing everyone’s name and nobody’s problems.
In conclusion, although it is fun to know a lot of people, a small number of friends who really know us is worth much more.`,
    b2e08: `Meat is an important part of many traditional dishes, and for some people a meal without it is not a real meal. Even so, I think that we should all be encouraged to eat less of it.
To begin with, eating too much meat can be bad for our health. Doctors have linked large amounts of processed meat, such as bacon and sausages, to several serious illnesses. Replacing it with beans, nuts or vegetables a few times a week is an easy way to improve our diet.
The environment would also benefit. Raising animals requires a great deal of land and water, and forests are often cut down to make space for them.
However, the way we encourage people is important. Nobody likes being told what to put on their plate, and many farmers depend on selling meat. Instead of forbidding it, restaurants and schools could offer tasty vegetarian dishes at a lower price.
In short, I do not think that everyone needs to become a vegetarian, but eating less meat would be good for both us and the planet.`,
    b2e09: `Every summer, people in cities dream of a quiet house in the country, and young people in villages dream of leaving. It seems that we always want what we have not got. If I had to choose, however, I would live in a city.
The first reason is that there is so much to do. In a city you can go to a concert, eat Korean food and learn to climb, all in the same week. In a village, the nearest cinema may be an hour away.
On the other hand, the countryside is undoubtedly better for our health. The air is cleaner, there is less noise, and people tend to spend more time outdoors.
Perhaps the most important point, though, is independence. In the country it is almost impossible to live without a car, which is a serious problem for teenagers and elderly people. In a city, everybody can get around by bus or on foot.
In conclusion, the countryside is a wonderful place for a holiday, but I believe that a city offers a fuller life, especially to the young and the old.`,
    b2e10: `For many students, the word ‘exam’ is enough to ruin a good night’s sleep. It is often said that exams do not show what we really know, and in my view there is some truth in this.
One problem is stress. Some students understand a subject perfectly but are so nervous on the day that they cannot remember anything. Their result tells us how they deal with pressure rather than what they have learned.
Another problem is that exams are very different from real life. At work, nobody asks you to sit in silence for two hours and write down dates from memory. You can look things up, ask your colleagues and correct your mistakes.
Nevertheless, exams have one great advantage: they are the same for everybody. When students are marked on projects done at home, it is impossible to know who received help from their parents or from a computer.
All things considered, I do not think that exams should disappear. The fairest solution would be to combine them with projects and presentations, so that one bad morning could not destroy a whole year’s work.`,
    b2e11: `In some countries it is normal for teenagers to work in a shop or a café on Saturdays, while in others parents would never allow it. I believe that a part-time job can teach young people a great deal, provided that certain limits are respected.
The most obvious benefit is money. Teenagers who earn their own money are able to buy what they want without asking their parents. What is more, they soon realise how many hours of work a pair of trainers costs, and they become more careful.
The main argument against part-time jobs is that they can have a bad effect on school work. A student who has finished work at midnight will not learn much in class the next morning. For this reason, I think that nobody should work more than eight hours a week during term time.
Finally, a job teaches things that school cannot, such as being polite to a rude customer or arriving on time every single week.
To sum up, I am in favour of teenagers having a job, as long as their studies come first.`,
    b2e12: `Most of us remember being taken to a zoo as a child. These days, however, more and more people feel uncomfortable when they see a lion walking up and down behind glass. Is it time to close all zoos?
Those who defend zoos point out that they protect rare animals. This is true: several species would have disappeared completely if they had not been bred in captivity and returned to the wild.
It is also claimed that zoos are educational. Seeing a real elephant may make children care about nature more than any film could. Yet I am not sure how much they learn from an animal that is bored and far from its natural home.
This brings me to my main point, which is space. Some animals, such as small reptiles, can live well in a zoo. Others, like polar bears, travel enormous distances in the wild, and no zoo can give them what they need.
In conclusion, I do not believe that all zoos are wrong, but they should keep only the animals they can really help.`,
    b2e13: `When electronic books first appeared, many experts said that paper books would be gone within ten years. They were wrong, and I am convinced that they will continue to be wrong.
It cannot be denied that electronic books are convenient. You can carry a whole library in your bag, make the letters bigger and buy a new novel in the middle of the night. For travellers and for people with poor eyesight, they are ideal.
However, reading is not only about convenience. Many people love the smell of paper, the weight of a book in their hands and the pleasure of seeing how many pages are left. A shelf full of books also tells visitors something about you, which a list of files never will.
Another point to consider is that paper helps us to concentrate. On a tablet, a message from a friend is always one second away.
For these reasons, I believe that the two kinds of book will live side by side. After all, television did not kill the radio, and nobody has thrown away their candles because of the electric light.`,
    b2m02: `Dear Ms Rivera,
I am writing to apply for the position of helper at your International Summer Camp, which I saw online.
I am twenty years old and I am studying to become a teacher. My first language is Italian, and I also speak good English and some French. As your campers come from all over the world, I believe that this would be very useful.
As for my experience with children, I have been giving maths lessons to my neighbour’s twins for two years. In addition, last summer I worked at a local sports club, where I organised games for groups of up to fifteen children. I learned how to keep everyone interested and, more importantly, how to stay calm.
I think I would be a good helper because I am patient, cheerful and full of ideas. I also play the guitar, so I would be happy to organise musical evenings.
I am available from the end of June until the beginning of September. I would be grateful if you could tell me more about the working hours.
I look forward to hearing from you.
Yours sincerely,
Paola Conti`,
    b2m03: `Hi Alex,
What fantastic news! I can’t believe you’re finally moving here. I’ve already told my sister, and she can’t wait to meet you either.
First of all, don’t worry about making friends. Most people of our age meet at university or through sports clubs, and everyone goes out on Thursday evenings. If I were you, I’d join a club in the very first week, even if you’re not very good at the sport. Nobody else is!
As for the language, the best advice I can give you is to live with local students rather than with people from home. You’ll make lots of mistakes at first, but that’s how you’ll learn. It’s also a good idea to watch the news with subtitles every day.
You don’t need to bring much, as you can buy almost everything here. Just make sure you pack a warm coat, because winters are colder than you might think. Oh, and some of your mum’s biscuits, please!
When does your plane arrive? I’ll come and pick you up from the airport.
See you soon,
Nina`,
    b2m04: `Dear Mrs Brown,
Thank you for your email. A day out is a wonderful idea, and I am sure that the whole class will be delighted.
In my opinion, the mountains would be better than a museum. We have spent the whole year sitting in a classroom, so it would be nice to be outdoors, and in a museum we would have to be quiet.
We could take the train and walk up to the lake, which is not difficult and takes about two hours. After that, we could have a picnic. If everyone brought a typical dish from their family, we would have plenty to talk about.
As for speaking English, why don’t we turn it into a game? Each person could start the day with five coins. If you hear somebody speaking another language, you get one of their coins, and the person with the most coins at the end wins a prize.
If you like, I could look up the train times and find out how much the tickets cost.
Best wishes,
Daniel`,
    b2a02: `The quietest bench in town
Imagine a garden in the middle of a noisy city that hardly anybody knows about. It sounds impossible, doesn’t it? Luckily for me, there is one just five minutes from my flat.
It belongs to the old public library. You walk in past the newspapers, go through a small glass door and suddenly the traffic disappears. There are four lemon trees, a fountain that only works on some days and six wooden benches. My favourite is the one on the left, because it gets the sun until seven in the evening.
What I love most about it is that nobody is in a hurry there. An old man comes every afternoon to do his crossword, and he always asks me for help with the difficult words. I usually bring a book, but I often don’t open it.
Why does it help me to relax? I think it is because there is nothing to buy, nothing to finish and no Wi-Fi.
So, next time you need a break, leave your phone at home and go and look for your own secret garden. Every city has one!`,
    b2a03: `Never lose a button again
What would you do if your trousers split five minutes before a job interview? This happened to my brother. He panicked. I took out a needle, and three minutes later he was on his way.
If you ask me, sewing is a skill that everybody should learn, and not just for emergencies. A shirt with a missing button usually ends up at the back of the wardrobe or, even worse, in the bin. With a needle and two minutes of your time, you can give it another five years. Not only does it save money, but it is also good for the planet.
Another thing I love about sewing is that it keeps my hands busy. After a day in front of a screen, there is nothing more relaxing.
Getting started is easier than you think. You don’t need a machine: buy some needles and thread, find a video online and practise on an old sock. My first attempts were awful, but socks never complain.
So the next time you lose a button, don’t throw the shirt away. Who knows? You might even enjoy it.`,
    b2r02: `The Blue Spoon: big plates, small prices
If you are tired of eating instant noodles in your room, it is time you discovered The Blue Spoon, a small family restaurant two streets away from the university.
The menu changes every day, but there are always three main courses to choose from, including a vegetarian one. The soups are particularly good, and the portions are so generous that I often take half of mine home. The highlight is the chocolate cake, which is made by the owner’s mother.
As for the atmosphere, don’t expect anything elegant. The chairs don’t match, the music is loud, and at lunchtime you will probably have to share a table. That is exactly what I like about it, though: I have met two of my best friends there.
A three-course lunch costs only nine euros, including bread, water and coffee. The only drawback is that they don’t accept cards, so make sure you have some cash with you.
All in all, I would highly recommend The Blue Spoon to any student who is hungry, sociable and a little short of money.`,
    b2r03: `The Great British Bake Off: English with extra sugar
Who would have thought that a programme about cakes could improve your English? The Great British Bake Off is a competition in which amateur bakers face three challenges every week in a big white tent. At the end of each episode, one of them has to go home.
What makes it stand out is how kind everybody is. The contestants help each other, and when somebody’s cake falls on the floor, the others run to save it. I don’t even like baking, but I was hooked after one episode.
As far as the language is concerned, it is ideal for intermediate learners. People explain what they are doing while they are doing it, so you can understand a lot from the pictures. You also hear many different accents. The jokes are the only difficult part, since the presenters love playing with words.
I would recommend it to anyone who finds the news boring and crime series too fast. My advice is to use English subtitles for the first few episodes. Just don’t watch it when you are hungry!`,
    b2p02: `Public transport for international students
Introduction
The aim of this report is to describe public transport in our city, say which types are the most useful for students and explain how they can save money. It is based on conversations with ten students.
Types of transport
There are three main types of public transport: the metro, buses and trams. The metro is the fastest, and on Saturdays it runs all night. Buses reach almost every neighbourhood, although they can be slow during the rush hour. There is also a public bicycle service.
The best options for students
Most of the students I spoke to use the metro every day because it stops in front of the university. Those who live near the centre prefer the bicycles, which are cheap and easy to find.
Saving money
Single tickets are expensive and should be avoided. Instead, I would recommend buying a three-month pass, which is much cheaper for people under thirty.
Conclusion
To sum up, the metro is the best choice for long distances and the bicycle for short ones. New students should buy a pass as soon as they arrive.`,
    b2p03: `The Old Town Food Festival
Introduction
The purpose of this report is to describe our annual food festival, say what visitors enjoy most and recommend some improvements. It is based on interviews with twenty visitors.
The event
The festival takes place on the second weekend of May in the old town. More than forty local restaurants sell small dishes in the street, and there are free cookery classes for children.
What visitors enjoy
Most of the visitors I spoke to said that they loved being able to try so many dishes in one afternoon. The live music on Saturday evening was also very popular, particularly among young people.
Areas for improvement
The main complaint was the long queues. Some people waited for up to forty minutes. In addition, several foreign visitors found it hard to choose because the menus had not been translated.
Recommendations
I would suggest spreading the stalls over two squares instead of one in order to reduce the queues. I would also recommend providing menus in English and French. If these changes are made, I am confident that even more visitors will come.`,
    c1e02: `Few industries transform a city as quickly as tourism. While visitors bring income and employment, they also bring crowds, noise and rising rents, and many destinations are now looking for ways to limit the damage. Two of the measures most often proposed are taxing tourists and restricting their numbers.
A tourist tax has the merit of simplicity. It is easily added to a hotel bill, and the money raised can be spent on cleaning, public transport or the restoration of historic buildings, so that residents receive something in return for the inconvenience they suffer. As a means of reducing numbers, however, it is far less convincing. Somebody who has already paid for flights and accommodation is hardly going to stay at home for the sake of a few euros a night.
Placing a limit on visitor numbers addresses the problem more directly. A city which allows only a certain number of cruise ships to dock each day, or which sells timed tickets for its most popular sites, can be sure that the pressure will fall. Critics maintain that such limits harm local businesses, but the opposite may well be true: visitors who are not standing in a queue have more time, and more inclination, to spend money.
On balance, I am convinced that limiting numbers would be the more effective of the two. A tax compensates a city for the harm that tourism does, whereas a limit prevents much of that harm from being done in the first place.`,
    c1e03: `Employers frequently complain that graduates arrive with excellent marks and little idea of how an organisation actually works. Universities have responded in various ways, of which compulsory internships and courses in communication and teamwork are perhaps the most widely discussed.
The case for internships is a strong one. No lecture can reproduce the experience of dealing with an impatient client or meeting a deadline on which other people depend. Students also discover what they do not want to do, which is far cheaper to learn at twenty than at forty. The danger is that, once internships become compulsory, companies are flooded with students they have neither the time nor the wish to train. Making photocopies for three months teaches nobody very much.
Courses in communication and teamwork avoid this problem, since the university controls their quality. They can also be offered to every student, including those who cannot afford to work for little or no pay. Nevertheless, there is something artificial about practising teamwork in a classroom, where the worst that can happen is a disappointing mark.
I would therefore argue that internships are the more important of the two, provided that they are properly supervised. Skills such as listening, negotiating and admitting a mistake are best acquired where they are genuinely needed. What universities should do is choose their partners carefully and give students the opportunity to reflect on the experience afterwards. Without that, an internship is merely a job with no salary.`,
    c1e04: `More than half of the world’s population now lives in cities, so any serious attempt to protect the environment has to begin there. Of the many measures that have been suggested, improving public transport and creating more green spaces are two of the most promising.
Traffic is responsible for a large share of the pollution that city dwellers breathe. It is often assumed that drivers are simply selfish, but most of them are making a rational choice: the car gets them to work in twenty minutes and the bus in fifty. As long as this is the case, appeals to their conscience will achieve very little. Frequent, reliable and affordable services, on the other hand, would remove the need for a car altogether.
Parks and trees bring benefits of a different kind. They lower temperatures in summer, absorb rainwater and provide a home for birds and insects, to say nothing of the pleasure they give. Unlike a metro line, a row of trees can be planted within weeks. What they cannot do is tackle the source of the problem. A street full of traffic remains a street full of traffic, however attractive its trees may be.
For this reason, I believe that investment in public transport should come first. Not only would it reduce emissions directly, but it would also free up the space that is currently occupied by parked cars. Much of that space could then be turned into precisely the kind of green areas that every city needs.`,
    c1e05: `Concern about the number of hours that young people spend online has grown steadily, and both schools and governments are under pressure to act. This essay will consider two possible responses: introducing rules at school and running campaigns to raise awareness.
An increasing number of schools have banned mobile phones, and many teachers report that pupils have started talking to each other again at break time. The advantage of such a rule is that it applies to everyone, so no teenager has to be the only one without a phone. It has been pointed out, however, that a ban of this kind may simply postpone the problem until the evening, when nobody is watching.
Awareness campaigns take the opposite approach, in that they attempt to change attitudes rather than behaviour. There is certainly room for this. When people are asked to estimate their daily screen time, they tend to be wildly optimistic, and seeing the real figure can come as a shock. Yet knowing that something is bad for us is rarely enough to make us stop, particularly when talented engineers are being paid to keep us looking.
In my view, rules at school are likely to be more effective, not because they solve the whole problem, but because they show young people what a day without constant interruption feels like. Awareness can then build on that experience. A teenager who has rediscovered how to be bored for an hour has learned something that no poster could teach.`,
    c1e06: `Loneliness among the elderly has been described as a silent epidemic, and it is one that money alone will not cure. This essay considers two ways in which cities might respond: opening community centres and encouraging older people to share their homes with students.
Community centres have a great deal to recommend them. They offer activities, company and, perhaps most importantly, a reason to get dressed and leave the house. A single building can serve hundreds of people, which makes it relatively cheap to run. The difficulty is that those who would benefit most are often the least able to get there. Somebody who has trouble with stairs, or has simply lost the habit of meeting people, is unlikely to walk into a room full of strangers.
Shared housing brings company to the person, rather than the other way round. In schemes of this kind, a student pays little or no rent in exchange for spending some time with the owner: cooking together, say, or doing the shopping. Both sides gain something they lack. There are risks, naturally, since not every student is considerate and not every homeowner is easy to live with.
Despite this, I find the second idea more persuasive. A game of cards on a Tuesday afternoon may brighten the week, but loneliness is felt above all in the evenings, when the centre is closed. What most lonely people want is not entertainment. It is somebody who notices whether they have come home.`,
    c1e07: `Stress is now among the most common reasons for absence from work, and it costs companies far more than they tend to admit. Among the remedies that have been put forward, flexible working hours and better training for managers deserve particular attention.
Allowing staff to decide when they start and finish would remove a surprising amount of daily tension. Parents could take their children to school without looking at the clock, and commuters could avoid the worst of the traffic. It also sends a message that employees are trusted, which is valuable in itself. That said, flexibility has its limits. It is of little use to a nurse or a shop assistant, and in some offices it has come to mean that people are expected to be available at all hours.
Training managers is a less fashionable proposal, but it goes closer to the root of the problem. Most people are promoted because they were good at their previous job, not because they know how to lead, and it is their teams who pay the price. A manager who sets clear priorities, gives honest feedback and notices when somebody is struggling can prevent stress from building up in the first place.
To my mind, this second measure would be the more effective. Flexible hours make a bad workplace easier to bear; a good manager makes it a better one. Furthermore, companies whose managers have learned to listen are likely to introduce flexible hours anyway, because somebody will have asked for them.`,
    c1e08: `Skills that took centuries to develop can vanish in a single generation. As older craftspeople retire without anyone to replace them, the question of how to keep their knowledge alive has become urgent. I shall look at two possible answers: teaching crafts in schools and supporting young people financially while they learn.
Introducing crafts into the school timetable would have benefits that go well beyond the crafts themselves. Working with clay or wood teaches patience, and it gives pupils who struggle with books the chance to shine. It would also create a public that understands why a handmade chair costs more than one from a factory. What a weekly lesson cannot do, however, is produce a craftsperson. It takes years, not hours, to master a loom.
This is where financial support comes in. Few young people can afford to spend three years learning a trade without an income, however enthusiastic they may be, and few workshops are in a position to pay somebody who is not yet productive. A modest wage, paid by the state during the training period, would solve both problems at once. Similar systems already exist for electricians and cooks.
If only one of these measures could be adopted, I would choose the second. Lessons in schools create admirers, which is worthwhile, but admirers do not keep a craft alive. People who practise it do. Once there are enough of them, they will be the ones invited into the classroom.`,
    c1pr02: `Proposal: a youth centre in the old railway station
Introduction
The purpose of this proposal is to outline the lack of facilities for young people in Eastfield and to suggest how the available funds could best be spent.
The current situation
At present, there are two playgrounds for small children and a number of cafés for adults, but virtually nothing for those aged between thirteen and twenty. The nearest sports centre is a forty-minute bus ride away, and the last bus leaves at eight. As a result, many teenagers spend their evenings in the shopping centre, where they are far from welcome.
How the money would be spent
I propose that the former railway station, which has stood empty for six years, be converted into a youth centre. The building is in good condition, so most of the budget could be devoted to equipment: a music room, a large hall for sport and dance, and a quiet area with computers for those who have nowhere to study at home. Rather than employing a large staff, the centre could rely on two professionals supported by trained volunteers.
Benefits
The most immediate benefit would be a safe place to meet. In addition, young people would acquire practical experience by helping to run the centre themselves. The wider community would also gain, since the hall could be used by older residents in the mornings.
Conclusion
Few investments would reach so many people at such a modest cost. I very much hope that the council will give this proposal serious consideration.`,
    c1rp02: `Study spaces on campus
Introduction
This report describes how the library and other study areas are used over the year, identifies the main problems and recommends improvements. It is based on observation and on a questionnaire completed by 140 students.
Patterns of use
During most of the academic year, the library is rarely more than half full, and many students prefer the cafés, where they can talk. The picture changes dramatically in January and June. By nine in the morning, every seat has been taken, and latecomers can be seen working on the stairs.
Main problems
The most common complaint concerns seats that are reserved with a coat or a book and then left empty for hours. A second problem is the opening hours: the library closes at nine, precisely when many part-time workers are able to begin studying. Finally, nearly a third of those questioned mentioned the shortage of power sockets.
Recommendations
Firstly, I would recommend a simple booking system under which a seat is released if it has been empty for thirty minutes. This would make better use of the space at almost no cost. Secondly, opening hours should be extended until midnight during the examination period. Thirdly, empty classrooms could be opened as additional study areas at busy times, and more sockets installed.
Conclusion
The problem is not so much a lack of space as the way in which it is managed. The measures outlined above would address this without the need for a new building.`,
    c1rv01: `My Octopus Teacher: a lesson in paying attention
I have never been sentimental about animals, and if a friend had told me that I would be moved to tears by an octopus, I would have laughed. That was before I saw My Octopus Teacher, a documentary set in the cold waters off the coast of South Africa.
The premise is simple. Exhausted by work, the film-maker Craig Foster starts to dive every day in the same underwater forest, where he comes across a young octopus. Instead of moving on, he decides to visit her daily for the rest of her short life. We watch her hunt, hide and, in one unforgettable scene, reach out to touch his hand.
What changed my thinking was not the animal’s intelligence, astonishing though it is. It was the realisation that I had always regarded nature as something to be seen on holiday, as quickly as possible and preferably from a good viewpoint. Foster suggests that we only begin to understand a place when we have returned to it a hundred times.
Would it have the same effect on everyone? Probably not. Some viewers will find the narrator too fond of talking about himself, and those who expect hard science may be frustrated. Even they, however, would find it difficult to remain indifferent to the photography.
I would recommend it to anyone who believes that caring about the environment begins with statistics. It may well begin with a single creature, and with the patience to sit still.`,
    c1rv02: `Learning How to Learn: the course I should have taken at fifteen
It seems odd that we spend so many years at school without ever being taught how to study. Learning How to Learn, a free online course that has attracted millions of students, sets out to fill that gap in just four weeks.
The course is presented by Barbara Oakley, an engineer who struggled with mathematics at school, and Terrence Sejnowski, a neuroscientist. Each week consists of a series of short videos, followed by a quiz. Topics range from how memory works to why we put things off and what to do about it.
Its greatest strength is its clarity. Complicated ideas are explained by means of simple, slightly eccentric comparisons, and nearly everything can be put into practice the same day. Since taking the course, I have stopped rereading my notes, which feels useful and achieves next to nothing, and started testing myself instead.
It is not without its weaknesses. The quizzes are rather undemanding, and anybody who has already read a book on the subject will find little that is new. The discussion forums, moreover, are so crowded that a question is unlikely to receive a thoughtful answer.
I would nonetheless recommend it wholeheartedly to first-year university students, and to adults who are returning to education and wonder whether their brains are still up to the task. Those in search of scientific depth should look elsewhere. For everyone else, there can be few better ways of spending four weeks.`,
    c1l01: `Dear Sir or Madam,
I am writing in response to your article about the plan to build a hotel on the western side of Rosewood Park. As somebody who has lived beside the park for fifteen years, I was dismayed to learn that the council is taking the idea seriously.
It is difficult to overstate what the park means to this neighbourhood. Most of us live in small flats without balconies, and for us it serves as garden, gym and meeting place. On any morning you will find pensioners exercising under the trees, while in the afternoon the same paths belong to children learning to ride their bicycles.
The consequences of the plan would be felt far beyond the hotel itself. Your article states that only a fifth of the land would be lost, but it fails to mention that this is the only part with mature trees. In addition, delivery lorries and coaches would have to use Mill Lane, a narrow street with a primary school on it.
Nobody denies that the city needs more hotel rooms. There is, however, a perfectly good alternative. The former post office in Station Street has been empty for years, is close to public transport and is badly in need of investment. Converting it would create just as many jobs without costing the city a single tree.
I would urge the council to think again, and your readers to attend the public meeting next month.
Yours faithfully,
Helen Moreau`,
  },
};

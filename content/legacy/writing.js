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
  },
};

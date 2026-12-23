/* Placement test (30 items, A2 → C1) and mini mock exams (Reading & Use of English, Parts 1–5).
   All texts are original, written in the style of Cambridge English Qualifications.
   PLACEMENT item: [level, question with one ___, options, answerIndex]  — keys are stored as pl:<index>, append only.
   Mock parts: mcc gaps [[options], answerIndex] · oc gaps 'answer|alt' · wf gaps [STEM, 'answer|alt'] ·
   kwt items [sentence, KEY, gapped sentence, 'answer|alt'] · rc { heading, text, qs: [question, options, answerIndex] } */
const PLACEMENT = [
  ['A2', 'I ___ to the cinema last night.', ['go', 'went', 'have gone', 'was go'], 1],
  ['A2', 'My sister ___ English and French.', ['speak', 'speaks', 'is speak', 'speaking'], 1],
  ['A2', 'There aren’t ___ apples left in the fridge.', ['some', 'any', 'no', 'much'], 1],
  ['A2', 'This is the ___ film I have ever seen.', ['better', 'more good', 'best', 'most good'], 2],
  ['A2', 'We’re meeting ___ Friday afternoon.', ['in', 'at', 'on', 'by'], 2],
  ['A2', 'How ___ does this jacket cost?', ['many', 'much', 'long', 'often'], 1],
  ['A2', 'You ___ smoke in the hospital. It isn’t allowed.', ['mustn’t', 'don’t have to', 'needn’t', 'aren’t have to'], 0],
  ['B1', 'I ___ in Barcelona since 2024.', ['live', 'am living', 'have lived', 'lived'], 2],
  ['B1', 'If it rains tomorrow, we ___ the picnic.', ['cancel', 'will cancel', 'would cancel', 'cancelled'], 1],
  ['B1', 'The museum ___ in 1890.', ['built', 'was built', 'has built', 'is building'], 1],
  ['B1', 'I’m not used to ___ up so early.', ['get', 'getting', 'got', 'have got'], 1],
  ['B1', 'She asked me where I ___.', ['live', 'lived', 'do live', 'did live'], 1],
  ['B1', 'The man ___ car was stolen called the police.', ['who', 'which', 'whose', 'that'], 2],
  ['B1', 'We were all exhausted, ___ we kept walking.', ['so', 'because', 'but', 'unless'], 2],
  ['B1', 'He’s been working here ___ three years.', ['since', 'for', 'during', 'ago'], 1],
  ['B2', 'By the time we arrived, the film ___.', ['already started', 'has already started', 'had already started', 'was already starting'], 2],
  ['B2', 'If I ___ about the traffic, I would have left earlier.', ['knew', 'had known', 'would know', 'have known'], 1],
  ['B2', 'You ___ have seen Tom yesterday – he was in London all week.', ['mustn’t', 'can’t', 'shouldn’t', 'needn’t'], 1],
  ['B2', 'I wish I ___ more free time to study.', ['have', 'had', 'will have', 'am having'], 1],
  ['B2', 'She is said ___ the best surgeon in the country.', ['being', 'to be', 'that she is', 'be'], 1],
  ['B2', 'The meeting has been ___ until next week because the manager is ill.', ['put off', 'put out', 'put up', 'put down'], 0],
  ['B2', 'After three attempts, he finally ___ to pass his driving test.', ['succeeded', 'managed', 'achieved', 'could'], 1],
  ['B2', 'I’ll lend you my car ___ you drive carefully.', ['unless', 'as long as', 'in case', 'even if'], 1],
  ['C1', 'Not only ___ late, but he also forgot the tickets.', ['he was', 'was he', 'he had', 'did he be'], 1],
  ['C1', '___ the instructions carefully, I wouldn’t have broken it.', ['Had I read', 'If I read', 'Did I read', 'Were I read'], 0],
  ['C1', 'The new policy has come in for a great deal of ___.', ['criticism', 'critic', 'critical', 'criticise'], 0],
  ['C1', 'She was on the ___ of tears when she heard the news.', ['edge', 'verge', 'border', 'side'], 1],
  ['C1', 'I’d sooner you ___ the car tonight – I might need it.', ['didn’t take', 'don’t take', 'won’t take', 'not take'], 0],
  ['C1', 'It was such a ___ argument that nobody could disagree with it.', ['compelling', 'compelled', 'compulsive', 'compulsory'], 0],
  ['C1', 'What I need right now ___ a long holiday somewhere quiet.', ['is', 'are', 'it is', 'being'], 0],
];

const MOCKS = [
  /* ====================== B2 First · mini mock 1 ====================== */
  { id: 'mb2a', name: 'B2 First 迷你模考 1', lv: 'B2', mins: 45, parts: [
    { p: 1, title: 'Multiple-choice cloze', type: 'mcc', instr: '每个空选出最合适的词（A、B、C 或 D）。',
      text: `The joy of getting lost
When was the last time you got lost? For most of us, the answer is probably “years ago”. Thanks to the maps on our phones, we can find our way almost anywhere without [1] about it. But some scientists believe this convenience may not be entirely [2].
Studies have shown that people who [3] on satellite navigation pay less attention to their surroundings. As a [4], they find it harder to form mental maps of the places they visit. In one experiment, drivers who used a navigation app were less able to [5] the route they had taken than drivers who used a paper map.
This does not mean we should throw our phones away. However, experts suggest that we [6] switch the app off from time to time, especially in places we already know quite well. Trying to find your way on your own gives your brain a good [7]. And who knows? Getting lost every now and then might even [8] you to places you would never otherwise have discovered.`,
      gaps: [
        [['thinking', 'considering', 'minding', 'regarding'], 0],
        [['harmless', 'careless', 'useless', 'helpless'], 0],
        [['rely', 'trust', 'insist', 'believe'], 0],
        [['result', 'reason', 'cause', 'effect'], 0],
        [['remind', 'recall', 'remark', 'refer'], 1],
        [['should', 'must', 'ought', 'had'], 0],
        [['workout', 'practice', 'training', 'exercise'], 0],
        [['lead', 'carry', 'arrive', 'drive'], 0],
      ] },
    { p: 2, title: 'Open cloze', type: 'oc', instr: '每个空填一个词。',
      text: `A library with no books?
When the new public library opened in our town last year, many people were surprised to find that [1] were hardly any books on the shelves. Instead, the building is full [2] study rooms, computers and even a small recording studio.
According to the head librarian, the change reflects the way people use libraries today. “Most of our visitors don’t come here to borrow books [3] more,” she explains. “They come to work, to learn new skills or simply to meet other people.” Books haven’t disappeared completely, [4]. Members can still order any title online and pick it [5] the following day.
Not everyone is happy about the changes. Some older residents say that a library without books is [6] a library at all. But the numbers suggest that the new approach is working: since it opened, the library has had twice as [7] visitors as the old one, and many of them are teenagers [8] had never been inside a library before.`,
      gaps: ['there', 'of', 'any', 'though|however', 'up', 'not', 'many', 'who|that'] },
    { p: 3, title: 'Word formation', type: 'wf', instr: '用空格后面大写单词的正确形式填空。',
      text: `Learning to say no
For many people, saying “no” is one of the most [1] things in the world. We worry that a refusal will cause [2] or damage our [3] with friends and colleagues. As a result, we often agree to do things we do not have time for, which can lead to stress and [4].
Psychologists say that learning to refuse [5] is an important skill. One [6] strategy is to explain your reasons briefly without apologising too much. Another is to offer an [7], such as helping at a later date. With practice, saying no becomes much easier – and you may find that people react [8] well.`,
      gaps: [['COMFORT', 'uncomfortable'], ['DISAPPOINT', 'disappointment'], ['RELATION', 'relationships|relationship'], ['TIRED', 'tiredness'], ['POLITE', 'politely'], ['EFFECT', 'effective'], ['ALTERNATE', 'alternative'], ['SURPRISE', 'surprisingly']] },
    { p: 4, title: 'Key word transformation', type: 'kwt', instr: '用所给的关键词完成第二句，使意思与第一句相同。关键词不能改，填 2–5 个词。',
      items: [
        ['I haven’t been to the cinema for months.', 'SINCE', 'It’s been months ___ to the cinema.', 'since I last went|since I went|since I have been|since I last was'],
        ['“Don’t touch the paintings,” the guide said to us.', 'NOT', 'The guide told ___ the paintings.', 'us not to touch'],
        ['It was such a boring film that I fell asleep.', 'SO', 'The film ___ that I fell asleep.', 'was so boring'],
        ['I regret not studying harder at school.', 'WISH', 'I ___ harder at school.', 'wish I had studied|wish that I had studied|wish I’d studied'],
        ['People think the fire was started deliberately.', 'THOUGHT', 'The fire ___ been started deliberately.', 'is thought to have'],
        ['It wasn’t necessary for you to buy a present.', 'NEED', 'You ___ a present.', 'did not need to buy|need not have bought|didn’t need to buy|needn’t have bought'],
      ] },
    { p: 5, title: 'Multiple choice (reading)', type: 'rc', instr: '读文章，选出最合适的答案。',
      heading: 'Starting again at thirty',
      text: `I was thirty-one when I sat down at a piano for the first time. As a child, I had always wanted to play, but there was never enough money for lessons, and by the time I could afford them myself, I had convinced myself that it was too late. Adults, I told myself, simply can’t learn instruments the way children do.
What changed my mind was a conversation with my neighbour, a retired music teacher called Helen. I had mentioned, almost as a joke, that I envied anyone who could play. Instead of laughing, she asked me what was stopping me. When I explained, she shook her head. “Children have more time,” she said, “but adults have something better: they know why they want to learn.”
The first few months were humbling. My fingers refused to do what my brain told them, and pieces that a seven-year-old could play took me weeks. More than once I came close to giving up. On one particularly bad evening, after failing to play the same four bars for an hour, I closed the piano and decided I’d had enough.
It was Helen who persuaded me to continue. She pointed out that I was comparing myself with the musicians I listened to, rather than with the person I had been a few months earlier. She suggested that I record myself once a month. Listening back to those recordings was a revelation: the progress that seemed invisible from day to day was obvious over a longer period.
Three years later, I’m not a concert pianist, and I never will be. But I can sit down in the evening and play music that I love, and that was all I ever wanted. I’ve also learned something that has nothing to do with music: that “too late” is usually just an excuse for being afraid to start.`,
      qs: [
        ['Why did the writer not learn the piano as a child?', ['She was not interested in music.', 'Her family could not afford lessons.', 'She did not have enough time.', 'Her teachers discouraged her.'], 1],
        ['Before talking to Helen, the writer believed that', ['adults learn more quickly than children.', 'she was too old to learn an instrument.', 'she had no musical talent.', 'piano lessons were a waste of money.'], 1],
        ['What did Helen mean by “they know why they want to learn”?', ['Adults have clearer reasons for learning.', 'Adults are better at planning their time.', 'Adults usually prefer modern music.', 'Adults need less help from teachers.'], 0],
        ['How did the writer feel during the first few months?', ['confident', 'bored', 'frustrated', 'relaxed'], 2],
        ['Why did Helen suggest recording herself?', ['to send the recordings to Helen', 'to show her how much she had improved', 'to compare herself with professional musicians', 'to find out which pieces she preferred'], 1],
        ['What is the main lesson the writer has learned?', ['Talent is more important than practice.', 'It is important to have a good teacher.', 'Fear often stops people from trying new things.', 'Music should be learned in childhood.'], 2],
      ] },
  ] },

  /* ====================== B2 First · mini mock 2 ====================== */
  { id: 'mb2b', name: 'B2 First 迷你模考 2', lv: 'B2', mins: 45, parts: [
    { p: 1, title: 'Multiple-choice cloze', type: 'mcc', instr: '每个空选出最合适的词（A、B、C 或 D）。',
      text: `The four-day week
Imagine having a three-day weekend every week and still [1] the same salary. For a growing number of employees, this is no longer a dream. In recent years, companies in several countries have [2] part in trials of a four-day working week.
The results have been [3] positive. Most employees said they felt less stressed and had more time for their families and hobbies. [4] to what many managers expected, productivity stayed the same or even improved. Staff were [5] likely to take days off sick, and fewer people left their jobs.
Of course, a four-day week does not [6] every type of business. Hospitals, schools and shops need staff every day, so they would have to employ more people to [7] the gaps. Critics also point out that some employees end up working longer hours on the days they are at work.
Even so, the idea seems to be [8] popularity, and it may not be long before a shorter week becomes normal.`,
      gaps: [
        [['earning', 'winning', 'gaining', 'achieving'], 0],
        [['taken', 'made', 'had', 'done'], 0],
        [['mostly', 'nearly', 'hardly', 'barely'], 0],
        [['Contrary', 'Opposite', 'Against', 'Different'], 0],
        [['less', 'fewer', 'lower', 'smaller'], 0],
        [['suit', 'agree', 'equal', 'meet'], 0],
        [['fill', 'complete', 'load', 'stuff'], 0],
        [['gaining', 'rising', 'growing', 'increasing'], 0],
      ] },
    { p: 2, title: 'Open cloze', type: 'oc', instr: '每个空填一个词。',
      text: `Learning to code at seventy
Ruth Bennett had never written a line of computer code [1] her seventieth birthday. That was when her grandson gave her a beginner’s course as a present. “At first I thought it was a joke,” she laughs. “I’d spent [2] my working life as a nurse, and I didn’t even have a smartphone.”
Six months later, Ruth has built her own website and is working on an app [3] reminds older people to take their medicine. She says the hardest part was not the code itself, [4] her own lack of confidence. “I kept thinking I was too old. But [5] you get over that, it’s just like learning anything else.”
Ruth now runs a weekly club for people in her neighbourhood who want to learn digital skills. Most [6] the members are in their seventies and eighties. “Some of them come to learn how to video-call their grandchildren,” she says. “Others want to do [7] more ambitious. It doesn’t matter. [8] important thing is that they’re still curious.”`,
      gaps: ['until|before|till', 'all', 'that|which', 'but', 'once|when|after|if', 'of', 'something', 'the'] },
    { p: 3, title: 'Word formation', type: 'wf', instr: '用空格后面大写单词的正确形式填空。',
      text: `Why we love horror films
It may seem strange that so many people choose to watch films that are designed to frighten them. However, researchers say there is a [1] explanation for this. When we feel afraid, our bodies release chemicals such as adrenaline, which produce a powerful feeling of [2]. Because we know that the situation is completely [3], the experience can be surprisingly [4].
Some psychologists even believe that horror films can help people to cope with [5] in real life, as they offer a safe way of practising how to deal with fear.
Of course, not everyone reacts in the same way. Some viewers find horror films almost [6] and avoid them completely. [7], I can only watch them with the lights on! Still, the continuing [8] of the genre suggests that plenty of people enjoy a good scare.`,
      gaps: [['SCIENCE', 'scientific'], ['EXCITE', 'excitement'], ['HARM', 'harmless'], ['ENJOY', 'enjoyable'], ['ANXIOUS', 'anxiety'], ['BEAR', 'unbearable'], ['PERSON', 'personally'], ['POPULAR', 'popularity']] },
    { p: 4, title: 'Key word transformation', type: 'kwt', instr: '用所给的关键词完成第二句，使意思与第一句相同。关键词不能改，填 2–5 个词。',
      items: [
        ['“I’ll call you tomorrow,” Jake said to me.', 'PROMISED', 'Jake ___ me the next day.', 'promised to call|promised that he would call|promised he would call|promised he’d call'],
        ['It’s a pity I can’t come to your party.', 'WISH', 'I ___ to your party.', 'wish I could come|wish that I could come|wish I could go'],
        ['The last time I saw Maria was in 2022.', 'SEEN', 'I ___ 2022.', 'have not seen Maria since|haven’t seen Maria since|have not seen her since|haven’t seen her since'],
        ['Somebody stole my bike last night.', 'HAD', 'I ___ last night.', 'had my bike stolen'],
        ['She didn’t go to the party because she was ill.', 'IF', 'She would have gone to the party ___ ill.', 'if she had not been|if she hadn’t been'],
        ['I find it difficult to get up early.', 'USED', 'I’m not ___ up early.', 'used to getting'],
      ] },
    { p: 5, title: 'Multiple choice (reading)', type: 'rc', instr: '读文章，选出最合适的答案。',
      heading: 'The repair café',
      text: `On the second Saturday of every month, the community hall in the small town of Ashby fills with broken things: toasters, lamps, bicycles, torn jackets and, on one memorable occasion, a mechanical toy elephant from the 1950s. Their owners come to the Repair Café, where volunteers try to fix them for free.
The café was started three years ago by Leo Marsh, then a seventeen-year-old student. “I’d always liked taking things apart,” he says. “When our washing machine broke, the company said it would be cheaper to buy a new one. I didn’t believe them, so I watched a few videos online and fixed it myself for less than ten pounds.” It was a moment that changed the way Leo thought about the things he owned. “I realised how much we throw away simply because nobody knows how to repair it.”
Leo asked a few older neighbours with practical skills – a retired electrician, a dressmaker, a bicycle mechanic – if they would help. To his surprise, all of them agreed immediately. “I think they’d been waiting for someone to ask,” he says. “They had all these skills and nobody to share them with.”
Today, the café fixes around sixty items a month. Visitors are encouraged to stay and watch, and many leave having learned how to do simple repairs themselves. For Leo, this is the most important part. “The aim was never just to fix things. It’s to show people they don’t need to feel helpless.”
The café has had another, less expected effect. Young and old people who would normally have little contact with each other now spend hours chatting over cups of tea while they wait. “People come for the repairs,” says Leo, “but they come back for the company.”
Leo is now studying engineering at university, but he still comes home once a month to help. Similar cafés have opened in two nearby towns, and he has been asked to give advice to groups across the country.`,
      qs: [
        ['What made Leo start thinking differently about his possessions?', ['making a video about repairs', 'repairing a washing machine cheaply himself', 'a course he took at school', 'advice from an older neighbour'], 1],
        ['What had the company told Leo’s family?', ['The machine could not be repaired.', 'Buying a new machine would cost less than repairing it.', 'The repair would take several weeks.', 'They should look for videos online.'], 1],
        ['How did the older neighbours react when Leo asked for help?', ['They were unsure at first.', 'They agreed straight away.', 'They asked to be paid.', 'They suggested other people.'], 1],
        ['According to Leo, what is the main aim of the café?', ['to raise money for the community', 'to help people feel able to fix things themselves', 'to reduce the price of new products', 'to train future engineers'], 1],
        ['What “less expected effect” has the café had?', ['It has brought different generations together.', 'It has become popular for its tea.', 'It has made Leo famous.', 'It has made the town hall busier.'], 0],
        ['What do we learn about the café in the final paragraph?', ['It will close now that Leo is at university.', 'The idea is spreading to other places.', 'Leo no longer takes part.', 'It now opens every week.'], 1],
      ] },
  ] },

  /* ====================== C1 Advanced · mini mock 1 ====================== */
  { id: 'mc1a', name: 'C1 Advanced 迷你模考 1', lv: 'C1', mins: 50, parts: [
    { p: 1, title: 'Multiple-choice cloze', type: 'mcc', instr: '每个空选出最合适的词（A、B、C 或 D）。',
      text: `The value of boredom
In an age of constant stimulation, boredom has acquired a bad reputation. We [1] for our phones the moment we have nothing to do, whether we are waiting for a bus or standing in a queue. Yet a growing [2] of research suggests that boredom may serve a valuable purpose.
Psychologists argue that the uncomfortable feeling of being bored is a signal that we should [3] our attention elsewhere. In this sense, boredom [4] a similar function to physical pain: it tells us that something needs to change. Several studies have also found that people who complete a dull task beforehand perform better on tests of creative thinking. [5] of external stimulation, the mind begins to wander, making unexpected connections.
None of this means that we should actively [6] out tedious experiences. However, it may be worth resisting the urge to fill every spare moment with entertainment. Allowing ourselves to be bored from time to time could lead to our best ideas, and it costs [7] nothing. Perhaps, then, we should [8] boredom not as an enemy, but as an opportunity.`,
      gaps: [
        [['reach', 'stretch', 'extend', 'grasp'], 0],
        [['body', 'mass', 'bulk', 'heap'], 0],
        [['direct', 'aim', 'point', 'lead'], 0],
        [['performs', 'acts', 'makes', 'does'], 0],
        [['Deprived', 'Lacked', 'Missed', 'Absent'], 0],
        [['seek', 'look', 'find', 'watch'], 0],
        [['absolutely', 'utterly', 'totally', 'completely'], 0],
        [['regard', 'consider', 'think', 'believe'], 0],
      ] },
    { p: 2, title: 'Open cloze', type: 'oc', instr: '每个空填一个词。',
      text: `The return of the night train
For decades, overnight trains in Europe seemed to be heading for extinction. Faced [1] competition from low-cost airlines, operators cut one route after [2], and by the 2010s many people assumed that sleeper trains would soon be [3] more than a memory.
In recent years, [4], the trend has been reversed. A growing number of travellers, concerned about the environmental impact of flying, are choosing to travel by rail [5] though the journey takes considerably longer. New routes have been launched between major cities, and several operators have invested in modern carriages with private cabins.
Supporters argue that night trains offer something that planes cannot: the chance to fall asleep in one city and wake up in [6], without the stress of airport security. Critics, on the [7] hand, point out that tickets are often more expensive than flights, and that delays are common. Whether night trains can compete on price remains to be seen, but for now, at [8], they are enjoying a remarkable revival.`,
      gaps: ['with', 'another', 'nothing|little|no', 'however|though', 'even', 'another', 'other', 'least'] },
    { p: 3, title: 'Word formation', type: 'wf', instr: '用空格后面大写单词的正确形式填空。',
      text: `The science of habits
Most of us like to believe that our daily behaviour is the result of rational [1]. In reality, researchers estimate that a [2] proportion of what we do each day is driven by habit. Habits are formed through [3]: every time we perform an action in the same context, the link between the two becomes stronger, until the behaviour happens almost [4].
This explains why good intentions alone are often [5] to change our behaviour. Experts recommend making desirable habits as [6] as possible, for example by leaving your running shoes by the door. Conversely, bad habits can be weakened by introducing small [7], such as keeping your phone in another room. Such strategies may seem trivial, but their [8] effect over months and years can be remarkable.`,
      gaps: [['CHOOSE', 'choices|choice'], ['SUBSTANCE', 'substantial'], ['REPEAT', 'repetition'], ['AUTOMATIC', 'automatically'], ['SUFFICE', 'insufficient'], ['EFFORT', 'effortless'], ['CONVENIENT', 'inconveniences|inconvenience'], ['CUMULATE', 'cumulative']] },
    { p: 4, title: 'Key word transformation', type: 'kwt', instr: '用所给的关键词完成第二句，使意思与第一句相同。关键词不能改，填 3–6 个词。',
      items: [
        ['I didn’t realise how serious the problem was until later.', 'ONLY', '___ how serious the problem was.', 'only later did I realise|only later did I realize'],
        ['People say that the castle was built in the twelfth century.', 'SAID', 'The castle ___ built in the twelfth century.', 'is said to have been'],
        ['It was wrong of you to lend him your car.', 'SHOULD', 'You ___ him your car.', 'should not have lent|shouldn’t have lent'],
        ['Her refusal to help surprised me.', 'CAME', 'It ___ me that she refused to help.', 'came as a surprise to'],
        ['I’m sure he didn’t mean to upset you.', 'CANNOT', 'He ___ to upset you.', 'cannot have meant|cannot have intended|can’t have meant'],
        ['They postponed the meeting because the manager was ill.', 'PUT', 'The meeting ___ of the manager’s illness.', 'was put off because'],
      ] },
    { p: 5, title: 'Multiple choice (reading)', type: 'rc', instr: '读文章，选出最合适的答案。',
      heading: 'In praise of amateurs',
      text: `There was a time when the word “amateur” carried no hint of criticism. Derived from the Latin for “lover”, it described someone who pursued an activity for the sheer pleasure of it, rather than for money or status. Many of the great scientific discoveries of the eighteenth and nineteenth centuries were made by amateurs: clergymen who collected fossils, merchants who studied the stars and country doctors who experimented in their spare time.
Today, the word has acquired a rather different meaning. To call a piece of work “amateurish” is to dismiss it as clumsy and second-rate. In a culture that places enormous value on expertise and professional achievement, hobbies are increasingly expected to justify themselves. We run in order to complete marathons, learn languages to improve our employability and turn our cooking into content for social media. It is as though doing something simply because we enjoy it, with no intention of excelling at it, has become faintly embarrassing.
This, I would argue, is a loss. There is a particular kind of freedom in being bad at something and doing it anyway. When the stakes are low, we are free to experiment, to make mistakes and to follow our curiosity wherever it leads. Professionals, by contrast, are often constrained by the need to deliver results, meet expectations and protect their reputations. It is no coincidence that some of the most original ideas have come from people working outside the established structures of their field.
Nor is the value of amateur pursuits purely personal. Citizen science projects, in which volunteers count birds, classify galaxies or record changes in local rivers, now make a significant contribution to research. Local history societies preserve knowledge that would otherwise be lost. Choirs, football clubs and drama groups bring together people who might never otherwise meet.
None of this is to suggest that expertise does not matter. When I board a plane, I would like the pilot to be a professional. But a life in which every activity is measured by its usefulness risks becoming joyless. Perhaps the most radical thing we can do, in an age obsessed with optimisation, is to take up something we have no hope of mastering – and to enjoy it all the same.`,
      qs: [
        ['What point does the writer make about the origins of the word “amateur”?', ['It was originally used to criticise people.', 'It once described people motivated by enjoyment.', 'It referred only to scientists.', 'It was first used in the nineteenth century.'], 1],
        ['The writer mentions clergymen, merchants and country doctors to show that', ['science used to be a hobby for the wealthy.', 'amateurs once made important contributions to knowledge.', 'professionals were rare in the past.', 'religion and science were closely connected.'], 1],
        ['What does the writer suggest about hobbies in the second paragraph?', ['People now feel that hobbies need to serve a purpose.', 'Hobbies have become more expensive.', 'People have less time for hobbies than before.', 'Social media has made hobbies more enjoyable.'], 0],
        ['According to the third paragraph, why might amateurs be more original than professionals?', ['They have more time to spend on their work.', 'They are under less pressure to achieve results.', 'They usually have better training.', 'They tend to work in larger groups.'], 1],
        ['What is the purpose of the fourth paragraph?', ['to argue that amateurs benefit society as well as themselves', 'to question the quality of citizen science', 'to explain why people join clubs', 'to compare different kinds of hobbies'], 0],
        ['In the final paragraph, the writer', ['accepts that professional expertise is sometimes essential.', 'suggests that expertise is generally overrated.', 'recommends giving up activities we are bad at.', 'argues that optimisation makes life more enjoyable.'], 0],
      ] },
  ] },

  /* ====================== C1 Advanced · mini mock 2 ====================== */
  { id: 'mc1b', name: 'C1 Advanced 迷你模考 2', lv: 'C1', mins: 50, parts: [
    { p: 1, title: 'Multiple-choice cloze', type: 'mcc', instr: '每个空选出最合适的词（A、B、C 或 D）。',
      text: `The art of listening
Most of us consider ourselves good listeners, yet research suggests that we [1] only a fraction of what we hear. One reason is that, while others are speaking, we are often busy [2] our own reply rather than paying full attention.
Truly effective listening, experts say, is an active rather than a passive process. It involves showing [3] interest, asking questions and occasionally summarising what the other person has said to check that you have understood. [4] importantly, it means resisting the temptation to interrupt or to offer advice that nobody has asked for.
The benefits can be considerable. People who feel listened to are more likely to [5] trust with those around them, and conflicts are often resolved more quickly when both sides feel that their concerns have been [6] seriously. In the workplace, managers who listen well tend to have more motivated teams.
Like any skill, listening can be improved with practice. A good place to start is simply to put your phone away during conversations – a small gesture that [7] volumes about how much you value the other person. It may feel unnatural at first, but the [8] are likely to be well worth the effort.`,
      gaps: [
        [['retain', 'contain', 'obtain', 'sustain'], 0],
        [['preparing', 'arranging', 'setting', 'fixing'], 0],
        [['genuine', 'legitimate', 'valid', 'actual'], 0],
        [['Most', 'Much', 'Very', 'Far'], 0],
        [['build', 'make', 'do', 'take'], 0],
        [['taken', 'held', 'kept', 'given'], 0],
        [['speaks', 'says', 'tells', 'talks'], 0],
        [['rewards', 'awards', 'prizes', 'trophies'], 0],
      ] },
    { p: 2, title: 'Open cloze', type: 'oc', instr: '每个空填一个词。',
      text: `The comeback of the board game
Board games have been played for [1] least five thousand years. One of the oldest known examples, discovered in Egypt, was so popular that sets were buried with the dead [2] that they could continue playing in the afterlife.
Despite the rise of video games, board games are currently enjoying something of a revival. Board-game cafés, [3] customers pay a small fee to play from a library of hundreds of games, have opened in cities all over the world. Sales have risen sharply, and new titles appear [4] a remarkable rate.
[5] explains this renewed popularity? One theory is that people are looking for ways to spend time together [6] involving screens. Playing a board game requires players to sit around the same table, talk, negotiate and, inevitably, argue. For many, this is precisely the point. As one café owner puts it: “You can’t scroll through your phone while you’re trying to stop your best friend [7] winning.” [8] the games themselves are thousands of years old or brand new, the pleasure of playing them seems to be timeless.`,
      gaps: ['at', 'so', 'where', 'at', 'what', 'without', 'from', 'whether'] },
    { p: 3, title: 'Word formation', type: 'wf', instr: '用空格后面大写单词的正确形式填空。',
      text: `Giving time, gaining more
Volunteering is usually seen as a [1] act, but research suggests that those who give their time also benefit [2]. Studies have linked regular volunteering to lower levels of stress and a greater sense of [3]. It can also help to reduce feelings of [4], particularly among older people and those who have recently moved to a new area.
In addition, volunteering offers opportunities for personal and professional [5]. Many volunteers acquire skills such as leadership and [6], which are useful in almost any job. Employers often look [7] on such experience, regarding it as evidence of [8] and initiative.`,
      gaps: [['SELF', 'selfless'], ['CONSIDER', 'considerably'], ['FULFIL', 'fulfilment|fulfillment'], ['LONELY', 'loneliness'], ['DEVELOP', 'development'], ['COMMUNICATE', 'communication'], ['FAVOUR', 'favourably|favorably'], ['COMMIT', 'commitment']] },
    { p: 4, title: 'Key word transformation', type: 'kwt', instr: '用所给的关键词完成第二句，使意思与第一句相同。关键词不能改，填 3–6 个词。',
      items: [
        ['As soon as I arrived, it started to rain.', 'SOONER', 'No ___ than it started to rain.', 'sooner had I arrived'],
        ['He is very likely to win the election.', 'CHANCES', 'The ___ win the election.', 'chances are that he will|chances are he will|chances are that he’ll|chances are he’ll'],
        ['I don’t mind which restaurant we go to.', 'DIFFERENCE', 'It makes ___ me which restaurant we go to.', 'no difference to'],
        ['They cancelled the concert because of the storm.', 'CALLED', 'The concert ___ because of the storm.', 'was called off'],
        ['It was hard for me to understand his accent.', 'DIFFICULTY', 'I ___ his accent.', 'had difficulty understanding|had difficulty in understanding|had some difficulty understanding|had great difficulty understanding'],
        ['Although he is very rich, he is not happy.', 'FOR', '___, he is not happy.', 'for all his wealth|for all his money|for all his riches'],
      ] },
    { p: 5, title: 'Multiple choice (reading)', type: 'rc', instr: '读文章，选出最合适的答案。',
      heading: 'Will machines make language learning obsolete?',
      text: `Every few years, someone confidently predicts that technology is about to make learning foreign languages unnecessary. With machine translation now built into phones, browsers and even earphones, the prediction seems more plausible than ever. Why spend years struggling with irregular verbs when an app can translate a conversation in real time?
The case is not without merit. For routine tasks – reading a menu, asking for directions, understanding the gist of a news article – machine translation is now remarkably reliable, and it has undoubtedly made the world more accessible to people who would never have the time or resources to study another language. To dismiss these tools as gimmicks would be to ignore the very real difference they make to millions of travellers, migrants and businesses.
Yet the argument that they will replace language learning rests on a narrow view of what languages are for. Communication is not merely the exchange of information. When we speak to someone in their own language, however imperfectly, we signal respect and a willingness to meet them halfway. Much of what matters in a conversation – humour, irony, warmth, the unspoken assumptions of a culture – is precisely what translation, human or mechanical, struggles to capture.
There is also the question of what learning a language does to the learner. Research has linked bilingualism to greater mental flexibility, and anyone who has lived in another language knows that it changes how you see the world. You notice concepts that your own language has no word for, and you begin to question things you had always taken for granted. An app can give you the words; it cannot give you that shift in perspective.
None of this is to say that the technology has no place in learning. Used wisely, it can be an excellent tutor, providing instant explanations and endless practice. The danger lies in using it as a substitute rather than a support – in letting the machine do the thinking that would otherwise build our own ability.
Perhaps the most accurate prediction, then, is not that machines will make language learning obsolete, but that they will change why we do it. Fewer people may need a foreign language to get by. But those who choose to learn one will do so for reasons that no algorithm can provide.`,
      qs: [
        ['What does the writer say about the prediction in the first paragraph?', ['It has been made many times before.', 'It is based on recent research.', 'It has already come true.', 'It is supported by most teachers.'], 0],
        ['In the second paragraph, the writer', ['acknowledges the genuine benefits of machine translation.', 'argues that machine translation is unreliable.', 'suggests that travellers should avoid apps.', 'criticises businesses for relying on technology.'], 0],
        ['According to the third paragraph, what can translation fail to convey?', ['basic factual information', 'the subtleties of tone and culture', 'directions and instructions', 'formal written language'], 1],
        ['What point does the writer make in the fourth paragraph?', ['Learning a language can change the way you think.', 'Bilingual people are more intelligent.', 'Some languages are harder to learn than others.', 'Apps can teach cultural differences.'], 0],
        ['What does the writer see as “the danger” in the fifth paragraph?', ['Apps may give incorrect explanations.', 'Learners may rely on technology instead of developing their own skills.', 'Teachers may lose their jobs.', 'Practice may become too repetitive.'], 1],
        ['What is the writer’s overall conclusion?', ['Language learning will soon disappear.', 'Technology will change people’s reasons for learning languages.', 'Machine translation will never be accurate.', 'Everyone should learn at least two languages.'], 1],
      ] },
  ] },
];

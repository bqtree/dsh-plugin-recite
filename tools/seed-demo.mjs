import { Store, newId } from '../lib/store.js';
import path from 'node:path';
import os from 'node:os';

const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
const file = path.join(home, 'recite', 'state.json');
const store = new Store(file);
const data = await store.read();
const now = Date.now();
const H = 3600000;

const demo = [
  {
    title: '示例 · 岳阳楼记（已到期）',
    content: '庆历四年春，滕子京谪守巴陵郡。越明年，政通人和，百废具兴，乃重修岳阳楼，增其旧制，刻唐贤今人诗赋于其上，属予作文以记之。\n\n予观夫巴陵胜状，在洞庭一湖。衔远山，吞长江，浩浩汤汤，横无际涯；朝晖夕阴，气象万千。此则岳阳楼之大观也，前人之述备矣。',
    tags: ['示例'],
    stage: 2,
    intervalDays: 4,
    dueAt: new Date(now - 2 * H).toISOString(),
    lastScore: 86,
    lastReviewAt: new Date(now - 3 * 24 * H).toISOString(),
    reviewCount: 3
  },
  {
    title: '示例 · 赤壁赋（明天）',
    content: '壬戌之秋，七月既望，苏子与客泛舟游于赤壁之下。清风徐来，水波不兴。举酒属客，诵明月之诗，歌窈窕之章。少焉，月出于东山之上，徘徊于斗牛之间。白露横江，水光接天。纵一苇之所如，凌万顷之茫然。',
    tags: ['示例'],
    stage: 0,
    intervalDays: 1,
    dueAt: new Date(now + 22 * H).toISOString(),
    lastScore: null,
    lastReviewAt: null,
    reviewCount: 0
  }
];

for (const item of demo) {
  data.articles.push({
    id: newId(),
    title: item.title,
    content: item.content,
    tags: item.tags,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    stage: item.stage,
    intervalDays: item.intervalDays,
    dueAt: item.dueAt,
    lastScore: item.lastScore,
    lastReviewAt: item.lastReviewAt,
    reviewCount: item.reviewCount
  });
}
await store.write(data);
console.log('articles:', data.articles.length, '| demo due:', demo[0].dueAt);

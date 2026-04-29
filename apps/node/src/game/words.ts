const WORD_BANK = [
  "火箭",
  "飞船",
  "火山",
  "镜子",
  "海盗",
  "宝箱",
  "彩虹",
  "巨龙",
  "城堡",
  "村庄",
  "香蕉",
  "企鹅",
  "吉他",
  "相机",
  "三明治",
  "彗星",
  "灯笼",
  "背包",
  "图书馆",
  "窗户",
  "面包机",
  "自行车",
  "机器人",
  "船锚",
  "卫星",
  "海洋",
  "龙卷风",
  "仙人掌",
  "钢琴",
  "头盔",
  "飞机",
  "灯塔",
  "钻石",
  "雪人",
  "烟花",
  "笔记本",
  "指南针",
  "麦克风",
  "滑板",
  "咖啡杯"
];

export function pickWord(usedWords: string[]) {
  const remaining = WORD_BANK.filter((word) => !usedWords.includes(word));
  const source = remaining.length > 0 ? remaining : WORD_BANK;
  const index = Math.floor(Math.random() * source.length);
  return source[index] ?? "彗星";
}

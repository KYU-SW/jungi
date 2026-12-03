const firstWindow = Date.UTC(2026, 10, 20);
const dayLength = 24 * 60 * 60 * 1000;
const windows = [
  {
    photo: "river",
    line: "강물 위로 저녁이 한 줄씩 켜진다.",
    alt: "노을 진 강물에 비친 다리의 불빛",
  },
  {
    photo: "lane",
    line: "비가 그친 골목에 불빛이 먼저 나왔다.",
    alt: "비가 그친 뒤 가로등이 켜진 저녁 골목",
  },
  {
    photo: "sea",
    line: "파도가 두고 간 거품이 모래 위에서 쉰다.",
    alt: "분홍빛 하늘 아래 잔물결이 닿는 바닷가",
  },
];
export function dailyWindow(now = Date.now()) {
  const day = Math.floor((now + 9 * 3600000 - firstWindow) / dayLength);
  return windows[((day % windows.length) + windows.length) % windows.length];
}

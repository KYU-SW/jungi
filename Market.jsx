"use client";
import { useRef, useState } from "react";
import {
  Empty,
  Form,
  Heading,
  Icon,
  Modal,
  Pages,
  Pending,
  Section,
  Tabs,
  UploadField,
  go,
  imageUpload,
  request,
  timeLeft,
  useApp,
  useData,
  when,
  won,
} from "./shared";
import { ProductImage, ProductTiles, Picks } from "./Home";
const filters = [
  ["all", "전체"],
  ["popular", "인기"],
  ["mine", "내 상품"],
  ["bidding", "내 입찰"],
  ["picks", "사용자 추천"],
];
export default function Market({ part = "" }) {
  if (part === "new") return <NewItem />;
  if (part && !filters.some(([k]) => k === part)) return <Item id={part} />;
  return <Catalog key={part} mode={part || "all"} />;
}
function Catalog({ mode }) {
  const [page, setPage] = useState(0),
    q = useData(
      mode === "picks" ? "picks" : "items?filter=" + mode + "&page=" + page,
    );
  return (
    <main id="content" className="inside">
      <Heading
        title="경매 장터"
        action={
          <a href="#market/new" className="primary small">
            <Icon name="plus" size={17} />
            상품 등록
          </a>
        }
      />
      <p className="helper">모의 경매예요. 입찰 금액을 연습하고 결과를 확인할 수 있어요.</p>
      <Tabs
        items={filters}
        value={mode}
        change={(v) => go("market/" + v, true)}
      />
      {!q.data ? (
        <Pending q={q} />
      ) : mode === "picks" ? (
        <Picks picks={q.data.picks} />
      ) : (
        <>
          <ProductTiles items={q.data.items} />
          <Pages
            page={page}
            setPage={setPage}
            more={q.data.items.length === 24}
          />
        </>
      )}
    </main>
  );
}
function NewItem() {
  const lastPhoto=useRef(null);
  const { notify } = useApp();
  return (
    <main id="content" className="inside narrow">
      <Heading title="상품 등록" back="market" label="경매 장터" />
      <Form
        label="경매 시작"
        onSave={async (d,form,requestId) => {
          const file=form.elements.photo.files[0];
          if(!lastPhoto.current || lastPhoto.current.file!==file)lastPhoto.current={file,id:await imageUpload(file)};
          const a = await request("items", {
            title: d.title,
            body: d.body,
            photo:lastPhoto.current.id, requestId,
            start: Number(d.start),
            ends: new Date(d.ends).getTime(),
          });
          notify("경매를 열었어요.");
          go("market/" + a.id, true);
        }}
      >
        <label>
          상품 이름
          <input name="title" maxLength={60} required />
        </label>
        <label>
          상품 설명
          <textarea name="body" maxLength={600} rows={4} required />
        </label>
        <UploadField />
        <label>
          시작가 (원)
          <input
            name="start"
            type="number"
            min={1}
            max={999999999}
            step={1}
            inputMode="numeric"
            required
          />
        </label>
        <label>
          경매 마감
          <input name="ends" type="datetime-local" required />
        </label>
        <p className="helper">
          모의 경매의 입찰과 낙찰 결과를 기록해요. 실제 돈이 오가지 않아요.
        </p>
      </Form>
    </main>
  );
}
function Item({ id }) {
  const q = useData("items/" + id, 5000),
    [mode, setMode] = useState(""),
    { notify } = useApp(),
    p = q.data?.item;
  if (!p)
    return (
      <main className="inside">
        <Heading title="상품" back="market" label="장터" />
        <Pending q={q} />
      </main>
    );
  const open = p.ends > Date.now(),
    min = p.bids ? p.price + 1 : p.start,
    history = q.data.bids,
    leader = history[0];
  return (
    <main id="content" className="inside item-page">
      <Heading title={p.title} back="market" label="장터" />
      <div className="item-layout">
        <div className="item-photo">
          <ProductImage p={p} detail />
        </div>
        <div>
          <p className="eyeline">
            모의 경매 · {open ? "진행 중" : leader ? "낙찰" : "유찰"} · {p.seller}
          </p>
          <p className="story-body">{p.body}</p>
          <div className="item-price">
            <small>{open ? "현재가" : "마감가"}</small>
            <strong>{won(p.price)}</strong>
          </div>
          <p className="helper">
            {when(p.ends)} 마감 · 입찰 {p.bids}회
          </p>
          {!open && leader && (
            <p className="result">
              낙찰자 · {leader.nick}
              {leader.mine ? " (나)" : ""}
            </p>
          )}
          {open && !p.mine && (
            <button className="primary wide" onClick={() => setMode("bid")}>
              입찰하기
            </button>
          )}
          {p.mine && <p className="helper">내가 등록한 상품이에요.</p>}
          {!p.mine && (
            <button
              className="soft wide spaced"
              onClick={() => setMode("pick")}
            >
              이 상품 추천하기
            </button>
          )}
        </div>
      </div>
      <Section title="입찰 기록">
        {history.length ? (
          <div className="list">
            {history.map((b) => (
              <div key={b.id} className="list-row">
                <span>
                  {b.nick}
                  {b.mine ? " (나)" : ""}
                  <small>{when(b.created)}</small>
                </span>
                <b>{won(b.amount)}</b>
              </div>
            ))}
          </div>
        ) : (
          <Empty>첫 입찰을 기다리고 있어요.</Empty>
        )}
      </Section>
      {mode === "bid" && (
        <Modal title="입찰하기" onClose={() => setMode("")}>
          <p className="helper">
            {p.title} · {timeLeft(p.ends)}
          </p>
          <Form
            label="입찰 확정"
            onSave={async (d,form,requestId) => {
              try {
                await request("items/" + id + "/bid", {
                  amount: Number(d.amount),requestId,
                });
              } finally {
                q.refresh();
              }
              setMode("");
              notify("입찰을 등록했어요.");
            }}
          >
            <label>
              입찰 금액 (원)
              <input
                name="amount"
                type="number"
                inputMode="numeric"
                min={min}
                max={1000000000}
                step={1}
                placeholder={String(min)}
                required
              />
            </label>
            <small className="helper">{won(min)}부터 입찰할 수 있어요.</small>
          </Form>
        </Modal>
      )}
      {mode === "pick" && (
        <Modal title="이 상품 추천하기" onClose={() => setMode("")}>
          <Form
            label="추천 남기기"
            onSave={async (d,form,requestId) => {
              await request("items/" + id + "/recommend", {...d,requestId});
              setMode("");
              notify("사용자 추천 제품에 등록했어요.");
            }}
          >
            <label>
              추천 한마디
              <textarea name="note" maxLength={100} rows={3} required />
            </label>
          </Form>
        </Modal>
      )}
    </main>
  );
}

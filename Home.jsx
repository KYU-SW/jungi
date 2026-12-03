import {Picture} from "./shared";
"use client";
import {
  Empty,
  Icon,
  Pending,
  Section,
  WindowCard,
  request,useApp,
  timeLeft,
  useData,
  won,
} from "./shared";
export function ProductImage({ p, detail = false }) {
  return p.photo ? (
    <Picture
      className="product-img"
      alt={detail ? p.title : ""}
      src={p.photo}
      loading="lazy"
    />
  ) : (
    <div className="missing-image">
      <Icon name="photo" size={38} />
    </div>
  );
}
export function ProductTiles({ items }) {
  return items.length ? (
    <div className="products">
      {items.map((p) => (
        <a className="product" key={p.id} href={"#market/" + p.id}>
          <ProductImage p={p} />
          <h3>{p.title}</h3>
          <strong>
            {p.ends > Date.now() ? "현재가 " : "마감가 "}
            {won(p.price)}
          </strong>
          <small>입찰 {p.bids}회</small>
        </a>
      ))}
    </div>
  ) : (
    <Empty>
      첫 경매 상품을 기다리고 있어요. <a href="#market/new">상품 등록</a>
    </Empty>
  );
}
export function Picks({ picks }) {
  return picks.length ? (
    <div className="picks">
      {picks.map((p) => (
        <a href={"#market/" + p.item} key={p.id} className="pick">
          <ProductImage p={p} />
          <span>
            <b>{p.title}</b>
            <small>
              <em>{p.nick}</em> · {p.note}
            </small>
          </span>
        </a>
      ))}
    </div>
  ) : (
    <Empty>상품 상세에서 추천 한마디를 남길 수 있어요.</Empty>
  );
}
export default function Home() {
  const {notify}=useApp();
  const q = useData("home", 60000),
    d = q.data;
  return (
    <main id="content" className="home-layout">
      <div className="home-left">
        <WindowCard />
        {d?.alerts?.length>0&&<section className="panel" aria-label="일정 변경 알림"><h2>일정 변경 알림</h2>
          {d.alerts.map((a,i)=><p key={i}>{a.kind}</p>)}
          <button className="soft" onClick={async()=>{try{await request('safety/seen',{until:d.alerts[0].created});q.refresh();}catch(e){notify(e.message);}}}>확인했어요</button></section>}
        {!d ? (
          <Pending q={q} />
        ) : (
          <>
            <div className="summary-card">
              <section>
                <h2>오늘 일정</h2>
                {d.events.length ? (
                  d.events.map((e) => (
                    <a className="schedule-line" key={e.id} href="#care">
                      <i />
                      <time>{e.clock}</time>
                      <span>{e.title}</span>
                    </a>
                  ))
                ) : (
                  <a href="#care" className="row-note">
                    오늘 등록된 일정이 없어요.
                  </a>
                )}
              </section>
              <section>
                <h2>내 활동</h2>
                {d.room && (
                  <a href={"#chat/" + d.room.id} className="activity-line">
                    <Icon name="social" size={19} />
                    <span>{d.room.title}</span>
                    <small>
                      {d.room.unread
                        ? "새 메시지 " + d.room.unread + "개"
                        : "참여 중"}
                    </small>
                  </a>
                )}
                {d.lot && (
                  <a href={"#market/" + d.lot.id} className="activity-line">
                    <Icon name="gavel" size={18} />
                    <span>{d.lot.title}</span>
                    <small className="gold">{timeLeft(d.lot.ends)}</small>
                  </a>
                )}
                {!d.room && !d.lot && (
                  <div className="row-note">
                    참여한 채팅방과 진행 중인 내 경매가 여기에 모여요.
                  </div>
                )}
              </section>
            </div>
            <Section title="지금 인기글" link="social/hot">
              {d.posts.length ? (
                <ol className="rank-list">
                  {d.posts.map((p, i) => (
                    <li key={p.id}>
                      <a href={"#social/" + p.id}>
                        <span className="rank">{i + 1}</span>
                        <span className="rank-title">{p.title}</span>
                        <span
                          className="hearts"
                          aria-label={"공감 " + p.hearts + "개"}
                        >
                          <Icon name="heart" size={17} />
                          {p.hearts}
                        </span>
                      </a>
                    </li>
                  ))}
                </ol>
              ) : (
                <Empty>
                  아직 올라온 글이 없어요. <a href="#social/new">첫 글 쓰기</a>
                </Empty>
              )}
            </Section>
          </>
        )}
      </div>
      {d && (
        <div className="home-right">
          <Section title="인기 제품" link="market/popular">
            <ProductTiles items={d.products} />
          </Section>
          <Section title="사용자 추천 제품" link="market/picks">
            <Picks picks={d.picks} />
          </Section>
        </div>
      )}
    </main>
  );
}

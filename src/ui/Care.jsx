"use client";
import { useState } from "react";
import {
  Composer,
  Empty,
  Form,
  Heading,
  Icon,
  MessageList,
  Modal,
  Pending,
  Section,
  request,
  today,
  useApp,
  useData,
  when,
} from "./shared";
const signals = ["대화 가능해요", "메시지만 받을게요", "휴식이 필요해요"];
export default function Care({ part = "" }) {
  const q = useData("care", 5000),
    { user, notify } = useApp(),
    [dialog, set] = useState("");
  const d = q.data;
  async function act(action, body, msg) {
    await request("care/" + action, { ...body, ...(d?.pair ? {pair:d.pair.id} : {}) });
    q.refresh();
    if (msg) notify(msg);
  }
  const click = (action, body, msg) =>
    act(action, body, msg).catch((e) => notify(e.message));
  if (user.role === "일반사용자")
    return (
      <main id="content" className="inside narrow">
        <Heading title="돌봄" />
        <div className="panel">
          <h2>환자와 보호자의 둘만의 공간</h2>
          <p className="helper">
            환자와 보호자가 서로 연결하면 대화와 상태, 일정을 공유할 수 있어요.
          </p>
        </div>
      </main>
    );
  if (!d)
    return (
      <main className="inside">
        <Heading title="돌봄" />
        <Pending q={q} />
      </main>
    );
  if (d.pair && part === "chat")
    return (
      <CareChat key={d.pair.id} pair={d.pair.id} partner={d.partner.nick} />
    );
  return (
    <main id="content" className="inside narrow">
      <Heading title="돌봄" />
      {!d.pair ? (
        <>
          <div className="panel">
            <h2>돌봄 상대 연결하기</h2>
            <p className="helper">
              한 사람이 초대 코드를 보내고, 상대가 코드를 입력해요. 초대한
              사람이 수락하면 연결돼요.
            </p>
            {d.invite ? (
              <div className="invite">
                <small>내 초대 코드</small>
                <strong>{d.invite.token}</strong>
                <small>{when(d.invite.expires)}까지</small>
                <button
                  className="soft"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(d.invite.token);
                      notify("코드를 복사했어요.");
                    } catch {
                      notify("화면의 코드를 길게 눌러 복사해 주세요.");
                    }
                  }}
                >
                  <Icon name="copy" size={16} />
                  코드 복사
                </button>
              </div>
            ) : (
              <button
                className="soft"
                onClick={() => click("invite", {}, "초대 코드를 만들었어요.")}
              >
                내 초대 코드 만들기
              </button>
            )}
            <div className="divider" />
            <Form
              label="연결 요청"
              onSave={async (f, el) => {
                await act("request", { code: f.code }, "연결을 요청했어요.");
                el.reset();
              }}
            >
              <label>
                받은 초대 코드
                <input
                  name="code"
                  autoCapitalize="characters"
                  minLength={10}
                  maxLength={10}
                  required
                  placeholder="10자리 코드"
                />
              </label>
            </Form>
          </div>
          <Section title="연결 요청">
            {d.requests.length ? (
              d.requests.map((r) => (
                <div key={r.id} className="request-row">
                  <div>
                    <b>{r.nick}</b>
                    <small>
                      {r.incoming ? "연결 요청을 보냈어요." : "수락 대기 중"}
                    </small>
                  </div>
                  {r.incoming && (
                    <button
                      className="primary small"
                      onClick={() =>
                        click("accept", { id: r.id }, "돌봄 연결을 시작했어요.")
                      }
                    >
                      수락
                    </button>
                  )}
                  <button
                    className="soft"
                    onClick={() =>
                      click("dismiss", { id: r.id }, "요청을 정리했어요.")
                    }
                  >
                    {r.incoming ? "거절" : "취소"}
                  </button>
                </div>
              ))
            ) : (
              <Empty>대기 중인 요청이 없어요.</Empty>
            )}
          </Section>
        </>
      ) : (
        <>
          <div className="care-head">
            <span className="room-icon pink">
              <Icon name="lock" />
            </span>
            <div>
              <b>{d.partner.nick}님과의 돌봄</b>
              <small>연결된 {d.partner.role}</small>
            </div>
            <a className="soft" href="#care/chat">
              대화 열기
            </a>
          </div>
          <section className="panel signal">
            <div className="section-head">
              <h2>생활 신호</h2>
              {d.pair.patient && (
                <button className="textlink" onClick={() => set("signal")}>
                  상태 변경
                </button>
              )}
            </div>
            <strong>{d.pair.signal || "아직 보낸 신호가 없어요."}</strong>
            {d.pair.signalAt && <small>{when(d.pair.signalAt)} 업데이트</small>}
          </section>
          <Calendar events={d.events} act={act} />
          <button className="subtle spaced" onClick={() => set("unlink")}>
            돌봄 연결 해제
          </button>
          {dialog === "signal" && (
            <Modal title="생활 신호 보내기" onClose={() => set("")}>
              <div className="list">
                {signals.map((s) => (
                  <button
                    className="list-row"
                    key={s}
                    onClick={async () => {
                      try {
                        await act("signal", { signal: s }, "상태를 보냈어요.");
                        set("");
                      } catch (e) {
                        notify(e.message);
                      }
                    }}
                  >
                    {s}
                    {s === d.pair.signal && <Icon name="check" />}
                  </button>
                ))}
              </div>
            </Modal>
          )}
          {dialog === "unlink" && (
            <Modal title="돌봄 연결을 해제할까요?" onClose={() => set("")}>
              <p className="helper">
                두 사람 모두 이 연결의 대화와 일정을 더 이상 열 수 없어요.
              </p>
              <Form
                label="연결 해제"
                onSave={async () => {
                  await act("unlink", {}, "연결을 해제했어요.");
                  set("");
                }}
              >
                <button type="button" className="soft" onClick={() => set("")}>
                  돌아가기
                </button>
              </Form>
            </Modal>
          )}
        </>
      )}
    </main>
  );
}
function CareChat({ pair, partner }) {
  const q = useData("care/chat", 5000);
  return (
    <main id="content" className="inside narrow">
      <Heading title={partner + "님과의 대화"} back="care" label="돌봄" />
      {!q.data ? (
        <Pending q={q} />
      ) : (
        <>
          <MessageList messages={q.data.messages} />
          <Composer
            onSend={async (body) => {
              await request("care/message", { pair, body });
              q.refresh();
            }}
          />
          {q.error && (
            <p role="alert" className="error">
              {q.error}
            </p>
          )}
        </>
      )}
    </main>
  );
}
function Calendar({ events, act }) {
  const [day, setDay] = useState(today),
    [month, setMonth] = useState(() => today().slice(0, 7)),
    [add, setAdd] = useState(false);
  const y = +month.slice(0, 4),
    m = +month.slice(5),
    offset = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(),
    total = new Date(Date.UTC(y, m, 0)).getUTCDate(),
    dates = new Set(events.map((e) => e.day));
  function shift(n) {
    const first = new Date(Date.UTC(y, m - 1 + n, 1))
      .toISOString()
      .slice(0, 10);
    setMonth(first.slice(0, 7));
    setDay(first);
  }
  return (
    <section className="section">
      <div className="section-head">
        <h2>공유 캘린더</h2>
        <button className="textlink" onClick={() => setAdd(true)}>
          일정 추가
        </button>
      </div>
      <div className="calendar panel">
        <div className="month-line">
          <button
            className="iconbtn"
            aria-label="이전 달"
            onClick={() => shift(-1)}
          >
            <Icon name="prev" />
          </button>
          <strong>
            {y}년 {m}월
          </strong>
          <button
            className="iconbtn"
            aria-label="다음 달"
            onClick={() => shift(1)}
          >
            <Icon name="next" />
          </button>
        </div>
        <div className="month-grid">
          {["일", "월", "화", "수", "목", "금", "토"].map((w) => (
            <small key={w}>{w}</small>
          ))}
          {Array.from({ length: offset }, (_, i) => (
            <span key={"blank" + i} />
          ))}
          {Array.from({ length: total }, (_, i) => {
            const d = month + "-" + String(i + 1).padStart(2, "0");
            return (
              <button
                key={d}
                aria-label={d + (dates.has(d) ? " 일정 있음" : "")}
                aria-pressed={day === d}
                className={
                  (day === d ? "selected " : "") +
                  (dates.has(d) ? "has-event" : "")
                }
                onClick={() => setDay(d)}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>
      <h3 className="calendar-day">{day.replaceAll("-", ". ")} 일정</h3>
      <div className="list">
        {events
          .filter((e) => e.day === day)
          .map((e) => (
            <div className="schedule-line" key={e.id}>
              <i />
              <time>{e.clock}</time>
              {e.title}
            </div>
          ))}
        {!dates.has(day) && <Empty>등록된 일정이 없어요.</Empty>}
      </div>
      {add && (
        <Modal title="공유 일정 추가" onClose={() => setAdd(false)}>
          <Form
            label="일정 공유"
            onSave={async (d) => {
              await act("event", d, "일정을 공유했어요.");
              setMonth(d.day.slice(0, 7));
              setDay(d.day);
              setAdd(false);
            }}
          >
            <label>
              일정 이름
              <input name="title" required maxLength={60} />
            </label>
            <div className="form-pair">
              <label>
                날짜
                <input type="date" name="day" required defaultValue={day} />
              </label>
              <label>
                시간
                <input type="time" name="clock" required defaultValue="15:00" />
              </label>
            </div>
          </Form>
        </Modal>
      )}
    </section>
  );
}

import {ContentMenu} from './Controls';
import {Picture} from "./shared";
"use client";
import { useEffect, useRef, useState } from "react";
import {
  Avatar,
  Composer,
  Empty,
  Form,
  Heading,
  Icon,
  MessageList,
  Modal,
  Pages,
  Pending,
  Tabs,
  UploadField,
  go,
  imageUpload,
  request,
  useApp,
  useData,
  when,
} from "./shared";

export function Social({ part = "" }) {
  if (part === "new") return <WritePost />;
  if (part && !["hot", "recent", "mine"].includes(part))
    return <Story id={part} />;
  return <Feed filter={part || "recent"} />;
}
function Feed({ filter }) {
  const [page, setPage] = useState(0),
    q = useData("posts?filter=" + filter + "&page=" + page);
  return (
    <main id="content" className="inside">
      <Heading
        title="소셜"
        action={
          <a href="#social/new" className="primary small">
            <Icon name="edit" size={16} />
            글쓰기
          </a>
        }
      />
      <Tabs
        value={filter}
        items={[
          ["recent", "최신"],
          ["hot", "인기"],
          ["mine", "내 글"],
        ]}
        change={(f) => {
          setPage(0);
          go("social/" + f, true);
        }}
      />
      {!q.data ? (
        <Pending q={q} />
      ) : q.data.posts.length ? (
        <>
          <div className="feed">
            {q.data.posts.map((p) => (
              <article key={p.id} className="feed-card">
                <div className="byline">
                  <Avatar user={p} size={31} />
                  <b>{p.nick}</b>
                  <small>{when(p.created)}</small>
                </div>
                <a className="story-link" href={"#social/" + p.id}>
                  <h2>{p.title}</h2>
                  <p>{p.body}</p>
                  {p.photo && (
                    <Picture
                      src={p.photo}
                      alt="게시물 사진"
                      className="post-image"
                      loading="lazy"
                    />
                  )}
                </a>
                <div className="post-actions">
                  <Like post={p} refresh={q.refresh} />
                  <a href={"#social/" + p.id}>
                    <Icon name="chat" size={17} />
                    댓글 {p.comments}
                  </a>
                </div>
              </article>
            ))}
          </div>
          <Pages
            page={page}
            setPage={setPage}
            more={q.data.posts.length === 20}
          />
        </>
      ) : (
        <Empty>
          아직 글이 없어요. <a href="#social/new">첫 글 쓰기</a>
          {page > 0 && (
            <button className="soft" onClick={() => setPage(page - 1)}>
              이전
            </button>
          )}
        </Empty>
      )}
    </main>
  );
}
function Like({ post, refresh }) {
  const [busy, setBusy] = useState(false);
  const { notify } = useApp();
  async function toggle() {
    setBusy(true);
    try {
      await request("posts/" + post.id + "/like", { liked: !post.liked });
      refresh();
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <button
      type="button"
      className={post.liked ? "liked" : ""}
      aria-pressed={!!post.liked}
      disabled={busy}
      onClick={toggle}
    >
      <Icon
        name="heart"
        size={17}
        fill={post.liked ? "currentColor" : "none"}
      />
      공감 {post.hearts}
    </button>
  );
}
function WritePost() {
  const lastPhoto=useRef(null);
  const { notify,user } = useApp();
  const draftKey='gin-draft:'+user.id+':new-post';
  const [draft,setDraft]=useState(()=>{
    try{return JSON.parse(sessionStorage.getItem(draftKey))||{};}catch{return {};}
  });
  function edit(event){
    const next={...draft,[event.target.name]:event.target.value,requestId:crypto.randomUUID()};
    setDraft(next);
    try{sessionStorage.setItem(draftKey,JSON.stringify(next));}catch{}
  }
  return (
    <main id="content" className="inside narrow">
      <Heading title="게시물 쓰기" back="social" label="소셜" />
      <Form
        label="게시하기"
        onSave={async (d,form,requestId) => {
          const file=form.elements.photo.files[0];
          if(!lastPhoto.current || lastPhoto.current.file!==file)lastPhoto.current={file,id:await imageUpload(file)};
          const p=await request("posts",{title:d.title,body:d.body,photo:lastPhoto.current.id,requestId:file?requestId:(draft.requestId||requestId)});
          try{sessionStorage.removeItem(draftKey);}catch{}
          notify("게시물을 올렸어요.");
          go("social/" + p.id, true);
        }}
      >
        <label>
          제목
          <input
            name="title"
            defaultValue={draft.title||''} onChange={edit}
            maxLength={80}
            placeholder="오늘의 한 줄"
            required
          />
        </label>
        <label>
          이야기
          <textarea
            name="body"
            defaultValue={draft.body||''} onChange={edit}
            maxLength={1200}
            rows={7}
            placeholder="오늘 무슨 일 있었어?"
            required
          />
        </label>
        <UploadField />
        <details><summary>긴하루에서 농담을 나눌 때</summary><p>내가 겪은 일은 내 말투로 이야기해도 좋아요. 다른 환자를 알아볼 수 있는 사진이나 병실 정보는 당사자의 동의를 먼저 구해 주세요. 특정인을 겨냥한 비하·괴롭힘은 글 옆 관리 메뉴에서 신고할 수 있어요.</p></details>
        <p className="helper">게시물은 소셜에 닉네임으로 공개돼요. 작성 중인 제목과 본문은 이 탭에 임시저장돼요.</p>
      </Form>
    </main>
  );
}
function Story({ id }) {
  const q = useData("posts/" + id),
    p = q.data?.post;
  if (!p)
    return (
      <main className="inside">
        <Heading title="게시물" back="social" label="소셜" />
        <Pending q={q} />
      </main>
    );
  return (
    <main id="content" className="inside">
      <Heading title={p.title} back="social" label="소셜" />
      <div className="byline">
        <Avatar user={p} size={34} />
        <b>{p.nick}</b>
        <small>{when(p.created)}</small>
      </div>
      <p className="story-body">{p.body}</p>
      {p.photo && (
        <Picture className="post-image" src={p.photo} alt="게시물 사진" />
      )}
      <div className="post-actions">
        <Like post={p} refresh={q.refresh} /><ContentMenu kind="posts" row={p} refresh={q.refresh}/>
      </div>
      <section className="section">
        <h2>댓글 {q.data.comments.length}</h2>
        {q.data.comments.length ? (
          <div className="comment-list">
            {q.data.comments.map((c) => (
              <article key={c.id}>
                <b>{c.nick}</b>
                <small>{when(c.created)}</small>
                <p>{c.body}</p><ContentMenu kind="comments" row={c} post={id} refresh={q.refresh}/>
              </article>
            ))}
          </div>
        ) : (
          <Empty>첫 댓글을 남겨보세요.</Empty>
        )}
        <Composer
          key={id} draftKey={"post:"+id} label="댓글"
          onSend={async (body,requestId) => {
            await request("posts/" + id + "/comment", { body,requestId });
            q.refresh();
          }}
        />
      </section>
    </main>
  );
}
export function Chat({ part = "" }) {
  return part ? <Room id={part} /> : <Lobby />;
}
function Lobby() {
  const [filter, setFilter] = useState("all"),
    [adding, setAdd] = useState(false);
  const q = useData("rooms?filter=" + filter);
  return (
    <main id="content" className="inside">
      <Heading
        title="채팅"
        action={
          <button className="primary small" onClick={() => setAdd(true)}>
            <Icon name="plus" size={17} />방 개설
          </button>
        }
      />
      <Tabs
        value={filter}
        change={setFilter}
        items={[
          ["all", "모든 채팅방"],
          ["mine", "참여 중"],
        ]}
      />
      {!q.data ? (
        <Pending q={q} />
      ) : q.data.rooms.length ? (
        <div className="list">
          {q.data.rooms.map((r) => (
            <a key={r.id} className="room-row" href={"#chat/" + r.id}>
              <span className="room-icon">
                <Icon name="bubble" size={25} />
              </span>
              <span>
                <b>{r.title}</b>
                <small>{r.about}</small>
                <small>
                  {r.members}명 · {r.joined ? "참여 중" : "공개 채팅"}
                </small>
              </span>
              {r.unread > 0 && <em className="count-badge">{r.unread}</em>}
            </a>
          ))}
        </div>
      ) : (
        <Empty>표시할 채팅방이 없어요.</Empty>
      )}
      {adding && (
        <Modal title="채팅방 개설" onClose={() => setAdd(false)}>
          <Form
            label="개설하기"
              onSave={async (d,form,requestId) => {
                const r = await request("rooms", {...d, requestId});
              setAdd(false);
              go("chat/" + r.id);
            }}
          >
            <label>
              방 이름
              <input name="title" maxLength={40} required />
            </label>
            <label>
              소개
              <textarea name="about" maxLength={120} rows={3} required />
            </label>
          </Form>
        </Modal>
      )}
    </main>
  );
}
function Room({ id }) {
  const [leaving,setLeaving]=useState(false);
  const q = useData("rooms/" + id, 5000),
    room = q.data?.room,
    messages = q.data?.messages,
    latest = messages?.at(-1)?.created,
    acked = useRef(0),
    { notify } = useApp();
  useEffect(() => {
    if (!room?.joined || !latest || latest <= acked.current) return;
    request("rooms/" + id + "/read", { until: latest })
      .then(() => {
        acked.current = latest;
      })
      .catch(() => {});
  }, [id, latest, room?.joined]);
  return (
    <main id="content" className="inside narrow">
      <Heading
        title={room?.title || "채팅방"}
        back="chat"
        label="채팅방 목록"
      />
      {!room ? (
        <Pending q={q} />
      ) : (
        <>
          <p className="helper">
            {room.about} · {room.members}명
          </p>
          <ContentMenu kind="rooms" row={room} refresh={q.refresh}/>
          {room.joined ? (
            <>
              <button className="soft" onClick={()=>setLeaving(true)}>방 나가기</button>
              {leaving&&<Modal title="채팅방에서 나갈까요?" onClose={()=>setLeaving(false)}><Form label="나가기" onSave={async()=>{await request("rooms/"+id+"/leave",{});go("chat",true);}}><p>작성한 메시지는 방에 남아요.</p></Form></Modal>}
              <MessageList messages={messages} tools={row=><ContentMenu kind="messages" row={row} refresh={q.refresh}/>}/>
              <Composer
                key={id} draftKey={"room:"+id} onSend={async (body,requestId) => {
                  await request("rooms/" + id + "/message", { body,requestId });
                  q.refresh();
                }}
              />
            </>
          ) : (
            <button
              className="primary"
              onClick={async () => {
                try {
                  await request("rooms/" + id + "/join", {});
                  q.refresh();
                } catch (e) {
                  notify(e.message);
                }
              }}
            >
              이 채팅방 참여하기
            </button>
          )}
          {q.error && (
            <p className="error" role="alert">
              {q.error}
            </p>
          )}
        </>
      )}
    </main>
  );
}

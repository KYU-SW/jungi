"use client";
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  Gavel,
  Heart,
  MessageCircle,
  MessageCircleMore,
  SlidersHorizontal,
  Settings,
  X,
  Plus,
  Users,
  Store,
  HandHeart,
  PencilLine,
  Image as PhotoIcon,
  Check,
  Bell,
  ChevronLeft,
  ChevronRight,
  LockKeyhole,
  UserRound,
  BookOpen,
  Send,
  LogOut,
  Copy,
  Sun,
  Eye,
  EyeOff,
} from "lucide-react";

import { dailyWindow } from "./windows.mjs";

const symbols = {
  back: ArrowLeft,
  calendar: CalendarDays,
  clock: Clock3,
  gavel: Gavel,
  heart: Heart,
  chat: MessageCircle,
  social: Users,
  market: Store,
  care: HandHeart,
  settings: Settings,
  close: X,
  plus: Plus,
  edit: PencilLine,
  photo: PhotoIcon,
  check: Check,
  bell: Bell,
  prev: ChevronLeft,
  next: ChevronRight,
  lock: LockKeyhole,
  user: UserRound,
  book: BookOpen,
  send: Send,
  out: LogOut,
  copy: Copy,
  sun: Sun,
  eye: Eye,
  hidden: EyeOff,
  filter: SlidersHorizontal,
  bubble: MessageCircleMore,
};
export function Icon({ name, size = 21, ...props }) {
  const Tag = symbols[name];
  return Tag ? (
    <Tag
      aria-hidden="true"
      width={size}
      height={size}
      strokeWidth={1.7}
      {...props}
    />
  ) : null;
}
export function Brand() {
  return (
    <span className="brand">
      <svg
        width="47"
        height="31"
        viewBox="0 0 50 33"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="13" cy="7" r="3.1" fill="#a7ccd9" />
        <circle cx="37" cy="5" r="3" fill="#eeede9" />
        <path
          d="M2 26c4-12 12-14 21-7 7 6 13 11 21 6 7-5 1-15-7-14-3 0-5 1-7 3"
          stroke="#acccd7"
          strokeWidth="2.7"
          strokeLinecap="round"
        />
        <path
          d="M30 14c6-6 15-3 17 3"
          stroke="#f4f2eb"
          strokeWidth="2.7"
          strokeLinecap="round"
        />
      </svg>
      <strong>긴하루</strong>
    </span>
  );
}
export const areas = [
  ["social", "소셜"],
  ["chat", "채팅"],
  ["market", "장터"],
  ["care", "돌봄"],
];
export function NavIcon({ name }) {
  const graphics = {
    social: (
      <>
        <circle cx="16" cy="9" r="4.3" />
        <circle cx="6.6" cy="11" r="3.4" opacity=".72" />
        <circle cx="25.5" cy="11" r="3.4" opacity=".72" />
        <path d="M7 26c0-5.6 3.8-9 9-9s9 3.4 9 9zM1 23c0-4 2.4-7 6.4-7 1.2 0 2 .2 2.9.7-2.6 1.4-4.2 4-4.6 6.3zm25.3 0c-.4-2.3-2-4.9-4.5-6.3.8-.5 1.7-.7 2.8-.7 4 0 6.4 3 6.4 7z" />
      </>
    ),
    chat: (
      <>
        <path d="M5 4h20a5 5 0 0 1 5 5v9a5.4 5.4 0 0 1-5.4 5.4H14L7.2 29v-5.7H6a5.4 5.4 0 0 1-5.4-5.4V9A5 5 0 0 1 5 4z" />
        {[9, 15.5, 22].map((n) => (
          <circle key={n} cx={n} cy="13.5" r="1.65" fill="#1e412a" />
        ))}
      </>
    ),
    market: (
      <>
        <path d="M5 4h22l4 7c.7 2.8-1.5 5-4.3 5-2 0-3.4-.8-4.6-2.2-1.2 1.5-3 2.2-5 2.2s-3.8-.7-5-2.2C11 15.2 9.6 16 7.4 16c-3 0-5.5-2.1-5-5zM5 17.3c1.7.8 3 1 4 .8V25h4v-6h7v6h3v-6.7c1.4.4 3 .3 4-.3v10H5z" />
      </>
    ),
    care: (
      <>
        <path d="M18 5c1.9-3.2 7.3-2.6 8.5 1.1 1.4 4.3-3.4 7.8-8.4 11.2-4.2-3-9.9-7-8.6-11.2C10.7 2.4 15.8 2 18 5zM2 23l5.2-4.5c1.2-1 2.6-1.4 4.2-1l6 1.6c3.2.8 2 4.1-.8 3.6l-5.5-1.1-.4 1.4 6.5 1.3 8.9-4.4c3-1.5 5 1.6 2.6 3.4L20 29a7 7 0 0 1-4.7.8L7 28.2l-2.4 1.9z" />
      </>
    ),
  };
  return (
    <svg
      viewBox="0 0 32 32"
      width="27"
      height="27"
      fill="currentColor"
      aria-hidden="true"
    >
      {graphics[name]}
    </svg>
  );
}
export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);
export function go(to, replace = false) {
  const next = to === "home" ? "" : "#" + to;
  if (location.hash === next) return;
  const method = replace ? "replaceState" : "pushState";
  history[method](null, "", location.pathname + location.search + next);
  window.dispatchEvent(new Event("gin:navigate"));
}
const sessionKey = 'ginharu.clean.session';
let token = '';
try { token = sessionStorage.getItem(sessionKey) || ''; } catch {}
function rpc(path, data) {
  return new Promise((resolve,reject) => google.script.run
    .withSuccessHandler(r => {
      if (!r || r.error) {
        if(r?.status===401 && !path.startsWith('auth/')) window.dispatchEvent(new Event('gin:expired'));
          const error=Error(r?.error || '연결을 확인해 주세요.');error.status=r?.status;reject(error); return;
      }
      if(['auth/logout','account/close','account/phone'].includes(path)){
          try{for(const k of Object.keys(sessionStorage))if(k.startsWith('gin-draft:'))sessionStorage.removeItem(k);}catch{}
          token='';try{sessionStorage.removeItem(sessionKey)}catch{}
        }
        if ('token' in r) {
        token=r.token; try {sessionStorage.setItem(sessionKey,token)} catch {}
      }
      resolve(r.data);
    }).withFailureHandler(error => reject(Error('Google 연결 오류 · '+(error?.message || '배포 URL을 다시 열어 주세요.'))))
    .ginharuRequest(path,data ?? null,token));
}
export async function request(path, body) {
    if ((['auth/signup','auth/login','auth/recover','account/key','account/close','account/phone'].includes(path)) && body) {
    if(typeof body.password!=='string'||body.password.length>128||(['auth/signup','auth/recover'].includes(path)&&body.password.length<8))throw Error('비밀번호는 8자 이상으로 입력해 주세요.');
    const phone = String(body.phone).replace(/[\s-]/g,'');
    if(!/^01[016789]\d{7,8}$/.test(phone)) throw Error('전화번호를 확인해 주세요.');
    const enc = new TextEncoder();
    const material=await crypto.subtle.importKey('raw',enc.encode(body.password),'PBKDF2',false,['deriveBits']);
    const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode('ginharu:gas:v1:'+phone),iterations:210000,hash:'SHA-256'},material,256);
    const hex=value=>Array.from(new Uint8Array(value),b=>b.toString(16).padStart(2,'0')).join('');
    if(path==='account/phone'){
      const newPhone=String(body.newPhone).replace(/[\s-]/g,'');
      const next=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode('ginharu:gas:v1:'+newPhone),iterations:210000,hash:'SHA-256'},material,256);
      body={...body,newPhone,nextVerifier:hex(next)};
    }
    body={...body,phone,password:hex(bits)};
  }
  return rpc(path,body === undefined ? undefined : {...body,_actor:window.__ginActor||""});
}
export function asset(path) {return window.GINHARU_IMAGES[path] || path;}
export function Picture({src,...props}) {
  const [loaded,setLoaded]=useState(null);
  const id=typeof src==='string' && src.startsWith('/api/photo/') ? src.slice(11) : '';
  useEffect(()=>{
    let active=true;
    if(id) rpc('photo/'+id).then(url=>{if(active)setLoaded({id,url})}).catch(()=>{});
    return ()=>{active=false};
  },[id]);
  const value=id ? (loaded?.id===id ? loaded.url : undefined) : asset(src);
  return <img {...props} src={value}/>;
}

export async function imageUpload(file) {
  if (!file?.size) return null;
  if (
    file.size > 12 * 1024 * 1024 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  )
    throw Error("12MB 이하 JPG, PNG, WebP 사진을 선택해 주세요.");
  const url = URL.createObjectURL(file);
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    const factor = Math.min(
      1,
      1280 / Math.max(im.naturalWidth, im.naturalHeight),
    );
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(im.naturalWidth * factor));
    cv.height = Math.max(1, Math.round(im.naturalHeight * factor));
    cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
    const blob = await new Promise((resolve) =>
      cv.toBlob(resolve, "image/webp", 0.83),
    );
    if (!blob) throw Error("사진을 읽지 못했어요.");
    if(blob.size>768000)throw Error("사진 크기를 줄여 다시 시도해 주세요.");
    const b64=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(",")[1]);r.onerror=rej;r.readAsDataURL(blob);});
    const data=await request("photo",{b64, filename:file.name});
    return data.id;
  } finally {
    URL.revokeObjectURL(url);
  }
}
export function useData(path, poll = 0) {
  const [version, setVersion] = useState(0),
    [value, setValue] = useState({ path: "", data: null, error: "" });
  useEffect(() => {
    let running = false,
      done = false;
    let failures=0, nextAttempt=0;
    const controller = new AbortController();
    async function load() {
      if (running || done) return;
      running = true;
      try {
        const result = await request(path, undefined, {
          signal: controller.signal,
        });
        failures=0;
        if (!done) setValue({ path, data: result, error: "" });
      } catch (e) {
        failures=Math.min(failures+1,5);
        if (!done)
          setValue((v) => ({
            path,
              data: v.path === path && ![401,403,404].includes(e.status) ? v.data : null,
            error: e.message,
          }));
      } finally {
        nextAttempt=Date.now()+Math.min(Math.max(poll,5000)*2**failures,120000);
        running = false;
      }
    }
    load();
    const tick = (event) => {
      if (document.visibilityState === "visible" && (event||Date.now()>=nextAttempt)) load();
    };
    const timer = poll ? setInterval(tick, Math.min(poll,1000)) : null;
    document.addEventListener("visibilitychange", tick);
    return () => {
      done = true;
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [path, version, poll]);
  return {
    ...(value.path === path ? value : { data: null, error: "" }),
    refresh: () => setVersion((v) => v + 1),
  };
}
export function Pending({ q }) {
  return q.error ? (
    <div className="empty" role="alert">
      <p>{q.error}</p>
      <button className="soft" onClick={q.refresh}>
        다시 시도
      </button>
    </div>
  ) : (
    <div className="skeleton" role="status" aria-label="불러오는 중">
      <i />
      <i />
      <i />
    </div>
  );
}
export function Empty({ children }) {
  return <div className="empty">{children}</div>;
}
export function Section({ title, link, children }) {
  return (
    <section className="section">
      <div className="section-head">
        <h2>{title}</h2>
        {link && (
          <a className="textlink" href={"#" + link}>
            전체 보기
          </a>
        )}
      </div>
      {children}
    </section>
  );
}
export function Heading({
  title,
  action,
  children,
  back = "home",
  label = "홈으로",
}) {
  return (
    <>
      <a className="back" href={back === "home" ? "#home" : "#" + back}>
        <Icon name="back" size={17} />
        {label}
      </a>
      <div className="pagehead">
        <h1>{title}</h1>
        {action}
      </div>
      {children}
    </>
  );
}
export function Avatar({ user, size = 36 }) {
  return user?.avatar ? (
    <Picture
      className="avatar"
      src={user.avatar}
      alt=""
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      className="avatar letter"
      aria-hidden="true"
      style={{ width: size, height: size }}
    >
      {(user?.nick || "긴").slice(0, 1)}
    </span>
  );
}
export function WindowCard() {
  const [scene, setScene] = useState(dailyWindow);
  useEffect(() => {
    const refresh = () => setScene(dailyWindow());
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return (
    <div className="window-card">
      <Picture
        src={"/images/" + scene.photo + ".webp"}
        alt={scene.alt}
        fetchPriority="high"
      />
      <h2>오늘의 창문</h2>
      <p>{scene.line}</p>
    </div>
  );
}
export function Modal({ title, onClose, children }) {
  const el = useRef(null);
  useEffect(() => {
    const d = el.current,
      before = document.activeElement;
    d.showModal();
    return () => {
      d.close();
      before?.focus?.();
    };
  }, []);
  return (
    <dialog
      ref={el}
      className="sheet"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === el.current) {
          const r = el.current.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <div className="sheet-head">
        <h2>{title}</h2>
        <button
          type="button"
          className="iconbtn"
          aria-label="닫기"
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Form({
  onSave,
  children,
  label = "저장",
  className = "form",
  secondary = false,
}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const lock = useRef(false), attempt=useRef(null);
  async function submit(e) {
    e.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    const f = e.currentTarget;
    try {
      const values=Object.fromEntries(new FormData(f));
        const signature=JSON.stringify(values,(k,v)=>v instanceof File?[v.name,v.size,v.lastModified]:v);
        if(!attempt.current || attempt.current.signature!==signature)attempt.current={signature,id:crypto.randomUUID()};
        await onSave(values, f, attempt.current.id);
        attempt.current=null;
    } catch (err) {
      setError(err.message || "다시 시도해 주세요.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <form className={className} aria-busy={busy} onSubmit={submit}>
      {children}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button
        className={secondary ? "soft submit" : "primary submit"}
        type="submit"
        disabled={busy}
      >
        {busy ? "처리 중…" : label}
      </button>
    </form>
  );
}
export function UploadField() {
  return (
    <label>
      사진 <span className="muted">(선택)</span>
      <input
        type="file"
        name="photo"
        accept="image/jpeg,image/png,image/webp"
      />
    </label>
  );
}
export function Tabs({ items, value, change, label = "보기 방식" }) {
  return (
    <div role="group" aria-label={label} className="tabs">
      {items.map(([k, t]) => (
        <button
          key={k}
          aria-pressed={value === k}
          className={k === value ? "active" : ""}
          onClick={() => change(k)}
        >
          {t}
        </button>
      ))}
    </div>
  );
}
export const won = (v) => Number(v).toLocaleString("ko-KR") + "원";
export const when = (t) =>
  new Date(t).toLocaleString("ko-KR", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Seoul",
  });
export const clock = (t) =>
  new Date(t).toLocaleTimeString("ko-KR", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Seoul",
  });
export const today = () =>
  new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
export const timeLeft = (end) => {
  const min = Math.ceil((end - Date.now()) / 60000);
  return min <= 0
    ? "경매 마감"
    : min < 60
      ? min + "분 후 마감"
      : min < 1440
        ? Math.ceil(min / 60) + "시간 후 마감"
        : Math.ceil(min / 1440) + "일 후 마감";
};
export function MessageList({ messages, tools }) {
  const ref = useRef(null),
    near = useRef(true);
  const last = messages.at(-1)?.id;
  useEffect(() => {
    if (near.current || messages.at(-1)?.mine) {
      const el = ref.current;
      if (el) el.scrollTop = el.scrollHeight;
    }
  }, [last]);
  return messages.length ? (
    <div
      ref={ref}
      className="messages"
      role="log"
      aria-label="대화 내용"
      onScroll={(e) => {
        const n = e.currentTarget;
        near.current = n.scrollHeight - n.scrollTop - n.clientHeight < 80;
      }}
    >
      {messages.map((m) => (
        <div className={"message " + (m.mine ? "mine" : "")} key={m.id}>
          <small>
            {m.nick} · {clock(m.created)}
          </small>
          <p>{m.body}</p>{tools?.(m)}
        </div>
      ))}
    </div>
  ) : (
    <Empty>첫 메시지를 남겨보세요.</Empty>
  );
}
export function Composer({ onSend, label = "메시지", draftKey }) {
  const {user,notify}=useApp();
  const key='gin-draft:'+user.id+':'+draftKey;
  const blank=()=>({body:'',id:crypto.randomUUID()});
  const [draft,setDraft]=useState(()=>{
    try{return JSON.parse(sessionStorage.getItem(key))||blank();}catch{return blank();}
  });
  const draftRef=useRef(draft);
  function update(next){
    draftRef.current=next;
    setDraft(next);
    try{if(next.body)sessionStorage.setItem(key,JSON.stringify(next));else sessionStorage.removeItem(key);}catch{}
  }
  return (
    <Form
      className="composer"
      label="전송"
      onSave={async (d, f) => {
        await onSend(d.body,draft.id);
          if(draftRef.current.id===draft.id)update(blank());
          notify("전송했어요.");
        f.elements.body.focus();
      }}
    >
      <input
        aria-label={label}
        name="body"
        value={draft.body} onChange={e=>update({body:e.target.value,id:crypto.randomUUID()})} placeholder={label + " 입력"}
        maxLength={label === "댓글" ? 600 : 800}
        required
        autoComplete="off"
      />
    </Form>
  );
}
export function Pages({ page, setPage, more }) {
  return page > 0 || more ? (
    <div className="pager">
      <button
        className="soft"
        disabled={!page}
        onClick={() => setPage(page - 1)}
      >
        이전
      </button>
      <span>{page + 1}</span>
      <button
        className="soft"
        disabled={!more}
        onClick={() => setPage(page + 1)}
      >
        다음
      </button>
    </div>
  ) : null;
}

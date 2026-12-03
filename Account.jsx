"use client";
import {AccountControls,Recovery,SmsCode} from "./Controls";
import { useState } from "react";
import {
  Avatar,
  Empty,
  Form,
  Heading,
  Icon,
  Modal,
  Pending,
  Section,
  WindowCard,
  go,
  request,
  useApp,
  useData,
} from "./shared";
import { ProductTiles } from "./Home";
function Password({ signup }) {
  const [visible, set] = useState(false);
  return (
    <label>
      비밀번호
      <span className="password">
        <input
          name="password"
          required
          minLength={signup ? 8 : 1}
          maxLength={128}
          type={visible ? "text" : "password"}
          autoComplete={signup ? "new-password" : "current-password"}
          placeholder={signup ? "8자 이상" : "비밀번호 입력"}
        />
        <button
          type="button"
          aria-label={visible ? "비밀번호 숨기기" : "비밀번호 표시"}
          aria-pressed={visible}
          onClick={() => set(!visible)}
        >
          <Icon name={visible ? "hidden" : "eye"} size={18} />
        </button>
      </span>
    </label>
  );
}
export function Auth({ signup, start, notice }) {
  const options=useData('auth/options');
  return (
    <main id="content" className="auth-layout">
      <div className="auth-photo">
        <WindowCard />
      </div>
      <section className="auth-panel">
        <h1>{signup ? "회원가입" : "로그인"}</h1>
        <p className="helper">
          {signup
            ? "전화번호를 긴하루 로그인 아이디로 사용해요."
            : "전화번호로 내 긴하루에 들어오세요."}
        </p>
        <Form
          key={String(signup)}
          label={signup ? "가입하고 시작하기" : "로그인"}
          onSave={(d) =>
            start(signup ? "auth/signup" : "auth/login", {
              ...d,
              ...(signup ? { age: Number(d.age) } : {}),
            })
          }
        >
          {signup && (
            <>
              <label>
                닉네임
                <input
                  name="nick"
                  maxLength={16}
                  autoComplete="nickname"
                  required
                />
              </label>
              <div className="form-pair">
                <label>
                  나이
                  <input
                    name="age"
                    type="number"
                    min="1"
                    max="120"
                    required
                    inputMode="numeric"
                  />
                </label>
                <label>
                  분류
                  <select name="role">
                    <option>환자</option>
                    <option>보호자</option>
                    <option>일반사용자</option>
                  </select>
                </label>
              </div>
            </>
          )}
          <label>
            전화번호
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="010-0000-0000"
              maxLength={16}
              required
            />
          </label>
          <Password signup={signup} />
          {signup&&options.data?.sms&&<SmsCode/>}
          {signup && <p className="helper">전화번호와 가입 정보, 게시물, 채팅과 돌봄 기록은 운영자의 관리 시트에 저장돼요. 닉네임은 다른 회원에게 표시돼요.</p>}
        </Form>
        {!signup&&<Recovery/>}
        <p className="auth-switch">
          {signup ? "이미 계정이 있나요?" : "긴하루가 처음인가요?"}{" "}
          <a href={signup ? "#login" : "#signup"}>
            {signup ? "로그인" : "회원가입"}
          </a>
        </p>
        {notice && (
          <p className="error" role="alert">
            {notice}
          </p>
        )}
        
      </section>
    </main>
  );
}
export function Profile() {
  const { user, setUser, notify } = useApp(),
    q = useData("profile"),
    [edit, set] = useState(false);
  if (!q.data)
    return (
      <main className="inside">
        <Pending q={q} />
      </main>
    );
  const d = q.data;
  return (
    <main id="content" className="inside">
      <Heading title="내 프로필" />
      <div className="profile-card">
        <Avatar size={68} user={user} />
        <div>
          <h2>{user.nick}</h2>
          <p>
            {user.role}
            {user.age ? " · " + user.age + "세" : ""}
            {user.suffix ? " · 전화번호 끝 " + user.suffix : ""}
          </p>
        </div>
        <button className="soft" onClick={() => set(true)}>
          편집
        </button>
      </div>
      <Section title="내가 쓴 글">
        {d.posts.length ? (
          <div className="list">
            {d.posts.map((p) => (
              <a key={p.id} className="list-row" href={"#social/" + p.id}>
                <span>{p.title}</span>
                <small>공감 {p.hearts}</small>
              </a>
            ))}
          </div>
        ) : (
          <Empty>
            아직 작성한 글이 없어요. <a href="#social/new">글쓰기</a>
          </Empty>
        )}
      </Section>
      <Section title="내가 올린 상품">
        {d.items.length ? (
          <ProductTiles items={d.items} />
        ) : (
          <Empty>
            등록한 경매 상품이 없어요. <a href="#market/new">상품 등록</a>
          </Empty>
        )}
      </Section>
      {edit && (
        <Modal title="프로필 편집" onClose={() => set(false)}>
          <Form
            onSave={async (d) => {
              await request("profile", { nick: d.nick });
              setUser({ ...user, nick: d.nick.trim() });
              set(false);
              q.refresh();
              notify("닉네임을 저장했어요.");
            }}
          >
            <label>
              닉네임
              <input
                name="nick"
                required
                defaultValue={user.nick}
                maxLength={16}
              />
            </label>
          </Form>
        </Modal>
      )}
    </main>
  );
}
export function Settings() {
  const { user, prefs, savePrefs, logOut, savingPrefs } = useApp();
  return (
    <main id="content" className="inside narrow">
      <Heading title="설정" />
      <Section title="화면">
        <div className="panel setting-list">
          <label>
            <span>
              <b>큰 글씨</b>
              <small>본문과 메뉴 글씨를 크게 봐요.</small>
            </span>
            <input
              type="checkbox"
              role="switch"
              disabled={savingPrefs}
              checked={prefs.large}
              onChange={(e) => savePrefs({ ...prefs, large: e.target.checked })}
            />
          </label>
          <label>
            <span>
              <b>높은 대비</b>
              <small>구분선과 보조 글자를 더 선명하게 표시해요.</small>
            </span>
            <input
              type="checkbox"
              role="switch"
              disabled={savingPrefs}
              checked={prefs.contrast}
              onChange={(e) =>
                savePrefs({ ...prefs, contrast: e.target.checked })
              }
            />
          </label>
        </div>
      </Section>
      <AccountControls/><Section title="계정">
        <div className="list">
          <a href="#profile" className="list-row">
            내 프로필 <small>{user.nick}</small>
          </a>
          <button className="list-row" onClick={() => logOut("login")}>
            로그아웃 <Icon name="out" size={18} />
          </button>
        </div>
        
      </Section>
    </main>
  );
}
